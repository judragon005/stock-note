import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CommandPaletteModal,
  buildCommandPaletteItems,
  filterCommandPaletteItems,
  shouldToggleCommandPaletteOnKeyDown,
} from './CommandPaletteModal';
import { createOverlayKernel } from '../common/ModalShell';

describe('Spec 0253 T04 (Seam 2): S15 零依賴 Cmd/Ctrl+K 指令面板與疊層鎖保護', () => {
  it('shouldToggleCommandPaletteOnKeyDown 僅放行 Cmd/Ctrl+K，絕不放行裸單鍵、IME 組字或 closeLocked 狀態', () => {
    expect(shouldToggleCommandPaletteOnKeyDown({ key: 'k', metaKey: true, ctrlKey: false }, false)).toBe(true);
    expect(shouldToggleCommandPaletteOnKeyDown({ key: 'K', metaKey: false, ctrlKey: true }, false)).toBe(true);
    // 禁用無修飾鍵之裸單鍵快捷鍵（防表單／中文輸入誤觸）
    expect(shouldToggleCommandPaletteOnKeyDown({ key: 'k', metaKey: false, ctrlKey: false }, false)).toBe(false);
    expect(shouldToggleCommandPaletteOnKeyDown({ key: 'n', metaKey: false, ctrlKey: false }, false)).toBe(false);
    // IME 組字期間不可誤觸
    expect(
      shouldToggleCommandPaletteOnKeyDown({ key: 'k', metaKey: true, ctrlKey: false, isComposing: true }, false)
    ).toBe(false);
    // 存在不可關閉鎖定彈窗時不得搶焦點
    expect(shouldToggleCommandPaletteOnKeyDown({ key: 'k', metaKey: true, ctrlKey: false }, true)).toBe(false);
  });

  it('OverlayKernel 應正確追蹤 closeLocked 狀態供指令面板防搶焦點判定', () => {
    const kernel = createOverlayKernel();
    const id = Symbol('critical-e2ee');
    kernel.register(id);
    expect(kernel.hasLockedOverlay()).toBe(false);
    kernel.setCloseLocked(id, true);
    expect(kernel.hasLockedOverlay()).toBe(true);
    kernel.unregister(id);
    expect(kernel.hasLockedOverlay()).toBe(false);
  });

  it('buildCommandPaletteItems 應涵蓋 4 類檢索（14 工作區、4 設定子域、全域動作含隱私遮罩、持倉標的直達）', () => {
    const onSelectTab = vi.fn();
    const onOpenSettingsDomain = vi.fn();
    const onTogglePrivacyMask = vi.fn();
    const onOpenAiForceSymbol = vi.fn();
    const onOpenAnalysisSymbol = vi.fn();

    const items = buildCommandPaletteItems({
      onSelectTab,
      onOpenSettingsDomain,
      onOpenTradeModal: vi.fn(),
      onRefreshAll: vi.fn(),
      onOpenScannerModal: vi.fn(),
      onOpenImportModal: vi.fn(),
      onExportJSON: vi.fn(),
      onExportCSV: vi.fn(),
      onSelectMarket: vi.fn(),
      onToggleColorTheme: vi.fn(),
      onChangeAccountingView: vi.fn(),
      accountingView: 'BROKER',
      isPrivacyMasked: false,
      onTogglePrivacyMask,
      holdings: [
        { symbol: '2330', name: '台積電', market: 'TW' },
        { symbol: 'NVDA', name: 'NVIDIA', market: 'US' },
      ],
      onOpenAiForceSymbol,
      onOpenAnalysisSymbol,
    });

    const workspaces = items.filter((i) => i.category === 'workspace');
    const settings = items.filter((i) => i.category === 'settings');
    const actions = items.filter((i) => i.category === 'action');
    const holdings = items.filter((i) => i.category === 'holding');

    expect(workspaces).toHaveLength(14);
    expect(settings).toHaveLength(4);
    expect(actions.some((a) => a.id === 'action-privacy-mask')).toBe(true);
    expect(holdings.length).toBeGreaterThanOrEqual(4); // 2 標的 x (主力戰情室 + 個股財報)

    // 驗證隱私遮罩與持倉直開動作執行
    actions.find((a) => a.id === 'action-privacy-mask')!.execute();
    expect(onTogglePrivacyMask).toHaveBeenCalledTimes(1);

    const tsmcWar = filterCommandPaletteItems(items, '2330');
    expect(tsmcWar.length).toBe(2);
    tsmcWar[0].execute();
    expect(onOpenAiForceSymbol).toHaveBeenCalledWith('2330', 'TW');

    const nvdaItems = filterCommandPaletteItems(items, 'nvidia');
    expect(nvdaItems.length).toBe(2);
    nvdaItems[1].execute();
    expect(onOpenAnalysisSymbol).toHaveBeenCalledWith('NVDA', 'US');

    const filteredSettings = filterCommandPaletteItems(items, '金鑰');
    expect(filteredSettings.some((i) => i.id === 'settings-credentials')).toBe(true);
  });

  it('渲染開啟狀態時應掛載於 ModalShell (layer="nested", z-index:1100) 且含搜尋輸入框與分類清單', () => {
    const items = buildCommandPaletteItems({
      onSelectTab: vi.fn(),
      onOpenSettingsDomain: vi.fn(),
      onOpenTradeModal: vi.fn(),
      onRefreshAll: vi.fn(),
      onOpenScannerModal: vi.fn(),
      onOpenImportModal: vi.fn(),
      onExportJSON: vi.fn(),
      onExportCSV: vi.fn(),
      onSelectMarket: vi.fn(),
      onToggleColorTheme: vi.fn(),
      onChangeAccountingView: vi.fn(),
      accountingView: 'BROKER',
      isPrivacyMasked: false,
      onTogglePrivacyMask: vi.fn(),
      holdings: [{ symbol: '2330', name: '台積電', market: 'TW' }],
      onOpenAiForceSymbol: vi.fn(),
      onOpenAnalysisSymbol: vi.fn(),
    });

    const html = renderToStaticMarkup(
      <CommandPaletteModal isOpen={true} onClose={vi.fn()} items={items} />
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('z-index:1100');
    expect(html).toContain('data-testid="noir-command-palette"');
    expect(html).toContain('工作區導覽');
    expect(html).toContain('全域動作');
    expect(html).toContain('2330 台積電');
    expect(html).not.toContain('backdrop-filter');
  });
});
