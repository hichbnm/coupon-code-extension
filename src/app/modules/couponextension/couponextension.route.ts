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

// Live coupon count for overlay headline
router.get(
  '/coupon-count',
  CouponExtensionController.getCouponCount
);

// Per-merchant affiliate link + payout rate (drives overlay + gated injection)
router.post(
  '/merchant-affiliate',
  CouponExtensionController.getMerchantAffiliate
);

// Cart items upload (name/price/currency/timestamp only)
router.post(
  '/cart-upload',
  CouponExtensionController.uploadCartItems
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
router.get(
  '/rewards',
  auth(),
  CouponExtensionController.getRewards
)
router.post(
  '/rewards/redeem',
  auth(),
  CouponExtensionController.redeemRewards
)
router.post(
  '/affiliate/track',
  auth(),
  CouponExtensionController.trackAffiliate
)

// helper proxy to auth service watchlist retrieval (POST /auth/user/watchlist)
router.post(
  '/user/watchlist',
  // Allow passing userId in body for extension helper without requiring auth header
  async (req, res, next) => {
    try {
      const { getUserWatchList } = require('../auth/auth.service');
      const result = await getUserWatchList(req.body.userId || req.user?._id);
      res.status(result.statusCode).json({ success: result.success, message: result.message, data: result.data });
    } catch (e) { next(e); }
  }
)
//router.post
export const CouponExtensionRoutes = router;