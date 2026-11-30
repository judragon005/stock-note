import { describe, it, expect, beforeEach } from 'vitest';
import {
  maskApiKey,
  saveEncryptedKeyPool,
  loadEncryptedKeyPool,
  clearKeyPoolStorage,
  getRawStorageValue,
  migrateLegacyPlaintextApiKeys,
} from './apiKeyStorage';
import { createDefaultApiKeyItem } from './apiKeyPoolTypes';

describe('Ticket 04: Key Pool Local Storage Encryption Store', () => {
  beforeEach(() => {
    clearKeyPoolStorage();
  });

  it('1. maskApiKey 應正確遮蔽金鑰敏感資訊且不對已含 • 遮罩前綴之字串進行二次遮罩 (Spec 0252 T05)', () => {
    expect(maskApiKey('fm_live_abcdef123456')).toBe('fm_live_****3456');
    expect(maskApiKey('sk-1234567890')).toBe('sk-1****7890');
    expect(maskApiKey('short')).toBe('s***t');
    expect(maskApiKey('')).toBe('****');

    // 二次遮罩防呆：NAS Vault 遮罩摘要已含 • 時必須原樣呈現，絕不產生 •***4 亂碼
    expect(maskApiKey('••••1234')).toBe('••••1234');
    expect(maskApiKey('•••4567')).toBe('•••4567');
    expect(maskApiKey('fm_••••9012')).toBe('fm_••••9012');
    expect(maskApiKey('••••')).toBe('••••');
  });

  it('2. saveEncryptedKeyPool 與 loadEncryptedKeyPool 應可完整加解密往返存取', async () => {
    const item1 = createDefaultApiKeyItem('finmind', 'fm_secret_key_1', { alias: '主帳號' });
    const item2 = createDefaultApiKeyItem('fred', 'fred_secret_token_2', { alias: '備用' });

    await saveEncryptedKeyPool([item1, item2]);

    // 驗證底層儲存的內容絕非明文
    const rawStored = getRawStorageValue();
    expect(rawStored).toBeTruthy();
    expect(rawStored?.includes('fm_secret_key_1')).toBe(false);
    expect(rawStored?.includes('fred_secret_token_2')).toBe(false);

    // 讀回並解密
    const restored = await loadEncryptedKeyPool();
    expect(restored.length).toBe(2);
    expect(restored[0].key).toBe('fm_secret_key_1');
    expect(restored[0].alias).toBe('主帳號');
    expect(restored[1].key).toBe('fred_secret_token_2');
    expect(restored[1].alias).toBe('備用');
  });

  it('3. clearKeyPoolStorage 應徹底抹除本地儲存', async () => {
    const item = createDefaultApiKeyItem('finnhub', 'token_xyz');
    await saveEncryptedKeyPool([item]);
    expect(getRawStorageValue()).toBeTruthy();

    clearKeyPoolStorage();
    expect(getRawStorageValue()).toBeNull();
    const loaded = await loadEncryptedKeyPool();
    expect(loaded).toEqual([]);
  });

  it('4. 底層應採用真實 Web Crypto AES-GCM 256-bit 結構而非固定鹽值 XOR (Spec 0251 T03)', async () => {
    const item = createDefaultApiKeyItem('fmp', 'fmp_real_secret_9999');
    await saveEncryptedKeyPool([item]);
    const raw = getRawStorageValue();
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw!);
    expect(parsed.version).toBe(1);
    expect(parsed.algorithm).toBe('AES-GCM');
    expect(typeof parsed.iv).toBe('string');
    expect(typeof parsed.salt).toBe('string');
    expect(typeof parsed.ciphertext).toBe('string');
  });

  it('5. migrateLegacyPlaintextApiKeys 應自動遷移舊版明文 STOCK_TRACKER_API_KEYS_V1 並清除明文鍵 (Spec 0251 T03)', async () => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        'STOCK_TRACKER_API_KEYS_V1',
        JSON.stringify({ finmindToken: 'legacy_fm_token_777', fmpApiKey: 'legacy_fmp_key_888' })
      );
      const res = await migrateLegacyPlaintextApiKeys();
      expect(res.migratedCount).toBe(2);
      expect(localStorage.getItem('STOCK_TRACKER_API_KEYS_V1')).toBeNull();
      const restored = await loadEncryptedKeyPool();
      expect(restored.some((k) => k.provider === 'finmind' && k.key === 'legacy_fm_token_777')).toBe(true);
      expect(restored.some((k) => k.provider === 'fmp' && k.key === 'legacy_fmp_key_888')).toBe(true);
    }
  });
});
