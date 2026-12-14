import { describe, it, expect } from 'vitest';
import { NOIR_AUDIT_REGEXES } from '../components/shell/noirSurfaceAuditTestHelper';

declare const require: (id: string) => any;
declare const process: { cwd: () => string };

const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();

function collectFiles(dir: string, ext: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, ext));
    } else if (entry.isFile() && entry.name.endsWith(ext)) {
      results.push(full);
    }
  }
  return results;
}

describe('Spec 0240 T11: Architectural Fitness Guard (防技術債復發靜態守門)', () => {
  it('不變量 1: 湖倉 7 維健康度門檻必須統一引用 sync-thresholds.cjs，不得於回補與新鮮度服務重複硬編碼', () => {
    const backfillSrc = fs.readFileSync(
      path.join(ROOT, 'scripts/market-sync/backfill-tw-history-web.cjs'),
      'utf8'
    );
    const freshnessSrc = fs.readFileSync(
      path.join(ROOT, 'scripts/market-sync/market-freshness-service.cjs'),
      'utf8'
    );

    expect(backfillSrc).toContain("require('./sync-thresholds.cjs')");
    expect(freshnessSrc).toContain("require('./sync-thresholds.cjs')");
    expect(backfillSrc).not.toMatch(/stockCount\s*>=\s*1800\s*&&\s*chipCount\s*>=\s*2000/);
    expect(freshnessSrc).not.toMatch(/marginCount\s*<\s*1500/);
    expect(freshnessSrc).not.toMatch(/sblCount\s*<\s*500/);
  });

  it('不變量 2: corporate_action_calendar 建表 DDL 全專案僅允許出現 1 次且歸屬 sqlite-db-core.cjs', () => {
    const cjsFiles = collectFiles(path.join(ROOT, 'scripts/market-sync'), '.cjs');
    const ddlOwners: string[] = [];

    for (const file of cjsFiles) {
      const content = fs.readFileSync(file, 'utf8');
      const matches = content.match(/CREATE TABLE IF NOT EXISTS corporate_action_calendar/g);
      if (matches && matches.length > 0) {
        for (let i = 0; i < matches.length; i++) {
          ddlOwners.push(path.basename(file));
        }
      }
    }

    expect(ddlOwners).toEqual(['sqlite-db-core.cjs']);
  });

  it('不變量 3 (Spec 0247 T10 強化): 主力戰情室前端元件不得裸寫漲跌極性三元色票 (含亮紅/亮綠變體，須統一引用 resolveDirectionalPalette)', () => {
    const tsxFiles = collectFiles(path.join(ROOT, 'src/components/aiForceDashboard'), '.tsx');
    const offenders: string[] = [];

    for (const file of tsxFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (
        /(?:colorTheme\s*===\s*['"]international['"]|\bisTaiwan\b|\bisInternational\b)\s*\?[^;\n]*['"]#(10b981|ef4444|f43f5e|fb7185|f87171|34d399|38bdf8)['"]/.test(
          content
        )
      ) {
        offenders.push(path.relative(ROOT, file));
      }
    }

    expect(offenders).toEqual([]);
  });

  it('不變量 4: 智策提示詞轉接器 (aiForcePromptAdapter.ts) 不得包含 as unknown as 雙重型別斷言', () => {
    const adapterSrc = fs.readFileSync(
      path.join(ROOT, 'src/engine/aiForcePromptAdapter.ts'),
      'utf8'
    );
    expect(adapterSrc).not.toContain('as unknown as');
  });

  it('不變量 5 (Spec 0241 T09 / Spec 0255): HeaderMarketBar 與 AnalysisMetricView 主檔行數不得回脹，且 etf_meta DDL 僅歸屬 sqlite-db-core.cjs', () => {
    const headerBarLines = fs
      .readFileSync(path.join(ROOT, 'src/components/aiForceDashboard/HeaderMarketBar.tsx'), 'utf8')
      .split(/\r?\n/).length;
    const analysisLines = fs
      .readFileSync(path.join(ROOT, 'src/components/analysis/AnalysisMetricView.tsx'), 'utf8')
      .split(/\r?\n/).length;

    expect(headerBarLines).toBeLessThanOrEqual(350);
    expect(analysisLines).toBeLessThanOrEqual(220);

    const cjsFiles = collectFiles(path.join(ROOT, 'scripts/market-sync'), '.cjs');
    const etfMetaOwners: string[] = [];
    for (const file of cjsFiles) {
      const content = fs.readFileSync(file, 'utf8');
      const matches = content.match(/CREATE TABLE IF NOT EXISTS etf_meta/g);
      if (matches) {
        for (let i = 0; i < matches.length; i++) {
          etfMetaOwners.push(path.basename(file));
        }
      }
    }
    expect(etfMetaOwners).toEqual(['sqlite-db-core.cjs']);
  });

  it('不變量 6 (Spec 0245 T02): 全前端元件不得使用未定義之幽靈遮罩類別 modal-backdrop（須統一使用 ModalShell / .modal-overlay）', () => {
    const tsxFiles = collectFiles(path.join(ROOT, 'src'), '.tsx').filter(
      (f) => !f.endsWith('.test.tsx')
    );
    const offenders: string[] = [];

    for (const file of tsxFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (/className\s*=\s*["'`][^"'`]*\bmodal-backdrop\b/.test(content)) {
        offenders.push(path.relative(ROOT, file));
      }
    }

    expect(offenders).toEqual([]);
  });

  it('不變量 7 (Spec 0246 T09 / Spec 0247 T09 強化): 全前端原始碼(含引擎/掛鉤/元件)不得讀取靜態 /market-cache/*.json，public/market-cache 無殘檔且 nas-server 禁對 .json 回傳 immutable', () => {
    const allSrcFiles = [
      ...collectFiles(path.join(ROOT, 'src'), '.ts'),
      ...collectFiles(path.join(ROOT, 'src'), '.tsx'),
    ].filter((f) => !f.endsWith('.test.ts') && !f.endsWith('.test.tsx'));
    const offenders: string[] = [];

    for (const file of allSrcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      const isUiFile = file.endsWith('.tsx');
      if (
        /\/market-cache\/[a-z0-9_.-]+\.json/i.test(content) ||
        (isUiFile && (/\bloadMarketCacheSummary\b/.test(content) || /\bsyncMarketCacheToIndexedDB\b/.test(content)))
      ) {
        offenders.push(path.relative(ROOT, file));
      }
    }
    expect(offenders).toEqual([]);

    const retiredStaticMarketCaches = new Set([
      'tw_market_ohlcv_compact.json',
      'tw_market_summary.json',
      'us_market_summary.json',
    ]);
    const publicCacheDir = path.join(ROOT, 'public/market-cache');
    const remainingStaticJson = fs.existsSync(publicCacheDir)
      ? fs.readdirSync(publicCacheDir).filter((f: string) => retiredStaticMarketCaches.has(f))
      : [];
    expect(remainingStaticJson).toEqual([]);

    const nasServerSrc = fs.readFileSync(path.join(ROOT, 'scripts/nas-server.cjs'), 'utf8');
    expect(nasServerSrc).toMatch(/ext\s*===\s*['"]\.json['"]\s*\?\s*['"]no-cache['"]/);

    const syncUsSrc = fs.readFileSync(path.join(ROOT, 'scripts/market-sync/sync-us-market.cjs'), 'utf8');
    expect(syncUsSrc).not.toContain('readFileSync(summaryPath');
    expect(syncUsSrc).not.toMatch(/detectLocalUsHoldingsAndWatchlist[\s\S]{0,400}us_market_summary\.json/);
  });

  it('不變量 8 (Spec 0247 T01–T08): SSRF 統一守衛必接入 probe-key 與 nas-server（含 3xx 攔截），且鎖內 9 條後端採集管線全面使用 fetchWithTimeout 零裸抓取', () => {
    const middlewareSrc = fs.readFileSync(path.join(ROOT, 'scripts/market-sync/vite-market-middleware.cjs'), 'utf8');
    const nasServerSrc = fs.readFileSync(path.join(ROOT, 'scripts/nas-server.cjs'), 'utf8');
    expect(middlewareSrc).toContain("require('./ssrf-origin-guard.cjs')");
    expect(middlewareSrc).toContain('validateOutboundTargetUrl');
    expect(middlewareSrc).toContain('isRedirectResponseStatus');
    expect(nasServerSrc).toContain("require('./market-sync/ssrf-origin-guard.cjs')");
    expect(nasServerSrc).toContain('validateOutboundTargetUrl');
    expect(nasServerSrc).toContain('isRedirectResponseStatus');

    const lockScopedIngestionFiles = [
      'scripts/market-sync/ingest-tw-tdcc.cjs',
      'scripts/market-sync/ingest-tw-monthly-revenue.cjs',
      'scripts/market-sync/ingest-tw-corporate-actions.cjs',
      'scripts/market-sync/ingest-tw-etf-meta.cjs',
      'scripts/market-sync/ingest-macro-sentiment.cjs',
      'scripts/market-sync/ingest-tw-pledge.cjs',
      'scripts/market-sync/tag-tw-stock-status.cjs',
      'scripts/market-sync/us-fundamentals-ingestion.cjs',
      'scripts/market-sync/sec-edgar-proxy.cjs',
    ];
    for (const relPath of lockScopedIngestionFiles) {
      const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
      expect(src, `${relPath} 必須使用 fetchWithTimeout 防止鎖內死鎖`).toContain('fetchWithTimeout');
      const bareFetchLines = src
        .split(/\r?\n/)
        .filter((line: string) => {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*')) return false;
          if (/fetchWithTimeout|function\s+/.test(trimmed)) return false;
          return /\b(?:fetch|fetcher|fetchImpl|fetchFn)\s*\(/.test(trimmed);
        });
      expect(bareFetchLines, `${relPath} 不得殘留無逾時裸抓取呼叫`).toEqual([]);
    }
  });

  it('不變量 9 (Spec 0247 T09/T12/T13): 雙 Dockerfile 必對齊休市日曆、禁止 dangerouslyIgnoreUnhandledErrors 且 CI 必覆蓋後端測試與文檔守門', () => {
    const rootDockerfile = fs.readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8');
    const mirrorDockerfile = fs.readFileSync(path.join(ROOT, 'docs/deployment/docker/Dockerfile'), 'utf8');
    expect(rootDockerfile).toContain('market-holidays.json');
    expect(mirrorDockerfile).toContain('market-holidays.json');

    const viteConfigSrc = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
    expect(viteConfigSrc).not.toContain('dangerouslyIgnoreUnhandledErrors: true');

    const ciWorkflowSrc = fs.readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8');
    expect(ciWorkflowSrc).toContain('npm run test:backend');
    expect(ciWorkflowSrc).toContain('npm run build');
    expect(ciWorkflowSrc).toContain('npm run lint:docs');

    const prePushSrc = fs.readFileSync(path.join(ROOT, 'scripts/pre-push-guard.cjs'), 'utf8');
    expect(prePushSrc).toContain('npm run test:backend');
  });

  it('不變量 10 (Spec 0247 T04/T05): 雙軌脫敏必統一引用 redactApiKeysMap SSOT 並涵蓋歷史快照金鑰，且前端儲存層不得殘留硬編碼個人交易校正邏輯', () => {
    const dbSrc = fs.readFileSync(path.join(ROOT, 'src/utils/db.ts'), 'utf8');
    expect(dbSrc).toContain('redactApiKeysMap');
    expect(dbSrc).toContain('redactSnapshotsForExport');

    const sanitizerSrc = fs.readFileSync(path.join(ROOT, 'src/engine/csvSanitizer.ts'), 'utf8');
    expect(sanitizerSrc).toContain('export function redactApiKeysMap');
    expect(sanitizerSrc).toContain('export function redactBackupData');

    const storageSrc = fs.readFileSync(path.join(ROOT, 'src/utils/storage.ts'), 'utf8');
    expect(storageSrc).not.toContain('autoReconcileSchwabRecords');
  });

  it('不變量 11 (Spec 0248 Wave 1): SQLite 四表必具日期首欄索引與持久化帳本表，排程器禁回流雙重帳本/手動回扣，審計與行情解析必收斂共享日曆與權證規則', () => {
    const dbCoreSrc = fs.readFileSync(path.join(ROOT, 'scripts/market-sync/sqlite-db-core.cjs'), 'utf8');
    expect(dbCoreSrc).toContain('idx_tdcc_date');
    expect(dbCoreSrc).toContain('idx_revenue_ym');
    expect(dbCoreSrc).toContain('idx_valuation_date');
    expect(dbCoreSrc).toContain('idx_etf_nav_date');
    expect(dbCoreSrc).toContain('CREATE TABLE IF NOT EXISTS scheduler_lane_state');

    const schedulerSrc = fs.readFileSync(path.join(ROOT, 'scripts/market-sync/nas-autonomous-scheduler.cjs'), 'utf8');
    expect(schedulerSrc).not.toContain('retryCount - 1');
    expect(schedulerSrc).not.toContain('createInitialLaneState');
    expect(schedulerSrc).toContain('getLaneStateSnapshot');

    const auditSrc = fs.readFileSync(path.join(ROOT, 'scripts/market-sync/audit-verifier.cjs'), 'utf8');
    expect(auditSrc).not.toContain('HOLIDAYS_TW_2026');
    expect(auditSrc).not.toContain('HOLIDAYS_US_2026');
    expect(auditSrc).toContain('trading-calendar-engine.cjs');

    const quotesSrc = fs.readFileSync(path.join(ROOT, 'scripts/market-sync/ingest-tw-quotes.cjs'), 'utf8');
    expect(quotesSrc).toContain('isTwOtcWarrantSymbol');
  });

  it('不變量 12 (Spec 0250 Wave 3 / Debt 0063): 全站所有 *Modal*.tsx 必透過 ModalShell 掛載、禁止手寫裸遮罩且已移除舊版 ImportModal 死碼', () => {
    const legacyDeadModal = path.join(ROOT, 'src/components/ImportModal.tsx');
    expect(fs.existsSync(legacyDeadModal), '舊版 ImportModal.tsx 死碼必須物理移除').toBe(false);

    const modalFiles = collectFiles(path.join(ROOT, 'src/components'), '.tsx').filter(
      (f) =>
        !f.endsWith('.test.tsx') &&
        path.basename(f).includes('Modal') &&
        path.basename(f) !== 'ModalShell.tsx'
    );
    // Spec 0252 收斂 3 顆重複 Header Modal 並新增 ConfirmActionModal，總計維持 >= 18
    expect(modalFiles.length).toBeGreaterThanOrEqual(18);

    const missingModalShell: string[] = [];
    const rawOverlayOffenders: string[] = [];
    for (const file of modalFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (!/\bModalShell\b/.test(content)) {
        missingModalShell.push(path.relative(ROOT, file));
      }
      if (/className\s*=\s*["'`][^"'`]*\bmodal-overlay\b/.test(content) || /\bfixed\s+inset-0\b/.test(content)) {
        rawOverlayOffenders.push(path.relative(ROOT, file));
      }
    }

    expect(missingModalShell).toEqual([]);
    expect(rawOverlayOffenders).toEqual([]);
  });

  it('不變量 13 (Spec 0250 Wave 3 / Debt 0068): 全前端非測試元件不得殘留未安裝之幽靈 Tailwind CSS 類別', () => {
    const tsxFiles = collectFiles(path.join(ROOT, 'src'), '.tsx').filter(
      (f) => !f.endsWith('.test.tsx')
    );
    const ghostTailwindPattern =
      /className\s*=\s*(?:["'`][^"'`]*|\{`[^`]*)\b(?:fixed\s+inset-0|bg-slate-\d+|text-slate-\d+|border-slate-\d+|backdrop-blur-(?:sm|md)|space-y-\d+|grid-cols-\d+)\b/;
    const offenders: string[] = [];

    for (const file of tsxFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (ghostTailwindPattern.test(content)) {
        offenders.push(path.relative(ROOT, file));
      }
    }

    expect(offenders).toEqual([]);
  });

  it('不變量 14 (Spec 0250 Wave 3 / Debt 0068): 全前端非測試原始碼嚴禁呼叫明文阻塞式 window.prompt() 或裸 prompt()', () => {
    const srcFiles = [
      ...collectFiles(path.join(ROOT, 'src'), '.ts'),
      ...collectFiles(path.join(ROOT, 'src'), '.tsx'),
    ].filter((f) => !f.endsWith('.test.ts') && !f.endsWith('.test.tsx'));
    const offenders: string[] = [];

    for (const file of srcFiles) {
      const codeLines = fs
        .readFileSync(file, 'utf8')
        .split(/\r?\n/)
        .filter((line: string) => {
          const trimmed = line.trim();
          return trimmed.length > 0 && !trimmed.startsWith('//') && !trimmed.startsWith('*');
        });
      if (codeLines.some((line: string) => /\b(?:window\.)?prompt\s*\(/.test(line))) {
        offenders.push(path.relative(ROOT, file));
      }
    }

    expect(offenders).toEqual([]);
  });

  it('不變量 15 (Spec 0251 Wave 4 / Debt 0069): 全前端非測試原始碼嚴禁殘留固定鹽值 XOR 假加密且禁止明文寫入 STOCK_TRACKER_API_KEYS_V1', () => {
    const srcFiles = [
      ...collectFiles(path.join(ROOT, 'src'), '.ts'),
      ...collectFiles(path.join(ROOT, 'src'), '.tsx'),
    ].filter((f) => !f.endsWith('.test.ts') && !f.endsWith('.test.tsx'));
    const offenders: string[] = [];

    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\b(?:OBFUSCATION_SALT|obfuscateText|deobfuscateText)\b/.test(content)) {
        offenders.push(path.relative(ROOT, file));
      }
    }

    expect(offenders).toEqual([]);

    const storageSrc = fs.readFileSync(path.join(ROOT, 'src', 'utils', 'storage.ts'), 'utf8');
    expect(storageSrc).not.toMatch(/localStorage\.setItem\s*\(\s*API_KEYS_STORAGE_KEY\s*,\s*JSON\.stringify\s*\(\s*config\s*\)/);
  });

  it('不變量 16 (Spec 0251 Wave 4 / Debt 0069): 後端伺服器與中介層嚴禁設定 Access-Control-Allow-Origin: *', () => {
    const backendFiles = [
      path.join(ROOT, 'scripts', 'nas-server.cjs'),
      ...collectFiles(path.join(ROOT, 'scripts', 'market-sync'), '.cjs'),
    ].filter((f) => fs.existsSync(f) && !f.endsWith('.test.cjs'));
    const offenders: string[] = [];

    for (const file of backendFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (/['"]Access-Control-Allow-Origin['"]\s*:\s*['"]\*['"]/.test(content)) {
        offenders.push(path.relative(ROOT, file));
      }
    }

    expect(offenders).toEqual([]);
  });

  it('不變量 17 (Spec 0251 Wave 4 / Debt 0069): 雙份 Dockerfile 皆必須宣告非特權 USER node', () => {
    const dockerfiles = [
      path.join(ROOT, 'Dockerfile'),
      path.join(ROOT, 'docs', 'deployment', 'docker', 'Dockerfile'),
    ];
    for (const df of dockerfiles) {
      expect(fs.existsSync(df)).toBe(true);
      const content = fs.readFileSync(df, 'utf8');
      expect(content).toMatch(/^\s*USER\s+node\s*$/m);
    }
  });

  it('不變量 18 (Spec 0251 Wave 4 / Debt 0069): index.html 0 unsafe-eval 且 nas-server 必注入含 frame-ancestors none 之 HTTP CSP', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(indexHtml).not.toContain('unsafe-eval');

    const nasServer = fs.readFileSync(path.join(ROOT, 'scripts', 'nas-server.cjs'), 'utf8');
    expect(nasServer).toContain('Content-Security-Policy');
    const perimeterGuard = fs.readFileSync(
      path.join(ROOT, 'scripts', 'market-sync', 'nas-perimeter-guard.cjs'),
      'utf8'
    );
    expect(perimeterGuard).toContain("frame-ancestors 'none'");
    expect(perimeterGuard).not.toContain('unsafe-eval');
  });

  it('不變量 19 (Spec 0251 Wave 4 / Debt 0069): App.tsx 必須維持非首屏工作區與彈窗之 React.lazy 切分門檻', () => {
    const appSrc = fs.readFileSync(path.join(ROOT, 'src', 'App.tsx'), 'utf8');
    const lazyCalls = appSrc.match(/\blazy\s*\(/g) || [];
    expect(lazyCalls.length).toBeGreaterThanOrEqual(20);
  });

  it('不變量 20 (Spec 0251 Wave 4 / Debt 0069): storage.ts 嚴禁殘留分離式 dbClear(...).then() 非原子寫入競態', () => {
    const storageSrc = fs.readFileSync(path.join(ROOT, 'src', 'utils', 'storage.ts'), 'utf8');
    expect(storageSrc).not.toMatch(/dbClear\s*\([^)]*\)\s*\.then\s*\(/);
    expect(storageSrc).toContain('dbReplaceStoreAtomic');
  });

  it('不變量 21 (Spec 0252 T13): 備份與快照還原路徑嚴禁使用分離式 await dbClear(...) + dbBatchPut 非原子置換', () => {
    const dbSrc = fs.readFileSync(path.join(ROOT, 'src', 'utils', 'db.ts'), 'utf8');
    // 僅允許單純快取清除函式使用 dbClear，restoreSystemSnapshot / importFullDatabaseJSON 內禁止 await dbClear
    const restoreBlockMatch = dbSrc.match(/export\s+async\s+function\s+restoreSystemSnapshot[\s\S]*?\n\}/);
    expect(restoreBlockMatch).not.toBeNull();
    expect(restoreBlockMatch?.[0] || '').not.toMatch(/await\s+dbClear\s*\(/);
    expect(restoreBlockMatch?.[0] || '').toContain('dbReplaceStoreAtomic');

    const importBlockMatch = dbSrc.match(/export\s+async\s+function\s+importFullDatabaseJSON[\s\S]*?\n\}/);
    expect(importBlockMatch).not.toBeNull();
    expect(importBlockMatch?.[0] || '').not.toMatch(/await\s+dbClear\s*\(/);
  });

  it('不變量 22 (Spec 0252 T13): 設定中心全控制平面元件嚴禁殘留裸原生 alert() / confirm()', () => {
    const settingsFiles = [
      path.join(ROOT, 'src', 'components', 'SettingsWorkspace.tsx'),
      path.join(ROOT, 'src', 'components', 'UnifiedApiKeyManager.tsx'),
      path.join(ROOT, 'src', 'components', 'ApiKeyProviderCard.tsx'),
      path.join(ROOT, 'src', 'components', 'MarketScheduleHubSection.tsx'),
      ...collectFiles(path.join(ROOT, 'src', 'components', 'settings'), '.tsx'),
    ].filter((f) => fs.existsSync(f) && !f.endsWith('.test.tsx'));

    const offenders: string[] = [];
    for (const file of settingsFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\b(?:window\.)?(?:alert|confirm)\s*\(/.test(content)) {
        offenders.push(path.relative(ROOT, file));
      }
    }

    expect(offenders).toEqual([]);
  });

  it('不變量 23 (Spec 0252 T13): 設定中心嚴禁殘留無效 CSS 旋轉類名 (animate-spin / 孤立 spin) 且重複 Modal 與舊死碼已物理刪除', () => {
    const settingsFiles = [
      path.join(ROOT, 'src', 'components', 'SettingsWorkspace.tsx'),
      path.join(ROOT, 'src', 'components', 'UnifiedApiKeyManager.tsx'),
      path.join(ROOT, 'src', 'components', 'ApiKeyProviderCard.tsx'),
      path.join(ROOT, 'src', 'components', 'MarketScheduleHubSection.tsx'),
      ...collectFiles(path.join(ROOT, 'src', 'components', 'settings'), '.tsx'),
    ].filter((f) => fs.existsSync(f) && !f.endsWith('.test.tsx'));

    const offenders: string[] = [];
    for (const file of settingsFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\banimate-spin\b/.test(content) || /className\s*=\s*["'][^"']*(?:^|\s)spin(?:\s|$)[^"']*["']/.test(content)) {
        offenders.push(path.relative(ROOT, file));
      }
    }

    expect(offenders).toEqual([]);
    expect(fs.existsSync(path.join(ROOT, 'src', 'components', 'ApiKeyPoolManager.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, 'src', 'components', 'BrokerAccountsModal.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, 'src', 'components', 'FrictionCenterModal.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, 'src', 'components', 'ExportDatabaseModal.tsx'))).toBe(false);
  });

  it('不變量 24 (Spec 0253 T01 Visual Token Ratchet): 全前端非測試碼之 backdropFilter / backdrop-filter 總數受棘輪天花板保護（單調遞減至 0）', () => {
    const srcFiles = [
      ...collectFiles(path.join(ROOT, 'src'), '.ts'),
      ...collectFiles(path.join(ROOT, 'src'), '.tsx'),
      ...collectFiles(path.join(ROOT, 'src'), '.css'),
    ].filter((f) => !/\.test\.|TestHelper\.ts$/.test(f));

    let blurCount = 0;
    for (const file of srcFiles) {
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
      for (const line of lines) {
        if (NOIR_AUDIT_REGEXES.BLUR_RE.test(line)) {
          blurCount += 1;
        }
      }
    }

    // Wave 3b (#633) 終局鎖死 0（Wave 3a=9 / Wave 2=17 / Wave 1=28 / Wave 0=63 / 原基線 71）
    expect(blurCount).toBe(0);
  });

  it('不變量 25 (Spec 0253 T01 Visual Token Ratchet): 全前端非測試碼之硬編碼暗藍底色總數受棘輪天花板保護（單調遞減至 0）', () => {
    const srcFiles = [
      ...collectFiles(path.join(ROOT, 'src'), '.ts'),
      ...collectFiles(path.join(ROOT, 'src'), '.tsx'),
      ...collectFiles(path.join(ROOT, 'src'), '.css'),
    ].filter((f) => !/\.test\.|TestHelper\.ts$/.test(f));

    let slateCount = 0;
    for (const file of srcFiles) {
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
      for (const line of lines) {
        if (NOIR_AUDIT_REGEXES.CORE_SLATE_RE.test(line)) {
          slateCount += 1;
        }
      }
    }

    // Wave 3b (#633) 終局鎖死 0（Wave 3a=95 / Wave 2=172 / Wave 1=269 / Wave 0=598 / 原基線 612）
    expect(slateCount).toBe(0);
  });

  it('不變量 26 (Spec 0253 T01): 嚴禁於 index.html 或 src 原始碼引入 Tailwind CDN 或 Material Symbols 外連圖示', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(indexHtml).not.toMatch(/cdn\.tailwindcss\.com|Material\+Symbols|material-symbols-outlined/i);

    const srcFiles = [
      ...collectFiles(path.join(ROOT, 'src'), '.ts'),
      ...collectFiles(path.join(ROOT, 'src'), '.tsx'),
      ...collectFiles(path.join(ROOT, 'src'), '.css'),
    ].filter((f) => !/\.test\.|TestHelper\.ts$/.test(f));

    const offenders: string[] = [];
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (/cdn\.tailwindcss\.com|Material\+Symbols|material-symbols-outlined/i.test(content)) {
        offenders.push(path.relative(ROOT, file));
      }
    }

    expect(offenders).toEqual([]);
  });

  it('不變量 27 (Spec 0253 T02/T04): Noir 核心樣式表 (index.css / noir-shell.css) 零 backdrop-filter 且維持 WCAG AA --text-muted (#82828b)', () => {
    const indexCss = fs.readFileSync(path.join(ROOT, 'src', 'index.css'), 'utf8');
    const shellCss = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'noir-shell.css'), 'utf8');
    expect(indexCss).toContain('--text-muted: #82828b;');
    expect(indexCss).not.toMatch(/backdrop-filter/i);
    expect(shellCss).not.toMatch(/backdrop-filter/i);
  });

  it('不變量 28 (Spec 0253 T01 Visual Token Ratchet): 全站非測試 TSX <12px 微字數受棘輪天花板保護且 V10 Shell 嚴格零微字', () => {
    const tsxFiles = collectFiles(path.join(ROOT, 'src', 'components'), '.tsx').filter(
      (f) => !f.endsWith('.test.tsx')
    );
    let totalMicro = 0;
    const shellViolations: string[] = [];
    for (const file of tsxFiles) {
      const rel = path.relative(ROOT, file).replace(/\\/g, '/');
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
      lines.forEach((line: string, idx: number) => {
        if (NOIR_AUDIT_REGEXES.CORE_MICRO_FONT_RE.test(line)) {
          totalMicro += 1;
          if (rel.startsWith('src/components/shell/')) {
            shellViolations.push(`${rel}:${idx + 1}`);
          }
        }
      });
    }

    // Wave 3b (#633) 終局鎖死 0（Wave 3a=70 / Wave 2=232 / Wave 1=377 / Wave 0=468）；V10 Shell 恆為 0
    expect(shellViolations).toEqual([]);
    expect(totalMicro).toBe(0);
  });

  it('不變量 29 (Spec 0253 T12): V9 舊外殼與雙軌切換旗標已物理刪除，且設定中心收斂為單軌無冗餘 --cockpit-* 變數', () => {
    expect(fs.existsSync(path.join(ROOT, 'src', 'components', 'Header.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, 'src', 'components', 'WorkspaceTabs.tsx'))).toBe(false);

    const srcFiles = [
      ...collectFiles(path.join(ROOT, 'src'), '.ts'),
      ...collectFiles(path.join(ROOT, 'src'), '.tsx'),
    ].filter((f) => !/\.test\./.test(f));

    const legacyRefs: string[] = [];
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (/resolveUiShellMode|UI_SHELL_STORAGE_KEY|shell=v9/.test(content)) {
        legacyRefs.push(path.relative(ROOT, file));
      }
    }
    expect(legacyRefs).toEqual([]);

    const settingsCss = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'settings.css'), 'utf8');
    expect(settingsCss).not.toMatch(/--cockpit-/);
    expect(settingsCss).not.toMatch(/220px/);
  });

  it('不變量 30 (Spec 0255 T4): 主力戰情室所有非測試元件歷史色票 (#94a3b8 / #ef4444 / 暗藍底) 與功能性 Emoji 鎖零', async () => {
    const {
      collectRelFiles,
      scanNoirSurfaceFiles,
    } = await import('../components/shell/noirSurfaceAuditTestHelper');

    const warRoomFiles = collectRelFiles('src/components/aiForceDashboard');
    expect(warRoomFiles.length).toBeGreaterThan(0);

    const scan = scanNoirSurfaceFiles(warRoomFiles, {
      strictSlate: true,
      strictMutedSlate: true,
      strictMicroFont: false,
    });

    const extraLegacyColorHits: string[] = [];
    const extraRe = /#94a3b8|rgba\(\s*(?:10\s*,\s*15\s*,\s*28|20\s*,\s*30\s*,\s*52)\s*,/i;
    for (const rel of warRoomFiles) {
      const lines: string[] = fs.readFileSync(path.join(ROOT, rel), 'utf8').split(/\r?\n/);
      lines.forEach((line: string, idx: number) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
        if (extraRe.test(line)) {
          extraLegacyColorHits.push(`${rel}:${idx + 1}`);
        }
      });
    }

    expect(scan.darkBlue).toEqual([]);
    expect(scan.mutedSlate).toEqual([]);
    expect(scan.legacyRed).toEqual([]);
    expect(scan.uiEmoji).toEqual([]);
    expect(extraLegacyColorHits).toEqual([]);
  });
});
