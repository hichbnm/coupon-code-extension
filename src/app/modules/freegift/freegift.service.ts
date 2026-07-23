import { User } from '../auth/auth.model';
import { cartUploadModel } from '../couponextension/couponextension.model';
import {
  GiftItemModel, RedemptionModel, CourseCategoryMapModel,
} from './freegift.model';
import {
  IResponse, GiftItemType, RedemptionStatus, MIN_ITEM_POINTS,
} from './freegift.interface';
import { withDollars, pointsToDollars } from './freegift.utils';
import { fulfillmentHandlers } from './freegift.fulfillment';
import { enqueueCourseJob } from './freegift.courseJob';

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'for', 'with', 'of', 'to', 'in', 'on', 'by',
  'new', 'set', 'pack', 'size', 'color', 'black', 'white', 'blue', 'red', 'pcs', 'x'
]);

// ---- catalog ----
const listCatalog = async (filter?: { itemType?: GiftItemType }): Promise<IResponse<any[]>> => {
  const q: any = { isActive: true };
  if (filter?.itemType) q.itemType = filter.itemType;
  const items = await GiftItemModel.find(q).sort({ pointsCost: 1 }).lean();
  return { statusCode: 200, success: true, message: 'Catalog', data: items.map(withDollars) };
};

// ---- create item (admin), $5 floor enforced ----
const createItem = async (payload: any): Promise<IResponse<any>> => {
  if ((payload?.pointsCost ?? 0) < MIN_ITEM_POINTS) {
    return { statusCode: 400, success: false, message: `Item must cost at least ${MIN_ITEM_POINTS} points ($5.00)` };
  }
  try {
    const item = await GiftItemModel.create(payload);
    return { statusCode: 201, success: true, message: 'Item created', data: withDollars(item.toObject()) };
  } catch (e: any) {
    return { statusCode: 400, success: false, message: e?.message || 'Failed to create item' };
  }
};

// ---- eligibility (drives the overlay "free stuff" sidebar) ----
const getEligibleItems = async (userId: string): Promise<IResponse<any>> => {
  const user: any = await User.findById(userId, { rewardBalance: 1 }).lean();
  if (!user) return { statusCode: 404, success: false, message: 'User not found' };
  const balance = Number(user.rewardBalance) || 0;
  const items = await GiftItemModel.find({ isActive: true }).sort({ pointsCost: 1 }).lean();
  const decorated = items.map((i) => ({
    ...withDollars(i),
    eligible: balance >= i.pointsCost,
    shortBy: Math.max(0, i.pointsCost - balance),
  }));
  return {
    statusCode: 200,
    success: true,
    message: 'Eligible items',
    data: {
      balance,
      balanceDollars: pointsToDollars(balance),
      eligible: decorated.filter((d) => d.eligible),
      locked: decorated.filter((d) => !d.eligible),
    },
  };
};

// tokenize cart item names -> frequency map of meaningful tokens
const tokenizeCart = (names: string[]): Map<string, number> => {
  const freq = new Map<string, number>();
  for (const name of names) {
    const tokens = String(name || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    for (const tok of tokens) {
      if (tok.length < 3 || STOPWORDS.has(tok)) continue;
      freq.set(tok, (freq.get(tok) || 0) + 1);
    }
  }
  return freq;
};

// ---- course suggestions from cart-of-all-time ----
const getCourseSuggestions = async (params: { userId?: string; email?: string; installId?: string }): Promise<IResponse<any>> => {
  const or: any[] = [];
  if (params.email) or.push({ email: params.email });
  if (params.installId) or.push({ installId: params.installId });
  if (!or.length) return { statusCode: 200, success: true, message: 'No cart history', data: { suggestions: [] } };

  const uploads = await cartUploadModel.find({ $or: or }).lean();
  const names: string[] = [];
  for (const up of uploads) for (const it of (up.items || [])) names.push(it.name);
  const freq = tokenizeCart(names);
  if (freq.size === 0) return { statusCode: 200, success: true, message: 'No matchable cart items', data: { suggestions: [] } };

  const categories = await CourseCategoryMapModel.find().lean();
  // score each category by summed frequency of its matching keywords
  const scored = categories.map((cat) => {
    let score = 0;
    for (const kw of (cat.keywords || [])) score += freq.get(String(kw).toLowerCase()) || 0;
    return { cat, score };
  }).filter((s) => s.score > 0).sort((a, b) => b.score - a.score);

  const balance = params.userId
    ? Number((await User.findById(params.userId, { rewardBalance: 1 }).lean() as any)?.rewardBalance) || 0
    : 0;

  const suggestions: any[] = [];
  for (const { cat, score } of scored.slice(0, 6)) {
    // resolve an existing COURSE item, else create a stub + enqueue generation
    let item: any = await GiftItemModel.findOne({
      itemType: GiftItemType.COURSE,
      isActive: true,
      matchKeywords: { $in: cat.keywords },
    }).lean();

    if (!item) {
      const pointsCost = Math.max(MIN_ITEM_POINTS, cat.basePointsCost || MIN_ITEM_POINTS);
      const created = await GiftItemModel.create({
        title: cat.courseTitleTemplate.replace('{category}', cat.category),
        description: `Personalized course about ${cat.category}, based on your cart.`,
        itemType: GiftItemType.COURSE,
        pointsCost,
        matchKeywords: cat.keywords,
        payload: { category: cat.category, sourceKeywords: cat.keywords, generated: false },
      });
      await enqueueCourseJob(cat.category, cat.keywords, params.userId);
      item = created.toObject();
    }

    suggestions.push({ ...withDollars(item), score, eligible: balance >= item.pointsCost, shortBy: Math.max(0, item.pointsCost - balance) });
  }

  return { statusCode: 200, success: true, message: 'Course suggestions', data: { balance, balanceDollars: pointsToDollars(balance), suggestions } };
};

// ---- redeem: atomic conditional debit + fulfillment (refund on failure) ----
const redeemItem = async (userId: string, itemId: string): Promise<IResponse<any>> => {
  const item = await GiftItemModel.findById(itemId);
  if (!item || !item.isActive) return { statusCode: 404, success: false, message: 'Item not available' };
  if (item.pointsCost < MIN_ITEM_POINTS) return { statusCode: 400, success: false, message: 'Item misconfigured (below $5 floor)' };
  if (item.stock !== null && item.stock !== undefined && item.stock <= 0) return { statusCode: 409, success: false, message: 'Out of stock' };

  // Atomic conditional deduction — only decrements when balance is sufficient.
  const updatedUser: any = await User.findOneAndUpdate(
    { _id: userId, rewardBalance: { $gte: item.pointsCost } },
    {
      $inc: { rewardBalance: -item.pointsCost },
      $push: { rewardHistory: { points: -item.pointsCost, reason: `Redeemed: ${item.title}`, createdAt: new Date() } },
    },
    { new: true }
  );
  if (!updatedUser) return { statusCode: 400, success: false, message: 'Insufficient points' };

  if (item.stock !== null && item.stock !== undefined) {
    await GiftItemModel.updateOne({ _id: item._id }, { $inc: { stock: -1 } });
  }

  const redemption = await RedemptionModel.create({
    userId,
    itemId: item._id,
    itemType: item.itemType,
    itemTitleSnapshot: item.title,
    pointsSpent: item.pointsCost,
    dollarValue: pointsToDollars(item.pointsCost),
    status: RedemptionStatus.PENDING,
    fulfillment: { provider: item.itemType.toLowerCase() },
    balanceAfter: updatedUser.rewardBalance,
  });

  // Fulfillment (external side-effects) runs after the debit; on failure we refund.
  try {
    const fulfillment = await fulfillmentHandlers[item.itemType](item, userId);
    redemption.fulfillment = fulfillment as any;
    redemption.status = RedemptionStatus.FULFILLED;
    await redemption.save();
  } catch (e: any) {
    // refund points
    await User.findByIdAndUpdate(userId, {
      $inc: { rewardBalance: item.pointsCost },
      $push: { rewardHistory: { points: item.pointsCost, reason: `Refund: ${item.title}`, createdAt: new Date() } },
    });
    if (item.stock !== null && item.stock !== undefined) {
      await GiftItemModel.updateOne({ _id: item._id }, { $inc: { stock: 1 } });
    }
    redemption.status = RedemptionStatus.REFUNDED;
    redemption.fulfillment.detail = { error: e?.message || 'fulfillment failed' };
    await redemption.save();
    return { statusCode: 502, success: false, message: 'Fulfillment failed — points refunded', data: { redemptionId: redemption._id, status: redemption.status } };
  }

  const balance = updatedUser.rewardBalance;
  return {
    statusCode: 200,
    success: true,
    message: 'Redeemed',
    data: { redemptionId: redemption._id, status: redemption.status, balance, balanceDollars: pointsToDollars(balance) },
  };
};

// ---- history ----
const listUserRedemptions = async (userId: string): Promise<IResponse<any[]>> => {
  const rows = await RedemptionModel.find({ userId }).sort({ createdAt: -1 }).lean();
  return { statusCode: 200, success: true, message: 'Redemptions', data: rows.map((r) => ({ ...r, dollarValue: pointsToDollars(r.pointsSpent) })) };
};

export const FreeGiftService = {
  listCatalog, createItem, getEligibleItems, getCourseSuggestions, redeemItem, listUserRedemptions,
};
