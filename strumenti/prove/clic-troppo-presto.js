// Quanto dura la finestra in cui l'apertura si vede ma app.js non è ancora partito, e cosa succede a un clic fatto lì dentro.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/';
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  for (const [nome, vp, lento] of [['pc, memoria vuota', { viewport: { width: 1440, height: 900 } }, 0], ['pc, rete lenta', { viewport: { width: 1440, height: 900 } }, 1], ['telefono, memoria vuota', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 0]]) {
    const ctx = await b.newContext({ ...vp, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const p = await ctx.newPage();
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    if (lento) { const c = await ctx.newCDPSession(p); await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }); }
    await p.addInitScript(() => { window.__t = {}; const o = new MutationObserver(() => { const i = document.getElementById('intro'); if (i && !__t.intro) __t.intro = performance.now(); if (i && i.onclick && !/data-presto/.test(String(i.onclick)) && !__t.app) { __t.app = performance.now(); } }); o.observe(document, { childList: true, subtree: true }); const k = setInterval(() => { const i = document.getElementById('intro'); if (i && i.onclick && !/data-presto/.test(String(i.onclick)) && !__t.app) { __t.app = performance.now(); clearInterval(k); } }, 20); });
    p.goto(U, { waitUntil: 'commit' }).catch(() => {});
    await p.waitForFunction(() => { const i = document.getElementById('intro'); if (!i || getComputedStyle(i).position !== 'fixed') return false; window.__t.stile = window.__t.stile || performance.now(); return true; }, null, { timeout: 60000, polling: 30 }); await p.waitForTimeout(400);   // l'apertura è davvero sullo schermo solo quando è arrivato lo stile
    const prima = await p.evaluate(() => ({ app: !!__t.app, vis: (i => !!i && !i.hidden && i.getBoundingClientRect().height > 0)(document.getElementById('intro')) }));
    const x = Math.round(vp.viewport.width / 2), y = Math.round(vp.viewport.height * 0.9); if (vp.hasTouch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y);
    await p.waitForFunction(() => __t.app, null, { timeout: 60000, polling: 50 }); const t = await p.evaluate(() => __t); await p.waitForTimeout(2500);
    const dopo = await p.evaluate(() => { const i = document.getElementById('intro'); return { hidden: i.hidden, out: i.classList.contains('is-out') }; }); if (!dopo.hidden) process.exitCode = 1;
    console.log(nome + ' · apertura in vista a ' + Math.round(t.stile) + ' ms, app.js pronto a ' + Math.round(t.app) + ' ms · al clic (0,4 s dopo): app pronta ' + prima.app + ', apertura in vista ' + prima.vis + ' · 2,5 s dopo che l\'app è pronta: apertura ' + (dopo.hidden ? 'VIA' : 'ANCORA LÌ'));
    await ctx.close(); }
  await b.close(); })();
