import express from 'express';
import auth from '../../middleware/auth';
import validateRequest from '../../middleware/validateRequest';
import { FreeGiftController } from './freegift.controller';
import { FreeGiftValidation } from './freegift.validation';

const router = express.Router();

// Public catalog (browse without auth)
router.get('/catalog', FreeGiftController.getCatalog);

// Sidebar "free stuff you have enough points for"
router.get('/eligible', auth(), FreeGiftController.getEligible);

// Cart-driven course suggestions (auth optional — installId/email in body)
router.post('/course-suggestions', validateRequest(FreeGiftValidation.suggestionsSchema), FreeGiftController.getCourseSuggestions);

// Redeem an item (spend points)
router.post('/redeem', auth(), validateRequest(FreeGiftValidation.redeemSchema), FreeGiftController.redeem);

// A user's redemption history
router.get('/redemptions', auth(), FreeGiftController.myRedemptions);

// Admin: create a catalog item ($5 floor enforced)
router.post('/items', auth('admin'), validateRequest(FreeGiftValidation.createItemSchema), FreeGiftController.createItem);

export const FreeGiftRoutes = router;
