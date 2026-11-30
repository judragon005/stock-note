/**
 * vault-db-core.cjs
 * 物理隔離加密金鑰庫核心 (Isolated Key Vault — Spec 0251 T01)
 *
 * 設計不變量：
 * 1. 物理隔離於公開市場湖倉 (market_history.db) 之外，絕不被每週 VACUUM INTO 備份夾帶
 * 2. 採用 Node.js 原生 node:sqlite + node:crypto AES-256-GCM (隨機 12B IV + 16B AuthTag)
 * 3. Master Key 優先取 VAULT_MASTER_KEY 環境變數，未設定時於隔離目錄自動生成 0600 隨機密鑰檔
 * 4. 對外摘要介面僅回傳末 4 碼遮罩 (maskedPreview)，絕不洩漏明文金鑰
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const PROJECT_ROOT = path.resolve(__dirname, '../..');
const DEFAULT_VAULT_DIR = path.join(PROJECT_ROOT, '.scratch', 'vault');
const MASTER_KEY_FILENAME = '.vault-master.key';
const CIPHER_PREFIX = 'v1';

function safeChmod600(filePath) {
  try {
    fs.chmodSync(filePath, 0o600);
  } catch {
    // Windows 檔案系統不支援 POSIX 0600，靜默略過
  }
}

function getVaultDir(customDir) {
  if (customDir && typeof customDir === 'string' && customDir.trim()) {
    return path.resolve(customDir.trim());
  }
  if (process.env.VAULT_DIR && process.env.VAULT_DIR.trim()) {
    return path.resolve(process.env.VAULT_DIR.trim());
  }
  return DEFAULT_VAULT_DIR;
}

function getVaultDbPath(customDbPath, customDir) {
  if (customDbPath && typeof customDbPath === 'string' && customDbPath.trim()) {
    return path.resolve(customDbPath.trim());
  }
  if (process.env.VAULT_DB_PATH && process.env.VAULT_DB_PATH.trim()) {
    return path.resolve(process.env.VAULT_DB_PATH.trim());
  }
  return path.join(getVaultDir(customDir), 'vault.db');
}

function normalizeMasterKeyBuffer(rawKey) {
  const trimmed = String(rawKey || '').trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  return crypto.createHash('sha256').update(trimmed, 'utf8').digest();
}

function resolveMasterKey(vaultDir, explicitMasterKey) {
  if (explicitMasterKey && typeof explicitMasterKey === 'string' && explicitMasterKey.trim()) {
    return normalizeMasterKeyBuffer(explicitMasterKey);
  }
  if (process.env.VAULT_MASTER_KEY && process.env.VAULT_MASTER_KEY.trim()) {
    return normalizeMasterKeyBuffer(process.env.VAULT_MASTER_KEY);
  }

  fs.mkdirSync(vaultDir, { recursive: true });
  const keyFilePath = path.join(vaultDir, MASTER_KEY_FILENAME);
  if (fs.existsSync(keyFilePath)) {
    const stored = fs.readFileSync(keyFilePath, 'utf8').trim();
    if (stored) {
      return normalizeMasterKeyBuffer(stored);
    }
  }

  const generatedHex = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(keyFilePath, generatedHex, { encoding: 'utf8', mode: 0o600 });
  safeChmod600(keyFilePath);
  return Buffer.from(generatedHex, 'hex');
}

function encryptSecret(plaintext, keyBuf) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyBuf, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${CIPHER_PREFIX}:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptSecret(encoded, keyBuf) {
  const parts = String(encoded || '').split(':');
  if (parts.length !== 4 || parts[0] !== CIPHER_PREFIX) {
    throw new Error('VAULT_CIPHERTEXT_FORMAT_INVALID');
  }
  const iv = Buffer.from(parts[1], 'hex');
  const authTag = Buffer.from(parts[2], 'hex');
  const ciphertext = Buffer.from(parts[3], 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', keyBuf, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

function maskSecret(secret) {
  const clean = String(secret || '').trim();
  if (clean.length >= 4) {
    return `••••${clean.slice(-4)}`;
  }
  return '••••';
}

function createVaultStore({ vaultDir, dbPath, masterKey } = {}) {
  const resolvedDbPath = getVaultDbPath(dbPath, vaultDir);
  const resolvedVaultDir = path.dirname(resolvedDbPath);
  fs.mkdirSync(resolvedVaultDir, { recursive: true });

  const keyBuf = resolveMasterKey(resolvedVaultDir, masterKey);
  const db = new DatabaseSync(resolvedDbPath);
  safeChmod600(resolvedDbPath);

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    CREATE TABLE IF NOT EXISTS api_keys (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      encrypted_secret TEXT NOT NULL,
      masked_preview TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      cooldown_until INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_vault_provider_enabled
      ON api_keys (provider, enabled, status);
  `);

  const stmtInsertOrUpdate = db.prepare(`
    INSERT INTO api_keys (
      id, provider, label, encrypted_secret, masked_preview,
      enabled, status, cooldown_until, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      provider = excluded.provider,
      label = excluded.label,
      encrypted_secret = excluded.encrypted_secret,
      masked_preview = excluded.masked_preview,
      enabled = excluded.enabled,
      status = excluded.status,
      cooldown_until = excluded.cooldown_until,
      updated_at = excluded.updated_at
  `);

  const stmtListAll = db.prepare(`
    SELECT id, provider, label, masked_preview, enabled, status, cooldown_until, updated_at
    FROM api_keys
    ORDER BY provider ASC, created_at ASC
  `);

  const stmtListByProvider = db.prepare(`
    SELECT id, provider, label, masked_preview, enabled, status, cooldown_until, updated_at
    FROM api_keys
    WHERE provider = ?
    ORDER BY created_at ASC
  `);

  const stmtGetById = db.prepare(`
    SELECT id, provider, label, encrypted_secret, masked_preview, enabled, status, cooldown_until, updated_at
    FROM api_keys
    WHERE id = ?
  `);

  const stmtGetActiveByProvider = db.prepare(`
    SELECT id, provider, label, encrypted_secret, masked_preview, enabled, status, cooldown_until
    FROM api_keys
    WHERE provider = ? AND enabled = 1 AND status != 'INVALID'
    ORDER BY cooldown_until ASC, updated_at ASC
  `);

  const stmtUpdateStatus = db.prepare(`
    UPDATE api_keys
    SET status = ?, cooldown_until = ?, updated_at = ?
    WHERE id = ?
  `);

  const stmtToggleEnabled = db.prepare(`
    UPDATE api_keys
    SET enabled = ?, updated_at = ?
    WHERE id = ?
  `);

  const stmtDelete = db.prepare(`DELETE FROM api_keys WHERE id = ?`);

  function toSummary(row) {
    const rawCooldown = Number(row.cooldown_until || 0);
    return {
      id: row.id,
      provider: row.provider,
      label: row.label,
      maskedPreview: row.masked_preview,
      enabled: Boolean(row.enabled),
      status: row.status,
      cooldownUntil: rawCooldown > 0 ? rawCooldown : null,
      updatedAt: row.updated_at,
    };
  }

  function upsertKey({ id, provider, label = '', secret, enabled = true } = {}) {
    const cleanProvider = String(provider || '').trim().toLowerCase();
    if (!cleanProvider) {
      throw new Error('VAULT_INVALID_PROVIDER');
    }
    const cleanSecret = String(secret || '').trim();
    if (!cleanSecret) {
      throw new Error('VAULT_EMPTY_SECRET');
    }
    const keyId = id && String(id).trim() ? String(id).trim() : crypto.randomUUID();
    const now = new Date().toISOString();
    const encrypted = encryptSecret(cleanSecret, keyBuf);
    const preview = maskSecret(cleanSecret);

    stmtInsertOrUpdate.run(
      keyId,
      cleanProvider,
      String(label || '').trim(),
      encrypted,
      preview,
      enabled ? 1 : 0,
      'ACTIVE',
      0,
      now,
      now
    );
    safeChmod600(resolvedDbPath);

    return {
      id: keyId,
      provider: cleanProvider,
      label: String(label || '').trim(),
      maskedPreview: preview,
      enabled: Boolean(enabled),
      status: 'ACTIVE',
      cooldownUntil: null,
      updatedAt: now,
    };
  }

  function listKeySummaries(provider) {
    const rows = provider
      ? stmtListByProvider.all(String(provider).trim().toLowerCase())
      : stmtListAll.all();
    return rows.map(toSummary);
  }

  function getDecryptedKey(id) {
    const row = stmtGetById.get(String(id || ''));
    if (!row) return null;
    return decryptSecret(row.encrypted_secret, keyBuf);
  }

  function getKeyRecordWithSecret(id) {
    const row = stmtGetById.get(String(id || ''));
    if (!row) return null;
    return {
      ...toSummary(row),
      secret: decryptSecret(row.encrypted_secret, keyBuf),
    };
  }

  function listActiveDecryptedKeys(provider, nowMs = Date.now()) {
    const cleanProvider = String(provider || '').trim().toLowerCase();
    const rows = stmtGetActiveByProvider.all(cleanProvider);
    const ready = [];
    for (const row of rows) {
      if (row.status === 'COOLDOWN' && Number(row.cooldown_until) > nowMs) {
        continue;
      }
      try {
        ready.push({
          id: row.id,
          provider: row.provider,
          label: row.label,
          maskedPreview: row.masked_preview,
          secret: decryptSecret(row.encrypted_secret, keyBuf),
        });
      } catch {
        // 無法解密的損毀列略過，不影響其他有效金鑰
      }
    }
    return ready;
  }

  function updateKeyStatus(id, status, cooldownUntil = 0) {
    const valid = new Set(['ACTIVE', 'COOLDOWN', 'INVALID']);
    const normalized = valid.has(status) ? status : 'ACTIVE';
    const res = stmtUpdateStatus.run(normalized, Number(cooldownUntil) || 0, new Date().toISOString(), String(id));
    return Number(res.changes || 0) > 0;
  }

  function setKeyEnabled(id, enabled) {
    const res = stmtToggleEnabled.run(enabled ? 1 : 0, new Date().toISOString(), String(id));
    return Number(res.changes || 0) > 0;
  }

  function deleteKey(id) {
    const res = stmtDelete.run(String(id || ''));
    return Number(res.changes || 0) > 0;
  }

  function close() {
    try {
      db.close();
    } catch {
      // ignore
    }
  }

  return {
    dbPath: resolvedDbPath,
    vaultDir: resolvedVaultDir,
    upsertKey,
    listKeySummaries,
    getDecryptedKey,
    getKeyRecordWithSecret,
    listActiveDecryptedKeys,
    updateKeyStatus,
    setKeyEnabled,
    deleteKey,
    close,
  };
}

let sharedVaultInstance = null;
let sharedVaultPath = null;

function getSharedVaultStore(options = {}) {
  const targetPath = getVaultDbPath(options.dbPath, options.vaultDir);
  if (sharedVaultInstance && sharedVaultPath === targetPath && !options.masterKey) {
    return sharedVaultInstance;
  }
  const instance = createVaultStore(options);
  if (!options.masterKey) {
    sharedVaultInstance = instance;
    sharedVaultPath = targetPath;
  }
  return instance;
}

function getProviderSecretWithEnvFallback(provider, envKeyName, options = {}) {
  try {
    const store = getSharedVaultStore(options);
    const active = store.listActiveDecryptedKeys(provider);
    if (active.length > 0 && active[0].secret) {
      return active[0].secret;
    }
  } catch {
    // 降級至環境變數
  }
  if (envKeyName && process.env[envKeyName]) {
    return String(process.env[envKeyName]).trim();
  }
  return '';
}

module.exports = {
  getVaultDir,
  getVaultDbPath,
  resolveMasterKey,
  encryptSecret,
  decryptSecret,
  maskSecret,
  createVaultStore,
  getSharedVaultStore,
  getProviderSecretWithEnvFallback,
};
