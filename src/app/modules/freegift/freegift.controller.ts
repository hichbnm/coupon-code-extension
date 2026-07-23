import { Request, Response } from 'express';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { FreeGiftService } from './freegift.service';

const extractUserId = (req: Request) => {
  const u: any = (req as any).user || {};
  return u._id || u.id || u.userId || u.sub || null;
};

const getCatalog = catchAsync(async (req: Request, res: Response) => {
  const r = await FreeGiftService.listCatalog(req.query as any);
  sendResponse(res, { statusCode: r.statusCode, success: r.success, message: r.message, data: r.data });
});

const getEligible = catchAsync(async (req: Request, res: Response) => {
  const r = await FreeGiftService.getEligibleItems(extractUserId(req));
  sendResponse(res, { statusCode: r.statusCode, success: r.success, message: r.message, data: r.data });
});

const getCourseSuggestions = catchAsync(async (req: Request, res: Response) => {
  const r = await FreeGiftService.getCourseSuggestions({ userId: extractUserId(req), email: req.body.email, installId: req.body.installId });
  sendResponse(res, { statusCode: r.statusCode, success: r.success, message: r.message, data: r.data });
});

const redeem = catchAsync(async (req: Request, res: Response) => {
  const r = await FreeGiftService.redeemItem(extractUserId(req), req.body.itemId);
  sendResponse(res, { statusCode: r.statusCode, success: r.success, message: r.message, data: r.data });
});

const myRedemptions = catchAsync(async (req: Request, res: Response) => {
  const r = await FreeGiftService.listUserRedemptions(extractUserId(req));
  sendResponse(res, { statusCode: r.statusCode, success: r.success, message: r.message, data: r.data });
});

const createItem = catchAsync(async (req: Request, res: Response) => {
  const r = await FreeGiftService.createItem(req.body);
  sendResponse(res, { statusCode: r.statusCode, success: r.success, message: r.message, data: r.data });
});

export const FreeGiftController = { getCatalog, getEligible, getCourseSuggestions, redeem, myRedemptions, createItem };
