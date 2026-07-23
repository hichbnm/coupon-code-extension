import { Request, Response } from 'express';
import httpStatus from 'http-status';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { CouponExtensionService } from './couponextension.service';
import { ICoupon, IPrice, IProduct, IWebsite } from './couponextension.interface';

// Helper to extract user id from req.user which may contain id or _id depending on token
const extractUserId = (req: Request) => {
  const u: any = (req as any).user || {};
  return u._id || u.id || u.userId || u.sub || null;
}

const getCoupons = catchAsync(async (req: Request, res: Response) => {
    const result = await CouponExtensionService.getCoupons(req.body);
  
    sendResponse<Partial<ICoupon>[]>(res, {
      statusCode: result.statusCode,
      success: true,
      message: result.message,
      data: result.data
    });
  });

const getPriceByProductIdInDifWeb = catchAsync(async (req: Request, res: Response) => {
  const result = await CouponExtensionService.getPriceByProductTitleInDifWeb(req.body);

  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data: result.data
  });
});

const getProductByWebsite = catchAsync(async (req: Request, res: Response) => {
  const result = await CouponExtensionService.getProductByWebsite(req.body.productUrl);

  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data: result.data
  });
})

const addCoupon = catchAsync(async (req: Request, res: Response) => {
  const result = await CouponExtensionService.addCoupon(req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: result.success,
    message: result.message
  });
})

const updateProductPrice = catchAsync(async (req: Request, res: Response) => {
  const result = await CouponExtensionService.updateProductPrice(req.body);

  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message
  });
})

const addProductToUserWatchList = catchAsync(async (req: Request, res: Response) => {
  console.log("couponController addProductToUserWatchList")
  // Ensure the authenticated user id is attached to the payload so the service persists to the correct user
  const payload = { ...(req.body || {}), userid: req.body.userid || req.user?._id };
  const result = await CouponExtensionService.addProductToUserWatchList(payload as any);
  
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data: result.data
  });
})

const removeProductFromUserWatchList = catchAsync(async (req: Request, res: Response) => {
  // Attach authenticated user id to ensure the correct user's watchlist is modified
  const payload = { ...(req.body || {}), userid: req.body.userid || req.user?._id };
  const result = await CouponExtensionService.removeProductFromUserWatchList(payload as any);
  
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data : result.data 
  });
})

const isAuthenticated = catchAsync(async (req: Request, res: Response) => {
  
  sendResponse(res, {
    statusCode: 200,
    success: true
  });
})

const getWebsiteDetails = catchAsync(async (req: Request, res: Response) => {
  const result = await CouponExtensionService.getWebsiteDetails(req.body.url);
  
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data : result.data 
  });
})

const addNewebsite = catchAsync(async (req: Request, res: Response) => {
  const result = await CouponExtensionService.addNewebsite(req.body);
  
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data : result.data 
  });
})

const addNewProduct = catchAsync(async (req: Request, res: Response) => {
  const result = await CouponExtensionService.addNewProduct(req.body);
  
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data : result.data 
  });
})


const getWebsite = catchAsync(async (req: Request, res: Response) => {
  const result = await CouponExtensionService.getWebsite(req.body);
  
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data : result.data 
  });
})

const getAllReferralLinks = catchAsync(async (req: Request, res: Response) => {
  const result = await CouponExtensionService.getAllReferralLinks();
  
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data : result.data 
  });
})

const addReferralLink = catchAsync(async (req: Request, res: Response) => {
  const result = await CouponExtensionService.addReferralLink(req.body);
  
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message
  });
})

const removeReferralLink = catchAsync(async (req: Request, res: Response) => {
  const result = await CouponExtensionService.removeReferralLink(req.body);
  
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message
  });
})

// Rewards endpoints
const getRewards = catchAsync(async (req: Request, res: Response) => {
  const uid = extractUserId(req);
  console.log('getRewards: extracted user id ->', uid);
  const result = await CouponExtensionService.getRewards(uid as any);
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data: result.data
  });
});

const redeemRewards = catchAsync(async (req: Request, res: Response) => {
  const uid2 = extractUserId(req);
  const result = await CouponExtensionService.redeemRewards(uid2 as any, req.body.points, req.body.reason);
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data: result.data
  });
});

// Affiliate tracking endpoint
const trackAffiliate = catchAsync(async (req: Request, res: Response) => {
  const uid3 = extractUserId(req);
  const result = await CouponExtensionService.trackAffiliate(req.body.domain, req.body.productUrl, uid3 as any);
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data: result.data
  });
});
// Live coupon count for the overlay headline
const getCouponCount = catchAsync(async (req: Request, res: Response) => {
  const result = await CouponExtensionService.getCouponCount();
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data: result.data
  });
});

// Per-merchant affiliate link + rate
const getMerchantAffiliate = catchAsync(async (req: Request, res: Response) => {
  const result = await CouponExtensionService.getMerchantAffiliate(req.body.domain);
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data: result.data
  });
});

// Cart items upload (name/price/currency/timestamp only)
const uploadCartItems = catchAsync(async (req: Request, res: Response) => {
  const result = await CouponExtensionService.uploadCartItems(req.body);
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data: result.data
  });
});

export const CouponExtensionController = {
  getCoupons,
  getCouponCount,
  getMerchantAffiliate,
  uploadCartItems,
  getPriceByProductIdInDifWeb,
  getProductByWebsite,
  addCoupon,
  updateProductPrice,
  addProductToUserWatchList,
  removeProductFromUserWatchList,
  isAuthenticated,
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
