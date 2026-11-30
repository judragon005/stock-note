import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ApiKeyProviderCard } from './ApiKeyProviderCard';
import { PROVIDER_CONFIGS } from './UnifiedApiKeyManager';
import { createDefaultApiKeyItem } from '../engine/apiKeyPoolTypes';

describe('ApiKeyProviderCard - 通用金鑰供應商配置呈現元件 (Spec 0252 T05/T06)', () => {
  it('1. 對於 SEC EDGAR 應呈現免 Key 官方全透明開放端點提示', () => {
    const html = renderToStaticMarkup(
      <ApiKeyProviderCard
        providerMeta={PROVIDER_CONFIGS.sec}
        selectedProvider="sec"
        filteredKeys={[]}
        newKeyInput=""
        setNewKeyInput={vi.fn()}
        newAliasInput=""
        setNewAliasInput={vi.fn()}
        customQuotaInput=""
        setCustomQuotaInput={vi.fn()}
        onAddKeyToPool={vi.fn()}
        onToggleEnabled={vi.fn()}
        onDeleteKey={vi.fn()}
        onProbeKey={vi.fn()}
        isProbing={{}}
        probeResults={{}}
        cooldownSecs={{}}
      />
    );

    expect(html).toContain('SEC EDGAR 官方全透明開放端點');
    expect(html).toContain('永久免費無需 Key');
    expect(html).toContain('data-testid="btn-probe-sec"');
    expect(html).not.toContain('💡');
  });

  it('1b. SEC EDGAR 連線驗證中應使用 .spin-animation 且顯示探測結果', () => {
    const html = renderToStaticMarkup(
      <ApiKeyProviderCard
        providerMeta={PROVIDER_CONFIGS.sec}
        selectedProvider="sec"
        filteredKeys={[]}
        newKeyInput=""
        setNewKeyInput={vi.fn()}
        newAliasInput=""
        setNewAliasInput={vi.fn()}
        customQuotaInput=""
        setCustomQuotaInput={vi.fn()}
        onAddKeyToPool={vi.fn()}
        onToggleEnabled={vi.fn()}
        onDeleteKey={vi.fn()}
        onProbeKey={vi.fn()}
        onProbeSec={vi.fn()}
        isProbing={{ sec: true }}
        probeResults={{ sec: { status: 'HEALTHY', message: 'SEC EDGAR 端點連線正常 (88ms)' } }}
        cooldownSecs={{}}
      />
    );

    expect(html).toContain('spin-animation');
    expect(html).not.toContain('animate-spin');
    expect(html).toContain('SEC EDGAR 端點連線正常 (88ms)');
  });

  it('2. 應統一由金鑰池操作：移除重複的主要金鑰 onBlur 輸入框與設為主要按鈕，提供啟用/停用切換與零二次遮罩', () => {
    const vaultMaskedItem = createDefaultApiKeyItem('finmind', '••••1234', {
      alias: 'NAS 主帳號',
      dailyQuotaLimit: 300,
      enabled: true,
    });
    const disabledItem = createDefaultApiKeyItem('finmind', '••••9876', {
      alias: '備用停用帳號',
      dailyQuotaLimit: 300,
      enabled: false,
    });

    const html = renderToStaticMarkup(
      <ApiKeyProviderCard
        providerMeta={PROVIDER_CONFIGS.finmind}
        selectedProvider="finmind"
        filteredKeys={[vaultMaskedItem, disabledItem]}
        newKeyInput=""
        setNewKeyInput={vi.fn()}
        newAliasInput=""
        setNewAliasInput={vi.fn()}
        customQuotaInput=""
        setCustomQuotaInput={vi.fn()}
        onAddKeyToPool={vi.fn()}
        onToggleEnabled={vi.fn()}
        onDeleteKey={vi.fn()}
        onProbeKey={vi.fn()}
        isProbing={{}}
        probeResults={{}}
        cooldownSecs={{ [vaultMaskedItem.id]: 18 }}
        isNasMode={true}
      />
    );

    // 確認卡片與金鑰池表單存在
    expect(html).toContain('data-testid="card-provider-finmind"');
    expect(html).toContain('data-testid="input-new-pool-key"');
    expect(html).toContain('data-testid="btn-add-pool-key"');

    // 嚴禁出現重複的主要金鑰 onBlur 輸入框與「設為主要」誤寫本地池按鈕
    expect(html).not.toContain('data-testid="input-primary-key"');
    expect(html).not.toContain('當前主要作用金鑰');
    expect(html).not.toContain('設為主要');
    expect(html).not.toContain('★ 主要金鑰');

    // 零二次遮罩：原樣呈現 ••••1234 與 ••••9876，絕不出現 •***4
    expect(html).toContain('••••1234');
    expect(html).toContain('••••9876');
    expect(html).not.toContain('•***4');
    expect(html).not.toContain('•***6');

    // 啟用/停用切換按鈕、測活冷卻計時與刪除按鈕皆正確呈現
    expect(html).toContain(`data-testid="btn-toggle-enabled-${vaultMaskedItem.id}"`);
    expect(html).toContain(`data-testid="btn-toggle-enabled-${disabledItem.id}"`);
    expect(html).toContain('停用中');
    expect(html).toContain('冷卻 (18s)');
    expect(html).toContain(`data-testid="btn-delete-${vaultMaskedItem.id}"`);

    // Spec 0252 PR-2: 暗艙語意 class、零 Emoji、無 animate-spin
    expect(html).toContain('cockpit-card');
    expect(html).toContain('cockpit-row');
    expect(html).not.toContain('animate-spin');
    expect(html).not.toContain('➕');
  });
});
