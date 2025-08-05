import express from 'express';
import { AuthController } from './auth.controller';
import { UserValidation } from './auth.validation';
import validateRequest from '../../middleware/validateRequest';
import auth from '../../middleware/auth';
import { ENUM_USER_ROLE } from '../../../enums/user';
import sendResponse from '../../../shared/sendResponse';
import { CouponExtensionController } from '../couponextension/couponextension.controller';

const router = express.Router();

router.post(
  '/sign-up',
  validateRequest(UserValidation.signUpSchema),
  AuthController.signUp
);

router.post(
  '/login',
  validateRequest(UserValidation.loginZodSchema),
  AuthController.login
);

router.post(
  '/login/add-product',
  auth(ENUM_USER_ROLE.USER),
  AuthController.addProductoWatchList
)

router.post(
  '/login/remove-product-watch-list',
  auth(ENUM_USER_ROLE.USER),
  AuthController.removeProductFromWatchList
)

router.get('/profile', auth(), AuthController.getOwnProfile);

router.get(
  '/single-user/:id',
  AuthController.singleUser
);

router.get(
  '/all-users',
  auth(ENUM_USER_ROLE.ADMIN),
  AuthController.getAllUsers
);

router.patch(
  '/profile',
  auth(),
  validateRequest(UserValidation.updateProfileZodSchema),
  AuthController.updateProfile
);

router.patch(
  '/change-password',
  auth(),
  validateRequest(UserValidation.changePasswordZodSchema),
  AuthController.changePassword
);

router.get(
  '/is-auhtenticated',
  auth(),
  AuthController.isAuthenticated
)

router.get(
  '/user/:userId/watchlist',
  AuthController.getUserWatchList
)
export const AuthRoutes = router;
