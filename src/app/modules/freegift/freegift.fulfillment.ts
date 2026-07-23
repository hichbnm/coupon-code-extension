import { IGiftItem, IFulfillment, GiftItemType } from './freegift.interface';
import { enqueueCourseJob } from './freegift.courseJob';

// One handler per item type; runs AFTER points are deducted. Adding a new item type =
// add enum member + payload interface + one handler entry here. No endpoint changes.
export type FulfillmentHandler = (item: IGiftItem, userId: string) => Promise<IFulfillment>;

export const fulfillmentHandlers: Record<GiftItemType, FulfillmentHandler> = {
  [GiftItemType.COURSE]: async (item, userId) => {
    const p: any = item.payload || {};
    const job = await enqueueCourseJob(p.category || 'general', p.sourceKeywords || [], userId);
    return { provider: 'course', externalRef: String(job._id), detail: { generated: !!p.generated } };
  },
  [GiftItemType.MEMBERSHIP]: async (item) => {
    const p: any = item.payload || {};
    return { provider: 'membership', externalRef: `MEM-${Date.now()}`, detail: { site: p.site, months: p.months }, fulfilledAt: new Date() };
  },
  [GiftItemType.NFT]: async (item) =>
    ({ provider: 'nft', externalRef: `NFT-${Date.now()}`, detail: item.payload, fulfilledAt: new Date() }),
  [GiftItemType.CRYPTO]: async (item) =>
    ({ provider: 'crypto', externalRef: `TX-${Date.now()}`, detail: item.payload, fulfilledAt: new Date() }),
  [GiftItemType.DONATION]: async (item) =>
    ({ provider: 'donation', externalRef: `DON-${Date.now()}`, detail: item.payload, fulfilledAt: new Date() }),
};
