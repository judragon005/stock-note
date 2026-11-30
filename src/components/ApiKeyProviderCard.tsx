import React from 'react';
import {
  ApiKeyItem,
  ProviderType,
  KeyHealthStatus,
  computeKeyHealthStatus,
} from '../engine/apiKeyPoolTypes';
import { maskApiKey } from '../engine/apiKeyStorage';
import {
  Plus,
  RefreshCw,
  Trash2,
  Power,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';

export interface ProviderMetaInfo {
  id: ProviderType;
  label: string;
  tag: string;
  desc: string;
  defaultQuota: number;
  docUrl?: string;
}

export interface ApiKeyProviderCardProps {
  providerMeta: ProviderMetaInfo;
  selectedProvider: ProviderType;
  filteredKeys: ApiKeyItem[];
  newKeyInput: string;
  setNewKeyInput: (val: string) => void;
  newAliasInput: string;
  setNewAliasInput: (val: string) => void;
  customQuotaInput: string;
  setCustomQuotaInput: (val: string) => void;
  onAddKeyToPool: (e: React.FormEvent) => void;
  onToggleEnabled: (item: ApiKeyItem) => void;
  onDeleteKey: (id: string) => void;
  onProbeKey: (item: ApiKeyItem) => void;
  onProbeSec?: () => void;
  isProbing: Record<string, boolean>;
  probeResults: Record<string, { status: KeyHealthStatus; message: string }>;
  cooldownSecs: Record<string, number>;
  isNasMode?: boolean;
}

function resolveHealthDotTone(
  health: KeyHealthStatus,
  enabled: boolean
): 'ok' | 'warn' | 'danger' | 'idle' {
  if (!enabled) return 'idle';
  if (health === 'HEALTHY') return 'ok';
  if (health === 'COOLING_DOWN' || health === 'RATE_LIMITED' || health === 'QUOTA_EXHAUSTED') {
    return 'warn';
  }
  return 'danger';
}

export const ApiKeyProviderCard: React.FC<ApiKeyProviderCardProps> = ({
  providerMeta,
  selectedProvider,
  filteredKeys,
  newKeyInput,
  setNewKeyInput,
  newAliasInput,
  setNewAliasInput,
  customQuotaInput,
  setCustomQuotaInput,
  onAddKeyToPool,
  onToggleEnabled,
  onDeleteKey,
  onProbeKey,
  onProbeSec,
  isProbing,
  probeResults,
  cooldownSecs,
  isNasMode = false,
}) => {
  const secProbing = Boolean(isProbing['sec']);
  const secProbe = probeResults['sec'];
  const secCooldown = cooldownSecs['sec'] || 0;

  return (
    <div
      data-testid={`card-provider-${selectedProvider}`}
      className="cockpit-card cockpit-card--elevated"
    >
      {/* 供應商功能描述與申請指引 */}
      <div className="cockpit-card__header">
        <div>
          <h4 className="cockpit-card__title">{providerMeta.tag}</h4>
          <p className="cockpit-card__subtitle">{providerMeta.desc}</p>
        </div>
        {providerMeta.docUrl && (
          <a
            href={providerMeta.docUrl}
            target="_blank"
            rel="noreferrer"
            className="cockpit-btn cockpit-btn--ghost"
          >
            <span>官方申請指南</span>
            <ExternalLink size={12} aria-hidden="true" />
          </a>
        )}
      </div>

      {selectedProvider === 'sec' ? (
        <div className="cockpit-list">
          <div className="cockpit-banner cockpit-banner--ok">
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', lineHeight: 1.6 }}>
              <ShieldCheck size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>SEC EDGAR 官方全透明開放端點</strong>：系統已內建符合美國證管會規範之合規識別標頭（
                <code className="mono">StockTracker/1.0 User-Agent</code>
                ），永久免費無需 Key，即可查閱所有美股上市公司之 10-K / 10-Q 原始財報與營收數據。
              </div>
            </div>
            <button
              type="button"
              data-testid="btn-probe-sec"
              className="cockpit-btn"
              onClick={() => onProbeSec?.()}
              disabled={secProbing || secCooldown > 0}
              style={{ flexShrink: 0 }}
            >
              <RefreshCw
                size={12}
                className={secProbing ? 'spin-animation' : ''}
                aria-hidden="true"
              />
              <span>
                {secProbing
                  ? '驗證中...'
                  : secCooldown > 0
                  ? `冷卻 (${secCooldown}s)`
                  : '驗證 SEC 連線'}
              </span>
            </button>
          </div>
          {secProbe && (
            <div
              data-testid="sec-probe-result"
              className={`cockpit-banner ${
                secProbe.status === 'HEALTHY'
                  ? 'cockpit-banner--ok'
                  : secProbe.status === 'COOLING_DOWN'
                  ? 'cockpit-banner--warn'
                  : 'cockpit-banner--danger'
              }`}
            >
              <span>{secProbe.message}</span>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* 統一新增金鑰至金鑰池表單 */}
          <form onSubmit={onAddKeyToPool} className="cockpit-card">
            <div className="cockpit-card__subtitle" style={{ margin: 0, fontWeight: 700 }}>
              新增金鑰至金鑰池（{isNasMode ? '加密存入 NAS 獨立金鑰庫' : '支援多帳號輪替調度'}）
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: '8px',
                alignItems: 'center',
              }}
            >
              <input
                type="password"
                data-testid="input-new-pool-key"
                className="cockpit-input mono"
                value={newKeyInput}
                onChange={(e) => setNewKeyInput(e.target.value)}
                placeholder={`輸入 ${providerMeta.label} API Key / Token...`}
                required
              />
              <input
                type="text"
                data-testid="input-new-pool-alias"
                className="cockpit-input"
                value={newAliasInput}
                onChange={(e) => setNewAliasInput(e.target.value)}
                placeholder="別名 (例: 主帳號 / 備用 2)"
              />
              <input
                type="number"
                data-testid="input-new-pool-quota"
                className="cockpit-input mono"
                value={customQuotaInput}
                onChange={(e) => setCustomQuotaInput(e.target.value)}
                placeholder={`配額 (${providerMeta.defaultQuota})`}
              />
              <button
                type="submit"
                data-testid="btn-add-pool-key"
                className="cockpit-btn cockpit-btn--primary"
              >
                <Plus size={14} aria-hidden="true" />
                <span>加入金鑰池</span>
              </button>
            </div>
          </form>

          {/* 金鑰池清單與測活狀態 */}
          <div className="cockpit-list">
            <div className="cockpit-card__header">
              <span className="cockpit-card__subtitle" style={{ margin: 0, fontWeight: 700 }}>
                目前已註冊金鑰清單 ({filteredKeys.length} 組)
              </span>
              <span className="cockpit-card__subtitle" style={{ margin: 0 }}>
                系統遭遇 429 限流時將自動切換下一組已啟用之有效金鑰
              </span>
            </div>

            {filteredKeys.length === 0 ? (
              <div
                data-testid="empty-keys-notice"
                className="cockpit-banner"
                style={{ justifyContent: 'center', padding: '20px' }}
              >
                尚未登記 {providerMeta.label} 金鑰。請於上方表單輸入以新增至金鑰池。
              </div>
            ) : (
              filteredKeys.map((item) => {
                const enabled = item.enabled !== false;
                const probe = probeResults[item.id];
                const currentHealth = probe?.status || computeKeyHealthStatus(item);
                const probing = Boolean(isProbing[item.id]);
                const cooldown = cooldownSecs[item.id] || 0;
                const dotTone = resolveHealthDotTone(currentHealth, enabled);

                return (
                  <div
                    key={item.id}
                    data-testid={`key-item-${item.id}`}
                    className="cockpit-row"
                    style={{ opacity: enabled ? 1 : 0.72 }}
                  >
                    {/* 左側：狀態圓點、遮罩 Token 與別名 */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <span
                        className={`cockpit-dot cockpit-dot--${dotTone}`}
                        aria-hidden="true"
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span className="mono" style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                            {maskApiKey(item.key)}
                          </span>
                          {item.alias && (
                            <span className="settings-rail__badge">{item.alias}</span>
                          )}
                          {!enabled && (
                            <span className="settings-status-pill">停用中</span>
                          )}
                        </div>
                        <div
                          className="cockpit-card__subtitle"
                          style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '3px' }}
                        >
                          {!isNasMode && <span className="mono">今日調用: {item.totalRequestsToday} 次</span>}
                          <span className="mono">
                            上限: {item.dailyQuotaLimit === -1 ? '無限制' : `${item.dailyQuotaLimit} 次`}
                          </span>
                          {probe && (
                            <span
                              style={{
                                color:
                                  currentHealth === 'HEALTHY'
                                    ? '#34d399'
                                    : currentHealth === 'COOLING_DOWN' || currentHealth === 'RATE_LIMITED'
                                    ? '#fbbf24'
                                    : '#f87171',
                              }}
                            >
                              {probe.message}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 右側：啟用/停用切換、測活與刪除操作 */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        data-testid={`btn-toggle-enabled-${item.id}`}
                        onClick={() => onToggleEnabled(item)}
                        className={`cockpit-btn ${enabled ? 'settings-status-pill--ok' : ''}`}
                        title={enabled ? '點擊停用此金鑰' : '點擊啟用此金鑰'}
                      >
                        <Power size={12} aria-hidden="true" />
                        <span>{enabled ? '已啟用' : '啟用'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`btn-probe-${item.id}`}
                        onClick={() => onProbeKey(item)}
                        disabled={probing || cooldown > 0}
                        className="cockpit-btn"
                        title={cooldown > 0 ? `冷卻保護中，剩餘 ${cooldown} 秒` : '測試連線 (消耗 1 次外部請求)'}
                      >
                        <RefreshCw
                          size={12}
                          className={probing ? 'spin-animation' : ''}
                          aria-hidden="true"
                        />
                        <span>{probing ? '檢測中...' : cooldown > 0 ? `冷卻 (${cooldown}s)` : '測活'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`btn-delete-${item.id}`}
                        onClick={() => onDeleteKey(item.id)}
                        className="cockpit-btn cockpit-btn--danger"
                        title="安全移除金鑰"
                        aria-label={`移除金鑰 ${item.alias || maskApiKey(item.key)}`}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
};
