import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, BookOpen, Camera, CheckCircle2, Database, Download, HardDrive,
  History, Lock, RefreshCw, RotateCcw, ShieldCheck, Trash2, Unlock, Upload,
} from 'lucide-react';
import type {
  AccountingView, ApiKeysConfig, BrokerAccount, CashTransaction, HistoricalDailyPriceMap,
  HistoricalFxRateMap, LoanRecord, LocalStorageInspectionStats, PriceMetadataStore,
  StoredCorporateAction, TradeRecord,
} from '../../types/stock';
import type { StockDictionaryStats } from '../../types/stockDictionary';
import { ALL_INDEXED_DB_STORES, BACKUP_LOCAL_STORAGE_KEYS } from '../../utils/backupStorageRegistry';
import {
  DB_NAME, DB_VERSION, SystemSnapshot, SystemSnapshotPayload,
  clearCorporateActionsCache, clearFinancialRecordsCache, clearHistoricalFxCache,
  clearHistoricalPricesCache, clearInstitutionalChipsCache, clearOhlcvAndIndicatorsCache,
  clearPriceMetadataCache, createSystemSnapshot, deleteSystemSnapshot, exportFullDatabaseJSON,
  getCorporateActionsFromDB, getLocalStorageInspectionStats, getSystemSnapshots,
  importFullDatabaseJSON, restoreSystemSnapshot, toggleLockSystemSnapshot,
} from '../../utils/db';
import {
  loadAccountingViewFromStorage, loadHistoricalFxFromStorage,
  loadHistoricalPricesFromStorage, loadPriceMetadataFromStorage,
} from '../../utils/storage';
import { decryptE2EEBackup, exportE2EEEncryptedBackup, isE2EEBackupPayload } from '../../engine/e2eeBackupEngine';
import { SyncStockResult, syncOfficialTaiwanStockList } from '../../engine/stockDictionarySync';
import { clearOfficialSyncStockCache, getStockDictionaryStats, loadFullStockDictionary } from '../../engine/stockNameResolver';
import { PassphraseModal } from '../common/PassphraseModal';
import { ConfirmActionModal } from './ConfirmActionModal';

export interface DataVaultTabProps {
  trades: TradeRecord[];
  accounts: BrokerAccount[];
  cashTransactions?: CashTransaction[];
  loanRecords?: LoanRecord[];
  apiKeys: ApiKeysConfig;
  onDataRestored?: () => void;
  initialSnapshots?: SystemSnapshot[];
  initialInspectionStats?: LocalStorageInspectionStats | null;
  initialDictStats?: StockDictionaryStats;
}

export type ParsedBackupImport =
  | { kind: 'plain'; content: string }
  | { kind: 'e2ee'; content: string }
  | { kind: 'invalid'; error: string };

export interface CachePurgeTarget {
  key: 'PRICES' | 'FX' | 'PRICE_META' | 'CORP_ACTIONS' | 'CHIPS' | 'OHLCV_IND' | 'FINANCIALS';
  title: string;
  buttonLabel: string;
  clearFn: () => Promise<void>;
}

export const CACHE_PURGE_TARGETS: readonly CachePurgeTarget[] = [
  { key: 'PRICES', title: '歷史價量快取', buttonLabel: '清除歷史價量', clearFn: clearHistoricalPricesCache },
  { key: 'FX', title: '歷史匯率快取', buttonLabel: '清除歷史匯率', clearFn: clearHistoricalFxCache },
  { key: 'PRICE_META', title: '價位元數據快取', buttonLabel: '清除價位元數據', clearFn: clearPriceMetadataCache },
  { key: 'CORP_ACTIONS', title: '企業行動雙層快取', buttonLabel: '清除企業行動', clearFn: clearCorporateActionsCache },
  { key: 'CHIPS', title: '法人籌碼快取', buttonLabel: '清除法人籌碼', clearFn: clearInstitutionalChipsCache },
  { key: 'OHLCV_IND', title: 'OHLCV 與技術指標快取', buttonLabel: '清除 K 線/指標', clearFn: clearOhlcvAndIndicatorsCache },
  { key: 'FINANCIALS', title: '財報快取', buttonLabel: '清除財報快取', clearFn: () => clearFinancialRecordsCache() },
];

const SR_ONLY_STYLE: React.CSSProperties = {
  position: 'absolute', width: '1px', height: '1px', padding: 0,
  margin: '-1px', overflow: 'hidden', clip: 'rect(0, 0, 0, 0)', whiteSpace: 'nowrap', border: 0,
};

export function formatBytes(bytes: number, decimals: number = 2): string {
  if (!bytes || bytes <= 0) return '0 B';
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), sizes.length - 1);
  return `${parseFloat((bytes / Math.pow(1024, i)).toFixed(Math.max(0, decimals)))} ${sizes[i]}`;
}

export function parseBackupImportFileContent(content: string, fileName: string): ParsedBackupImport {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return { kind: 'invalid', error: '匯入格式錯誤：檔案非合法 JSON 格式' };
  }
  if (isE2EEBackupPayload(parsed) || fileName.endsWith('.e2ee.json')) {
    return { kind: 'e2ee', content };
  }
  return { kind: 'plain', content };
}

export function buildManualSnapshotPayload(params: {
  trades: TradeRecord[];
  accounts: BrokerAccount[];
  cashTransactions: CashTransaction[];
  loanRecords: LoanRecord[];
  apiKeys: ApiKeysConfig;
  historicalPrices: HistoricalDailyPriceMap;
  historicalFx: HistoricalFxRateMap;
  priceMetadata: PriceMetadataStore;
  corporateActions: StoredCorporateAction[];
  accountingView: AccountingView;
}): SystemSnapshotPayload {
  return {
    trades: params.trades,
    brokerAccounts: params.accounts,
    cashTransactions: params.cashTransactions,
    loanRecords: params.loanRecords,
    historicalPrices: params.historicalPrices,
    historicalFx: params.historicalFx,
    priceMetadata: params.priceMetadata,
    corporateActions: params.corporateActions,
    apiKeys: params.apiKeys,
    accountingView: params.accountingView,
  };
}

export function formatOfficialSyncFeedback(result: SyncStockResult): string {
  return `官方台股字典同步完成，共更新 ${result.totalSynced.toLocaleString()} 檔（上市 ${result.twseCount.toLocaleString()} 檔、上櫃 ${result.tpexCount.toLocaleString()} 檔、興櫃 ${result.esbCount.toLocaleString()} 檔）。`;
}

function formatReasonLabel(reason: SystemSnapshot['reason']): string {
  if (reason === 'AUTO_BEFORE_IMPORT') return '匯入前自動備份';
  if (reason === 'AUTO_BEFORE_RESET') return '重置前自動備份';
  if (reason === 'AUTO_BEFORE_CORP_ACTION') return '企業行動前備份';
  return '手動快照';
}

function formatCredentialSource(source?: 'NAS_VAULT' | 'LOCAL_WEBCRYPTO' | 'NONE'): string {
  if (source === 'NAS_VAULT') return 'NAS Vault 隔離庫';
  if (source === 'LOCAL_WEBCRYPTO') return '本機 WebCrypto 加密池';
  return '尚未配置金鑰';
}

function triggerJsonDownload(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

interface PendingConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
}

export const DataVaultTab: React.FC<DataVaultTabProps> = ({
  trades,
  accounts,
  cashTransactions = [],
  loanRecords = [],
  apiKeys,
  onDataRestored,
  initialSnapshots,
  initialInspectionStats,
  initialDictStats,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [snapshots, setSnapshots] = useState<SystemSnapshot[]>(() => initialSnapshots ?? []);
  const [stats, setStats] = useState<LocalStorageInspectionStats | null>(() => initialInspectionStats ?? null);
  const [dictStats, setDictStats] = useState<StockDictionaryStats>(() => initialDictStats ?? getStockDictionaryStats());
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncingDict, setIsSyncingDict] = useState(false);
  const [isCreatingSnap, setIsCreatingSnap] = useState(false);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);
  const [redactSensitive, setRedactSensitive] = useState(true);
  const [snapshotName, setSnapshotName] = useState('');
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [confirmModal, setConfirmModal] = useState<PendingConfirmState | null>(null);
  const [e2eeDialog, setE2eeDialog] = useState<
    { mode: 'setup'; error?: string | null } | { mode: 'unlock'; encryptedContent: string; error?: string | null } | null
  >(null);

  const loadVaultState = async () => {
    try {
      setIsLoading(true);
      await loadFullStockDictionary();
      const [snapList, inspection] = await Promise.all([getSystemSnapshots(), getLocalStorageInspectionStats()]);
      setSnapshots(snapList);
      setStats(inspection);
      setDictStats(getStockDictionaryStats());
    } catch (err) {
      setFeedback({ text: `載入本機資料庫狀態失敗：${err instanceof Error ? err.message : String(err)}`, isError: true });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadVaultState();
  }, [trades.length, accounts.length, cashTransactions.length, loanRecords.length]);

  const runConfirmAction = async () => {
    if (!confirmModal) return;
    setIsConfirmBusy(true);
    try {
      await confirmModal.onConfirm();
      setConfirmModal(null);
    } catch (err) {
      setFeedback({ text: `執行失敗：${err instanceof Error ? err.message : String(err)}`, isError: true });
      setConfirmModal(null);
    } finally {
      setIsConfirmBusy(false);
    }
  };

  const handleExportStandard = async () => {
    try {
      const json = await exportFullDatabaseJSON(redactSensitive);
      const suffix = redactSensitive ? 'redacted-backup' : 'full-backup';
      triggerJsonDownload(json, `stock-tracker-${suffix}-${new Date().toISOString().slice(0, 10)}.json`);
      setFeedback({ text: redactSensitive ? '標準 JSON 脫敏備份已下載（已抹除敏感 API 金鑰）。' : '標準 JSON 完整備份已下載。' });
    } catch (err) {
      setFeedback({ text: `備份匯出失敗：${err instanceof Error ? err.message : String(err)}`, isError: true });
    }
  };

  const queueImportConfirm = (jsonContent: string, sourceLabel: string) => {
    setConfirmModal({
      title: `確認匯入${sourceLabel}`,
      description: '匯入備份將會覆寫本機全部帳本與偏好設定，請確認已完成必要保存後再執行。',
      confirmLabel: '確認覆寫匯入',
      danger: true,
      onConfirm: async () => {
        try {
          await importFullDatabaseJSON(jsonContent);
          setFeedback({ text: `${sourceLabel}已成功匯入並同步本機狀態。` });
          await loadVaultState();
          onDataRestored?.();
        } catch (err) {
          setFeedback({ text: `匯入格式錯誤：${err instanceof Error ? err.message : String(err)}`, isError: true });
        }
      },
    });
  };

  const handleSubmitPassphrase = async (passphrase: string) => {
    if (!e2eeDialog) return;
    if (e2eeDialog.mode === 'setup') {
      try {
        const json = await exportFullDatabaseJSON(false);
        const encrypted = await exportE2EEEncryptedBackup(json, passphrase);
        triggerJsonDownload(encrypted, `stock-tracker-e2ee-backup-${new Date().toISOString().slice(0, 10)}.e2ee.json`);
        setE2eeDialog(null);
        setFeedback({ text: 'E2EE 加密備份檔案已下載。' });
      } catch (err) {
        setE2eeDialog({ mode: 'setup', error: `加密匯出失敗：${err instanceof Error ? err.message : String(err)}` });
      }
      return;
    }

    let decryptedJson: string;
    try {
      decryptedJson = await decryptE2EEBackup(e2eeDialog.encryptedContent, passphrase);
    } catch (err) {
      setE2eeDialog({
        mode: 'unlock',
        encryptedContent: e2eeDialog.encryptedContent,
        error: `解密密碼錯誤：${err instanceof Error ? err.message : String(err)}`,
      });
      return;
    }
    setE2eeDialog(null);
    queueImportConfirm(decryptedJson, 'E2EE 加密備份');
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => {
      setFeedback({ text: '讀取備份檔案失敗，請確認檔案權限或重新選擇。', isError: true });
      e.target.value = '';
    };
    reader.onload = (ev) => {
      const content = typeof ev.target?.result === 'string' ? ev.target.result : '';
      const parsed = parseBackupImportFileContent(content, file.name);
      e.target.value = '';
      if (parsed.kind === 'invalid') {
        setFeedback({ text: parsed.error, isError: true });
      } else if (parsed.kind === 'e2ee') {
        setE2eeDialog({ mode: 'unlock', encryptedContent: parsed.content, error: null });
      } else {
        queueImportConfirm(parsed.content, '標準 JSON 備份');
      }
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshotName.trim()) return;
    try {
      setIsCreatingSnap(true);
      const corporateActions = await getCorporateActionsFromDB();
      const payload = buildManualSnapshotPayload({
        trades, accounts, cashTransactions, loanRecords, apiKeys,
        historicalPrices: loadHistoricalPricesFromStorage(),
        historicalFx: loadHistoricalFxFromStorage(),
        priceMetadata: loadPriceMetadataFromStorage(),
        corporateActions,
        accountingView: loadAccountingViewFromStorage(),
      });
      await createSystemSnapshot(snapshotName.trim(), 'MANUAL', payload, false);
      setSnapshotName('');
      await loadVaultState();
      setFeedback({ text: '手動快照已建立並納入時光機時間軸。' });
    } catch (err) {
      setFeedback({ text: `建立快照失敗：${err instanceof Error ? err.message : String(err)}`, isError: true });
    } finally {
      setIsCreatingSnap(false);
    }
  };

  const handleToggleSnapshotLock = async (snapId: string) => {
    try {
      await toggleLockSystemSnapshot(snapId);
      await loadVaultState();
    } catch (err) {
      setFeedback({ text: `切換鎖定狀態失敗：${err instanceof Error ? err.message : String(err)}`, isError: true });
    }
  };

  const handleSyncOfficialDictionary = async () => {
    setIsSyncingDict(true);
    try {
      await loadFullStockDictionary();
      const result = await syncOfficialTaiwanStockList();
      if (result.success) {
        setDictStats(getStockDictionaryStats());
        setFeedback({ text: formatOfficialSyncFeedback(result) });
      } else {
        setFeedback({ text: `官方字典同步失敗：${result.error || '無法連線至官方來源'}`, isError: true });
      }
    } catch (err) {
      setFeedback({ text: `官方字典同步異常：${err instanceof Error ? err.message : String(err)}`, isError: true });
    } finally {
      setIsSyncingDict(false);
    }
  };

  const storeCountMap = new Map((stats?.stores ?? []).map((s) => [s.name, s.count]));
  const healthPillClass = stats === null
    ? 'settings-status-pill'
    : stats.isIndexedDbHealthy
      ? 'settings-status-pill settings-status-pill--ok'
      : 'settings-status-pill settings-status-pill--danger';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div role="status" aria-live="polite">
        {feedback && (
          <div className={`cockpit-banner ${feedback.isError ? 'cockpit-banner--danger' : 'cockpit-banner--ok'}`}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              {feedback.isError ? <AlertTriangle size={15} aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />}
              {feedback.text}
            </span>
          </div>
        )}
      </div>

      {/* 區段 1：標準 JSON / E2EE 雙模備份與匯入卡 */}
      <section className="cockpit-card" aria-label="雙模備份與匯入">
        <div className="cockpit-card__header">
          <div>
            <h3 className="cockpit-card__title"><ShieldCheck size={18} aria-hidden="true" />標準 JSON / E2EE 雙模備份與匯入</h3>
            <p className="cockpit-card__subtitle">
              完整封裝 <span className="mono">{ALL_INDEXED_DB_STORES.length} 個 IndexedDB 儲存區</span> 與{' '}
              <span className="mono">{BACKUP_LOCAL_STORAGE_KEYS.length} 個使用者偏好設定鍵</span>，100% 本地離線處理。
            </p>
          </div>
          <span className="settings-status-pill mono">
            交易 {trades.length} · 帳戶 {accounts.length} · 現金 {cashTransactions.length} · 借貸 {loanRecords.length}
          </span>
        </div>

        <div className="cockpit-row">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem' }}>
            <input id="vault-redact-sensitive" type="checkbox" checked={redactSensitive} onChange={(e) => setRedactSensitive(e.target.checked)} />
            <label htmlFor="vault-redact-sensitive">脫敏匯出（標準 JSON 自動抹除敏感 API 金鑰）</label>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button type="button" className="cockpit-btn cockpit-btn--primary" onClick={handleExportStandard}>
              <Download size={14} aria-hidden="true" />下載標準 JSON 備份
            </button>
            <button type="button" className="cockpit-btn" onClick={() => setE2eeDialog({ mode: 'setup', error: null })}>
              <Lock size={14} aria-hidden="true" />下載 E2EE 加密備份
            </button>
            <button type="button" className="cockpit-btn" onClick={() => fileInputRef.current?.click()} aria-label="匯入 JSON 或 E2EE 備份檔">
              <Upload size={14} aria-hidden="true" />匯入備份檔
            </button>
            <input
              ref={fileInputRef}
              id="vault-import-file"
              type="file"
              accept=".json,.e2ee.json"
              tabIndex={-1}
              aria-hidden="true"
              style={SR_ONLY_STYLE}
              onChange={handleImportFileChange}
            />
          </div>
        </div>
      </section>

      {/* 區段 2：四維筆數時光機快照時間軸 */}
      <section className="cockpit-card" aria-label="時光機快照時間軸">
        <div className="cockpit-card__header">
          <div>
            <h3 className="cockpit-card__title"><History size={18} aria-hidden="true" />時光機快照時間軸</h3>
            <p className="cockpit-card__subtitle">保存真實行情、匯率、報價元數據、企業行動與會計視角；鎖定快照永久保留不受輪替清理。</p>
          </div>
        </div>

        <form onSubmit={handleCreateSnapshot} className="cockpit-row">
          <div className="cockpit-field" style={{ flex: '1 1 260px' }}>
            <label htmlFor="vault-snapshot-name">手動快照名稱</label>
            <input
              id="vault-snapshot-name"
              type="text"
              className="cockpit-input"
              value={snapshotName}
              onChange={(e) => setSnapshotName(e.target.value)}
              placeholder="輸入快照名稱（例如：季度結算前備份）"
            />
          </div>
          <button type="submit" className="cockpit-btn cockpit-btn--primary" disabled={isCreatingSnap || !snapshotName.trim()}>
            <Camera size={14} aria-hidden="true" />{isCreatingSnap ? '建立中...' : '建立快照'}
          </button>
        </form>

        {snapshots.length === 0 ? (
          <div className="cockpit-banner">目前尚無快照紀錄，可於上方手動建立或於匯入前自動生成。</div>
        ) : (
          <div className="cockpit-list">
            {snapshots.map((snap) => {
              const tradeCount = snap.metricsSummary?.totalTrades ?? snap.payload?.trades?.length ?? 0;
              const accountCount = snap.metricsSummary?.totalAccounts ?? snap.payload?.brokerAccounts?.length ?? 0;
              const cashCount = snap.metricsSummary?.totalCashTransactions ?? snap.payload?.cashTransactions?.length ?? 0;
              const loanCount = snap.payload?.loanRecords?.length ?? 0;
              return (
                <div key={snap.id} className="cockpit-row">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong>{snap.name}</strong>
                      <span className="settings-status-pill">{formatReasonLabel(snap.reason)}</span>
                      <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--cockpit-text-secondary)' }}>
                        {new Date(snap.createdAt).toLocaleString('zh-TW')}
                      </span>
                    </div>
                    <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--cockpit-text-secondary)' }}>
                      交易 {tradeCount} · 帳戶 {accountCount} · 現金 {cashCount} · 借貸 {loanCount}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      className="cockpit-btn cockpit-btn--ghost"
                      aria-label={snap.isLocked ? `解鎖快照 ${snap.name}` : `鎖定快照 ${snap.name}`}
                      onClick={() => void handleToggleSnapshotLock(snap.id)}
                    >
                      {snap.isLocked ? <Lock size={14} aria-hidden="true" /> : <Unlock size={14} aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      className="cockpit-btn"
                      onClick={() => setConfirmModal({
                        title: `確認還原快照「${snap.name}」`,
                        description: '還原操作將以該時點快照覆寫當前全部帳本與設定，確定要繼續嗎？',
                        confirmLabel: '確認還原',
                        danger: true,
                        onConfirm: async () => {
                          await restoreSystemSnapshot(snap.id);
                          setFeedback({ text: `已成功還原至快照「${snap.name}」。` });
                          await loadVaultState();
                          onDataRestored?.();
                        },
                      })}
                    >
                      <RotateCcw size={13} aria-hidden="true" />還原
                    </button>
                    <button
                      type="button"
                      className="cockpit-btn cockpit-btn--danger"
                      disabled={Boolean(snap.isLocked)}
                      aria-label={`刪除快照 ${snap.name}`}
                      onClick={() => setConfirmModal({
                        title: `確認刪除快照「${snap.name}」`,
                        description: '刪除後將無法透過此還原點回滾資料，確定要永久移除嗎？',
                        confirmLabel: '確認刪除',
                        danger: true,
                        onConfirm: async () => {
                          await deleteSystemSnapshot(snap.id);
                          setFeedback({ text: `已刪除快照「${snap.name}」。` });
                          await loadVaultState();
                        },
                      })}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 區段 3A：誠實 13 儲存區空間監控 */}
      <section className="cockpit-card" aria-label="儲存空間與 13 儲存區監控">
        <div className="cockpit-card__header">
          <div>
            <h3 className="cockpit-card__title"><HardDrive size={18} aria-hidden="true" />誠實 13 儲存區與空間監控</h3>
            <p className="cockpit-card__subtitle">
              資料庫 {DB_NAME} v{DB_VERSION} · 憑證來源：{formatCredentialSource(stats?.systemConfig.credentialSource)}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className={healthPillClass}>
              <span className={`cockpit-dot ${stats === null ? 'cockpit-dot--idle' : stats.isIndexedDbHealthy ? 'cockpit-dot--ok' : 'cockpit-dot--danger'}`} />
              {stats === null ? '檢測 IndexedDB 中' : stats.isIndexedDbHealthy ? 'IndexedDB 正常' : 'IndexedDB 讀取異常'}
            </span>
            <button type="button" className="cockpit-btn" onClick={() => void loadVaultState()} disabled={isLoading}>
              <RefreshCw size={13} className={isLoading ? 'spin-animation' : ''} aria-hidden="true" />重新整理
            </button>
          </div>
        </div>

        <div className="cockpit-row">
          <span>瀏覽器儲存佔用</span>
          <span className="mono">
            {stats ? formatBytes(stats.storageUsageBytes) : '計算中'} /{' '}
            {stats && stats.isStorageEstimateSupported && stats.storageQuotaBytes > 0
              ? `${formatBytes(stats.storageQuotaBytes)} (${stats.usagePercentage.toFixed(2)}%)`
              : '動態配額'}
          </span>
        </div>

        <div className="cockpit-row" data-testid="storage-credential-status">
          <span>即時憑證配置狀態</span>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <span
              className={`settings-status-pill ${stats?.systemConfig.hasFinMindKey ? 'settings-status-pill--ok' : ''}`}
              data-testid="storage-finmind-status"
            >
              <span className={`cockpit-dot ${stats?.systemConfig.hasFinMindKey ? 'cockpit-dot--ok' : 'cockpit-dot--idle'}`} />
              FinMind：{stats?.systemConfig.hasFinMindKey ? '已設定' : '未設定'}
            </span>
            <span
              className={`settings-status-pill ${stats?.systemConfig.hasFmpKey ? 'settings-status-pill--ok' : ''}`}
              data-testid="storage-fmp-status"
            >
              <span className={`cockpit-dot ${stats?.systemConfig.hasFmpKey ? 'cockpit-dot--ok' : 'cockpit-dot--idle'}`} />
              FMP：{stats?.systemConfig.hasFmpKey ? '已設定' : '未設定'}
            </span>
          </div>
        </div>

        <div className="cockpit-grid-4">
          {ALL_INDEXED_DB_STORES.map((storeName) => (
            <div key={storeName} className="cockpit-kpi">
              <span className="cockpit-kpi__label"><span>{storeName}</span><Database size={12} aria-hidden="true" /></span>
              <span className="cockpit-kpi__value mono">{(storeCountMap.get(storeName) ?? 0).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 區段 3B：官方股票字典卡 */}
      <section className="cockpit-card" aria-label="官方股票字典管理">
        <div className="cockpit-card__header">
          <div>
            <h3 className="cockpit-card__title"><BookOpen size={18} aria-hidden="true" />股票名稱字典與官方同步</h3>
            <p className="cockpit-card__subtitle">物理隔離官方同步快取與使用者自訂名稱（USER_CUSTOM），重設快取不影響自訂項目。</p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="cockpit-btn"
              onClick={() => setConfirmModal({
                title: '確認重設官方同步快取',
                description: '此操作僅清空官方 OpenAPI 同步快取，您的自訂股票名稱 (USER_CUSTOM) 將 100% 保留。',
                confirmLabel: '確認重設快取',
                danger: false,
                onConfirm: async () => {
                  clearOfficialSyncStockCache();
                  setDictStats(getStockDictionaryStats());
                  setFeedback({ text: '已重設官方同步快取，使用者自訂股票名稱完整保留。' });
                },
              })}
            >
              <Trash2 size={13} aria-hidden="true" />重設官方快取
            </button>
            <button type="button" className="cockpit-btn cockpit-btn--primary" onClick={handleSyncOfficialDictionary} disabled={isSyncingDict}>
              <RefreshCw size={13} className={isSyncingDict ? 'spin-animation' : ''} aria-hidden="true" />
              {isSyncingDict ? '同步中...' : '一鍵同步官方台股字典'}
            </button>
          </div>
        </div>

        <div className="cockpit-grid-4">
          <div className="cockpit-kpi"><span className="cockpit-kpi__label">收錄總數</span><span className="cockpit-kpi__value mono">{dictStats.totalCount.toLocaleString()}</span></div>
          <div className="cockpit-kpi"><span className="cockpit-kpi__label">官方同步數</span><span className="cockpit-kpi__value mono">{(dictStats.officialSyncCount ?? 0).toLocaleString()}</span></div>
          <div className="cockpit-kpi"><span className="cockpit-kpi__label">使用者自訂數</span><span className="cockpit-kpi__value mono">{dictStats.customCount.toLocaleString()}</span></div>
          <div className="cockpit-kpi">
            <span className="cockpit-kpi__label">台股 / 美股分佈</span>
            <span className="cockpit-kpi__value mono">{dictStats.twCount.toLocaleString()} / {dictStats.usCount.toLocaleString()}</span>
          </div>
        </div>
      </section>

      {/* 區段 3C：底部 Danger Zone 快取清理矩陣 */}
      <section className="cockpit-card cockpit-card--danger" aria-label="快取清理危險區域">
        <div className="cockpit-card__header">
          <div>
            <h3 className="cockpit-card__title"><AlertTriangle size={18} aria-hidden="true" />Danger Zone — 本機快取清理矩陣</h3>
            <p className="cockpit-card__subtitle">僅清除對應行情與運算快取，絕不刪除個人交易、帳戶、現金流水與借貸核心帳本。</p>
          </div>
        </div>
        <div className="cockpit-grid-4">
          {CACHE_PURGE_TARGETS.map((target) => (
            <button
              key={target.key}
              type="button"
              className="cockpit-btn cockpit-btn--danger"
              onClick={() => setConfirmModal({
                title: `確認清除「${target.title}」`,
                description: '此操作將清空本機對應快取資料，之後將於需要時自動重新拉取，不影響個人交易帳本。',
                confirmLabel: '確認清除',
                danger: true,
                onConfirm: async () => {
                  await target.clearFn();
                  await loadVaultState();
                  setFeedback({ text: `已成功清除「${target.title}」。` });
                },
              })}
            >
              <Trash2 size={13} aria-hidden="true" />{target.buttonLabel}
            </button>
          ))}
        </div>
      </section>

      <ConfirmActionModal
        isOpen={Boolean(confirmModal)}
        title={confirmModal?.title ?? ''}
        description={confirmModal?.description ?? ''}
        confirmLabel={confirmModal?.confirmLabel}
        danger={confirmModal?.danger ?? true}
        busy={isConfirmBusy}
        onCancel={() => setConfirmModal(null)}
        onConfirm={runConfirmAction}
      />

      <PassphraseModal
        isOpen={Boolean(e2eeDialog)}
        mode={e2eeDialog?.mode ?? 'unlock'}
        externalError={e2eeDialog?.error ?? null}
        title={e2eeDialog?.mode === 'setup' ? '設定 E2EE 備份加密主密碼' : '解密 E2EE 加密備份'}
        description={
          e2eeDialog?.mode === 'setup'
            ? '零知識加密於本機衍生金鑰，主密碼遺失將無法找回。'
            : '請輸入當初加密備份時設定之主密碼以解密還原。'
        }
        onCancel={() => setE2eeDialog(null)}
        onSubmit={handleSubmitPassphrase}
      />
    </div>
  );
};
