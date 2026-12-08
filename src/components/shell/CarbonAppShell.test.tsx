import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  UI_SHELL_STORAGE_KEY,
  RAIL_COLLAPSED_STORAGE_KEY,
  resolveUiShellMode,
  persistUiShellMode,
  resolveInitialRailCollapsed,
} from './shellPreferences';
import { CarbonAppShell, buildOverflowActionItems } from './CarbonAppShell';
import { assertActionSurfaceCoverage } from './actionSurfaceLedger';
import { BACKUP_LOCAL_STORAGE_KEYS } from '../../utils/backupStorageRegistry';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

describe('Spec 0253 T03: CarbonAppShell 雙軌旁路與 18 項控制無損三層映射', () => {
  describe('shellPreferences: 雙軌模式與視口自適應左軌折疊契約', () => {
    it('未指定時預設 v10，?shell=v9 立即覆蓋為 v9，且支援本機儲存寫入與讀取', () => {
      const storage = createMemoryStorage();
      expect(resolveUiShellMode('', storage)).toBe('v10');
      expect(resolveUiShellMode('?shell=v9', storage)).toBe('v9');
      persistUiShellMode('v9', storage);
      expect(resolveUiShellMode('', storage)).toBe('v9');
      expect(resolveUiShellMode('?shell=v10', storage)).toBe('v10');
    });

    it('1024px–1366px 視口預設折疊為 60px，960px 與 1440px 不預折，且尊重使用者手動偏好', () => {
      expect(resolveInitialRailCollapsed(960, createMemoryStorage())).toBe(false);
      expect(resolveInitialRailCollapsed(1024, createMemoryStorage())).toBe(true);
      expect(resolveInitialRailCollapsed(1280, createMemoryStorage())).toBe(true);
      expect(resolveInitialRailCollapsed(1366, createMemoryStorage())).toBe(true);
      expect(resolveInitialRailCollapsed(1440, createMemoryStorage())).toBe(false);
      expect(
        resolveInitialRailCollapsed(1280, createMemoryStorage({ [RAIL_COLLAPSED_STORAGE_KEY]: 'false' }))
      ).toBe(false);
      expect(
        resolveInitialRailCollapsed(1440, createMemoryStorage({ [RAIL_COLLAPSED_STORAGE_KEY]: 'true' }))
      ).toBe(true);
    });

    it('裝置視口偏好鍵不得納入跨裝置帳本 BackupStorageRegistry', () => {
      const backupKeys = BACKUP_LOCAL_STORAGE_KEYS.map((entry) => entry.key);
      expect(backupKeys).not.toContain(UI_SHELL_STORAGE_KEY);
      expect(backupKeys).not.toContain(RAIL_COLLAPSED_STORAGE_KEY);
    });
  });

  describe('CarbonAppShell: 18 項動作表面 100% 覆蓋與 4 群組 14 工作區契約', () => {
    it('渲染 v10 外殼時應完整呈現 4 群組 14 頁籤、全部 18 項動作表面與動態徽章，且零功能性 Emoji', () => {
      const html = renderToStaticMarkup(
        <CarbonAppShell
          activeTab="portfolio"
          onChangeTab={vi.fn()}
          holdingsCount={7}
          tradesCount={88}
          accountsCount={3}
          dividendTradesCount={12}
          receivableDividendsCount={3}
          cashTransactionsCount={24}
          totalSavedFriction={4500}
          currentMarket="ALL"
          onSelectMarket={vi.fn()}
          accounts={[
            {
              id: 'acc-1',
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
          isPrivacyMasked={false}
          onTogglePrivacyMask={vi.fn()}
          isRefreshing={false}
          lastUpdated={new Date('2026-12-08T10:15:30+08:00').getTime()}
          marketStatus={{ isTWOpen: true, isUSOpen: false, isAnyOpen: true }}
          onRefreshAll={vi.fn()}
          onOpenCommandPalette={vi.fn()}
          onOpenTradeModal={vi.fn()}
          onOpenScannerModal={vi.fn()}
          onExportJSON={vi.fn()}
          onExportCSV={vi.fn()}
          onOpenImportModal={vi.fn()}
          onNavigateToSettings={vi.fn()}
          onOpenBrokerAccounts={vi.fn()}
          onOpenFrictionCenter={vi.fn()}
        >
          <div data-testid="workspace-content">Portfolio Canvas</div>
        </CarbonAppShell>
      );

      expect(html).toContain('data-ui-shell="v10"');
      expect(html).toContain('指揮中心');
      expect(html).toContain('深度分析');
      expect(html).toContain('現金流與帳本');
      expect(html).toContain('系統治理');
      expect(html).toContain('投資組合與庫存');
      expect(html).toContain('主力戰情室');
      expect(html).toContain('設定與湖倉金鑰');
      expect(html).toContain('Portfolio Canvas');
      expect(html).toContain('32.18');
      expect(html).toContain('台股紅漲綠跌');
      expect(html).toContain('新增交易');
      expect(html).toContain('aria-pressed="true"');
      expect(html).toContain('aria-expanded="false"');

      // 驗證頂部／左軌已渲染表面 + 溢出選單宣告清單合計 100% 覆蓋全部 18 項 Action Surface ID
      const renderedSurfaces = Array.from(html.matchAll(/data-action-surface="([^"]+)"/g)).map((m) => m[1]);
      const overflowSurfaces = buildOverflowActionItems({
        isPrivacyMasked: false,
        onTogglePrivacyMask: vi.fn(),
        onOpenScannerModal: vi.fn(),
        onOpenImportModal: vi.fn(),
        onExportJSON: vi.fn(),
        onExportCSV: vi.fn(),
        onOpenBrokerAccounts: vi.fn(),
        onOpenFrictionCenter: vi.fn(),
      }).map((i) => i.id);

      expect(assertActionSurfaceCoverage([...renderedSurfaces, ...overflowSurfaces])).toEqual({
        complete: true,
        missing: [],
      });

      // 驗證 Carbon Shell 無裝飾性功能 Emoji（排除外部徽章元件本身未於 Wave 0 抽換之國旗）
      expect(html).not.toContain('🐢');
      expect(html).not.toContain('🔴');
      expect(html).not.toContain('🟢');
      expect(html).not.toContain('⚡');
      expect(html).not.toContain('🏦');
      expect(html).not.toContain('⚖️');
      expect(html).not.toContain('👁️');
    });
  });
});
