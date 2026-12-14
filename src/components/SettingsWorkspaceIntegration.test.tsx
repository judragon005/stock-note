import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SettingsWorkspace, SETTINGS_DOMAIN_NAV } from './SettingsWorkspace';
import type { ApiKeysConfig, BrokerAccount, FrictionSummary } from '../types/stock';

const mockAccounts: BrokerAccount[] = [
  {
    id: 'acc-1',
    name: '國泰證券',
    market: 'TW',
    feeRate: 0.001425,
    discountRate: 0.28,
    minFee: 1,
    taxRate: 0.003,
    color: '#10b981',
    isDefault: true,
  },
];

const mockFriction: FrictionSummary = {
  totalBuyFee: 100,
  totalSellFee: 100,
  totalSellTax: 300,
  totalFeeSavedByDiscount: 250,
  totalRealizedFriction: 500,
  totalEstimatedFutureTax: 0,
  totalEstimatedFutureFee: 0,
  totalEstimatedFutureFriction: 0,
  frictionImpactPercent: 1.5,
  totalTWDividendTax: 0,
  totalUSDividendTax: 0,
  totalUSDividendTaxInTWD: 0,
};

const mockApiKeys: ApiKeysConfig = {
  finmindToken: 'fm_token_123',
  fmpApiKey: 'fmp_key_456',
};

describe('Spec 0252 Seam 4: SettingsWorkspace Obsidian Dark Cockpit 四域控制平面整合測試', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('應渲染 48px 健康摘要條與頂部橫向 4 域膠囊導覽（brokers / credentials / lakehouse / vault）', () => {
    expect(SETTINGS_DOMAIN_NAV.map((n) => n.id)).toEqual([
      'brokers',
      'credentials',
      'lakehouse',
      'vault',
    ]);

    const html = renderToStaticMarkup(
      <SettingsWorkspace
        trades={[]}
        accounts={mockAccounts}
        cashTransactions={[]}
        loanRecords={[]}
        frictionSummary={mockFriction}
        apiKeys={mockApiKeys}
        onSaveAccounts={vi.fn()}
        onSaveApiKeys={vi.fn()}
      />
    );

    expect(html).toContain('data-testid="settings-cockpit"');
    expect(html).toContain('data-testid="status-runtime-mode"');
    expect(html).toContain('data-testid="status-idb-health"');
    expect(html).toContain('data-testid="settings-rail-brokers"');
    expect(html).toContain('data-testid="settings-rail-credentials"');
    expect(html).toContain('data-testid="settings-rail-lakehouse"');
    expect(html).toContain('data-testid="settings-rail-vault"');
    // 預設進入 brokers 分頁
    expect(html).toContain('id="settings-panel-brokers"');
    expect(html).toContain('國泰證券');
  });

  it('initialTab="credentials" 應直達憑證網格並掛載 UnifiedApiKeyManager（零舊死碼）', () => {
    const html = renderToStaticMarkup(
      <SettingsWorkspace
        trades={[]}
        accounts={mockAccounts}
        apiKeys={mockApiKeys}
        onSaveAccounts={vi.fn()}
        onSaveApiKeys={vi.fn()}
        initialTab="credentials"
      />
    );

    expect(html).toContain('id="settings-panel-credentials"');
    expect(html).toContain('data-testid="unified-api-key-manager"');
    expect(html).not.toContain('id="api-key-pool-section"');
  });

  it('initialTab="lakehouse" 應直達湖倉排程與遙測分頁', () => {
    const html = renderToStaticMarkup(
      <SettingsWorkspace
        trades={[]}
        accounts={mockAccounts}
        apiKeys={mockApiKeys}
        onSaveAccounts={vi.fn()}
        onSaveApiKeys={vi.fn()}
        initialTab="lakehouse"
      />
    );

    expect(html).toContain('id="settings-panel-lakehouse"');
  });

  it('initialTab="vault" 應直達備份、時光機與快取字典分頁', () => {
    const html = renderToStaticMarkup(
      <SettingsWorkspace
        trades={[]}
        accounts={mockAccounts}
        apiKeys={mockApiKeys}
        onSaveAccounts={vi.fn()}
        onSaveApiKeys={vi.fn()}
        initialTab="vault"
      />
    );

    expect(html).toContain('id="settings-panel-vault"');
    expect(html).toContain('Danger Zone');
  });
});
