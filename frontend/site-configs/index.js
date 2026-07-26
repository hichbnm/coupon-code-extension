import * as amazonModule from './amazon.js';
import * as walmartModule from './walmart.js';

const modules = [amazonModule, walmartModule];

// Build configs: attach extractor if provided by the module
const configs = modules.map(mod => {
  const cfg = mod.default || {};
  if (typeof mod.extractProduct === 'function') cfg.extractProduct = mod.extractProduct;
  return cfg;
});

export function getSiteConfig(domain) {
  return configs.find(cfg => cfg.domains && cfg.domains.includes(domain)) || null;
}
