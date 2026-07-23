export interface AffiliateProvider {
  /** Ready-to-redirect affiliate URL, or null if the merchant has no affiliate relationship. */
  getAffiliateUrl(merchant: string, productUrl: string): Promise<string | null>;
  /** Fractional payout rate, e.g. 0.05 for 5%. 0 if unknown/none. */
  getRate(merchant: string): Promise<number>;
}

export type AffiliateNetworkName = 'skimlinks' | 'cj' | 'impact' | 'rakuten';

export interface NetworkApiConfig {
  network: AffiliateNetworkName;
  apiBaseUrl: string;
  apiKey: string;
  apiSecret?: string;
  publisherId: string;
  timeoutMs: number;
}
