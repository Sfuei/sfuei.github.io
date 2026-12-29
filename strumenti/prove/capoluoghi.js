// v46 · a zoom minimo i quattro capoluoghi hanno il loro disegno e niente copre niente: schermate da guardare, telefono e PC.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/';
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  for (const [nome, vp] of [['tel', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ['pc', { viewport: { width: 1440, height: 900 } }]]) {
    const p = await (await b.newContext({ ...vp, locale: 'it-IT', timezoneId: 'Europe/Rome', deviceScaleFactor: 1 })).newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(7000); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1500); }
    await p.screenshot({ path: '/tmp/t/capo-' + nome + '.png' });
    const capo = await p.evaluate(() => [...document.querySelectorAll('[class*="capo"]')].filter(x => x.getBoundingClientRect().width > 0).map(x => (x.className + '').split(' ')[0] + ':' + (x.textContent || '').trim().slice(0, 12) + (x.querySelector('svg') ? '+disegno' : '')).slice(0, 12));
    console.log(nome + ': ' + (capo.join(' · ') || 'nessun elemento capo trovato') + ' · errori: ' + (errs.join(' | ') || 'nessuno')); await p.close(); }
  await b.close(); })();
