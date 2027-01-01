// v46.16 · la nota sui dati del Profilo («Leggi tutto») dice le cose come la pagina /privacy/ e ci porta con un link
// che si apre in un'altra scheda. Telefono e PC insieme. Non scrive niente sul server.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  for (const [nome, vp] of [['tel', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ['pc', { viewport: { width: 1440, height: 900 } }]]) {
    const ctx = await b.newContext({ ...vp, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(4500); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1500); }
    await p.click('[data-v="me"]'); await p.waitForTimeout(1500); await p.locator('#privB').scrollIntoViewIfNeeded(); await p.click('#privB'); await p.waitForTimeout(1000);
    const d = await p.evaluate(() => { const s = document.querySelector('.privs'), a = document.querySelector('#privA'), r = a?.getBoundingClientRect(); return s ? { testo: s.innerText.replace(/\s+/g, ' '), href: a?.href || '', target: a?.target || '', rel: a?.rel || '', link: a ? a.innerText.trim() : '', h: r ? Math.round(r.height) : 0, largo: document.documentElement.scrollWidth <= innerWidth + 1 } : null; });
    ok(!!d && /segnalazioni che mandi/i.test(d.testo), nome + ': la nota nomina anche le segnalazioni'); ok(!!d && /Google non sa chi sei/i.test(d.testo) && /Google Fonts/i.test(d.testo) && !/a Google non arriva niente/i.test(d.testo), nome + ': su Google dice la cosa giusta (solo la richiesta dei caratteri)');
    ok(!!d && d.href === U + 'privacy/' && d.target === '_blank' && /noopener/.test(d.rel) && d.h >= 20 && d.largo, nome + ': c\'è il link «' + (d && d.link) + '» verso ' + (d && d.href) + ' ' + JSON.stringify(d && { target: d.target, rel: d.rel, h: d.h, largo: d.largo })); await p.locator('#privA').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/t/nota-' + nome + '.png' });
    const [nuova] = await Promise.all([ctx.waitForEvent('page', { timeout: 10000 }), p.click('#privA')]); await nuova.waitForLoadState('load'); const h1 = (await nuova.locator('h1').first().innerText().catch(() => '')).trim();
    ok(/\/privacy\/$/.test(nuova.url()) && /tuoi dati/i.test(h1), nome + ': il link apre in un\'altra scheda la pagina vera («' + h1 + '»)'); ok(await p.isVisible('.privs'), nome + ': e l\'app resta dov\'era');
    await p.click('#privOk'); await p.waitForTimeout(500); ok(!(await p.isVisible('.privs')), nome + ': «Ho capito» chiude la nota'); ok(!errs.length, nome + ': nessun errore di pagina ' + errs.join(' | ')); await ctx.close(); }
  await b.close();
})();
