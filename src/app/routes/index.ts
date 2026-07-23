import express from 'express';
import { AuthRoutes } from '../modules/auth/auth.route';
import { CouponExtensionRoutes } from '../modules/couponextension/couponextension.route';
import { FreeGiftRoutes } from '../modules/freegift/freegift.route';
import { PriceIngestionRoutes } from '../modules/priceIngestion/priceIngestion.route';

const router = express.Router();

const moduleRoutes = [
  {
    path: '/couponextension',
    route: CouponExtensionRoutes
  },
  {
    path: '/auth',
    route: AuthRoutes // Adding AuthRoutes
  },
  {
    path: '/freegift',
    route: FreeGiftRoutes
  },
  {
    path: '/price-ingestion',
    route: PriceIngestionRoutes
  }
];

moduleRoutes.forEach((route) => router.use(route.path, route.route));

export const ApplicationRouters = router;
