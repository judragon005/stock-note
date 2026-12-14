import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  RAIL_COLLAPSED_STORAGE_KEY,
  resolveInitialRailCollapsed,
} from './shellPreferences';

declare const require: (id: string) => any;
declare const __dirname: string;
import { CarbonAppShell, buildOverflowActionItems } from './CarbonAppShell';
import {
  assertActionSurfaceCoverage,
  formatQuoteUpdateTime,
  getColorThemeLabel,
  getColorThemeTooltip,
} from './actionSurfaceLedger';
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

describe('Spec 0253 T03 / T12: CarbonAppShell 單軌與 18 項控制無損三層映射', () => {
  describe('shellPreferences: 視口自適應左軌折疊契約', () => {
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
      expect(backupKeys).not.toContain(RAIL_COLLAPSED_STORAGE_KEY);
    });
  });

  describe('極性標籤、Tooltip 與市價更新時間格式化純函式 (PRD #0071 / #0138 / Spec 0253 T02)', () => {
    it('getColorThemeLabel 應回傳無 Emoji 純淨標籤文案', () => {
      expect(getColorThemeLabel('taiwan')).toBe('台股紅漲綠跌');
      expect(getColorThemeLabel('international')).toBe('國際綠漲紅跌');
    });

    it('getColorThemeTooltip 應提示當前模式與切換目標', () => {
      const twTooltip = getColorThemeTooltip('taiwan');
      expect(twTooltip).toContain('目前模式：台股習慣 (紅漲綠跌)');
      expect(twTooltip).toContain('點擊切換為：國際/美股習慣 (綠漲紅跌)');

      const intlTooltip = getColorThemeTooltip('international');
      expect(intlTooltip).toContain('目前模式：國際/美股習慣 (綠漲紅跌)');
      expect(intlTooltip).toContain('點擊切換為：台股習慣 (紅漲綠跌)');
    });

    it('formatQuoteUpdateTime 應格式化為 HH:mm:ss 並對空值回傳空字串', () => {
      const timestamp = new Date('2026-09-24T12:50:21+08:00').getTime();
      expect(formatQuoteUpdateTime(timestamp)).toBe('12:50:21');
      expect(formatQuoteUpdateTime(null)).toBe('');
      expect(formatQuoteUpdateTime(undefined)).toBe('');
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

      expect(html).not.toContain('🐢');
      expect(html).not.toContain('🔴');
      expect(html).not.toContain('🟢');
      expect(html).not.toContain('⚡');
      expect(html).not.toContain('🏦');
      expect(html).not.toContain('⚖️');
      expect(html).not.toContain('👁️');
    });

    it('行動版防水平溢位與指令面板寬度收斂契約 (.noir-shell overflow-x: clip & .noir-cmdk__input min-width: 0)', () => {
      const fs = require('node:fs');
      const path = require('node:path');
      const css = fs.readFileSync(
        path.resolve(__dirname, '..', '..', 'styles', 'noir-shell.css'),
        'utf8'
      );

      expect(css).toMatch(/\.noir-shell\s*\{[^}]*overflow-x:\s*clip;/);
      expect(css).toMatch(/\.noir-main\s*\{[^}]*overflow-x:\s*clip;/);
      expect(css).toMatch(/\.noir-cmdk__input\s*\{[^}]*min-width:\s*0;/);
    });
  });
});
