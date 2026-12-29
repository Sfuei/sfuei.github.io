// v46.1 · a zoom minimo i quattro capoluoghi hanno disegno e nome, anche dopo che il puntatore è passato sul pulsante Attacca (il suo tondo si alza): conta e fotografa, telefono e PC.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/';
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  for (const [nome, vp] of [['tel', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ['pc', { viewport: { width: 1440, height: 900 } }]]) {
    const p = await (await b.newContext({ ...vp, locale: 'it-IT', timezoneId: 'Europe/Rome', deviceScaleFactor: 1 })).newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(7000); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1500); }
    await p.screenshot({ path: '/tmp/t/capo-' + nome + '.png' });
    const conta = () => p.evaluate(() => { const vis = x => { const r = x.getBoundingClientRect(), c = getComputedStyle(x); return r.width > 0 && c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0.1; };
      const o = {}; document.querySelectorAll('.capo-n').forEach(x => { if (vis(x)) (o[x.textContent.trim()] ||= {}).nome = 1; }); document.querySelectorAll('.capo').forEach(x => { const n = (x.textContent || '').trim(); if (n && x.querySelector('svg') && vis(x.querySelector('svg'))) (o[n] ||= {}).disegno = 1; });
      return ['Udine', 'Trieste', 'Pordenone', 'Gorizia'].map(n => n + ': ' + (o[n] ? [o[n].disegno && 'disegno', o[n].nome && 'nome'].filter(Boolean).join(' e ') : 'NIENTE')).join(' · '); });
    console.log(nome + ' · ' + await conta() + ' · errori: ' + (errs.join(' | ') || 'nessuno'));
    if (await p.isVisible('#add').catch(() => false)) { if (nome === 'pc') await p.hover('#add'); else await p.touchscreen.tap(...await p.evaluate(() => { const r = document.querySelector('#add').getBoundingClientRect(); return [r.x + 6, r.y + r.height - 4]; })); await p.waitForTimeout(1200);
      if (nome !== 'pc' && await p.evaluate(() => document.querySelector('#add').getAttribute('aria-expanded') === 'true')) { await p.touchscreen.tap(...await p.evaluate(() => { const r = document.querySelector('#add').getBoundingClientRect(); return [r.x + 6, r.y + r.height - 4]; })); await p.waitForTimeout(1200); }
      console.log(nome + ' dopo il puntatore su Attacca · ' + await conta()); await p.screenshot({ path: '/tmp/t/capo-' + nome + '-dopo.png' }); }
    await p.close(); }
  await b.close(); })();
