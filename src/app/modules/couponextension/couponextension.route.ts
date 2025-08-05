import express from 'express';
import { CouponExtensionController } from './couponextension.controller';
import auth from '../../middleware/auth';
import { CouponExtensionValidation } from './couponextension.validation';
import validateRequest from '../../middleware/validateRequest';

const router = express.Router();

//get coupons
//update price of a coupon
//add coupon

router.post(
  '/get-coupon',
  CouponExtensionController.getCoupons
);

router.post(
  '/get-smiliar-products',
  CouponExtensionController.getPriceByProductIdInDifWeb
);

router.post(
  '/get-product-details',
  CouponExtensionController.getProductByWebsite
)

router.post(
  '/add-coupon',
  validateRequest(CouponExtensionValidation.couponSchemaValidation),
  CouponExtensionController.addCoupon
)

router.patch(
  '/update-product-price',
  //validateRequest(CouponExtensionValidation.productSchemaValidation),
  CouponExtensionController.updateProductPrice
)

router.post(
  '/add-product-touser',
  auth(),
  CouponExtensionController.addProductToUserWatchList
)

router.delete(
  '/remove-product-fromwatchlist',
  auth(),
  CouponExtensionController.removeProductFromUserWatchList
)

router.get(
  '/isauthenticated',
  auth(),
  CouponExtensionController.isAuthenticated
)

router.post(
  '/website-details',
  CouponExtensionController.getWebsiteDetails
)

router.post(
  '/add-new-website',
  validateRequest(CouponExtensionValidation.webSchemaValidation),
  CouponExtensionController.addNewebsite
)

router.post(
  '/add-new-product',
  validateRequest(CouponExtensionValidation.productSchemaValidation),
  CouponExtensionController.addNewProduct
)

router.post(
  '/get-website-details',
  CouponExtensionController.getWebsite
)

router.get(
  '/referral-links',
  CouponExtensionController.getAllReferralLinks
)

router.post(
  '/add-referral-link',
  CouponExtensionController.addReferralLink
)

router.delete(
  '/remove-referral-link',
  CouponExtensionController.removeReferralLink
)
//router.post
export const CouponExtensionRoutes = router;