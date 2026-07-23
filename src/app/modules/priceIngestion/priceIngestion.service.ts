import puppeteer, { Browser } from 'puppeteer';
import { productModel, productPriceModel, WebsiteModel } from '../couponextension/couponextension.model';
import { ScrapeTarget, ScrapeResult } from './priceIngestion.interface';

const NAV_TIMEOUT_MS = 15000;
const SELECTOR_TIMEOUT_MS = 8000;

// Scrape a single product page for its price. Never throws — always resolves a typed
// ScrapeResult so batch runs continue past individual failures.
async function scrapeOne(target: ScrapeTarget): Promise<ScrapeResult> {
  let browser: Browser | null = null;
  try {
    browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
    const page = await browser.newPage();
    page.setDefaultNavigationTimeout(NAV_TIMEOUT_MS);
    await page.goto(target.productUrl, { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT_MS });
    await page.waitForSelector(target.priceSelector, { timeout: SELECTOR_TIMEOUT_MS });
    const raw = await page.$eval(target.priceSelector, (el) => el.textContent || '');
    const price = Number(String(raw).replace(/[^0-9.]/g, ''));
    return {
      productUrl: target.productUrl,
      price: Number.isFinite(price) ? price : null,
      currency: target.currency ?? null,
      scrapedAt: new Date(),
      ok: Number.isFinite(price),
    };
  } catch (error: any) {
    return { productUrl: target.productUrl, price: null, currency: null, scrapedAt: new Date(), ok: false, error: error?.message || 'scrape failed' };
  } finally {
    if (browser) await browser.close();
  }
}

async function persist(result: ScrapeResult, productTitle: string, websiteUrl: string, fallbackCurrency?: string) {
  await productPriceModel.create({
    price: result.price,
    productTitle,
    productUrl: result.productUrl,
    webUrl: websiteUrl,
    currency: result.currency ?? fallbackCurrency ?? '',
    timestamp: result.scrapedAt.toISOString(),
  });
  await productModel.updateOne({ productUrl: result.productUrl }, { price: result.price, timestamp: result.scrapedAt.toISOString() });
}

// Ingest a single product by URL (manual endpoint path).
async function ingestOne(productUrl: string): Promise<ScrapeResult> {
  const product = await productModel.findOne({ productUrl });
  if (!product) return { productUrl, price: null, currency: null, scrapedAt: new Date(), ok: false, error: 'product not found' };
  const site = await WebsiteModel.findOne({ url: product.websiteUrl });
  if (!site?.productPagePriceSelector) return { productUrl, price: null, currency: null, scrapedAt: new Date(), ok: false, error: 'no price selector for website' };
  const result = await scrapeOne({ productUrl, websiteUrl: product.websiteUrl, priceSelector: site.productPagePriceSelector, currency: site.currency });
  if (result.ok && result.price != null) await persist(result, product.productTitle, product.websiteUrl, site.currency);
  return result;
}

async function runBatch(): Promise<{ attempted: number; succeeded: number; failed: number }> {
  const products = await productModel.find({}, { productUrl: 1, websiteUrl: 1, productTitle: 1 });
  let succeeded = 0; let failed = 0;
  for (const p of products) {
    const site = await WebsiteModel.findOne({ url: p.websiteUrl });
    if (!site?.productPagePriceSelector) { failed++; continue; }
    const result = await scrapeOne({ productUrl: p.productUrl, websiteUrl: p.websiteUrl, priceSelector: site.productPagePriceSelector, currency: site.currency });
    if (result.ok && result.price != null) { await persist(result, p.productTitle, p.websiteUrl, site.currency); succeeded++; }
    else failed++;
  }
  return { attempted: products.length, succeeded, failed };
}

export const PriceIngestionService = { scrapeOne, ingestOne, runBatch };
