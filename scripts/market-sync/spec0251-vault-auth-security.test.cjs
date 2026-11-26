/**
 * spec0251-vault-auth-security.test.cjs
 * Wave 4 (Spec 0251) T01 / T05 / T06 / T07 / T02 後端安全與隔離金鑰庫契約測試
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createNasServer } = require('../nas-server.cjs');
const { getDbPath } = require('./sqlite-db-core.cjs');
const { createVaultStore, getVaultDbPath } = require('./vault-db-core.cjs');

async function startTestServer(options = {}) {
  const { server, gracefulShutdown } = createNasServer({
    enableScheduler: false,
    ...options,
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    port,
    close: async () => {
      await gracefulShutdown('TEST', { timeoutMs: 2000 });
    },
  };
}

function add2JsonId(keys, preview) {
  return keys.find((k) => k.maskedPreview === preview)?.id;
}

async function runTests() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'spec0251-test-'));
  const marketDbPath = path.join(tmpRoot, 'market-cache', 'market_history.db');
  const vaultDir = path.join(tmpRoot, 'vault');
  const distDir = path.join(tmpRoot, 'dist');
  fs.mkdirSync(path.dirname(marketDbPath), { recursive: true });
  fs.mkdirSync(distDir, { recursive: true });
  fs.writeFileSync(path.join(distDir, 'index.html'), '<!doctype html><html><body>ok</body></html>', 'utf8');

  try {
    // =========================================================================
    // 1. T01: Isolated Key Vault & Master Key Lifecycle
    // =========================================================================
    {
      const defaultVaultPath = getVaultDbPath();
      const defaultMarketPath = getDbPath();
      assert.notEqual(
        path.dirname(path.resolve(defaultVaultPath)),
        path.dirname(path.resolve(defaultMarketPath)),
        'vault.db 預設目錄必須與 market_history.db 物理隔離'
      );

      const vault = createVaultStore({ vaultDir });
      const secretKey = 'finmind_live_secret_token_9876543210';
      const saved = vault.upsertKey({
        provider: 'finmind',
        label: 'Main FinMind',
        secret: secretKey,
      });

      assert.ok(saved.id, 'upsertKey 應回傳有效 id');
      assert.equal(saved.provider, 'finmind');
      assert.equal(saved.maskedPreview, '••••3210');
      assert.equal(saved.secret, undefined, '回傳摘要絕不可包含明文 secret');

      // 驗證磁碟檔案不含明文金鑰，且自動生成了 .vault-master.key
      const vaultFilePath = path.join(vaultDir, 'vault.db');
      const keyFilePath = path.join(vaultDir, '.vault-master.key');
      assert.ok(fs.existsSync(vaultFilePath), 'vault.db 必須已落盤');
      assert.ok(fs.existsSync(keyFilePath), '未提供環境變數時必須自動生成 .vault-master.key');

      const rawDisk = fs.readFileSync(vaultFilePath);
      assert.equal(rawDisk.includes(Buffer.from(secretKey, 'utf8')), false, '磁碟 vault.db 絕不可出現明文金鑰');

      const summaries = vault.listKeySummaries();
      assert.equal(summaries.length, 1);
      assert.equal(summaries[0].maskedPreview, '••••3210');
      assert.equal(JSON.stringify(summaries).includes(secretKey), false);

      // 伺服器內部受控解密
      const decrypted = vault.getDecryptedKey(saved.id);
      assert.equal(decrypted, secretKey);

      // 錯誤 Master Key 無法解密 (AES-256-GCM AEAD 驗證失敗)
      vault.close();
      const wrongVault = createVaultStore({
        vaultDir,
        masterKey: '0'.repeat(64),
      });
      assert.throws(() => wrongVault.getDecryptedKey(saved.id), '錯誤 Master Key 解密必須拋錯');
      wrongVault.close();

      // 正確自動讀取同目錄 key 檔重新開啟仍可解密並刪除
      const reopened = createVaultStore({ vaultDir });
      assert.equal(reopened.getDecryptedKey(saved.id), secretKey);
      reopened.updateKeyStatus(saved.id, 'COOLDOWN');
      assert.equal(reopened.listKeySummaries()[0].status, 'COOLDOWN');
      assert.equal(reopened.deleteKey(saved.id), true);
      assert.equal(reopened.listKeySummaries().length, 0);
      reopened.close();
      console.log('  ✅ T01 Isolated Key Vault & Master Key Lifecycle passed');
    }

    // =========================================================================
    // 2. T05 & T07: Strict CORS, Same-Origin Guard, POST-only Mutations & HTTP CSP
    // =========================================================================
    {
      const srv = await startTestServer({
        distDir,
        customDbPath: marketDbPath,
        vaultDir,
        allowedOrigins: ['https://trusted.local:8443'],
        upstreamFetcher: async () =>
          new Response(JSON.stringify({ ok: true }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
      });

      try {
        // 2a. HTTP CSP 標頭驗證 (T07)
        const rootRes = await fetch(`${srv.baseUrl}/`);
        const csp = rootRes.headers.get('content-security-policy') || '';
        assert.ok(csp.includes("frame-ancestors 'none'"), `CSP 必須包含 frame-ancestors 'none'，實際: ${csp}`);
        assert.ok(csp.includes("object-src 'none'"), `CSP 必須包含 object-src 'none'，實際: ${csp}`);
        assert.equal(csp.includes('unsafe-eval'), false, `HTTP CSP 絕不可包含 unsafe-eval，實際: ${csp}`);

        // 2b. /api/proxy 絕不回傳 Access-Control-Allow-Origin: *
        const proxySameOrigin = await fetch(
          `${srv.baseUrl}/api/proxy?url=${encodeURIComponent('https://api.stlouisfed.org/fred/series')}`,
          { headers: { Origin: srv.baseUrl } }
        );
        assert.equal(proxySameOrigin.status, 200);
        assert.equal(proxySameOrigin.headers.get('access-control-allow-origin'), srv.baseUrl);
        assert.notEqual(proxySameOrigin.headers.get('access-control-allow-origin'), '*');

        // 2c. 跨站惡意 Origin 呼叫 /api/proxy 回 403
        const proxyEvil = await fetch(
          `${srv.baseUrl}/api/proxy?url=${encodeURIComponent('https://api.stlouisfed.org/fred/series')}`,
          { headers: { Origin: 'https://evil.attacker.example' } }
        );
        assert.equal(proxyEvil.status, 403, '跨站惡意 Origin 必須回 403');

        // 2d. 白名單 ALLOWED_ORIGINS 放行並帶精確 CORS + Vary: Origin
        const proxyTrusted = await fetch(
          `${srv.baseUrl}/api/proxy?url=${encodeURIComponent('https://api.stlouisfed.org/fred/series')}`,
          { headers: { Origin: 'https://trusted.local:8443' } }
        );
        assert.equal(proxyTrusted.status, 200);
        assert.equal(proxyTrusted.headers.get('access-control-allow-origin'), 'https://trusted.local:8443');
        assert.ok((proxyTrusted.headers.get('vary') || '').toLowerCase().includes('origin'));

        // 2e. 突變路由 GET CSRF 必須回 405
        for (const p of ['/api/market/backfill-all', '/api/market/backfill-cancel', '/api/market/backfill-reset']) {
          const getRes = await fetch(`${srv.baseUrl}${p}`, { method: 'GET' });
          assert.equal(getRes.status, 405, `GET ${p} 必須回傳 405 Method Not Allowed`);
        }

        // 2f. 跨站 POST 突變路由必須回 403
        const evilPost = await fetch(`${srv.baseUrl}/api/market/backfill-cancel`, {
          method: 'POST',
          headers: { Origin: 'https://evil.attacker.example' },
        });
        assert.equal(evilPost.status, 403, '跨站 POST 寫入必須回 403');

        // 2g. /healthz 未設 token 時回 authRequired: false
        const healthz = await (await fetch(`${srv.baseUrl}/healthz`)).json();
        assert.equal(healthz.authRequired, false);

        console.log('  ✅ T05 & T07 CORS / Same-Origin / POST-only / HTTP CSP passed');
      } finally {
        await srv.close();
      }
    }

    // =========================================================================
    // 3. T06: Optional NAS_ACCESS_TOKEN Auth Gate (Bearer + HttpOnly Cookie)
    // =========================================================================
    {
      const TOKEN = 'super-secret-nas-token-2026';
      const srv = await startTestServer({
        distDir,
        customDbPath: marketDbPath,
        vaultDir,
        accessToken: TOKEN,
      });

      try {
        // /healthz 免認證但標註 authRequired: true
        const hzRes = await fetch(`${srv.baseUrl}/healthz`);
        assert.equal(hzRes.status, 200);
        const hz = await hzRes.json();
        assert.equal(hz.authRequired, true);

        // 無憑證存取敏感 API 回 401
        const unauthRes = await fetch(`${srv.baseUrl}/api/market/sync-status`);
        assert.equal(unauthRes.status, 401);

        // 錯誤 Bearer 回 401
        const badBearer = await fetch(`${srv.baseUrl}/api/market/sync-status`, {
          headers: { Authorization: 'Bearer wrong-token' },
        });
        assert.equal(badBearer.status, 401);

        // 正確 Bearer 放行
        const okBearer = await fetch(`${srv.baseUrl}/api/market/sync-status`, {
          headers: { Authorization: `Bearer ${TOKEN}` },
        });
        assert.equal(okBearer.status, 200);

        // POST /api/auth/session 錯誤 token 回 401
        const badLogin = await fetch(`${srv.baseUrl}/api/auth/session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
          body: JSON.stringify({ token: 'wrong' }),
        });
        assert.equal(badLogin.status, 401);

        // POST /api/auth/session 正確 token 核發 HttpOnly SameSite=Strict Cookie
        const okLogin = await fetch(`${srv.baseUrl}/api/auth/session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
          body: JSON.stringify({ token: TOKEN }),
        });
        assert.equal(okLogin.status, 200);
        const setCookie = okLogin.headers.get('set-cookie') || '';
        assert.ok(setCookie.includes('HttpOnly'), 'Session Cookie 必須含 HttpOnly');
        assert.ok(setCookie.includes('SameSite=Strict'), 'Session Cookie 必須含 SameSite=Strict');

        const cookiePair = setCookie.split(';')[0];
        const cookieAuthed = await fetch(`${srv.baseUrl}/api/market/sync-status`, {
          headers: { Cookie: cookiePair },
        });
        assert.equal(cookieAuthed.status, 200);

        console.log('  ✅ T06 Optional NAS_ACCESS_TOKEN Auth Gate passed');
      } finally {
        await srv.close();
      }
    }

    // =========================================================================
    // 4. T02: Vault Management API, Credential Injection Proxy Mesh & 429 Rotation
    // =========================================================================
    {
      const capturedUpstreamCalls = [];
      const vaultDir2 = path.join(tmpRoot, 'vault-t02');
      const srv = await startTestServer({
        distDir,
        customDbPath: marketDbPath,
        vaultDir: vaultDir2,
        upstreamFetcher: async (url, init) => {
          capturedUpstreamCalls.push({ url, headers: init?.headers || {} });
          // 模擬第一把 FinMind 金鑰 429 限流，第二把成功
          if (url.includes('token=fm_key_primary_1111')) {
            return new Response(JSON.stringify({ msg: 'rate limited' }), {
              status: 429,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          if (url.includes('token=fm_key_backup_2222')) {
            return new Response(JSON.stringify({ data: [{ stock_id: '2330' }] }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          if (url.includes('data.sec.gov')) {
            return new Response(JSON.stringify({ entityName: 'Apple Inc.' }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          return new Response(JSON.stringify({ ok: true }), { status: 200 });
        },
      });

      try {
        // 4a. POST /api/vault/keys 寫入兩把 FinMind 金鑰
        const add1 = await fetch(`${srv.baseUrl}/api/vault/keys`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
          body: JSON.stringify({ provider: 'finmind', label: 'Primary', secret: 'fm_key_primary_1111' }),
        });
        assert.equal(add1.status, 200);
        const add1Json = await add1.json();
        assert.equal(add1Json.key.maskedPreview, '••••1111');
        assert.equal(JSON.stringify(add1Json).includes('fm_key_primary_1111'), false);

        const add2 = await fetch(`${srv.baseUrl}/api/vault/keys`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
          body: JSON.stringify({ provider: 'finmind', label: 'Backup', secret: 'fm_key_backup_2222' }),
        });
        assert.equal(add2.status, 200);

        // 4b. GET /api/vault/keys 零明文回傳
        const listJson = await (await fetch(`${srv.baseUrl}/api/vault/keys`)).json();
        assert.equal(listJson.keys.length, 2);
        assert.equal(JSON.stringify(listJson).includes('fm_key_primary_1111'), false);
        assert.equal(JSON.stringify(listJson).includes('fm_key_backup_2222'), false);

        // 4c. POST /api/proxy/financial/finmind 應自動注入憑證並在 429 時輪替至第二把金鑰
        const proxyRes = await fetch(`${srv.baseUrl}/api/proxy/financial/finmind`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
          body: JSON.stringify({ path: '/api/v4/data', query: { dataset: 'TaiwanStockDividend', data_id: '2330' } }),
        });
        assert.equal(proxyRes.status, 200);
        const proxyBody = await proxyRes.json();
        assert.equal(proxyBody.data[0].stock_id, '2330');
        assert.ok(
          capturedUpstreamCalls.some((c) => c.url.includes('token=fm_key_primary_1111')),
          '應先嘗試主金鑰'
        );
        assert.ok(
          capturedUpstreamCalls.some((c) => c.url.includes('token=fm_key_backup_2222')),
          '主金鑰 429 後應自動輪替備援金鑰'
        );

        // 4d. POST /api/proxy/financial/sec 應注入合規 User-Agent
        const secRes = await fetch(`${srv.baseUrl}/api/proxy/financial/sec`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
          body: JSON.stringify({ path: '/api/xbrl/companyfacts/CIK0000320193.json' }),
        });
        assert.equal(secRes.status, 200);
        const secCall = capturedUpstreamCalls.find((c) => c.url.includes('data.sec.gov'));
        assert.ok(secCall?.headers['User-Agent']?.includes('StockTracker/1.0'), 'SEC 代理必須注入合規 User-Agent');

        // 4e. POST /api/vault/probe 依 keyId 後端代測
        const probeRes = await fetch(`${srv.baseUrl}/api/vault/probe`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: srv.baseUrl },
          body: JSON.stringify({ keyId: add2JsonId(listJson.keys, '••••2222') }),
        });
        assert.equal(probeRes.status, 200);
        const probeJson = await probeRes.json();
        assert.equal(probeJson.httpStatus, 200);

        // 4f. DELETE /api/vault/keys/:id 刪除金鑰
        const delRes = await fetch(`${srv.baseUrl}/api/vault/keys/${encodeURIComponent(add1Json.key.id)}`, {
          method: 'DELETE',
          headers: { Origin: srv.baseUrl },
        });
        assert.equal(delRes.status, 200);
        const afterDel = await (await fetch(`${srv.baseUrl}/api/vault/keys`)).json();
        assert.equal(afterDel.keys.length, 1);

        console.log('  ✅ T02 Vault Management API, Proxy Mesh & 429 Rotation passed');
      } finally {
        await srv.close();
      }
    }

    console.log('✅ All Spec 0251 Batch 1 & Batch 2 tests passed!');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('❌ Spec 0251 test failed:', err);
  process.exit(1);
});
