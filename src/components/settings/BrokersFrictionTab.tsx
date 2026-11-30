import React, { useState } from 'react';
import { BrokerAccount, FrictionSummary, MarketType, TradeRecord, USFeeType } from '../../types/stock';
import { TaxComplianceStatus, TwNhiAlertItem } from '../../types/dividend';
import { DEFAULT_BROKER_PRESETS } from '../../utils/storage';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  AlertCircle, Building2, Check, Coins, Edit2, FileText,
  Percent, Plus, Receipt, ShieldAlert, Sparkles, Trash2, TrendingDown, Wrench,
} from 'lucide-react';

export const BROKER_COLOR_SWATCHES = [
  '#10b981', '#38bdf8', '#3b82f6', '#8b5cf6', '#f59e0b', '#f43f5e', '#06b6d4',
] as const;

export interface BrokerFormDraft {
  name: string;
  market: MarketType;
  feeRate: string;
  discountRate: string;
  minFee: string;
  taxRate: string;
  usFeeType: USFeeType;
  color: string;
  isDefault: boolean;
}

export interface BrokersFrictionTabProps {
  accounts: BrokerAccount[];
  onSaveAccounts: (accounts: BrokerAccount[]) => void;
  frictionSummary?: FrictionSummary;
  selectedAccountId?: string;
  onSelectAccount?: (id: string) => void;
  trades?: TradeRecord[];
  onRepairTaxAndFee?: () => void;
  currentMarket?: MarketType | 'ALL';
  usdRate?: number;
  taxComplianceStatus?: TaxComplianceStatus;
  initialFormMode?: 'add' | 'edit' | null;
  initialEditingAccountId?: string | null;
}

const DEFAULT_DRAFT: BrokerFormDraft = {
  name: '', market: 'TW', feeRate: '0.001425', discountRate: '0.28',
  minFee: '1', taxRate: '0.003', usFeeType: 'ZERO_COMMISSION', color: '#10b981', isDefault: false,
};

const draftFromAccount = (acc: BrokerAccount): BrokerFormDraft => ({
  name: acc.name,
  market: acc.market,
  feeRate: String(acc.feeRate),
  discountRate: String(acc.discountRate),
  minFee: String(acc.minFee),
  taxRate: String(acc.taxRate),
  usFeeType: acc.usFeeType ?? 'ZERO_COMMISSION',
  color: acc.color || '#10b981',
  isDefault: Boolean(acc.isDefault),
});

export function parseBoundedNumber(
  raw: string,
  min: number,
  max: number
): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: '欄位不可為空' };
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return { ok: false, error: '請輸入有效數字' };
  if (parsed < min || parsed > max) return { ok: false, error: `數值需介於 ${min} 至 ${max} 之間` };
  return { ok: true, value: parsed };
}

export function buildBrokerAccountFromDraft(
  draft: BrokerFormDraft,
  editingId: string | null,
  accounts: BrokerAccount[]
): { ok: true; account: BrokerAccount; nextAccounts: BrokerAccount[] } | { ok: false; error: string } {
  const trimmedName = draft.name.trim();
  if (!trimmedName) return { ok: false, error: '請輸入券商帳戶名稱' };

  const minFeeRes = parseBoundedNumber(draft.minFee, 0, 100000);
  if (!minFeeRes.ok) return { ok: false, error: `最低手續費：${minFeeRes.error}` };

  let feeRate = 0.001425;
  let discountRate = 1.0;
  let taxRate = 0;

  if (draft.market === 'TW') {
    const discRes = parseBoundedNumber(draft.discountRate, 0, 1);
    if (!discRes.ok) return { ok: false, error: `折讓率：${discRes.error}` };
    const taxRes = parseBoundedNumber(draft.taxRate, 0, 0.1);
    if (!taxRes.ok) return { ok: false, error: `證交稅率：${taxRes.error}` };
    const feeRes = parseBoundedNumber(draft.feeRate, 0, 0.1);
    if (!feeRes.ok) return { ok: false, error: `牌告費率：${feeRes.error}` };
    feeRate = feeRes.value;
    discountRate = discRes.value;
    taxRate = taxRes.value;
  } else {
    const feeRes = parseBoundedNumber(draft.usFeeType === 'ZERO_COMMISSION' ? draft.feeRate || '0' : draft.feeRate, 0, 0.1);
    if (!feeRes.ok) return { ok: false, error: `美股手續費率：${feeRes.error}` };
    feeRate = draft.usFeeType === 'ZERO_COMMISSION' ? 0 : feeRes.value;
    discountRate = draft.usFeeType === 'ZERO_COMMISSION' ? 0 : 1.0;
    taxRate = 0;
  }

  const account: BrokerAccount = {
    id: editingId || `broker-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: trimmedName,
    market: draft.market,
    feeRate,
    discountRate,
    minFee: minFeeRes.value,
    taxRate,
    usFeeType: draft.market === 'US' ? draft.usFeeType : undefined,
    color: draft.color || '#10b981',
    isDefault: draft.isDefault,
  };

  const baseList = editingId ? accounts.map((a) => (a.id === editingId ? account : a)) : [...accounts, account];
  const nextAccounts = account.isDefault
    ? baseList.map((a) => (a.market === account.market && a.id !== account.id ? { ...a, isDefault: false } : a))
    : baseList;

  return { ok: true, account, nextAccounts };
}

export function applyBrokerDeletion(
  accounts: BrokerAccount[],
  targetId: string,
  selectedAccountId: string | undefined,
  onSaveAccounts: (accounts: BrokerAccount[]) => void,
  onSelectAccount?: (id: string) => void
): { ok: true; nextAccounts: BrokerAccount[] } | { ok: false; error: string } {
  if (accounts.length <= 1) return { ok: false, error: '系統必須保留至少一個券商帳戶。' };
  const nextAccounts = accounts.filter((a) => a.id !== targetId);
  onSaveAccounts(nextAccounts);
  if (selectedAccountId === targetId && onSelectAccount) onSelectAccount('ALL');
  return { ok: true, nextAccounts };
}

export function countUnsplitTaxTrades(trades: TradeRecord[]): number {
  return trades.filter(
    (t) =>
      t.type === 'SELL' &&
      (!t.market || t.market === 'TW') &&
      t.shares > 0 &&
      t.price > 0 &&
      !(t.tax && t.tax > 0) &&
      !(t.symbol || '').trim().toUpperCase().endsWith('B')
  ).length;
}

export function computeFrictionDisplay(summary: FrictionSummary | undefined, currentMarket: MarketType | 'ALL', usdRate: number) {
  const isUS = currentMarket === 'US';
  const rate = Number.isFinite(usdRate) && usdRate > 0 ? usdRate : 32;
  const fmt = (twd: number) =>
    isUS
      ? `$${(twd / rate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`
      : `NT$ ${Math.round(twd).toLocaleString()}`;
  const buyFee = summary?.totalBuyFee ?? 0;
  const sellFee = summary?.totalSellFee ?? 0;
  const sellTax = summary?.totalSellTax ?? 0;
  return {
    currencyCode: isUS ? 'USD' : 'TWD',
    buyFeeText: fmt(buyFee),
    sellFeeText: fmt(sellFee),
    sellTaxText: fmt(sellTax),
    totalFrictionText: fmt(summary?.totalRealizedFriction ?? buyFee + sellFee + sellTax),
    feeSavedText: fmt(summary?.totalFeeSavedByDiscount ?? 0),
    futureFrictionText: fmt(summary?.totalEstimatedFutureFriction ?? 0),
    impactPercent: summary?.frictionImpactPercent ?? 0,
  };
}

export const BrokersFrictionTab: React.FC<BrokersFrictionTabProps> = ({
  accounts,
  onSaveAccounts,
  frictionSummary,
  selectedAccountId = '',
  onSelectAccount,
  trades = [],
  onRepairTaxAndFee,
  currentMarket = 'ALL',
  usdRate = 32,
  taxComplianceStatus,
  initialFormMode = null,
  initialEditingAccountId = null,
}) => {
  const initialAcc = initialEditingAccountId ? accounts.find((a) => a.id === initialEditingAccountId) ?? null : null;
  const [formMode, setFormMode] = useState<'add' | 'edit' | null>(initialFormMode);
  const [editingId, setEditingId] = useState<string | null>(initialAcc?.id ?? null);
  const [draft, setDraft] = useState<BrokerFormDraft>(initialAcc ? draftFromAccount(initialAcc) : DEFAULT_DRAFT);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<BrokerAccount | null>(null);

  const kpi = computeFrictionDisplay(frictionSummary, currentMarket, usdRate);
  const unsplitCount = countUnsplitTaxTrades(trades);
  const kpiItems = [
    { label: '買進手續費', value: kpi.buyFeeText, icon: <Receipt size={14} color="#38bdf8" aria-hidden="true" /> },
    { label: '賣出手續費', value: kpi.sellFeeText, icon: <Receipt size={14} color="#60a5fa" aria-hidden="true" /> },
    { label: '證交稅', value: kpi.sellTaxText, icon: <TrendingDown size={14} color="#f87171" aria-hidden="true" /> },
    { label: '總摩擦成本', value: kpi.totalFrictionText, icon: <Sparkles size={14} color="#34d399" aria-hidden="true" /> },
    { label: '摩擦衝擊率', value: `${kpi.impactPercent.toFixed(2)}%`, icon: <Percent size={14} color="#fbbf24" aria-hidden="true" /> },
  ];

  const openAdd = () => { setFormMode('add'); setEditingId(null); setDraft(DEFAULT_DRAFT); setFormError(null); };
  const openEdit = (acc: BrokerAccount) => { setFormMode('edit'); setEditingId(acc.id); setDraft(draftFromAccount(acc)); setFormError(null); };
  const closeForm = () => { setFormMode(null); setEditingId(null); setFormError(null); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = buildBrokerAccountFromDraft(draft, editingId, accounts);
    if (!res.ok) return setFormError(res.error);
    onSaveAccounts(res.nextAccounts);
    closeForm();
  };

  const handleRequestDelete = (acc: BrokerAccount) => {
    if (accounts.length <= 1) return setFormError('系統必須保留至少一個券商帳戶。');
    setFormError(null);
    setPendingDelete(acc);
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    const res = applyBrokerDeletion(accounts, pendingDelete.id, selectedAccountId, onSaveAccounts, onSelectAccount);
    if (!res.ok) setFormError(res.error);
    setPendingDelete(null);
  };

  return (
    <div className="settings-canvas" data-testid="brokers-friction-tab">
      <section className="cockpit-card" aria-label="交易摩擦成本總覽">
        <div className="cockpit-card__header">
          <div>
            <h3 className="cockpit-card__title"><Coins size={18} color="#38bdf8" aria-hidden="true" />交易摩擦成本帳本</h3>
            <p className="cockpit-card__subtitle">
              幣別 {kpi.currencyCode} · 折讓已省 <span className="mono">{kpi.feeSavedText}</span> · 預估出清 <span className="mono">{kpi.futureFrictionText}</span>
            </p>
          </div>
          <span className="settings-status-pill">
            {currentMarket === 'US' ? '美股視角 (USD)' : currentMarket === 'TW' ? '台股視角 (TWD)' : '全市場彙總 (TWD)'}
          </span>
        </div>

        <div className="cockpit-grid-4">
          {kpiItems.map((item) => (
            <div key={item.label} className="cockpit-kpi">
              <span className="cockpit-kpi__label">{item.label} {item.icon}</span>
              <span className="cockpit-kpi__value mono">{item.value}</span>
            </div>
          ))}
        </div>

        {unsplitCount > 0 && onRepairTaxAndFee && (
          <div className="cockpit-banner cockpit-banner--warn">
            <span>偵測到 {unsplitCount} 筆台股歷史賣出稅費未拆分（已繳證交稅為 0）。</span>
            <button type="button" className="cockpit-btn cockpit-btn--primary" onClick={onRepairTaxAndFee}>
              <Wrench size={14} aria-hidden="true" /> 一鍵智慧拆分
            </button>
          </div>
        )}
      </section>

      {taxComplianceStatus && (
        <section className="cockpit-card" aria-label="稅務合規預警">
          <div className="cockpit-card__header">
            <h3 className="cockpit-card__title">
              <ShieldAlert size={18} color="#f59e0b" aria-hidden="true" />
              {taxComplianceStatus.usOverseasIncome.taxYear} 年度海外所得與二代健保合規進度
            </h3>
            <span className="settings-status-pill">事前稅階預警</span>
          </div>

          <div className="cockpit-card cockpit-card--elevated">
            <div className="cockpit-card__header">
              <span className="cockpit-card__title" style={{ fontSize: '0.86rem' }}>
                <FileText size={15} color="#38bdf8" aria-hidden="true" />美股海外所得申報門檻 (AMT 基本所得額)
              </span>
              <span className="mono" style={{ fontSize: '0.82rem' }}>
                NT$ {taxComplianceStatus.usOverseasIncome.totalOverseasIncomeTWD.toLocaleString()} / NT$ {taxComplianceStatus.usOverseasIncome.filingThresholdTWD.toLocaleString()}
              </span>
            </div>
            <div style={{ width: '100%', height: '8px', background: 'var(--cockpit-bg-0)', borderRadius: '6px', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${Math.min(100, Math.max(0, taxComplianceStatus.usOverseasIncome.filingProgressPercent))}%`, background: taxComplianceStatus.usOverseasIncome.isFilingRequired ? '#ef4444' : '#38bdf8' }} />
            </div>
            <div className="cockpit-card__header" style={{ fontSize: '0.78rem', color: 'var(--cockpit-text-secondary)' }}>
              <span>
                申報進度：<strong className="mono">{taxComplianceStatus.usOverseasIncome.filingProgressPercent}%</strong>
                {taxComplianceStatus.usOverseasIncome.isFilingRequired && ' · 達 100 萬需於 5 月綜所稅申報基本所得額'}
              </span>
              <span>最低稅負免稅額 (750 萬) 進度：<strong className="mono">{taxComplianceStatus.usOverseasIncome.amtProgressPercent}%</strong></span>
            </div>
          </div>

          {taxComplianceStatus.twNhiAlerts.length > 0 && (
            <div className="cockpit-list">
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 600, color: '#fbbf24' }}>
                <AlertCircle size={15} aria-hidden="true" />即將除息之台股二代健保 (2.11%) 預警清單
              </div>
              <div className="cockpit-grid-2">
                {taxComplianceStatus.twNhiAlerts.map((item: TwNhiAlertItem) => (
                  <div key={`${item.symbol}-${item.exDate}`} className={`cockpit-banner ${item.triggersNhi ? 'cockpit-banner--warn' : ''}`} style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px' }}>
                    <div className="cockpit-card__header">
                      <strong>{item.symbol} {item.name}</strong>
                      <span className="mono">NT$ {item.grossDividendTWD.toLocaleString()}</span>
                    </div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--cockpit-text-secondary)' }}>{item.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <section className="cockpit-card" aria-label="券商帳戶與費率管理">
        <div className="cockpit-card__header">
          <div>
            <h3 className="cockpit-card__title"><Building2 size={18} color="#38bdf8" aria-hidden="true" />券商帳戶與費率管理</h3>
            <p className="cockpit-card__subtitle">共 {accounts.length} 個帳戶 · 支援零手續費與美股複委託低消規則</p>
          </div>
          {!formMode && (
            <button type="button" className="cockpit-btn cockpit-btn--primary" onClick={openAdd}>
              <Plus size={14} aria-hidden="true" /> 新增帳戶
            </button>
          )}
        </div>

        {formError && <div className="cockpit-banner cockpit-banner--danger" role="alert"><span>{formError}</span></div>}

        {formMode && (
          <form className="cockpit-card cockpit-card--elevated" onSubmit={handleSubmit}>
            <div className="cockpit-card__header">
              <strong>{formMode === 'edit' ? '編輯券商帳戶' : '新增券商帳戶'}</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {DEFAULT_BROKER_PRESETS.map((preset) => (
                  <button key={preset.id} type="button" className="cockpit-btn" onClick={() => setDraft(draftFromAccount(preset))}>
                    [{preset.market}] {preset.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="cockpit-grid-2">
              <div className="cockpit-field">
                <label htmlFor="broker-name">帳戶名稱</label>
                <input id="broker-name" type="text" className="cockpit-input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="例：國泰證券、Firstrade" required />
              </div>
              <div className="cockpit-field">
                <label htmlFor="broker-market">適用市場</label>
                <select
                  id="broker-market"
                  className="cockpit-select"
                  value={draft.market}
                  onChange={(e) => {
                    const m = e.target.value as MarketType;
                    setDraft({ ...draft, market: m, feeRate: m === 'TW' ? '0.001425' : '0', taxRate: m === 'TW' ? '0.003' : '0', minFee: m === 'TW' ? '1' : '0' });
                  }}
                >
                  <option value="TW">台灣市場 (TWD)</option>
                  <option value="US">美國市場 (USD)</option>
                </select>
              </div>
            </div>

            {draft.market === 'TW' ? (
              <div className="cockpit-grid-4">
                <div className="cockpit-field">
                  <label htmlFor="broker-discount-rate">手續費折讓率 — 2.8 折（輸入 0.28）</label>
                  <input id="broker-discount-rate" type="number" className="cockpit-input mono" min={0} max={1} step="0.01" value={draft.discountRate} onChange={(e) => setDraft({ ...draft, discountRate: e.target.value })} />
                </div>
                <div className="cockpit-field">
                  <label htmlFor="broker-min-fee">最低手續費 (NT$)</label>
                  <input id="broker-min-fee" type="number" className="cockpit-input mono" min={0} max={100000} step="1" value={draft.minFee} onChange={(e) => setDraft({ ...draft, minFee: e.target.value })} />
                </div>
                <div className="cockpit-field">
                  <label htmlFor="broker-tax-rate">證交稅率 (現股 0.003)</label>
                  <input id="broker-tax-rate" type="number" className="cockpit-input mono" min={0} max={0.1} step="0.0005" value={draft.taxRate} onChange={(e) => setDraft({ ...draft, taxRate: e.target.value })} />
                </div>
              </div>
            ) : (
              <div className="cockpit-grid-4">
                <div className="cockpit-field">
                  <label htmlFor="broker-us-fee-type">美股手續費模式</label>
                  <select
                    id="broker-us-fee-type"
                    className="cockpit-select"
                    value={draft.usFeeType}
                    onChange={(e) => {
                      const t = e.target.value as USFeeType;
                      setDraft({ ...draft, usFeeType: t, feeRate: t === 'ZERO_COMMISSION' ? '0' : draft.feeRate === '0' ? '0.001' : draft.feeRate });
                    }}
                  >
                    <option value="ZERO_COMMISSION">海外券商 ($0 免手續費)</option>
                    <option value="SUB_BROKERAGE">國內複委託 (依費率與低消)</option>
                  </select>
                </div>
                {draft.usFeeType === 'SUB_BROKERAGE' && (
                  <div className="cockpit-field">
                    <label htmlFor="broker-fee-rate">複委託費率 (例 0.001 = 0.1%)</label>
                    <input id="broker-fee-rate" type="number" className="cockpit-input mono" min={0} max={0.1} step="0.0001" value={draft.feeRate} onChange={(e) => setDraft({ ...draft, feeRate: e.target.value })} />
                  </div>
                )}
                <div className="cockpit-field">
                  <label htmlFor="broker-min-fee">最低手續費 (USD)</label>
                  <input id="broker-min-fee" type="number" className="cockpit-input mono" min={0} max={100000} step="0.01" value={draft.minFee} onChange={(e) => setDraft({ ...draft, minFee: e.target.value })} />
                </div>
              </div>
            )}

            <div className="cockpit-card__header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--cockpit-text-secondary)' }}>帳戶代表色</span>
                {BROKER_COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`選擇代表色 ${swatch}`}
                    aria-pressed={draft.color === swatch}
                    onClick={() => setDraft({ ...draft, color: swatch })}
                    style={{ width: '20px', height: '20px', borderRadius: '999px', background: swatch, border: draft.color === swatch ? '2px solid #f8fafc' : '2px solid transparent', cursor: 'pointer' }}
                  />
                ))}
              </div>
              <label htmlFor="broker-is-default" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', cursor: 'pointer' }}>
                <input id="broker-is-default" type="checkbox" checked={draft.isDefault} onChange={(e) => setDraft({ ...draft, isDefault: e.target.checked })} />
                設為此市場預設帳戶
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="cockpit-btn" onClick={closeForm}>取消</button>
              <button type="submit" className="cockpit-btn cockpit-btn--primary"><Check size={14} aria-hidden="true" /> 儲存帳戶</button>
            </div>
          </form>
        )}

        <div className="cockpit-list">
          {accounts.map((acc) => {
            const isSelected = selectedAccountId === acc.id;
            return (
              <div key={acc.id} className="cockpit-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className="cockpit-dot" style={{ background: acc.color || '#10b981', width: '10px', height: '10px' }} aria-hidden="true" />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, fontSize: '0.88rem' }}>
                      <span>{acc.name}</span>
                      {acc.isDefault && <span className="settings-status-pill settings-status-pill--ok">預設</span>}
                    </div>
                    <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--cockpit-text-secondary)' }}>
                      {acc.market === 'TW'
                        ? `TW · 折讓 ${(acc.discountRate * 10).toFixed(1)} 折 · 低消 NT$ ${acc.minFee} · 證交稅 ${(acc.taxRate * 100).toFixed(2)}%`
                        : acc.usFeeType === 'ZERO_COMMISSION'
                        ? `US · 免手續費 ($0) · 低消 $${acc.minFee} USD`
                        : `US · 複委託 ${(acc.feeRate * 100).toFixed(2)}% · 低消 $${acc.minFee} USD`}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {onSelectAccount && (
                    <button type="button" className={`cockpit-btn ${isSelected ? 'cockpit-btn--primary' : ''}`} onClick={() => onSelectAccount(isSelected ? 'ALL' : acc.id)}>
                      {isSelected ? '篩選中' : '切換此帳戶'}
                    </button>
                  )}
                  <button type="button" className="cockpit-btn cockpit-btn--ghost" aria-label={`編輯 ${acc.name}`} onClick={() => openEdit(acc)}>
                    <Edit2 size={14} aria-hidden="true" />
                  </button>
                  <button type="button" className="cockpit-btn cockpit-btn--danger" aria-label={`刪除 ${acc.name}`} onClick={() => handleRequestDelete(acc)}>
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <ConfirmActionModal
        isOpen={Boolean(pendingDelete)}
        title="確認刪除券商帳戶"
        description={pendingDelete ? `確定要刪除「${pendingDelete.name}」嗎？既有綁定此帳戶之歷史紀錄將改由預設帳戶計費。` : ''}
        confirmLabel="確認刪除"
        danger={true}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
