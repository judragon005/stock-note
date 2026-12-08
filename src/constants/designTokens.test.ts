import { describe, it, expect } from 'vitest';
import {
  resolveDirectionalPalette,
  OBSIDIAN_CARD_BORDER,
  OBSIDIAN_CARD_CONTAINER,
} from './designTokens';

declare const require: (id: string) => any;
declare const process: { cwd: () => string };

const fs = require('fs');
const path = require('path');

describe('Spec 0253 T02: Noir Keynote Carbon Ladder 令牌 SSOT 與 WCAG AA 校正', () => {
  it('taiwan 模式應回傳紅漲 (#f43f5e) 綠跌 (#10b981) 與中性文字 (#a1a1aa)', () => {
    const p = resolveDirectionalPalette('taiwan');
    expect(p.isInternational).toBe(false);
    expect(p.upColor).toBe('#f43f5e');
    expect(p.downColor).toBe('#10b981');
    expect(p.upRgb).toBe('244, 63, 94');
    expect(p.neutralColor).toBe('#a1a1aa');
  });

  it('international 模式應回傳綠漲 (#10b981) 紅跌 (#f43f5e)', () => {
    const p = resolveDirectionalPalette('international');
    expect(p.isInternational).toBe(true);
    expect(p.upColor).toBe('#10b981');
    expect(p.downColor).toBe('#f43f5e');
    expect(p.downRgb).toBe('244, 63, 94');
  });

  it('未傳入 colorTheme 時應依 market (US -> 國際, TW -> 台股) 自動推導極性', () => {
    expect(resolveDirectionalPalette(undefined, 'US').upColor).toBe('#10b981');
    expect(resolveDirectionalPalette(undefined, 'TW').upColor).toBe('#f43f5e');
  });

  it('OBSIDIAN_CARD_CONTAINER 應收斂為純炭黑 (#111114) 無藍漸層與零 backdropFilter', () => {
    expect(OBSIDIAN_CARD_BORDER).toBe('1px solid rgba(255, 255, 255, 0.08)');
    expect(Object.isFrozen(OBSIDIAN_CARD_CONTAINER)).toBe(true);
    expect(OBSIDIAN_CARD_CONTAINER.border).toBe(OBSIDIAN_CARD_BORDER);
    expect(OBSIDIAN_CARD_CONTAINER.background).toBe('#111114');
    expect(OBSIDIAN_CARD_CONTAINER.backdropFilter).toBeUndefined();
  });

  it('src/index.css 應定義純中性炭黑三階梯、WCAG AA --text-muted (#82828b)、信號橙 (#ff7a1a) 且零 backdrop-filter', () => {
    const css = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf8');
    expect(css).toContain('--bg-primary: #09090b;');
    expect(css).toContain('--bg-secondary: #111114;');
    expect(css).toContain('--bg-card: #111114;');
    expect(css).toContain('--bg-card-hover: #18181b;');
    expect(css).toContain('--text-primary: #fafafa;');
    expect(css).toContain('--text-secondary: #a1a1aa;');
    expect(css).toContain('--text-muted: #82828b;');
    expect(css).toContain('--accent-primary: #ff7a1a;');
    expect(css).toContain('--profit-color: #f43f5e;');
    expect(css).not.toMatch(/backdrop-filter/i);
    expect(css).not.toMatch(/radial-gradient\(circle at 12% 12%/i);
  });

  it('src/styles/settings.css 應別名橋接至根 Noir 令牌（消除藍偏孤島）', () => {
    const settingsCss = fs.readFileSync(path.join(process.cwd(), 'src/styles/settings.css'), 'utf8');
    expect(settingsCss).toContain('--cockpit-bg-0: var(--bg-primary');
    expect(settingsCss).toContain('--cockpit-bg-1: var(--bg-card');
    expect(settingsCss).toContain('--cockpit-accent: var(--accent-primary');
    expect(settingsCss).toContain('--cockpit-text-muted: var(--text-muted');
  });
});
