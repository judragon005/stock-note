import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Building2,
  Database,
  HardDrive,
  KeyRound,
  ShieldCheck,
  AlertTriangle,
  type LucideIcon,
} from 'lucide-react';
import '../styles/settings.css';
import type {
  ApiKeysConfig,
  BrokerAccount,
  CashTransaction,
  FrictionSummary,
  LoanRecord,
  MarketType,
  TradeRecord,
} from '../types/stock';
import type { TaxComplianceStatus } from '../types/dividend';
import { getLocalStorageInspectionStats } from '../utils/db';
import { fetchVaultKeySummaries } from '../engine/financialProxyClient';
import { loadEncryptedKeyPool } from '../engine/apiKeyStorage';
import { ACTIVE_PROVIDERS } from '../engine/apiKeyPoolTypes';
import { fetchMarketSyncStatus } from '../hooks/useMarketCatchupSync';
import { BrokersFrictionTab, countUnsplitTaxTrades } from './settings/BrokersFrictionTab';
import { DataVaultTab } from './settings/DataVaultTab';
import type { ControlPlaneHealthSummary, SettingsDomainTab } from './settings/types';
import { UnifiedApiKeyManager } from './UnifiedApiKeyManager';
import { MarketScheduleHubSection } from './MarketScheduleHubSection';

export type { ControlPlaneHealthSummary, SettingsDomainTab } from './settings/types';

export interface SettingsWorkspaceProps {
  accounts: BrokerAccount[];
  onSaveAccounts?: (accounts: BrokerAccount[]) => void;
  onUpdateAccounts?: (accounts: BrokerAccount[]) => void;
  frictionSummary?: FrictionSummary;
  selectedAccountId?: string;
  onSelectAccount?: (id: string) => void;
  apiKeys: ApiKeysConfig;
  onSaveApiKeys?: (apiKeys: ApiKeysConfig) => void;
  onUpdateApiKeys?: (apiKeys: ApiKeysConfig) => void;
  trades?: TradeRecord[];
  cashTransactions?: CashTransaction[];
  loanRecords?: LoanRecord[];
  onRepairTaxAndFee?: () => void;
  onDataRestored?: () => void;
  currentMarket?: MarketType | 'ALL';
  usdRate?: number;
  initialTab?: SettingsDomainTab;
  taxComplianceStatus?: TaxComplianceStatus;
}

interface DomainNavItem {
  id: SettingsDomainTab;
  label: string;
  Icon: LucideIcon;
}

export const SETTINGS_DOMAIN_NAV: readonly DomainNavItem[] = [
  { id: 'brokers', label: '券商與摩擦帳本', Icon: Building2 },
  { id: 'credentials', label: 'API 金鑰與憑證', Icon: KeyRound },
  { id: 'lakehouse', label: '湖倉排程與遙測', Icon: Activity },
  { id: 'vault', label: '備份、時光機與字典', Icon: HardDrive },
] as const;

export const SettingsWorkspace: React.FC<SettingsWorkspaceProps> = ({
  accounts,
  onSaveAccounts,
  onUpdateAccounts,
  frictionSummary,
  selectedAccountId = 'ALL',
  onSelectAccount,
  apiKeys,
  onSaveApiKeys,
  onUpdateApiKeys,
  trades = [],
  cashTransactions = [],
  loanRecords = [],
  onRepairTaxAndFee,
  onDataRestored,
  currentMarket = 'ALL',
  usdRate = 32.0,
  initialTab = 'brokers',
  taxComplianceStatus,
}) => {
  const [activeDomain, setActiveDomain] = useState<SettingsDomainTab>(initialTab);
  const [indexedDbHealthy, setIndexedDbHealthy] = useState<boolean>(true);
  const [activeKeysCount, setActiveKeysCount] = useState<number>(0);
  const [lakehouseGapCount, setLakehouseGapCount] = useState<number>(0);
  const [runtimeMode, setRuntimeMode] = useState<'nas' | 'local'>('local');

  useEffect(() => {
    setActiveDomain(initialTab);
  }, [initialTab]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const stats = await getLocalStorageInspectionStats();
        if (!cancelled) {
          setIndexedDbHealthy(stats.isIndexedDbHealthy);
          setRuntimeMode(stats.systemConfig.credentialSource === 'NAS_VAULT' ? 'nas' : 'local');
        }
      } catch {
        if (!cancelled) setIndexedDbHealthy(false);
      }

      // 統計全 5 活躍供應商真實啟用憑證總數（NAS Vault 優先，離線回退 WebCrypto 加密池）
      try {
        const vaultSummaries = await fetchVaultKeySummaries();
        if (!cancelled && Array.isArray(vaultSummaries)) {
          setRuntimeMode('nas');
          setActiveKeysCount(
            vaultSummaries.filter(
              (k) => k.enabled !== false && (ACTIVE_PROVIDERS as readonly string[]).includes(k.provider)
            ).length
          );
        } else if (!cancelled) {
          const pool = await loadEncryptedKeyPool();
          const localEnabled = pool.filter(
            (k) =>
              k.enabled !== false &&
              Boolean(k.key) &&
              (ACTIVE_PROVIDERS as readonly string[]).includes(k.provider)
          ).length;
          setActiveKeysCount(localEnabled);
        }
      } catch {
        if (!cancelled) setActiveKeysCount(0);
      }

      // 接線湖倉即時缺口數（tw.gapCount / missingPlanes + us.isStale）
      try {
        const syncStatus = await fetchMarketSyncStatus();
        if (!cancelled && syncStatus) {
          const twGaps = Math.max(syncStatus.tw?.gapCount ?? 0, syncStatus.tw?.missingPlanes?.length ?? 0);
          const usGaps = syncStatus.us?.isStale ? 1 : 0;
          setLakehouseGapCount(twGaps + usGaps);
        }
      } catch {
        // 離線或後端不可達時維持 0，由湖倉分頁呈現連線詳情
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSaveAccounts = onSaveAccounts ?? onUpdateAccounts ?? (() => {});
  // Spec 0252 T08: 單一發送，禁止同時觸發 onSaveApiKeys 與 onUpdateApiKeys 造成重複呼叫
  const handleApiKeysChange = onSaveApiKeys ?? onUpdateApiKeys ?? (() => {});

  const unsplitTaxTradeCount = useMemo(() => countUnsplitTaxTrades(trades), [trades]);

  const healthSummary: ControlPlaneHealthSummary = {
    runtimeMode,
    activeVaultKeysCount: activeKeysCount,
    lakehouseGapCount,
    indexedDbHealthy,
    unsplitTaxTradeCount,
  };

  return (
    <section className="settings-cockpit" aria-label="設定中心控制平面" data-testid="settings-cockpit">
      {/* 48px 暗艙全域狀態摘要條 */}
      <header className="settings-status-strip" role="region" aria-label="控制平面健康摘要">
        <div className="settings-status-strip__group">
          <span
            className={`settings-status-pill ${
              healthSummary.runtimeMode === 'nas' ? 'settings-status-pill--ok' : ''
            }`}
            data-testid="status-runtime-mode"
          >
            <ShieldCheck size={14} aria-hidden={true} />
            {healthSummary.runtimeMode === 'nas' ? 'NAS 隔離模式' : '本機離線模式'}
          </span>
          <span
            className={`settings-status-pill ${
              healthSummary.indexedDbHealthy
                ? 'settings-status-pill--ok'
                : 'settings-status-pill--danger'
            }`}
            data-testid="status-idb-health"
          >
            <Database size={14} aria-hidden={true} />
            {healthSummary.indexedDbHealthy ? 'IndexedDB 正常' : 'IndexedDB 異常'}
          </span>
          <span className="settings-status-pill mono" data-testid="status-accounts-count">
            券商 {accounts.length}
          </span>
          <span className="settings-status-pill mono" data-testid="status-vault-keys">
            啟用憑證 {healthSummary.activeVaultKeysCount}
          </span>
        </div>

        <div className="settings-status-strip__group">
          {healthSummary.lakehouseGapCount > 0 && (
            <span
              className="settings-status-pill settings-status-pill--warn mono"
              data-testid="status-lakehouse-gaps"
            >
              <AlertTriangle size={14} aria-hidden={true} />
              湖倉缺口 {healthSummary.lakehouseGapCount}
            </span>
          )}
          {healthSummary.unsplitTaxTradeCount > 0 && (
            <span className="settings-status-pill settings-status-pill--warn mono">
              <AlertTriangle size={14} aria-hidden={true} />
              待拆分稅費 {healthSummary.unsplitTaxTradeCount} 筆
            </span>
          )}
        </div>
      </header>

      {/* 頂部橫向四域膠囊導覽 + 單欄焦點畫布（避免與外層導覽軌發生雙側欄碰撞） */}
      <div className="settings-cockpit-body">
        <nav className="settings-rail" role="tablist" aria-label="設定中心功能分域">
          {SETTINGS_DOMAIN_NAV.map(({ id, label, Icon }) => {
            const isSelected = activeDomain === id;
            const badge =
              id === 'brokers'
                ? String(accounts.length)
                : id === 'credentials'
                  ? String(activeKeysCount)
                  : undefined;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={`settings-tab-${id}`}
                aria-selected={isSelected}
                aria-controls={`settings-panel-${id}`}
                data-testid={`settings-rail-${id}`}
                className="settings-rail__btn"
                onClick={() => setActiveDomain(id)}
              >
                <span className="settings-rail__label">
                  <Icon size={16} aria-hidden={true} />
                  <span>{label}</span>
                </span>
                {badge !== undefined && <span className="settings-rail__badge mono">{badge}</span>}
              </button>
            );
          })}
        </nav>

        <div
          className="settings-canvas"
          role="tabpanel"
          id={`settings-panel-${activeDomain}`}
          aria-labelledby={`settings-tab-${activeDomain}`}
        >
          {activeDomain === 'brokers' && (
            <BrokersFrictionTab
              accounts={accounts}
              onSaveAccounts={handleSaveAccounts}
              frictionSummary={frictionSummary}
              selectedAccountId={selectedAccountId}
              onSelectAccount={onSelectAccount}
              trades={trades}
              onRepairTaxAndFee={onRepairTaxAndFee}
              currentMarket={currentMarket}
              usdRate={usdRate}
              taxComplianceStatus={taxComplianceStatus}
            />
          )}

          {activeDomain === 'credentials' && (
            <UnifiedApiKeyManager
              initialApiKeys={apiKeys}
              onApiKeysChange={handleApiKeysChange}
            />
          )}

          {activeDomain === 'lakehouse' && <MarketScheduleHubSection />}

          {activeDomain === 'vault' && (
            <DataVaultTab
              trades={trades}
              accounts={accounts}
              cashTransactions={cashTransactions}
              loanRecords={loanRecords}
              apiKeys={apiKeys}
              onDataRestored={onDataRestored}
            />
          )}
        </div>
      </div>
    </section>
  );
};
