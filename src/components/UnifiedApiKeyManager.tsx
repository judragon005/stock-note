import React, { useState, useEffect, useMemo } from 'react';
import {
  ACTIVE_PROVIDERS,
  ApiKeyItem,
  ProviderType,
  KeyHealthStatus,
  createDefaultApiKeyItem,
  computeKeyHealthStatus,
} from '../engine/apiKeyPoolTypes';
import {
  loadEncryptedKeyPool,
  saveEncryptedKeyPool,
  maskApiKey,
} from '../engine/apiKeyStorage';
import {
  probeApiKey,
  getProbeCooldownRemaining,
  KeyProbeResult,
} from '../engine/apiKeyHealthProbe';
import {
  fetchVaultKeySummaries,
  upsertVaultKey,
  toggleVaultKeyEnabled,
  deleteVaultKey,
  unlockNasSession,
  VaultKeySummary,
} from '../engine/financialProxyClient';
import { PassphraseModal } from './common/PassphraseModal';
import { ConfirmActionModal } from './settings/ConfirmActionModal';
import { ApiKeysConfig } from '../types/stock';
import {
  KeyRound,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { ApiKeyProviderCard, ProviderMetaInfo } from './ApiKeyProviderCard';

export interface UnifiedApiKeyManagerProps {
  initialApiKeys?: ApiKeysConfig;
  onApiKeysChange?: (keys: ApiKeysConfig) => void;
  /** 僅供測試或 SSR 注入初始 NAS Vault 摘要使用 */
  initialNasVaultKeys?: VaultKeySummary[] | null;
}

export interface ProviderMeta extends ProviderMetaInfo {
  keyName: keyof ApiKeysConfig | null;
}

export const PROVIDER_CONFIGS: Record<ProviderType, ProviderMeta> = {
  finmind: {
    id: 'finmind',
    label: 'FinMind',
    tag: '台股籌碼 / 財報 / 除權息',
    desc: '台股 10 年歷史除權息與三大法人籌碼，免費帳號 300 次/小時，可註冊多組輪替。',
    defaultQuota: 300,
    docUrl: 'https://finmind.github.io/',
    keyName: 'finmindToken',
  },
  finnhub: {
    id: 'finnhub',
    label: 'Finnhub',
    tag: '美股即時行情 / 事件',
    desc: '美股即時報價與市場新聞事件。',
    defaultQuota: 1000,
    docUrl: 'https://finnhub.io/',
    keyName: null,
  },
  fmp: {
    id: 'fmp',
    label: 'FMP (Financial Modeling Prep)',
    tag: '美股官方財報 / 股利 / 分割',
    desc: '全市場美股歷史股利、分割與季度三表財報數據（已升級 /stable/ 端點）。',
    defaultQuota: 250,
    docUrl: 'https://site.financialmodelingprep.com/',
    keyName: 'fmpApiKey',
  },
  fred: {
    id: 'fred',
    label: 'FRED (聯準會總經)',
    tag: '聯準會官方利率 / 總經',
    desc: '聖路易斯聯邦儲備銀行官方經濟數據、10年期美債利率與通膨指標。',
    defaultQuota: 2000,
    docUrl: 'https://fred.stlouisfed.org/docs/api/api_key.html',
    keyName: null,
  },
  coingecko: {
    id: 'coingecko',
    label: 'CoinGecko',
    tag: '加密貨幣 / 穩定幣',
    desc: '全球主流加密資產即時價格與市場行情。',
    defaultQuota: 500,
    docUrl: 'https://www.coingecko.com/en/api',
    keyName: null,
  },
  sec: {
    id: 'sec',
    label: 'SEC EDGAR',
    tag: '美股官方 10-K/10-Q 財報',
    desc: '美國證券交易委員會官方開放端點，系統自帶合規 User-Agent，永久免費無需 Key。',
    defaultQuota: -1,
    keyName: null,
  },
  polygon: {
    id: 'polygon',
    label: 'Polygon.io',
    tag: '美股盤後備援',
    desc: '美股歷史日 K 與即時報價備援端點。',
    defaultQuota: 200,
    docUrl: 'https://polygon.io/',
    keyName: null,
  },
  alphavantage: {
    id: 'alphavantage',
    label: 'Alpha Vantage',
    tag: '外匯 / 貨幣對備援',
    desc: '全球外匯即時牌告匯率與總經技術指標備援端點。',
    defaultQuota: 25,
    docUrl: 'https://www.alphavantage.co/support/#api-key',
    keyName: 'alphaVantageKey',
  },
  tiingo: {
    id: 'tiingo',
    label: 'Tiingo',
    tag: '美股高品質報價 / 拆股除息',
    desc: '提供高精準度美股還原價、拆股除息因子與歷史日 K 數據，每日 500 次免費額度。',
    defaultQuota: 500,
    docUrl: 'https://www.tiingo.com/account/api/token',
    keyName: 'tiingoToken',
  },
};

/**
 * 設定中心活躍供應商清單（嚴格收斂為 5 個真實活躍供應商，剔除 4 個幽靈供應商 — Spec 0252 T06）
 */
export const DISPLAYED_PROVIDERS: ProviderType[] = [...ACTIVE_PROVIDERS];

export type ProviderStatusTone = 'ok' | 'warn' | 'danger' | 'idle';

/**
 * 計算指定供應商的金鑰數量（NAS 模式讀 Vault 摘要，離線模式讀本地 WebCrypto 池）
 */
export function computeProviderKeyCount(
  provider: ProviderType,
  isNasMode: boolean,
  nasVaultKeys: VaultKeySummary[] | null,
  localKeys: ApiKeyItem[]
): number {
  if (isNasMode && nasVaultKeys !== null) {
    return nasVaultKeys.filter((vk) => vk.provider === provider).length;
  }
  return localKeys.filter((k) => k.provider === provider).length;
}

/**
 * 計算供應商頁籤即時狀態圓點色調 (.cockpit-dot--ok / --warn / --danger / --idle)
 */
export function computeProviderStatusTone(
  provider: ProviderType,
  isNasMode: boolean,
  nasVaultKeys: VaultKeySummary[] | null,
  localKeys: ApiKeyItem[],
  probeResults: Record<string, { status: KeyHealthStatus; message: string }> = {},
  now: number = Date.now()
): ProviderStatusTone {
  if (provider === 'sec') {
    const secProbe = probeResults['sec'];
    if (!secProbe || secProbe.status === 'HEALTHY') return 'ok';
    if (secProbe.status === 'COOLING_DOWN') return 'warn';
    return 'danger';
  }

  if (isNasMode && nasVaultKeys !== null) {
    const enabledKeys = nasVaultKeys.filter((vk) => vk.provider === provider && vk.enabled !== false);
    if (enabledKeys.length === 0) return 'idle';
    let hasHealthy = false;
    let hasWarn = false;
    let hasDanger = false;
    for (const vk of enabledKeys) {
      const probeStatus = probeResults[vk.id]?.status;
      const isCooling = typeof vk.cooldownUntil === 'number' && vk.cooldownUntil > now;
      if (probeStatus === 'INVALID' || vk.status === 'INVALID') {
        hasDanger = true;
      } else if (
        probeStatus === 'COOLING_DOWN' ||
        probeStatus === 'RATE_LIMITED' ||
        probeStatus === 'QUOTA_EXHAUSTED' ||
        vk.status === 'COOLDOWN' ||
        isCooling
      ) {
        hasWarn = true;
      } else {
        hasHealthy = true;
      }
    }
    if (hasDanger && !hasHealthy && !hasWarn) return 'danger';
    if (hasDanger || hasWarn) return 'warn';
    return 'ok';
  }

  const enabledLocal = localKeys.filter((k) => k.provider === provider && k.enabled !== false);
  if (enabledLocal.length === 0) return 'idle';
  let hasHealthy = false;
  let hasWarn = false;
  let hasDanger = false;
  for (const item of enabledLocal) {
    const st = probeResults[item.id]?.status || computeKeyHealthStatus(item, now);
    if (st === 'INVALID') {
      hasDanger = true;
    } else if (st === 'COOLING_DOWN' || st === 'RATE_LIMITED' || st === 'QUOTA_EXHAUSTED') {
      hasWarn = true;
    } else {
      hasHealthy = true;
    }
  }
  if (hasDanger && !hasHealthy && !hasWarn) return 'danger';
  if (hasDanger || hasWarn) return 'warn';
  return 'ok';
}

/**
 * 計算各金鑰剩餘冷卻秒數（NAS 模式讀 Vault 摘要 cooldownUntil，離線模式讀本地池）
 */
export function computeKeyCooldownSecondsMap(
  isNasMode: boolean,
  nasVaultKeys: VaultKeySummary[] | null,
  localKeys: ApiKeyItem[],
  now: number = Date.now()
): Record<string, number> {
  const updatedCooldowns: Record<string, number> = {};

  const secRem = getProbeCooldownRemaining('sec', 'public', now);
  if (secRem > 0) {
    updatedCooldowns['sec'] = secRem;
  }

  if (isNasMode && nasVaultKeys !== null) {
    for (const vk of nasVaultKeys) {
      const vaultRem =
        typeof vk.cooldownUntil === 'number' && vk.cooldownUntil > now
          ? Math.ceil((vk.cooldownUntil - now) / 1000)
          : 0;
      const probeRem = getProbeCooldownRemaining(vk.provider as ProviderType, vk.maskedPreview, now);
      const maxRem = Math.max(vaultRem, probeRem);
      if (maxRem > 0) {
        updatedCooldowns[vk.id] = maxRem;
      }
    }
    return updatedCooldowns;
  }

  for (const k of localKeys) {
    const itemRem = k.cooldownUntil > now ? Math.ceil((k.cooldownUntil - now) / 1000) : 0;
    const probeRem = getProbeCooldownRemaining(k.provider, k.key, now);
    const maxRem = Math.max(itemRem, probeRem);
    if (maxRem > 0) {
      updatedCooldowns[k.id] = maxRem;
    }
  }
  return updatedCooldowns;
}

export interface AddKeyFlowParams {
  isNasMode: boolean;
  provider: ProviderType;
  secret: string;
  alias?: string;
  quota: number;
  localKeys: ApiKeyItem[];
  nasVaultKeys?: VaultKeySummary[] | null;
  deps?: {
    upsertVaultKey?: typeof upsertVaultKey;
    fetchVaultKeySummaries?: typeof fetchVaultKeySummaries;
    saveEncryptedKeyPool?: typeof saveEncryptedKeyPool;
  };
}

export interface KeyFlowResult {
  ok: boolean;
  error?: string;
  toast?: string;
  nextNasVaultKeys?: VaultKeySummary[];
  nextLocalKeys?: ApiKeyItem[];
}

/**
 * 單腦新增金鑰流程：內建重複防呆與遮罩誤貼阻擋；NAS 模式 100% 走 /api/vault/keys，失敗絕不靜默落盤本地池
 */
export async function executeAddKeyFlow(params: AddKeyFlowParams): Promise<KeyFlowResult> {
  const { isNasMode, provider, secret, alias, quota, localKeys, nasVaultKeys, deps } = params;
  const trimmed = secret.trim();
  if (!trimmed) {
    return { ok: false, error: '金鑰內容不得為空' };
  }
  if (trimmed.includes('•')) {
    return { ok: false, error: '請輸入完整明文金鑰，切勿貼上遮罩摘要' };
  }

  const upsertFn = deps?.upsertVaultKey ?? upsertVaultKey;
  const fetchSummariesFn = deps?.fetchVaultKeySummaries ?? fetchVaultKeySummaries;
  const saveLocalFn = deps?.saveEncryptedKeyPool ?? saveEncryptedKeyPool;

  if (isNasMode) {
    const trimmedAlias = alias?.trim();
    if (nasVaultKeys && trimmedAlias) {
      const last4 = trimmed.slice(-4);
      const isDuplicateNas = nasVaultKeys.some(
        (vk) =>
          vk.provider === provider &&
          vk.label === trimmedAlias &&
          vk.maskedPreview.endsWith(last4)
      );
      if (isDuplicateNas) {
        return { ok: false, error: 'NAS 金鑰庫已存在相同別名與尾碼之重複金鑰' };
      }
    }

    try {
      const saved = await upsertFn({
        provider,
        label: trimmedAlias || 'NAS Vault',
        secret: trimmed,
      });
      if (!saved) {
        return {
          ok: false,
          error: '寫入 NAS 隔離金鑰庫失敗，操作已中止（未寫入瀏覽器本地儲存）',
        };
      }
      const refreshed = await fetchSummariesFn();
      return {
        ok: true,
        toast: `已加密存入 NAS 隔離金鑰庫 (${saved.maskedPreview})`,
        nextNasVaultKeys: refreshed ?? undefined,
      };
    } catch (err: any) {
      return {
        ok: false,
        error: `寫入 NAS 隔離金鑰庫發生異常：${err?.message || '請確認連線狀態與存取權杖'}`,
      };
    }
  }

  if (localKeys.some((k) => k.provider === provider && k.key.trim() === trimmed)) {
    return { ok: false, error: '此金鑰已存在於本機金鑰池中，請勿重複新增' };
  }

  const newItem = createDefaultApiKeyItem(provider, trimmed, {
    alias: alias?.trim() || undefined,
    dailyQuotaLimit: quota,
    enabled: true,
  });
  const updated = [...localKeys, newItem];
  await saveLocalFn(updated);
  return {
    ok: true,
    toast: `已新增 ${PROVIDER_CONFIGS[provider].label} 金鑰至本機加密輪替池`,
    nextLocalKeys: updated,
  };
}

export interface ToggleKeyEnabledFlowParams {
  isNasMode: boolean;
  item: ApiKeyItem;
  localKeys: ApiKeyItem[];
  deps?: {
    toggleVaultKeyEnabled?: typeof toggleVaultKeyEnabled;
    fetchVaultKeySummaries?: typeof fetchVaultKeySummaries;
    saveEncryptedKeyPool?: typeof saveEncryptedKeyPool;
  };
}

/**
 * 單腦啟用／停用切換流程：NAS 模式呼叫 PATCH /api/vault/keys/:id，失敗不落盤本地池
 */
export async function executeToggleKeyEnabledFlow(params: ToggleKeyEnabledFlowParams): Promise<KeyFlowResult> {
  const { isNasMode, item, localKeys, deps } = params;
  const nextEnabled = item.enabled === false;
  const toggleFn = deps?.toggleVaultKeyEnabled ?? toggleVaultKeyEnabled;
  const fetchSummariesFn = deps?.fetchVaultKeySummaries ?? fetchVaultKeySummaries;
  const saveLocalFn = deps?.saveEncryptedKeyPool ?? saveEncryptedKeyPool;

  if (isNasMode) {
    const res = await toggleFn(item.id, nextEnabled);
    if (!res.ok) {
      return {
        ok: false,
        error: `切換金鑰狀態失敗：${res.error || '請確認 NAS 存取權杖與伺服器狀態'}`,
      };
    }
    const refreshed = await fetchSummariesFn();
    return {
      ok: true,
      toast: nextEnabled ? '已啟用 NAS 金鑰' : '已停用 NAS 金鑰',
      nextNasVaultKeys: refreshed ?? undefined,
    };
  }

  const updated = localKeys.map((k) => (k.id === item.id ? { ...k, enabled: nextEnabled } : k));
  await saveLocalFn(updated);
  return {
    ok: true,
    toast: nextEnabled ? '已啟用本機金鑰' : '已停用本機金鑰',
    nextLocalKeys: updated,
  };
}

export interface DeleteKeyFlowParams {
  isNasMode: boolean;
  id: string;
  localKeys: ApiKeyItem[];
  deps?: {
    deleteVaultKey?: typeof deleteVaultKey;
    fetchVaultKeySummaries?: typeof fetchVaultKeySummaries;
    saveEncryptedKeyPool?: typeof saveEncryptedKeyPool;
  };
}

/**
 * 單腦刪除金鑰流程：NAS 模式呼叫 DELETE /api/vault/keys/:id，失敗不覆寫本地池
 */
export async function executeDeleteKeyFlow(params: DeleteKeyFlowParams): Promise<KeyFlowResult> {
  const { isNasMode, id, localKeys, deps } = params;
  const deleteFn = deps?.deleteVaultKey ?? deleteVaultKey;
  const fetchSummariesFn = deps?.fetchVaultKeySummaries ?? fetchVaultKeySummaries;
  const saveLocalFn = deps?.saveEncryptedKeyPool ?? saveEncryptedKeyPool;

  if (isNasMode) {
    const ok = await deleteFn(id);
    if (!ok) {
      return {
        ok: false,
        error: '移除 NAS 金鑰失敗，操作已中止（未變更本機儲存）',
      };
    }
    const refreshed = await fetchSummariesFn();
    return {
      ok: true,
      toast: '已自 NAS 隔離金鑰庫移除金鑰',
      nextNasVaultKeys: refreshed ?? undefined,
    };
  }

  const updated = localKeys.filter((k) => k.id !== id);
  await saveLocalFn(updated);
  return {
    ok: true,
    toast: '已安全移除本機金鑰',
    nextLocalKeys: updated,
  };
}

export interface ProbeKeyFlowParams {
  isNasMode: boolean;
  item: ApiKeyItem;
  deps?: {
    probeApiKey?: typeof probeApiKey;
    fetchVaultKeySummaries?: typeof fetchVaultKeySummaries;
    fetcher?: typeof fetch;
  };
}

/**
 * 單腦測活流程：NAS 模式強制走 vaultKeyId (/api/vault/probe)，測活完成後自動刷新 Vault 摘要
 */
export async function executeProbeKeyFlow(
  params: ProbeKeyFlowParams
): Promise<{ result: KeyProbeResult; nextNasVaultKeys?: VaultKeySummary[] }> {
  const { isNasMode, item, deps } = params;
  const probeFn = deps?.probeApiKey ?? probeApiKey;
  const fetchSummariesFn = deps?.fetchVaultKeySummaries ?? fetchVaultKeySummaries;
  const fetcherFn = deps?.fetcher ?? fetch;

  const result = await probeFn(item.provider, item.key, fetcherFn, {
    enforceCooldown: true,
    vaultKeyId: isNasMode ? item.id : undefined,
  });

  if (isNasMode) {
    const refreshed = await fetchSummariesFn();
    return {
      result,
      nextNasVaultKeys: refreshed ?? undefined,
    };
  }

  return { result };
}

export const UnifiedApiKeyManager: React.FC<UnifiedApiKeyManagerProps> = ({
  initialNasVaultKeys = null,
}) => {
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<ProviderType>('finmind');

  const [newKeyInput, setNewKeyInput] = useState('');
  const [newAliasInput, setNewAliasInput] = useState('');
  const [customQuotaInput, setCustomQuotaInput] = useState('');

  const [isProbing, setIsProbing] = useState<Record<string, boolean>>({});
  const [probeResults, setProbeResults] = useState<Record<string, { status: KeyHealthStatus; message: string }>>({});
  const [cooldownSecs, setCooldownSecs] = useState<Record<string, number>>({});
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [nasVaultKeys, setNasVaultKeys] = useState<VaultKeySummary[] | null>(initialNasVaultKeys);
  const [nasAuthRequired, setNasAuthRequired] = useState<boolean>(false);
  const [isNasAuthLocked, setIsNasAuthLocked] = useState<boolean>(false);
  const [isNasAuthModalOpen, setIsNasAuthModalOpen] = useState<boolean>(false);
  const [nasAuthError, setNasAuthError] = useState<string | null>(null);

  const [pendingDeleteItem, setPendingDeleteItem] = useState<ApiKeyItem | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const isNasMode = nasVaultKeys !== null;

  const refreshNasVaultStatus = async () => {
    try {
      const hz = await fetch('/healthz', { credentials: 'same-origin' });
      if (hz.ok) {
        const hzJson = await hz.json();
        setNasAuthRequired(Boolean(hzJson?.authRequired));
      }
      const res = await fetch('/api/vault/keys', { credentials: 'same-origin' });
      if (res.status === 401) {
        setIsNasAuthLocked(true);
        setIsNasAuthModalOpen(true);
        return;
      }
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.keys)) {
          setNasVaultKeys(json.keys);
          setIsNasAuthLocked(false);
          setIsNasAuthModalOpen(false);
          return;
        }
      }
    } catch {
      // 純靜態離線環境，維持 local Web Crypto 模式
    }
    setNasVaultKeys(null);
  };

  useEffect(() => {
    loadEncryptedKeyPool().then((loaded) => {
      setKeys(loaded);
    });
    if (initialNasVaultKeys === null) {
      refreshNasVaultStatus();
    }
  }, []);

  useEffect(() => {
    const updateCooldowns = () => {
      setCooldownSecs(computeKeyCooldownSecondsMap(isNasMode, nasVaultKeys, keys, Date.now()));
    };
    updateCooldowns();
    const timer = setInterval(updateCooldowns, 1000);
    return () => clearInterval(timer);
  }, [isNasMode, nasVaultKeys, keys]);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const showError = (msg: string) => {
    setToastMsg(null);
    setErrorMsg(msg);
  };

  const filteredKeys = useMemo(() => {
    if (isNasMode && nasVaultKeys !== null) {
      return nasVaultKeys
        .filter((vk) => vk.provider === selectedProvider)
        .map<ApiKeyItem>((vk) => ({
          ...createDefaultApiKeyItem(vk.provider as ProviderType, vk.maskedPreview, {
            alias: vk.label || 'NAS Vault',
            dailyQuotaLimit: PROVIDER_CONFIGS[selectedProvider]?.defaultQuota ?? 300,
            enabled: vk.enabled,
            cooldownUntil: typeof vk.cooldownUntil === 'number' ? vk.cooldownUntil : 0,
          }),
          id: vk.id,
          isBlacklisted: vk.status === 'INVALID',
        }));
    }
    return keys.filter((k) => k.provider === selectedProvider);
  }, [isNasMode, keys, nasVaultKeys, selectedProvider]);

  const currentProviderMeta = PROVIDER_CONFIGS[selectedProvider];

  const handleAddKeyToPool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyInput.trim()) return;

    const quota = customQuotaInput.trim()
      ? parseInt(customQuotaInput, 10) || currentProviderMeta.defaultQuota
      : currentProviderMeta.defaultQuota;

    const flowRes = await executeAddKeyFlow({
      isNasMode,
      provider: selectedProvider,
      secret: newKeyInput,
      alias: newAliasInput,
      quota,
      localKeys: keys,
      nasVaultKeys,
    });

    if (!flowRes.ok) {
      showError(flowRes.error || '新增金鑰失敗');
      return;
    }

    if (flowRes.nextNasVaultKeys) setNasVaultKeys(flowRes.nextNasVaultKeys);
    if (flowRes.nextLocalKeys) setKeys(flowRes.nextLocalKeys);
    setNewKeyInput('');
    setNewAliasInput('');
    setCustomQuotaInput('');
    if (flowRes.toast) showToast(flowRes.toast);
  };

  const handleToggleEnabled = async (item: ApiKeyItem) => {
    const flowRes = await executeToggleKeyEnabledFlow({
      isNasMode,
      item,
      localKeys: keys,
    });

    if (!flowRes.ok) {
      showError(flowRes.error || '切換金鑰狀態失敗');
      return;
    }

    if (flowRes.nextNasVaultKeys) setNasVaultKeys(flowRes.nextNasVaultKeys);
    if (flowRes.nextLocalKeys) setKeys(flowRes.nextLocalKeys);
    if (flowRes.toast) showToast(flowRes.toast);
  };

  const handleRequestDeleteKey = (id: string) => {
    const target = filteredKeys.find((item) => item.id === id) || null;
    setPendingDeleteItem(target);
  };

  const handleConfirmDeleteKey = async () => {
    if (!pendingDeleteItem) return;
    setIsDeleting(true);
    try {
      const flowRes = await executeDeleteKeyFlow({
        isNasMode,
        id: pendingDeleteItem.id,
        localKeys: keys,
      });

      if (!flowRes.ok) {
        showError(flowRes.error || '移除金鑰失敗');
        return;
      }

      if (flowRes.nextNasVaultKeys) setNasVaultKeys(flowRes.nextNasVaultKeys);
      if (flowRes.nextLocalKeys) setKeys(flowRes.nextLocalKeys);
      if (flowRes.toast) showToast(flowRes.toast);
    } finally {
      setIsDeleting(false);
      setPendingDeleteItem(null);
    }
  };

  const handleProbeKey = async (item: ApiKeyItem) => {
    setIsProbing((prev) => ({ ...prev, [item.id]: true }));
    try {
      const { result, nextNasVaultKeys } = await executeProbeKeyFlow({
        isNasMode,
        item,
      });
      setProbeResults((prev) => ({
        ...prev,
        [item.id]: { status: result.status, message: result.message },
      }));
      if (nextNasVaultKeys) {
        setNasVaultKeys(nextNasVaultKeys);
      }
    } finally {
      setIsProbing((prev) => ({ ...prev, [item.id]: false }));
    }
  };

  const handleProbeSec = async () => {
    setIsProbing((prev) => ({ ...prev, sec: true }));
    try {
      const result = await probeApiKey('sec', 'public', fetch, { enforceCooldown: true });
      setProbeResults((prev) => ({
        ...prev,
        sec: { status: result.status, message: result.message },
      }));
    } finally {
      setIsProbing((prev) => ({ ...prev, sec: false }));
    }
  };

  return (
    <div
      id="unified-api-key-manager-section"
      data-testid="unified-api-key-manager"
      className="cockpit-card"
    >
      {/* 1. 頂部資訊列：標題、動態運行模式加密徽章與操作回饋 */}
      <div className="cockpit-card__header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h3 className="cockpit-card__title">
              <KeyRound size={18} color="#38bdf8" aria-hidden="true" />
              <span>外部金融 API 整合控制台</span>
            </h3>
            <span className="settings-status-pill settings-status-pill--ok">
              <ShieldCheck size={12} aria-hidden="true" />
              {isNasMode
                ? `NAS 隔離金鑰庫 (${nasAuthRequired ? '權杖保護' : '區網開放'})`
                : 'Web Crypto 256-bit 保護中'}
            </span>
            {isNasAuthLocked && (
              <button
                type="button"
                className="cockpit-btn"
                onClick={() => {
                  setNasAuthError(null);
                  setIsNasAuthModalOpen(true);
                }}
              >
                解鎖 NAS 存取權杖
              </button>
            )}
          </div>
          <p className="cockpit-card__subtitle">
            {isNasMode
              ? '統一管理多帳號金鑰輪替池與後端代測健康探針。所有金鑰皆由獨立隔離金鑰庫 vault.db 加密保護，瀏覽器僅接收遮罩摘要。'
              : '統一管理多帳號金鑰輪替池 (Round-Robin) 與單鍵健康探針。所有金鑰皆以 Web Crypto 加密儲存於本機瀏覽器，絕不外洩。'}
          </p>
        </div>

        {toastMsg && (
          <div data-testid="api-key-toast" className="cockpit-banner cockpit-banner--ok">
            <CheckCircle2 size={14} aria-hidden="true" />
            <span>{toastMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div data-testid="api-key-error" className="cockpit-banner cockpit-banner--danger">
            <AlertTriangle size={14} aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* 2. 供應商選擇頁籤（.cockpit-segmented 5 個活躍供應商 + 即時狀態圓點） */}
      <div className="cockpit-segmented" role="tablist" aria-label="外部資料供應商">
        {DISPLAYED_PROVIDERS.map((p) => {
          const config = PROVIDER_CONFIGS[p];
          const count = computeProviderKeyCount(p, isNasMode, nasVaultKeys, keys);
          const tone = computeProviderStatusTone(p, isNasMode, nasVaultKeys, keys, probeResults);
          const isSelected = selectedProvider === p;

          return (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-testid={`tab-provider-${p}`}
              className="cockpit-segmented__btn"
              onClick={() => setSelectedProvider(p)}
            >
              <span className={`cockpit-dot cockpit-dot--${tone}`} aria-hidden="true" />
              <span>{config.label}</span>
              {p !== 'sec' && (
                <span className="settings-rail__badge mono">{count} 組</span>
              )}
            </button>
          );
        })}
      </div>

      {/* 3. 供應商專屬卡片（單腦金鑰池面板） */}
      <ApiKeyProviderCard
        providerMeta={currentProviderMeta}
        selectedProvider={selectedProvider}
        filteredKeys={filteredKeys}
        newKeyInput={newKeyInput}
        setNewKeyInput={setNewKeyInput}
        newAliasInput={newAliasInput}
        setNewAliasInput={setNewAliasInput}
        customQuotaInput={customQuotaInput}
        setCustomQuotaInput={setCustomQuotaInput}
        onAddKeyToPool={handleAddKeyToPool}
        onToggleEnabled={handleToggleEnabled}
        onDeleteKey={handleRequestDeleteKey}
        onProbeKey={handleProbeKey}
        onProbeSec={handleProbeSec}
        isProbing={isProbing}
        probeResults={probeResults}
        cooldownSecs={cooldownSecs}
        isNasMode={isNasMode}
      />

      {/* 4. 底部動態隱私保護聲明 */}
      <div className="cockpit-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.76rem' }}>
          <ShieldAlert size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>
            {isNasMode
              ? '隱私保護保證：所有外部 API 金鑰均受 NAS 獨立隔離金鑰庫 (vault.db) 加密保護，前端僅顯示遮罩摘要，不寫入瀏覽器本地儲存區。'
              : '隱私保護保證：所有外部 API 金鑰均以 Web Crypto AES-256-GCM 加密儲存於您本機瀏覽器儲存區中，絕不傳送至任何中央伺服器。'}
          </span>
        </div>
      </div>

      {/* 5. 刪除金鑰確認視窗（零原生 confirm/alert） */}
      <ConfirmActionModal
        isOpen={pendingDeleteItem !== null}
        title="確認移除 API 金鑰"
        description={
          pendingDeleteItem
            ? `確定要移除 ${PROVIDER_CONFIGS[pendingDeleteItem.provider].label} 金鑰（${
                pendingDeleteItem.alias || maskApiKey(pendingDeleteItem.key)
              }）？此操作無法復原。`
            : ''
        }
        confirmLabel="確認移除"
        danger={true}
        busy={isDeleting}
        onConfirm={handleConfirmDeleteKey}
        onCancel={() => setPendingDeleteItem(null)}
      />

      {/* 6. NAS 雙層存取權杖解鎖視窗 */}
      <PassphraseModal
        isOpen={isNasAuthModalOpen}
        mode="unlock"
        externalError={nasAuthError}
        title="輸入 NAS 存取權杖 (NAS_ACCESS_TOKEN)"
        description="伺服器已啟用存取權杖防護，通過驗證後將核發 HttpOnly 安全工作階段 Cookie。"
        onCancel={() => setIsNasAuthModalOpen(false)}
        onSubmit={async (token) => {
          const ok = await unlockNasSession(token);
          if (!ok) {
            setNasAuthError('存取權杖驗證失敗，請確認後重試');
            return;
          }
          setNasAuthError(null);
          setIsNasAuthLocked(false);
          setIsNasAuthModalOpen(false);
          await refreshNasVaultStatus();
          showToast('NAS 存取權杖解鎖成功');
        }}
      />
    </div>
  );
};
