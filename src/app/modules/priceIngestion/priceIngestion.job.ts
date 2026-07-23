import { PriceIngestionService } from './priceIngestion.service';
import config from '../../../config';

let timer: NodeJS.Timeout | null = null;

// Scheduled batch price ingestion. Uses setInterval (no extra scheduler dependency).
// Disabled when PRICE_INGESTION_INTERVAL_MIN is 0/unset. Runs are non-overlapping.
export function startPriceIngestionJob() {
  const minutes = (config as any).priceIngestion?.intervalMin || 0;
  if (!minutes || timer) return;
  let running = false;
  timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const result = await PriceIngestionService.runBatch();
      console.log('[priceIngestion] batch complete', result);
    } catch (e) {
      console.warn('[priceIngestion] batch failed', e);
    } finally {
      running = false;
    }
  }, minutes * 60 * 1000);
  console.log(`[priceIngestion] scheduled every ${minutes} min`);
}

export function stopPriceIngestionJob() {
  if (timer) { clearInterval(timer); timer = null; }
}
