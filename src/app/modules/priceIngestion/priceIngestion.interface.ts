export interface ScrapeTarget {
  productUrl: string;
  websiteUrl: string;
  priceSelector: string;
  currency?: string;
}

export interface ScrapeResult {
  productUrl: string;
  price: number | null;
  currency: string | null;
  scrapedAt: Date;
  ok: boolean;
  error?: string;
}
