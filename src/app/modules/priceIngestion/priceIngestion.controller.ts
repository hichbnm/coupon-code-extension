import { Request, Response } from 'express';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { PriceIngestionService } from './priceIngestion.service';

const ingestOne = catchAsync(async (req: Request, res: Response) => {
  const result = await PriceIngestionService.ingestOne(req.body.productUrl);
  sendResponse(res, { statusCode: result.ok ? 200 : 400, success: result.ok, message: result.ok ? 'Price ingested' : (result.error || 'Ingest failed'), data: result });
});

const runBatch = catchAsync(async (_req: Request, res: Response) => {
  const result = await PriceIngestionService.runBatch();
  sendResponse(res, { statusCode: 200, success: true, message: 'Batch complete', data: result });
});

export const PriceIngestionController = { ingestOne, runBatch };
