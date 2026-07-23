import { z } from 'zod';
import { GiftItemType, MIN_ITEM_POINTS } from './freegift.interface';

const createItemSchema = z.object({
  body: z.object({
    title: z.string().min(1),
    description: z.string().optional(),
    imageUrl: z.string().optional(),
    itemType: z.nativeEnum(GiftItemType),
    pointsCost: z.number().int().min(MIN_ITEM_POINTS, `Item must cost at least ${MIN_ITEM_POINTS} points ($5.00)`),
    payload: z.record(z.any()).optional(),
    stock: z.number().int().nullable().optional(),
    matchKeywords: z.array(z.string()).optional(),
  }),
});

const redeemSchema = z.object({
  body: z.object({ itemId: z.string().min(1, 'itemId is required') }),
});

const suggestionsSchema = z.object({
  body: z.object({
    email: z.string().email().optional(),
    installId: z.string().optional(),
  }),
});

export const FreeGiftValidation = { createItemSchema, redeemSchema, suggestionsSchema };
