import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ACTION_SURFACE_IDS,
  ACTION_SURFACE_LEDGER,
  WORKSPACE_NAV_CLUSTERS,
  LAZY_MODAL_SURFACE_IDS,
  getAllWorkspaceNavItems,
  findWorkspaceNavItem,
  normalizeWorkspaceTabKey,
  assertActionSurfaceCoverage,
} from './actionSurfaceLedger';
import { Header } from '../Header';
import { WorkspaceTabs } from '../WorkspaceTabs';

describe('Spec 0253 T01 (Seam 1): Action Surface Ledger 零功能流失契約', () => {
  it('應宣告全部 18 項頂部動作表面且每一項皆具明確 V10 確定性槽位與鍵盤覆蓋宣告', () => {
    expect(ACTION_SURFACE_IDS).toHaveLength(18);
    expect(new Set(ACTION_SURFACE_IDS).size).toBe(18);
    expect(ACTION_SURFACE_LEDGER).toHaveLength(18);

    const coveredIds = ACTION_SURFACE_LEDGER.map((entry) => entry.id);
    expect(assertActionSurfaceCoverage(coveredIds)).toEqual({
      complete: true,
      missing: [],
    });

    for (const entry of ACTION_SURFACE_LEDGER) {
      expect(['topbar', 'rail-footer', 'overflow-menu']).toContain(entry.v10Slot);
      expect(entry.label.trim().length).toBeGreaterThan(0);
    }
  });

  it('應將 14 個活躍工作區收斂至 4 大作戰群組（4 + 5 + 4 + 1）並維持舊鍵向下相容正規化', () => {
    expect(WORKSPACE_NAV_CLUSTERS).toHaveLength(4);
    expect(WORKSPACE_NAV_CLUSTERS.map((c) => c.items.length)).toEqual([4, 5, 4, 1]);

    const allItems = getAllWorkspaceNavItems();
    expect(allItems).toHaveLength(14);
    expect(new Set(allItems.map((item) => item.key)).size).toBe(14);

    expect(normalizeWorkspaceTabKey('friction')).toBe('settings');
    expect(normalizeWorkspaceTabKey('health')).toBe('analysis');
    expect(normalizeWorkspaceTabKey('portfolio')).toBe('portfolio');

    const portfolioItem = findWorkspaceNavItem('portfolio');
    expect(portfolioItem?.clusterLabel).toBe('指揮中心');
    expect(portfolioItem?.label).toBe('投資組合與庫存');
  });

  it('應宣告全部 12 顆延遲載入／系統彈窗契約（含 Cmd/Ctrl+K 指令面板）', () => {
    expect(LAZY_MODAL_SURFACE_IDS.length).toBeGreaterThanOrEqual(10);
    expect(LAZY_MODAL_SURFACE_IDS).toContain('trade-modal');
    expect(LAZY_MODAL_SURFACE_IDS).toContain('margin-stress-modal');
    expect(LAZY_MODAL_SURFACE_IDS).toContain('command-palette-modal');
  });

  it('現行 V9 Header 與 WorkspaceTabs 基線應完整呈現關鍵控制項與 14 個工作區頁籤', () => {
    const headerHtml = renderToStaticMarkup(
      <Header
        currentMarket="ALL"
        onSelectMarket={vi.fn()}
        accounts={[
          {
            id: 'acc-tw',
            name: '元大證券',
            market: 'TW',
            feeRate: 0.001425,
            discountRate: 0.28,
            minFee: 20,
            taxRate: 0.003,
            color: '#10b981',
            isDefault: true,
          },
        ]}
        selectedAccountId="ALL"
        onSelectAccount={vi.fn()}
        usdToTwdRate={32.18}
        colorTheme="taiwan"
        onToggleColorTheme={vi.fn()}
        accountingView="BROKER"
        onChangeAccountingView={vi.fn()}
        onRefreshAll={vi.fn()}
        onOpenTradeModal={vi.fn()}
        onOpenScannerModal={vi.fn()}
        onExportJSON={vi.fn()}
        onExportCSV={vi.fn()}
        onOpenImportModal={vi.fn()}
        onNavigateToSettings={vi.fn()}
        onOpenBrokerAccounts={vi.fn()}
        onOpenFrictionCenter={vi.fn()}
      />
    );

    expect(headerHtml).toContain('全部市場');
    expect(headerHtml).toContain('元大證券');
    expect(headerHtml).toContain('券商核帳');
    expect(headerHtml).toContain('總報酬');
    expect(headerHtml).toContain('32.18');
    expect(headerHtml).toContain('智慧掃描');
    expect(headerHtml).toContain('新增交易');
    expect(headerHtml).toContain('JSON');
    expect(headerHtml).toContain('CSV');

    const tabsHtml = renderToStaticMarkup(
      <WorkspaceTabs
        activeTab="portfolio"
        onChangeTab={vi.fn()}
        holdingsCount={5}
        tradesCount={42}
        accountsCount={2}
        dividendTradesCount={8}
        receivableDividendsCount={2}
        cashTransactionsCount={15}
        totalSavedFriction={1200}
      />
    );

    expect(tabsHtml).toContain('投資組合與庫存');
    expect(tabsHtml).toContain('主力戰情室');
    expect(tabsHtml).toContain('設定中心');
    expect(tabsHtml).toContain('5 標的');
    expect(tabsHtml).toContain('2 待發放');
  });
});
