import config from '../../../config';
import { AffiliateProvider, NetworkApiConfig } from './affiliate.interface';
import { DbLinkProvider } from './affiliate.dbProvider';
import { NetworkApiProvider } from './affiliate.networkProvider';

let instance: AffiliateProvider | null = null;

// Config-selected singleton. Defaults to DbLinkProvider so nothing blocks on network
// partner approval; flip AFFILIATE_PROVIDER=network (+ AFFILIATE_NETWORK_* vars) to switch.
export function getAffiliateProvider(): AffiliateProvider {
  if (instance) return instance;
  const net = (config as any).affiliate?.network as NetworkApiConfig | undefined;
  instance = (config as any).affiliate?.provider === 'network' && net
    ? new NetworkApiProvider(net)
    : new DbLinkProvider();
  return instance;
}
