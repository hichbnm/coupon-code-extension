import { promise } from 'zod';
import { IProduct, ICoupon, IWebsite, IPrice, IAddCouponPayload, IProductWatchListPayload, IReferralLink } from './couponextension.interface';
import { productModel, productPriceModel, referralLinkModel, WebsiteModel, affiliateClickModel, cartUploadModel } from './couponextension.model';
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
      { url: payload.url },
      { couponList: 1, _id: 0 }
    );
    const couponlist = result.length > 0 ? result[0].couponList : [];
    if (result.length === 0) {
      // Auto-create placeholder website record for new domain (minimal)
      try { await WebsiteModel.create({ url: payload.url, couponList: [] }); } catch {}
    }
    return {
      statusCode: 200,
      success: true,
      message: couponlist.length ? 'Coupons fetched' : 'No coupons yet',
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
      // Empty result is not a server error — return an empty comparison set.
      return {
        statusCode: 200,
        success: true,
        message: 'No comparable products found.',
        data: {},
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
        // If product not present in DB, return a successful response with an empty priceHistory
        // so the frontend can show a helpful "no data" message instead of treating this as an error.
        return {
          statusCode: 200,
          success: true,
          message: 'No product or price history found',
          data: {
            product: {
              productUrl,
              productTitle: null,
              productImageUrl: null,
              priceHistory: []
            }
          }
        };
      }
  
      // 2. Get price history from the price collection (one row per observation).
      // (Previously read productModel, which is unique per productUrl — history was
      // capped at a single point.)
      const priceHistory = await productPriceModel.find(
        { productUrl },
        { _id: 0, price: 1, timestamp: 1 }
      )
        .sort({ timestamp: -1 }) // Sort by timestamp in descending order
        .limit(30); // Limit the history
      console.log(priceHistory);
      // 3. Normalize and combine the price history into a canonical array of { timestamp, price }
      // Convert price to a Number (strip currency symbols) and ensure timestamp is ISO string.
      const normalizedHistory = priceHistory
        .map((entry) => {
          try {
            const e: any = entry as any;
            const tsRaw: any = e.timestamp || e.time || e.createdAt || null;
            const ts = tsRaw ? (new Date(tsRaw)).toISOString() : (new Date()).toISOString();
            const rawPrice: any = e.price || e.value || null;
            let priceNum: number | null = null;
            if (typeof rawPrice === 'number') priceNum = rawPrice;
            else if (typeof rawPrice === 'string') {
              const cleaned = rawPrice.replace(/[^0-9.,-]/g, '').replace(/,/g, '');
              priceNum = Number(cleaned);
            } else if (rawPrice != null) {
              priceNum = Number(rawPrice);
            }
            if (!Number.isFinite(priceNum)) return null;
            return { timestamp: ts, price: priceNum };
          } catch (e) {
            return null;
          }
        })
        .filter((x) => x !== null)
        // sort ascending by timestamp for plotting (chronological)
        .sort((a: any, b: any) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

      const product = {
        productUrl,
        productTitle: productInfo.productTitle,
        productImageUrl: productInfo.productImageUrl,
        priceHistory: normalizedHistory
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
    couponTitle: (payload as any).couponTitle || (payload as any).couponTtile || '',
    couponText: payload.couponText || '',
    couponDiscountType: payload.couponDiscountType || undefined,
    couponDiscount: payload.couponDiscount || undefined
  };

    website.couponList.push(newCoupon);
    await website.save();

    // Award small reward to user if provided (e.g., 2 points)
    if ((payload as any).userId) {
      try {
        const user: any = await User.findById((payload as any).userId);
        if (user) {
          user.rewardBalance = (user.rewardBalance || 0) + 2;
          user.rewardHistory.push({ points: 2, reason: 'Added working coupon', createdAt: new Date() });
          await user.save();
        }
      } catch {}
    }

  console.log(`Coupon added: ${newCoupon.couponTitle}`);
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
    // Determine user id (support payload.userid or payload.userId)
    const userId = (payload as any).userid || (payload as any).userId;
    // Find the user and push the product URL to their watchList
      // Atomically add to watchlist and award 1 reward point to encourage contributions
      const userUpdate = await User.findByIdAndUpdate(
          userId,
          {
            $addToSet: { watchList: payload.productUrl }, // avoid duplicates
            $inc: { rewardBalance: 1 },
            $push: { rewardHistory: { points: 1, reason: 'Added to watchlist', createdAt: new Date() } }
          },
          { new: true } // Return the updated document
      );

      if (!userUpdate) {
          throw new Error('User not found or update failed');
      }

      // Upsert product + price entry (basic) so watchlist retrieval has details
      if (payload.productUrl) {
        try {
          const existing = await productModel.findOne({ productUrl: payload.productUrl });
          if (existing) {
            existing.productTitle = payload.productTitle || existing.productTitle;
            existing.productImageUrl = (payload as any).productImageUrl || existing.productImageUrl;
            existing.websiteUrl = payload.websiteUrl || existing.websiteUrl;
            if (payload.price) existing.price = payload.price as any;
            if ((payload as any).currency) existing.currency = (payload as any).currency;
            await existing.save();
          } else {
            await productModel.create({
              productUrl: payload.productUrl,
              productTitle: payload.productTitle || 'Unknown Product',
              productImageUrl: (payload as any).productImageUrl || '',
              websiteUrl: payload.websiteUrl || (payload.productUrl?.split('/')[2] || ''),
              price: payload.price || 0,
              currency: (payload as any).currency || ''
            });
          }
          if (payload.price) {
            // add price history entry if new price
            await productPriceModel.create({
              price: payload.price,
              productTitle: payload.productTitle || 'Unknown Product',
              productUrl: payload.productUrl,
              productImageUrl: (payload as any).productImageUrl || '',
              webUrl: payload.websiteUrl || (payload.productUrl?.split('/')[2] || ''),
              currency: (payload as any).currency || ''
            });
          }
        } catch (e) {
          console.warn('Failed upserting product for watchlist', e);
        }
      }
      console.log(`Product ${payload.productUrl} added to the watchlist of user ${userId}`);
      return {
          statusCode: 200,
          success: true,
          message: 'Product added to watchlist successfully',
          data: {
            watchList: userUpdate.watchList,
            rewardBalance: (userUpdate as any).rewardBalance || 0
          }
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
  const userId = (payload as any).userid || (payload as any).userId; // Get the user ID from the request (if using authentication)

    try {
  // Find the user and remove the product from their watchlist
  const user = await User.findById(userId);
      if (!user) {
        return { statusCode: 404, success: false, message: 'User not found' };
      }

      // Filter out the product URL from the watchlist
      user.watchList = user.watchList.filter(url => url !== productUrl);

      const updated = await User.findByIdAndUpdate(userId, { watchList: user.watchList }, { new: true });
      return {
        statusCode: 200,
        success: true,
        message: 'Product removed from watchlist',
        data: {
          watchList: updated?.watchList || [],
          rewardBalance: (updated as any)?.rewardBalance || 0
        }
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

// Rewards functions
const getRewards = async (userId: string) => {
  try {
  // use lean() to get plain object and avoid mongoose getters
  const user: any = await User.findById(userId, { rewardBalance: 1, rewardHistory: 1 }).lean();
  console.log('getRewards: DB lookup for userId', userId, '->', !!user);
  if (!user) return { statusCode: 404, success: false, message: 'User not found' };
  // Coerce rewardBalance to a numeric value.
  const rawBalance = user.rewardBalance;
  let numericBalance = 0;
  if (typeof rawBalance === 'number') numericBalance = rawBalance;
  else if (typeof rawBalance === 'string' && rawBalance.trim() !== '') numericBalance = Number(rawBalance) || 0;
  else if (typeof rawBalance === 'boolean') numericBalance = rawBalance ? 1 : 0;
  else numericBalance = 0;
  const history = Array.isArray(user.rewardHistory) ? user.rewardHistory : [];
  return { statusCode: 200, success: true, message: 'Rewards fetched', data: { balance: numericBalance, history } };
  } catch (e) {
    return { statusCode: 500, success: false, message: 'Failed to load rewards' };
  }
};

const redeemRewards = async (userId: string, points: number, reason: string) => {
  try {
    const user: any = await User.findById(userId);
    if (!user) return { statusCode: 404, success: false, message: 'User not found' };
    if (user.rewardBalance < points) return { statusCode: 400, success: false, message: 'Insufficient balance' };
    user.rewardBalance -= points;
    user.rewardHistory.push({ points: -points, reason: reason || 'Redeem', createdAt: new Date() });
    await user.save();
    return { statusCode: 200, success: true, message: 'Redeemed', data: { balance: user.rewardBalance } };
  } catch (e) {
    return { statusCode: 500, success: false, message: 'Redeem failed' };
  }
};

// Affiliate tracking. Uses the pluggable AffiliateProvider (DbLinkProvider by default,
// NetworkApiProvider when configured), falling back to the legacy param-append if the
// provider has no link for this merchant.
const trackAffiliate = async (domain: string, productUrl: string, userId?: string) => {
  try {
    let affUrl = '';
    try {
      const { getAffiliateProvider } = require('../affiliate/affiliate.factory');
      affUrl = (await getAffiliateProvider().getAffiliateUrl(domain, productUrl)) || '';
    } catch { /* fall through to legacy */ }
    if (affUrl) {
      // provider produced a link
    } else if (productUrl && /^https?:\/\//i.test(productUrl)) {
      // productUrl is a full URL
      affUrl = productUrl + (productUrl.includes('?') ? '&' : '?') + 'affid=EXT123&utm_source=ext&utm_medium=affiliate';
    } else {
      // productUrl is a path, prepend domain
      const base = `https://${domain.replace(/^www\./,'')}`;
      affUrl = base + (productUrl || '') + ((productUrl || '').includes('?') ? '&' : '?') + 'affid=EXT123&utm_source=ext&utm_medium=affiliate';
    }
    await affiliateClickModel.create({ userId, domain, productUrl, affiliateUrl: affUrl });
    // Award 1 point for outbound affiliate click
    if (userId) {
      try {
        const user: any = await User.findById(userId);
        if (user) {
          user.rewardBalance = (user.rewardBalance || 0) + 1;
          user.rewardHistory.push({ points: 1, reason: 'Affiliate click', createdAt: new Date() });
          await user.save();
        }
      } catch {}
    }
    return { statusCode: 200, success: true, message: 'Tracked', data: { affiliateUrl: affUrl } };
  } catch (e) {
    return { statusCode: 500, success: false, message: 'Affiliate track failed' };
  }
};

// Live count of coupons across all website records (for the overlay headline).
const getCouponCount = async () => {
  const agg = await WebsiteModel.aggregate([
    { $project: { n: { $size: { $ifNull: ['$couponList', []] } } } },
    { $group: { _id: null, total: { $sum: '$n' } } }
  ]);
  return { statusCode: 200, success: true, message: 'count', data: { count: agg[0]?.total || 0 } };
};

// Per-merchant affiliate link + payout rate (DbLinkProvider). Rate shown before cookie fires.
const getMerchantAffiliate = async (domain: string) => {
  const clean = (domain || '').replace(/^www\./, '');
  const variants = [domain, clean, 'www.' + clean];
  const site = await WebsiteModel.findOne({ url: { $in: variants } });
  return {
    statusCode: 200,
    success: true,
    message: 'affiliate',
    data: {
      affiliateLink: site?.affiliateLink || null,
      rate: site?.rate || 0,
      hasAffiliate: !!(site && site.affiliateLink)
    }
  };
};

// Store only item name/price/currency + timestamp. Never the whole page.
const uploadCartItems = async (payload: {
  items: { name: string; price: number; currency?: string }[];
  email?: string;
  installId?: string;
}) => {
  const items = (payload.items || []).map(i => ({
    name: String(i.name || '').slice(0, 300),
    price: Number(i.price) || 0,
    currency: i.currency || 'USD'
  }));
  await cartUploadModel.create({ items, email: payload.email, installId: payload.installId, timestamp: new Date() });
  return { statusCode: 200, success: true, message: 'uploaded', data: { ok: true } };
};


export const CouponExtensionService = {
  getCoupons,
  getCouponCount,
  getMerchantAffiliate,
  uploadCartItems,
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
  removeReferralLink,
  getRewards,
  redeemRewards,
  trackAffiliate
};
