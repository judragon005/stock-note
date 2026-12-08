import React, { useEffect, useMemo, useState } from 'react';
import { CornerDownLeft, Search } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import type { AccountingView, BrokerAccount, MarketType } from '../../types/stock';
import type { SettingsDomainTab } from '../settings/types';
import type { WorkspaceTabKey } from '../WorkspaceTabs';
import { getAllWorkspaceNavItems, type ActionSurfaceId } from './actionSurfaceLedger';

export type CommandCategory = 'workspace' | 'settings' | 'action' | 'holding';

export interface CommandPaletteItem {
  id: string;
  category: CommandCategory;
  label: string;
  keywords: string[];
  badge?: string;
  actionSurfaceId?: ActionSurfaceId;
  execute: () => void;
}

export interface CommandPaletteHoldingTarget {
  symbol: string;
  name?: string;
  market: MarketType;
}

export interface BuildCommandPaletteItemsInput {
  onSelectTab: (tab: WorkspaceTabKey) => void;
  onOpenSettingsDomain: (domain: SettingsDomainTab) => void;
  onOpenTradeModal: () => void;
  onRefreshAll: () => void;
  onOpenScannerModal: () => void;
  onOpenImportModal: () => void;
  onExportJSON: () => void;
  onExportCSV: () => void;
  onSelectMarket: (market: 'ALL' | MarketType) => void;
  accounts?: Pick<BrokerAccount, 'id' | 'name' | 'market'>[];
  onSelectAccount?: (accountId: string) => void;
  onToggleColorTheme: () => void;
  onChangeAccountingView: (view: AccountingView) => void;
  accountingView: AccountingView;
  isPrivacyMasked: boolean;
  onTogglePrivacyMask: () => void;
  holdings: CommandPaletteHoldingTarget[];
  onOpenAiForceSymbol: (symbol: string, market: MarketType) => void;
  onOpenAnalysisSymbol: (symbol: string, market: MarketType) => void;
}

export interface CommandPaletteKeyEventLike {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  isComposing?: boolean;
}

const CATEGORY_ORDER: readonly CommandCategory[] = ['workspace', 'action', 'holding', 'settings'];

const CATEGORY_LABELS: Record<CommandCategory, string> = {
  workspace: '工作區導覽',
  action: '全域動作',
  holding: '持倉標的直達',
  settings: '設定中心子域',
};

/**
 * 嚴格鍵盤觸發守門：僅 Cmd/Ctrl + K，拒絕無修飾鍵裸單鍵、IME 組字中與存在 closeLocked 彈窗
 */
export function shouldToggleCommandPaletteOnKeyDown(
  event: CommandPaletteKeyEventLike,
  hasLockedOverlay: boolean
): boolean {
  if (hasLockedOverlay) return false;
  if (event.isComposing) return false;
  const hasModifier = Boolean(event.metaKey || event.ctrlKey);
  if (!hasModifier) return false;
  return event.key.toLowerCase() === 'k';
}

export function buildCommandPaletteItems(input: BuildCommandPaletteItemsInput): CommandPaletteItem[] {
  const items: CommandPaletteItem[] = [];

  for (const ws of getAllWorkspaceNavItems()) {
    items.push({
      id: `ws-${ws.key}`,
      category: 'workspace',
      label: ws.label,
      badge: ws.clusterLabel,
      keywords: [ws.key, ws.label, ws.clusterLabel, ...ws.keywords],
      execute: () => input.onSelectTab(ws.key),
    });
  }

  const settingsDomains: Array<{ id: SettingsDomainTab; label: string; keywords: string[] }> = [
    { id: 'brokers', label: '設定：券商帳戶與摩擦帳本', keywords: ['brokers', 'friction', '券商', '手續費', '摩擦', '稅務'] },
    { id: 'credentials', label: '設定：API 金鑰與憑證網格', keywords: ['credentials', 'vault', 'api', 'key', '金鑰', '憑證'] },
    { id: 'lakehouse', label: '設定：湖倉排程與維運遙測', keywords: ['lakehouse', 'sync', 'schedule', '湖倉', '排程', '同步'] },
    { id: 'vault', label: '設定：備份、時光機與股票字典', keywords: ['vault', 'backup', 'snapshot', '備份', '時光機', '字典'] },
  ];

  for (const domain of settingsDomains) {
    items.push({
      id: `settings-${domain.id}`,
      category: 'settings',
      label: domain.label,
      badge: '系統治理',
      actionSurfaceId:
        domain.id === 'brokers'
          ? 'nav-brokers'
          : domain.id === 'lakehouse'
            ? 'lakehouse-sync'
            : undefined,
      keywords: domain.keywords,
      execute: () => input.onOpenSettingsDomain(domain.id),
    });
  }

  items.push(
    {
      id: 'action-nav-friction',
      category: 'settings',
      label: '交易摩擦成本與稅務合規中心',
      badge: '系統治理',
      actionSurfaceId: 'nav-friction',
      keywords: ['friction', 'tax', 'amt', '摩擦', '稅務', '二代健保'],
      execute: () => input.onOpenSettingsDomain('brokers'),
    },
    {
      id: 'action-new-trade',
      category: 'action',
      label: '新增交易紀錄',
      badge: 'CTA',
      actionSurfaceId: 'new-trade',
      keywords: ['new', 'trade', 'buy', 'sell', '新增', '買進', '賣出', '交易'],
      execute: input.onOpenTradeModal,
    },
    {
      id: 'action-refresh-quotes',
      category: 'action',
      label: '立即更新全場持股市價',
      badge: '行情',
      actionSurfaceId: 'refresh-quotes',
      keywords: ['refresh', 'quote', 'price', '市價', '報價', '更新'],
      execute: input.onRefreshAll,
    },
    {
      id: 'action-privacy-mask',
      category: 'action',
      label: input.isPrivacyMasked ? '關閉全域隱私金額遮罩' : '開啟全域隱私金額遮罩',
      badge: input.isPrivacyMasked ? '已開啟' : '隱私',
      actionSurfaceId: 'privacy-mask',
      keywords: ['privacy', 'mask', 'hide', '隱私', '遮罩', '隱藏金額'],
      execute: input.onTogglePrivacyMask,
    },
    {
      id: 'action-scanner',
      category: 'action',
      label: '智慧掃描公司行動 (除權息／減資／分割)',
      badge: '掃描',
      actionSurfaceId: 'scanner',
      keywords: ['scanner', 'dividend', 'split', '除權息', '掃描', '公司行動'],
      execute: input.onOpenScannerModal,
    },
    {
      id: 'action-import',
      category: 'action',
      label: '開啟智慧匯入精靈 (CSV / JSON)',
      badge: '匯入',
      actionSurfaceId: 'import',
      keywords: ['import', 'csv', 'json', '匯入'],
      execute: input.onOpenImportModal,
    },
    {
      id: 'action-export-json',
      category: 'action',
      label: '匯出系統全態 JSON 備份',
      badge: 'JSON',
      actionSurfaceId: 'export-json',
      keywords: ['export', 'json', 'backup', '匯出', '備份'],
      execute: input.onExportJSON,
    },
    {
      id: 'action-export-csv',
      category: 'action',
      label: '匯出 CSV 試算表',
      badge: 'CSV',
      actionSurfaceId: 'export-csv',
      keywords: ['export', 'csv', '匯出', '試算表'],
      execute: input.onExportCSV,
    },
    {
      id: 'action-market-all',
      category: 'action',
      label: '切換同態市場篩選：全部市場 (ALL)',
      badge: 'ALL',
      actionSurfaceId: 'market-filter',
      keywords: ['market', 'all', '全部市場', '切換市場'],
      execute: () => input.onSelectMarket('ALL'),
    },
    {
      id: 'action-market-tw',
      category: 'action',
      label: '切換同態市場篩選：台股 (TW)',
      badge: 'TW',
      actionSurfaceId: 'market-filter',
      keywords: ['market', 'tw', '台股', '切換市場'],
      execute: () => input.onSelectMarket('TW'),
    },
    {
      id: 'action-market-us',
      category: 'action',
      label: '切換同態市場篩選：美股 (US)',
      badge: 'US',
      actionSurfaceId: 'market-filter',
      keywords: ['market', 'us', '美股', '切換市場'],
      execute: () => input.onSelectMarket('US'),
    },
    {
      id: 'action-color-theme',
      category: 'action',
      label: '切換台美漲跌色彩極性 (紅漲綠跌 / 綠漲紅跌)',
      badge: '極性',
      actionSurfaceId: 'color-theme',
      keywords: ['theme', 'color', 'polarity', '紅漲', '綠漲', '配色'],
      execute: input.onToggleColorTheme,
    },
    {
      id: 'action-accounting-view',
      category: 'action',
      label:
        input.accountingView === 'BROKER'
          ? '切換會計視角：總報酬模式 (含息複利)'
          : '切換會計視角：券商核帳模式 (淨清算)',
      badge: '口徑',
      actionSurfaceId: 'accounting-view',
      keywords: ['accounting', 'broker', 'total', '券商核帳', '總報酬', '會計'],
      execute: () =>
        input.onChangeAccountingView(
          input.accountingView === 'BROKER' ? 'TOTAL_RETURN' : 'BROKER'
        ),
    }
  );

  if (input.onSelectAccount) {
    const selectAccount = input.onSelectAccount;
    items.push({
      id: 'action-account-all',
      category: 'action',
      label: '篩選券商子帳戶：全部帳戶合併',
      badge: '帳戶',
      actionSurfaceId: 'account-filter',
      keywords: ['account', 'broker', 'all', '全部帳戶', '券商', '篩選'],
      execute: () => selectAccount('ALL'),
    });
    for (const acc of input.accounts ?? []) {
      items.push({
        id: `action-account-${acc.id}`,
        category: 'action',
        label: `篩選券商子帳戶：${acc.name}`,
        badge: acc.market,
        actionSurfaceId: 'account-filter',
        keywords: ['account', 'broker', acc.name, acc.market, '券商', '子帳戶', '篩選'],
        execute: () => selectAccount(acc.id),
      });
    }
  }

  const seenSymbols = new Set<string>();
  for (const h of input.holdings) {
    const key = `${h.market}:${h.symbol.toUpperCase()}`;
    if (seenSymbols.has(key)) continue;
    seenSymbols.add(key);
    const displayName = h.name ? `${h.symbol} ${h.name}` : h.symbol;
    items.push(
      {
        id: `holding-aiforce-${key}`,
        category: 'holding',
        label: `${displayName} — 主力戰情室`,
        badge: h.market,
        keywords: [h.symbol, h.name || '', h.market, '主力', '戰情室', 'aiforce'],
        execute: () => input.onOpenAiForceSymbol(h.symbol, h.market),
      },
      {
        id: `holding-analysis-${key}`,
        category: 'holding',
        label: `${displayName} — 個股深度財報`,
        badge: h.market,
        keywords: [h.symbol, h.name || '', h.market, '財報', '個股', 'analysis'],
        execute: () => input.onOpenAnalysisSymbol(h.symbol, h.market),
      }
    );
  }

  return items;
}

export function filterCommandPaletteItems(
  items: readonly CommandPaletteItem[],
  query: string
): CommandPaletteItem[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [...items];
  const tokens = normalized.split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    const haystack = [item.label, item.badge || '', ...item.keywords].join(' ').toLowerCase();
    return tokens.every((tok) => haystack.includes(tok));
  });
}

export interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: readonly CommandPaletteItem[];
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  items,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const filteredItems = useMemo(() => filterCommandPaletteItems(items, query), [items, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [isOpen]);

  const grouped = useMemo(() => {
    return CATEGORY_ORDER.map((category) => ({
      category,
      label: CATEGORY_LABELS[category],
      items: filteredItems.filter((item) => item.category === category),
    })).filter((g) => g.items.length > 0);
  }, [filteredItems]);

  const flatVisible = useMemo(() => grouped.flatMap((g) => g.items), [grouped]);
  const safeActiveIndex = flatVisible.length > 0 ? Math.min(activeIndex, flatVisible.length - 1) : -1;
  const activeOptionId =
    safeActiveIndex >= 0 ? `noir-cmdk-opt-${flatVisible[safeActiveIndex].id}` : undefined;

  const executeItem = (item: CommandPaletteItem) => {
    onClose();
    item.execute();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatVisible.length > 0) {
        setActiveIndex((prev) => (prev + 1) % flatVisible.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatVisible.length > 0) {
        setActiveIndex((prev) => (prev - 1 + flatVisible.length) % flatVisible.length);
      }
    } else if (e.key === 'Enter' && safeActiveIndex >= 0 && flatVisible[safeActiveIndex]) {
      e.preventDefault();
      executeItem(flatVisible[safeActiveIndex]);
    }
  };

  let runningIndex = -1;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      layout="flex-fixed"
      layer="nested"
      maxWidth="620px"
      ariaLabel="全站快速搜尋與指令面板"
      dataTestId="noir-command-palette"
    >
      <div className="noir-cmdk">
        <div className="noir-cmdk__search">
          <Search size={16} color="var(--text-muted)" aria-hidden={true} />
          <input
            type="text"
            role="combobox"
            aria-expanded={true}
            aria-controls="noir-cmdk-listbox"
            aria-activedescendant={activeOptionId}
            aria-autocomplete="list"
            className="noir-cmdk__input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="搜尋工作區、持股代號 (如 2330 / NVDA)、帳戶、動作或設定..."
            aria-label="搜尋指令與標的"
          />
          <kbd className="noir-topbar__kbd">ESC</kbd>
        </div>

        <div id="noir-cmdk-listbox" className="noir-cmdk__list" role="listbox" aria-label="指令檢索結果">
          {grouped.length === 0 ? (
            <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              找不到符合「{query}」的指令或標的
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.category}>
                <div className="noir-cmdk__group-label">{group.label}</div>
                {group.items.map((item) => {
                  runningIndex += 1;
                  const idx = runningIndex;
                  const isActive = idx === safeActiveIndex;
                  return (
                    <button
                      key={item.id}
                      id={`noir-cmdk-opt-${item.id}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      className={`noir-cmdk__row${isActive ? ' noir-cmdk__row--active' : ''}`}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => executeItem(item)}
                    >
                      <span>{item.label}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        {item.badge && <span className="noir-rail__badge">{item.badge}</span>}
                        {isActive && <CornerDownLeft size={13} color="var(--accent-primary)" aria-hidden={true} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="noir-cmdk__footer">
          <span>↑↓ 移動焦點 · Enter 執行 · Esc 關閉</span>
          <span className="mono">{flatVisible.length} 項可用</span>
        </div>
      </div>
    </ModalShell>
  );
};
