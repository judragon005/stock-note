import { beforeAll } from 'vitest';
import { loadFullStockDictionary } from '../engine/stockNameResolver';

beforeAll(async () => {
  await loadFullStockDictionary();
});
