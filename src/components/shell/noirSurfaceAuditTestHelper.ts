import type { HoldingPosition } from '../../types/stock';

declare const require: (id: string) => any;
declare const __dirname: string;
const fs = require('node:fs');
const path = require('node:path');

export const REPO_ROOT = path.resolve(__dirname, '../../..');

/**
 * Spec 0253 / Debt 0070: Noir Keynote 跨波段共用靜態掃描正則
 */
export const NOIR_AUDIT_REGEXES = {
  BLUR_RE: /backdropFilter|backdrop-filter/i,
  CORE_SLATE_RE: /#0f172a|#1e293b|#080c14|15,\s*23,\s*42|30,\s*41,\s*59/i,
  STRICT_SLATE_RE:
    /#0f172a|#1e293b|#334155|#475569|#080c14|15,\s*23,\s*42|30,\s*41,\s*59|51,\s*65,\s*85|71,\s*85,\s*105/i,
  DARK_BLUE_RE:
    /rgba\(\s*(?:3\s*,\s*7\s*,\s*18|10\s*,\s*15\s*,\s*29|8\s*,\s*12\s*,\s*20|8\s*,\s*10\s*,\s*16|10\s*,\s*16\s*,\s*30|19\s*,\s*29\s*,\s*49)\s*,|#030712|#040711|#0a0f1d|#0b1120/i,
  CORE_MUTED_SLATE_RE: /#64748b/i,
  MUTED_SLATE_RE: /#64748b|100,\s*116,\s*139|148,\s*163,\s*184/i,
  LEGACY_RED_RE: /#ef4444|239,\s*68,\s*68/i,
  UI_EMOJI_RE: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{2793}\u{2795}-\u{27BF}]/u,
  CORE_MICRO_FONT_RE:
    /fontSize\s*[:=]\s*['"`]?(?:0\.[0-6]\d*rem|0\.7(?:[0-4]\d*)?rem|[1-9](?:\.\d+)?px|1[01](?:\.\d+)?px)/,
  MICRO_FONT_RE:
    /fontSize\s*[:=]\s*(?:['"`]?(?:0\.[0-6]\d*rem|0\.7(?:[0-4]\d*)?rem|[1-9](?:\.\d+)?px|1[01](?:\.\d+)?px)['"`]?|\{?\s*(?:[1-9]|1[01])(?:\.\d+)?\s*\}?(?=[,\s}]))/,
  SVG_SMALL_FONT_RE:
    /fontSize\s*=\s*(?:['"`](?:[1-9]|1[01])['"`]|\{[^}\n]*(?:['"`](?:[1-9]|1[01])['"`]|\b(?:[1-9]|1[01])\b(?![0-9.]))[^}\n]*\})/,
  SVG_NON_UNIFORM_RE: /preserveAspectRatio\s*=\s*['"]none['"]/,
} as const;

export interface NoirSurfaceScanOptions {
  strictSlate?: boolean;
  strictMutedSlate?: boolean;
  strictMicroFont?: boolean;
  ignoreEmojiMatchers?: Array<(line: string) => boolean>;
}

export interface NoirSurfaceScanResult {
  blur: string[];
  slate: string[];
  darkBlue: string[];
  mutedSlate: string[];
  legacyRed: string[];
  uiEmoji: string[];
  micro: string[];
  svgSmallFont: string[];
  nonUniformSvg: string[];
}

export function collectRelFiles(relDir: string): string[] {
  const absDir = path.join(REPO_ROOT, relDir);
  const out: string[] = [];
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const rel = path.join(relDir, entry.name).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      out.push(...collectRelFiles(rel));
    } else if (/\.(tsx|ts)$/.test(entry.name) && !/\.test\./.test(entry.name)) {
      out.push(rel);
    }
  }
  return out;
}

export function scanNoirSurfaceFiles(
  relPaths: string[],
  options: NoirSurfaceScanOptions = {}
): NoirSurfaceScanResult {
  const {
    strictSlate = true,
    strictMutedSlate = true,
    strictMicroFont = true,
    ignoreEmojiMatchers = [],
  } = options;
  const slateRegex = strictSlate ? NOIR_AUDIT_REGEXES.STRICT_SLATE_RE : NOIR_AUDIT_REGEXES.CORE_SLATE_RE;
  const mutedSlateRegex = strictMutedSlate
    ? NOIR_AUDIT_REGEXES.MUTED_SLATE_RE
    : NOIR_AUDIT_REGEXES.CORE_MUTED_SLATE_RE;
  const microFontRegex = strictMicroFont
    ? NOIR_AUDIT_REGEXES.MICRO_FONT_RE
    : NOIR_AUDIT_REGEXES.CORE_MICRO_FONT_RE;

  const result: NoirSurfaceScanResult = {
    blur: [],
    slate: [],
    darkBlue: [],
    mutedSlate: [],
    legacyRed: [],
    uiEmoji: [],
    micro: [],
    svgSmallFont: [],
    nonUniformSvg: [],
  };

  for (const rel of relPaths) {
    const abs = path.join(REPO_ROOT, rel);
    const lines: string[] = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
    lines.forEach((line: string, idx: number) => {
      const loc = `${rel}:${idx + 1}`;
      const trimmed = line.trim();
      const isComment =
        trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('{/*');

      if (NOIR_AUDIT_REGEXES.BLUR_RE.test(line)) result.blur.push(loc);
      if (slateRegex.test(line)) result.slate.push(loc);
      if (NOIR_AUDIT_REGEXES.DARK_BLUE_RE.test(line)) result.darkBlue.push(loc);
      if (mutedSlateRegex.test(line)) result.mutedSlate.push(loc);
      if (NOIR_AUDIT_REGEXES.LEGACY_RED_RE.test(line)) result.legacyRed.push(loc);
      if (
        !isComment &&
        !/\balert\s*\(/.test(line) &&
        !ignoreEmojiMatchers.some((fn) => fn(line)) &&
        NOIR_AUDIT_REGEXES.UI_EMOJI_RE.test(line)
      ) {
        result.uiEmoji.push(loc);
      }
      if (microFontRegex.test(line)) result.micro.push(loc);
      if (NOIR_AUDIT_REGEXES.SVG_SMALL_FONT_RE.test(line)) result.svgSmallFont.push(loc);
      if (NOIR_AUDIT_REGEXES.SVG_NON_UNIFORM_RE.test(line)) result.nonUniformSvg.push(loc);
    });
  }

  return result;
}

export const SAMPLE_HOLDING: HoldingPosition = {
  symbol: '2330',
  name: '台積電',
  market: 'TW',
  currency: 'TWD',
  shares: 1000,
  avgCost: 900,
  totalCostBasis: 900000,
  adjustedCostBasis: 885000,
  currentPrice: 1050,
  marketValue: 1050000,
  grossMarketValue: 1050000,
  estimatedSellTax: 3150,
  estimatedSellFee: 1496,
  netMarketValue: 1045354,
  unrealizedPnL: 150000,
  unrealizedPnLPercent: 16.67,
  unrealizedPnLBroker: 145354,
  unrealizedPnLBrokerPercent: 16.15,
  realizedPnL: 0,
  totalDividends: 15000,
  totalCapitalReturned: 0,
  totalStockDividendsShares: 0,
  totalReturnPnL: 165000,
  totalReturnPercent: 18.33,
  yieldOnCostPercent: 1.67,
};
