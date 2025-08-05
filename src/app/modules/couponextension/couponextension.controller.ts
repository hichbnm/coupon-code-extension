import { Request, Response } from 'express';
import httpStatus from 'http-status';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { CouponExtensionService } from './couponextension.service';
import { ICoupon, IPrice, IProduct, IWebsite } from './couponextension.interface';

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
  const result = await CouponExtensionService.addProductToUserWatchList(req.body);
  
  sendResponse(res, {
    statusCode: result.statusCode,
    success: result.success,
    message: result.message,
    data: result.data
  });
})

const removeProductFromUserWatchList = catchAsync(async (req: Request, res: Response) => {
  const result = await CouponExtensionService.removeProductFromUserWatchList(req.body);
  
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
export const CouponExtensionController = {
  getCoupons,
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
  removeReferralLink
};
