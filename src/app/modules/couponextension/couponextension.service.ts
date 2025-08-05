import { promise } from 'zod';
import { IProduct, ICoupon, IWebsite, IPrice, IAddCouponPayload, IProductWatchListPayload, IReferralLink } from './couponextension.interface';
import { productModel, productPriceModel, referralLinkModel, WebsiteModel } from './couponextension.model';
import mongoose, { Document, Model } from 'mongoose';
import { User } from '../auth/auth.model';
import { IUser } from '../auth/auth.interface';
import { sendEmail } from '../../../helpers/sendMail';
import { IApiResponse } from '../../../shared/sendResponse';

interface IResponse<T> {
  statusCode: number;
  success: boolean;
  data?: T;
  message?: string;
}

const getCoupons = async (
    payload: Partial<IWebsite>
  ): Promise<IResponse<ICoupon[]>> => {
    const result = await WebsiteModel.find(
        { url: payload.url },  // Filter by the URL
        { couponList: 1, _id: 0 }  // Only return the coupon field
      );

      console.log(payload.url);

      console.log(result);
    
      const couponlist = result.length > 0 ? result[0].couponList : [];
      if (couponlist.length === 0) {
        return {
            statusCode: 500,
            success: false,
            message: "No coupons found.", // You can also choose to return null or an empty array
        };
    }
  
    return {
        statusCode: 200,
        success: true,
        data: couponlist,
    };

  };

  const getPriceByProductTitleInDifWeb = async (
    payload: Partial<IProduct>
  ): Promise<IResponse<{ [key: string]: IPrice }>> => {
    const searchText = payload.productTitle || '';
    const result = await productPriceModel.find(
      { $text: { $search: searchText } }, 
      {
        _id: 0,
        price: 1,
        currency: 1,
        productTitle: 1,
        productUrl: 1,
        productImageUrl: 1,
        webUrl: 1,
        timestamp: 1
      }
    ).sort({price: 1});
  
    console.log(searchText);
    console.log(result);
  
    if (result.length === 0) {
      return {
        statusCode: 500,
        success: false,
        message: "No product found.",
      };
    }
  
    // Map result to desired format
    const data = result.reduce((acc, item, index) => {
      const indexKey = (index + 1).toString().padStart(2, '0'); // Create keys like '01', '02', etc.
      acc[indexKey] = item;
      return acc;
    }, {} as { [key: string]: IPrice });
  
    return {
      statusCode: 200,
      success: true,
      data: data,  // Now the data is in the desired format
    };
  };
  

  

  const getProductByWebsite = async (productUrl: string) => {
    try {
      // 1. Get product title and image using productUrl
      const productInfo = await productModel.findOne(
        { productUrl: productUrl },
        { _id: 0, productTitle: 1, productImageUrl: 1 }
      );
  
      if (!productInfo) {
        return { statusCode: 404, success: false, message: 'Product not found' };
      }
  
      // 2. Get price and timestamp (price history), sorted by timestamp in descending order
      const priceHistory = await productModel.find(
        { productUrl },
        { _id: 0, price: 1, timestamp: 1 }
      )
        .sort({ timestamp: -1 }) // Sort by timestamp in descending order
        .limit(10); // Limit the history to 10 entries
      console.log(priceHistory);
      // 3. Combine the data into the required response format
      const product = {
        productUrl,
        productTitle: productInfo.productTitle,
        productImageUrl: productInfo.productImageUrl,
        priceHistory: priceHistory.map((entry, index) => ({
          [`price${index + 1}`]: {
            timestamp: entry.timestamp,
            price: entry.price
          }
        }))
      };
      console.log(product);
      return { statusCode: 200, success: true, message: 'Price History Fetched Successfully', data: { product } };
      
    } catch (error) {
      console.error('Error fetching product data:', error);
      return { statusCode: 500, success: false, message: 'Unexpected error occurred' };
    }
  };
  
  
  const addCoupon = async (
    payload: IAddCouponPayload
  ) => {
    const websiteUrl = payload.websiteUrl;

    // Find the website by URL
    const website = await WebsiteModel.findOne({ url: websiteUrl });

    if (!website) {
        console.error('Website not found');
        return { statusCode: 500, success: false, message: 'Website not found' };
    }

    // Check if the couponList size exceeds 10
    if (website.couponList.length >= 10) {
        // Remove the least recently used coupon (the first in the array)
        website.couponList.shift();
    }

    // Create a new coupon object
    const newCoupon: ICoupon = {
        couponTtile: payload.couponTtile || '',  
        couponText: payload.couponText || '',
        couponDiscountType: payload.couponDiscountType || undefined,
        couponDiscount: payload.couponDiscount || undefined
    };

    website.couponList.push(newCoupon);
    
    await website.save();

    console.log(`Coupon added: ${newCoupon.couponTtile}`);
    return { statusCode: 200, success: true, message: 'Coupon added successfully.' };
  }

  const updateProductPrice = async (
    payload : Partial<IProduct>
  ) => {
    const session = await mongoose.startSession();
    session.startTransaction();
    const productUrl = payload.productUrl || '';

      try {
          if (!productUrl) {
              throw new Error('Missing productUrl.');
          }
          console.log("product url: ", productUrl)
          // Update the price in the Price schema
          const priceUpdate = await productPriceModel.findOneAndUpdate(
              { productUrl: productUrl },
              { price: payload.price, timestamp: new Date().toISOString() }, // Update price and timestamp
              { new: true, session } // Pass the session for the transaction
          );
          console.log(priceUpdate);
          if (!priceUpdate) {
              throw new Error('Price update failed.');
          }

          // Update the price in the Product schema
          const productUpdate = await productModel.findOneAndUpdate(
              { productUrl: productUrl },
              { price: payload.price, timestamp: new Date().toISOString() }, // Update price and timestamp
              { new: true, session } // Pass the session for the transaction
          );
          console.log("updating price in product:", productUpdate)
          if (!productUpdate) {
              throw new Error('price update failed');
          }

          // Commit the transaction
          await session.commitTransaction();

          // Check for users with the product in their watchlist
        const usersWithProductInWatchlist = await User.find({
            watchList: productUrl
        });

        console.log('Users to notify:', usersWithProductInWatchlist);

        // Notify users (this is where you implement your notification logic)
        for (const user of usersWithProductInWatchlist) {
            sendNotification(user, productUpdate); // Implement your notification logic
        }

        session.endSession();


        console.log('Updated price:', priceUpdate);
        console.log('Updated product:', productUpdate);

        return {
            statusCode: 200,
            success: true,
            message: "Price updated successfully."
        };
      } catch (error) {
          // Rollback the transaction in case of error
          await session.abortTransaction();
          session.endSession();

          console.error('Error updating price:', error);
          return { statusCode: 500, success: false, message: "price update failed."};
      } finally {
        session.endSession();
    }
  }
  const sendNotification = (user: IUser, product: IProduct) => {
    sendEmail(
      user.email,
      `
      <div>
        <p>Dear, ${user.firstName} ${user.lastName}</p>
        <p>The price has been dropped for one of your product of the watchlist.</p>
        <p>Best regards,<br> Coupon Extension</p>
      </div>
    `,
      'Price drop alert.'
    );
    console.log(`Sending notification to ${user.email} for product ${product.productTitle}`);
  };

  const addProductToUserWatchList = async (
    payload: IProductWatchListPayload
  ) => {
    try {
      // Find the user and push the product URL to their watchList
      const userUpdate = await User.findByIdAndUpdate(
          payload.userid,
          { $addToSet: { watchList: payload.productUrl } }, // $addToSet avoids duplicates in the array
          { new: true } // Return the updated document
      );

      if (!userUpdate) {
          throw new Error('User not found or update failed');
      }

      console.log(`Product ${payload.productUrl} added to the watchlist of user ${payload.userid}`);
      return {
          statusCode: 200,
          success: true,
          message: 'Product added to watchlist successfully',
          data: userUpdate
      };
    } catch (error) {
        console.error('Error adding product to watchlist:', error);
        return {
            statusCode: 500,
            success: false,
            message: 'Failed to add product to watchlist',
        };
    }
  }


  const removeProductFromUserWatchList = async (
    payload: IProductWatchListPayload
  ) => {
    const productUrl  = payload.productUrl; // Assume the product URL is sent in the body
    const userId = payload.userid; // Get the user ID from the request (if using authentication)

    try {
      // Find the user and remove the product from their watchlist
      const user = await User.findById(userId);
      if (!user) {
        return { statusCode: 404, success: false, message: 'User not found' };
      }

      // Filter out the product URL from the watchlist
      user.watchList = user.watchList.filter(url => url !== productUrl);

      await User.updateOne({ _id: userId }, { watchList: user.watchList });

      return {
        statusCode: 200,
        success: true,
        message: 'Product removed from watchlist',
        data: user.watchList // Optionally return the updated watchlist
      };
    } catch (error) {
      console.error('Error removing product from watchlist:', error);
      return { statusCode : 500, success: false, message: 'Error removing product from watchlist' };
    }
  }

  const getWebsiteDetails = async (websiteUrl: string): Promise<{ 
    statusCode: number; 
    success: boolean; 
    message: string; 
    data: Omit<IWebsite, 'couponList'> | null 
  }> => {
    try {
      // Fetch the website details from the database
      const websiteDetails = await WebsiteModel.findOne({ url: websiteUrl });
  
      // If no website details are found, return a not found response
      if (!websiteDetails) {
        return {
          statusCode: 404,
          success: false,
          message: 'Website not found',
          data: null,
        };
      }
  
      // Destructure the website details to exclude couponList
      const { couponList, ...websiteInfo } = websiteDetails.toObject(); // Convert mongoose document to plain object
  
      return {
        statusCode: 200,
        success: true,
        message: 'Website details fetched successfully',
        data: websiteInfo as Omit<IWebsite, 'couponList'>, // Return the object excluding couponList
      };
    } catch (error) {
      console.error('Error fetching website details:', error);
      return {
        statusCode: 500,
        success: false,
        message: 'Unexpected error occurred',
        data: null,
      };
    }
  };

  const addNewebsite = async (websiteData: IWebsite): Promise<{ 
    statusCode: number; 
    success: boolean; 
    message: string; 
    data: IWebsite | null 
  }> => {
    try {
      // Create a new website document
      const newWebsite = new WebsiteModel(websiteData);
  
      // Save to the database
      const savedWebsite = await newWebsite.save();
  
      return {
        statusCode: 201, // Created
        success: true,
        message: 'Website added successfully',
        data: savedWebsite,
      };
    } catch (error) {
      console.error('Error adding website:', error);
      return {
        statusCode: 500,
        success: false,
        message: 'Unexpected error occurred',
        data: null,
      };
    }
  };

  const addNewProduct = async (productData: IProduct): Promise<{ 
    statusCode: number; 
    success: boolean; 
    message: string; 
    data: IProduct | null 
}> => {
    const session = await mongoose.startSession();

    try {
        // Start a transaction
        session.startTransaction();
        
        // Check if the product already exists in the database
        const existingProduct = await productModel.findOne({ productUrl: productData.productUrl }).session(session);
       
        let savedProduct;
        
        if (existingProduct) {
            console.log("same product exist: ", existingProduct);
            // If product exists, update it
            existingProduct.productTitle = productData.productTitle;
            existingProduct.productImageUrl = productData.productImageUrl;
            existingProduct.websiteUrl = productData.websiteUrl;
            existingProduct.price = productData.price;
            existingProduct.currency = productData.currency;
            
            // Save the updated product
            savedProduct = await existingProduct.save({ session });
        } else {
            console.log("Need to add new product")
            // If product doesn't exist, create a new one
            const newProduct = new productModel(productData);
            savedProduct = await newProduct.save({ session });
        }

        // Check if the price already exists in productPriceModel
        const existingPriceEntry = await productPriceModel.findOne({
            productUrl: productData.productUrl,
            price: productData.price
        }).session(session);
        
        // If the price entry does not exist, create a new price entry
        if (!existingPriceEntry) {
            console.log("same price with producturl is not exist: ");
            console.log("need to add this new product : ", productData)
            const newPriceEntry = new productPriceModel({
                price: productData.price,
                productTitle: productData.productTitle,
                productUrl: productData.productUrl,
                productImageUrl: productData.productImageUrl,
                webUrl: productData.websiteUrl,
                currency: productData.currency
            });

            // Save the price entry to the database with the session
            await newPriceEntry.save({ session });
        }

        // Commit the transaction after all operations succeed
        await session.commitTransaction();
        session.endSession();

        return {
            statusCode: 201, // Created
            success: true,
            message: existingProduct ? 'Product updated, price checked, and added if necessary' : 'Product and price added successfully',
            data: savedProduct,
        };
    } catch (error) {
        // Abort the transaction on error
        await session.abortTransaction();
        session.endSession();

        console.error('Error adding/updating product and checking price:', error);
        return {
            statusCode: 500,
            success: false,
            message: 'Unexpected error occurred',
            data: null,
        };
    }
};

const getWebsite = async (payload: Partial<IWebsite>): Promise<{
  statusCode: number;
  success: boolean;
  message: string;
  data: IWebsite | null;
}> => {
  try {
    const url = payload.url
    // Find the website by its URL
    const website = await WebsiteModel.findOne({ url: url });

    if (!website) {
      return {
        statusCode: 404, // Not Found
        success: false,
        message: 'Website not found',
        data: null,
      };
    }

    return {
      statusCode: 200, // OK
      success: true,
      message: 'Website retrieved successfully',
      data: website,
    };
  } catch (error) {
    console.error('Error retrieving website:', error);
    return {
      statusCode: 500,
      success: false,
      message: 'Unexpected error occurred',
      data: null,
    };
  }
};

const getAllReferralLinks = async (): Promise<{
  statusCode: number;
  success: boolean;
  message: string;
  data: IReferralLink[] | null;
}> => {
  try {

    const referralLinks = await referralLinkModel.find();

    if (!referralLinks || referralLinks.length === 0) {
      return {
        statusCode: 404, // Not Found
        success: false,
        message: 'No referral links found',
        data: null,
      };
    }

    return {
      statusCode: 200, // OK
      success: true,
      message: 'Referral links retrieved successfully',
      data: referralLinks,
    };
  } catch (error) {
    console.error('Error retrieving referral links:', error);
    return {
      statusCode: 500,
      success: false,
      message: 'Unexpected error occurred',
      data: null,
    };
  }
};

const addReferralLink = async (linkData: IReferralLink): Promise<{
  statusCode: number;
  success: boolean;
  message: string;
  data: IReferralLink | null;
}> => {
  try {
    // Create a new referral link document
    const newReferralLink = new referralLinkModel(linkData);

    // Save to the database
    const savedReferralLink = await newReferralLink.save();

    return {
      statusCode: 201, // Created
      success: true,
      message: 'Referral link added successfully',
      data: savedReferralLink,
    };
  } catch (error) {
    console.error('Error adding referral link:', error);
    return {
      statusCode: 500,
      success: false,
      message: 'Unexpected error occurred',
      data: null,
    };
  }
};

const removeReferralLink = async (linkData: IReferralLink): Promise<{
  statusCode: number;
  success: boolean;
  message: string;
}> => {
  try {
    // Find the referral link by ID and remove it
    const result = await referralLinkModel.findOneAndDelete({ link: linkData.link });

    if (!result) {
      return {
        statusCode: 404, // Not Found
        success: false,
        message: 'Referral link not found',
      };
    }

    return {
      statusCode: 200, // OK
      success: true,
      message: 'Referral link removed successfully',
    };
  } catch (error) {
    console.error('Error removing referral link:', error);
    return {
      statusCode: 500,
      success: false,
      message: 'Unexpected error occurred',
    };
  }
};



export const CouponExtensionService = {
  getCoupons,
  getPriceByProductTitleInDifWeb,
  getProductByWebsite,
  addCoupon,
  updateProductPrice,
  addProductToUserWatchList,
  removeProductFromUserWatchList,
  getWebsiteDetails,
  addNewebsite,
  addNewProduct,
  getAllReferralLinks,
  getWebsite,
  addReferralLink,
  removeReferralLink
};
