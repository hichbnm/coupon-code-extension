import express from 'express';
import auth from '../../middleware/auth';
import { PriceIngestionController } from './priceIngestion.controller';

const router = express.Router();

// Manual triggers (admin only). Scraping is resource-heavy.
router.post('/ingest', auth('admin'), PriceIngestionController.ingestOne);
router.post('/run-batch', auth('admin'), PriceIngestionController.runBatch);

export const PriceIngestionRoutes = router;
