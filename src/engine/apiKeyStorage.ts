/**
 * API 金鑰本地加密儲存與遮罩模組 (Spec 0167 / Spec 0251 T03)
 * Client-Side Web Crypto AES-256-GCM Key Storage (徹底根除固定鹽值 XOR 假加密)
 */

import { ApiKeyItem, createDefaultApiKeyItem, ProviderType } from './apiKeyPoolTypes';
import { encryptPayload, decryptPayload, isEncryptedPayload, EncryptedPayload } from './cryptoEngine';
import { logger } from '../utils/logger';

const STORAGE_KEY = '__stock_tracker_api_keys_v1__';
const LEGACY_PLAINTEXT_KEY = 'STOCK_TRACKER_API_KEYS_V1';

// 記憶體備援（供 Node / SSR 環境使用）
let memoryStore: Record<string, string> = {};

function getStorageItem(key: string): string | null {
  if (typeof localStorage !== 'undefined') {
    return localStorage.getItem(key);
  }
  return memoryStore[key] ?? null;
}

function setStorageItem(key: string, value: string): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(key, value);
  } else {
    memoryStore[key] = value;
  }
}

function removeStorageItem(key: string): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(key);
  } else {
    delete memoryStore[key];
  }
}

export function getRawStorageValue(): string | null {
  return getStorageItem(STORAGE_KEY);
}

/**
 * 遮蔽敏感金鑰（保留前綴與末 4 碼，中間遮蔽）
 */
export function maskApiKey(key: string): string {
  if (!key || key.length === 0) return '****';
  // 已含遮罩圓點前綴（例如 NAS Vault 回傳之 ••••1234）直接原樣呈現，防止二次遮罩亂碼 (Spec 0252 T05)
  if (key.includes('•')) return key;
  if (key.length <= 4) return '****';
  if (key.length <= 8) {
    return `${key.charAt(0)}***${key.charAt(key.length - 1)}`;
  }
  const lastUnderscoreIndex = key.lastIndexOf('_');
  if (lastUnderscoreIndex >= 2 && lastUnderscoreIndex < key.length - 4) {
    const prefix = key.slice(0, lastUnderscoreIndex + 1);
    const suffix = key.slice(key.length - 4);
    return `${prefix}****${suffix}`;
  }
  const prefix = key.slice(0, 4);
  const suffix = key.slice(key.length - 4);
  return `${prefix}****${suffix}`;
}

/**
 * 以真實 Web Crypto AES-256-GCM 加密保存金鑰池陣列至 LocalStorage
 */
export async function saveEncryptedKeyPool(keys: ApiKeyItem[]): Promise<void> {
  try {
    const encrypted: EncryptedPayload = await encryptPayload(keys);
    setStorageItem(STORAGE_KEY, JSON.stringify(encrypted));
  } catch (err: any) {
    logger.error('[ApiKeyStorage] 保存金鑰失敗', err);
    throw err;
  }
}

/**
 * 自 LocalStorage 讀取並以真實 Web Crypto AES-256-GCM 解密金鑰池陣列
 */
export async function loadEncryptedKeyPool(): Promise<ApiKeyItem[]> {
  try {
    const raw = getStorageItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!isEncryptedPayload(parsed)) {
      logger.warn('[ApiKeyStorage] 偵測到非標準 Web Crypto 密文格式，已忽略舊版混淆資料');
      return [];
    }
    const decrypted = await decryptPayload<ApiKeyItem[]>(parsed);
    return Array.isArray(decrypted) ? decrypted : [];
  } catch (err: any) {
    logger.error('[ApiKeyStorage] 讀取金鑰失敗', err);
    return [];
  }
}

/**
 * 一次性自動遷移舊版明文 STOCK_TRACKER_API_KEYS_V1 至 Web Crypto 加密池並抹除明文鍵 (Spec 0251 T03)
 */
export async function migrateLegacyPlaintextApiKeys(): Promise<{ migratedCount: number }> {
  try {
    const rawLegacy = getStorageItem(LEGACY_PLAINTEXT_KEY);
    if (!rawLegacy) return { migratedCount: 0 };

    const parsed = JSON.parse(rawLegacy);
    if (!parsed || typeof parsed !== 'object') {
      removeStorageItem(LEGACY_PLAINTEXT_KEY);
      return { migratedCount: 0 };
    }

    const mapping: Array<[string | undefined, ProviderType]> = [
      [parsed.finmindToken, 'finmind'],
      [parsed.fmpApiKey, 'fmp'],
      [parsed.alphaVantageKey, 'alphavantage'],
      [parsed.tiingoToken, 'tiingo'],
      [parsed.fredApiKey, 'fred'],
      [parsed.finnhubApiKey, 'finnhub'],
      [parsed.polygonApiKey, 'polygon'],
    ];

    const existing = await loadEncryptedKeyPool();
    const existingKeys = new Set(existing.map((k) => `${k.provider}:${k.key}`));
    let migratedCount = 0;

    for (const [val, provider] of mapping) {
      const clean = typeof val === 'string' ? val.trim() : '';
      if (clean && !existingKeys.has(`${provider}:${clean}`)) {
        existing.push(createDefaultApiKeyItem(provider, clean, { alias: 'Migrated' }));
        existingKeys.add(`${provider}:${clean}`);
        migratedCount++;
      }
    }

    if (migratedCount > 0) {
      await saveEncryptedKeyPool(existing);
    }
    removeStorageItem(LEGACY_PLAINTEXT_KEY);
    return { migratedCount };
  } catch (err: any) {
    logger.warn('[ApiKeyStorage] 遷移舊版明文金鑰失敗:', err);
    return { migratedCount: 0 };
  }
}

/**
 * 清除本地保存之所有金鑰
 */
export function clearKeyPoolStorage(): void {
  removeStorageItem(STORAGE_KEY);
}
