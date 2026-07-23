import { AffiliateProvider, NetworkApiConfig } from './affiliate.interface';

// NetworkApiProvider: adapter stub for a real affiliate network (Skimlinks/CJ/Impact/
// Rakuten). Fails soft (null/0) until wired to a live API key. The call shape is
// identical regardless of network: POST {merchant, productUrl} -> { url }.
export class NetworkApiProvider implements AffiliateProvider {
  constructor(private readonly cfg: NetworkApiConfig) {}

  async getAffiliateUrl(merchant: string, productUrl: string): Promise<string | null> {
    try {
      const out = await this.callNetwork('/links', { merchant, productUrl });
      return typeof out?.url === 'string' ? out.url : null;
    } catch {
      return null;
    }
  }

  async getRate(merchant: string): Promise<number> {
    try {
      const out = await this.callNetwork('/rates', { merchant });
      return typeof out?.rate === 'number' ? out.rate : 0;
    } catch {
      return 0;
    }
  }

  private async callNetwork(_path: string, _body: unknown): Promise<any> {
    // TODO wire to a live network. Example:
    // const res = await fetch(this.cfg.apiBaseUrl + _path, {
    //   method: 'POST', signal: AbortSignal.timeout(this.cfg.timeoutMs),
    //   headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.cfg.apiKey}` },
    //   body: JSON.stringify({ ..._body, publisherId: this.cfg.publisherId }),
    // });
    // return res.json();
    throw new Error('NetworkApiProvider not yet wired to a live network');
  }
}
