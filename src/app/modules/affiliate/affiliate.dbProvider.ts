import { WebsiteModel } from '../couponextension/couponextension.model';
import { AffiliateProvider } from './affiliate.interface';

// DbLinkProvider: per-merchant affiliate link + rate stored in WebsiteModel (admin-managed).
export class DbLinkProvider implements AffiliateProvider {
  async getAffiliateUrl(merchant: string, productUrl: string): Promise<string | null> {
    const site = await this.findSite(merchant);
    if (!site?.affiliateLink) return null;
    const sep = site.affiliateLink.includes('?') ? '&' : '?';
    return `${site.affiliateLink}${sep}target=${encodeURIComponent(productUrl || '')}`;
  }

  async getRate(merchant: string): Promise<number> {
    const site = await this.findSite(merchant);
    return site?.rate ?? 0;
  }

  private findSite(domain: string) {
    const clean = (domain || '').replace(/^www\./, '');
    return WebsiteModel.findOne({ url: { $in: [domain, clean, `www.${clean}`] } });
  }
}
