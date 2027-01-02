// v46.17 e v46.18 · «offri un caffè»: un link alla pagina Ko-fi di Roberto nel Profilo e dietro il tasto #caffe sulla mappa.
// Finché non lo si tocca a ko-fi.com non deve partire nessuna richiesta; toccato, si apre in un'altra scheda
// (qui Ko-fi è finto: la rete delle prove non ci arriva). Telefono e PC insieme. Non scrive sul server.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/', KOFI = 'https://ko-fi.com/sfuei2027';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  for (const [nome, vp] of [['tel', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ['pc', { viewport: { width: 1440, height: 900 } }]]) {
    const ctx = await b.newContext({ ...vp, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const kofi = [], errs = [];
    await ctx.route(/ko-fi\.com/, r => { kofi.push(r.request().url()); return r.fulfill({ contentType: 'text/html', body: '<title>ko-fi finto</title>' }); });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(4500); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1500); }
    // v46.18 · terzo tasto #caffe accanto a Condividi e Scarica: apre il foglietto col link a Ko-fi
    const tre = await p.evaluate(() => { const q = s => { const e = document.querySelector(s), r = e?.getBoundingClientRect(); return r && r.width ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; }; const o = (a, b) => !!a && !!b && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1; const c = q('#caffe'), altri = ['#spinta', '#scarica', '#leg', '#count', '#add', '#quiB'];
      return { c: c && { l: Math.round(c.l), t: Math.round(c.t), w: Math.round(c.r - c.l), h: Math.round(c.b - c.t) }, copre: altri.filter(s => o(c, q(s))), dentro: !!c && c.l >= 0 && c.r <= innerWidth + 1, k: document.querySelector('#caffe')?.dataset.k, vecchio: !!document.querySelector('#donaR'), comeGliAltri: (() => { const s = q('#spinta'); return !!c && !!s && Math.abs((c.b - c.t) - (s.b - s.t)) <= 2; })() }; });
    ok(!!tre.c && tre.k === 'dona' && tre.dentro && tre.copre.length === 0 && tre.comeGliAltri && !tre.vecchio, nome + ': c\'è il tasto del caffè accanto a Condividi e Scarica, alto come loro, e non copre niente (' + JSON.stringify(tre) + ')'); await p.screenshot({ path: '/tmp/t/dona-' + nome + '-tasti.png' });
    await p.click('#caffe'); await p.waitForTimeout(900); const r = await p.evaluate(() => { const m = document.querySelector('#spintaM'), a = document.querySelector('#spintaM #donaP'), q = a?.getBoundingClientRect(); return a ? { k: m.dataset.k, href: a.href, target: a.target, rel: a.rel, testo: a.innerText.trim(), visibile: q.width > 0 && q.top >= 0 && q.bottom <= innerHeight && q.left >= 0 && q.right <= innerWidth + 1, h: Math.round(q.height) } : null; });
    ok(!!r && r.k === 'dona' && r.href === KOFI && r.target === '_blank' && /noopener/.test(r.rel) && r.visibile && r.h >= 40, nome + ': toccato apre il foglietto con «' + (r && r.testo) + '» (' + JSON.stringify(r) + ')'); await p.screenshot({ path: '/tmp/t/dona-' + nome + '-condividi.png' });
    await p.keyboard.press('Escape'); await p.waitForTimeout(500); if (await p.isVisible('#spintaM').catch(() => false)) { await p.click('#caffe').catch(() => {}); await p.waitForTimeout(500); } ok(!(await p.isVisible('#spintaM').catch(() => false)), nome + ': il foglietto si richiude');
    // Profilo
    await p.click('[data-v="me"]'); await p.waitForTimeout(1500); const d = await p.evaluate(() => { const box = document.querySelector('#dona'), a = document.querySelector('#donaB'), q = a?.getBoundingClientRect(), pr = document.querySelector('#priv'); return a ? { href: a.href, target: a.target, rel: a.rel, testo: a.innerText.trim(), h: Math.round(q.height), nota: box.innerText.replace(/\s+/g, ' '), primaDiPriv: !!pr && !!(box.compareDocumentPosition(pr) & Node.DOCUMENT_POSITION_FOLLOWING), largo: document.documentElement.scrollWidth <= innerWidth + 1, img: box.querySelectorAll('img, iframe, script').length } : null; });
    ok(!!d && d.href === KOFI && d.target === '_blank' && /noopener/.test(d.rel) && /noreferrer/.test(d.rel) && d.h >= 40, nome + ': nel Profilo c\'è il pulsante «' + (d && d.testo) + '» verso ' + (d && d.href) + ', alto ' + (d && d.h) + ' px');
    ok(!!d && /Ko-fi/.test(d.nota) && /sito a parte/i.test(d.nota) && /gratis/i.test(d.nota), nome + ': dice che si apre Ko-fi, un sito a parte, e che sfuei resta gratis'); ok(!!d && d.primaDiPriv && d.largo && d.img === 0, nome + ': sta prima della nota sui dati, dentro lo schermo, senza immagini né pezzi di Ko-fi');
    await p.locator('#dona').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/t/dona-' + nome + '-profilo.png' });
    // nota sui dati
    await p.locator('#privB').scrollIntoViewIfNeeded(); await p.click('#privB'); await p.waitForTimeout(900); const n = await p.evaluate(() => { const s = document.querySelector('.privs'), a = document.querySelector('#privA'); return s ? { testo: s.innerText.replace(/\s+/g, ' '), h: Math.round(a.getBoundingClientRect().height) } : null; });
    ok(!!n && /offri un caffè/i.test(n.testo) && /Ko-fi/.test(n.testo) && /finché non lo tocchi/i.test(n.testo), nome + ': la nota sui dati spiega il caffè'); ok(!!n && n.h >= 40, nome + ': il link alla pagina privacy ora è alto ' + (n && n.h) + ' px'); await p.click('#privOk'); await p.waitForTimeout(400);
    ok(kofi.length === 0, nome + ': fin qui a ko-fi.com non è partita nessuna richiesta (' + kofi.length + ')');
    const [nuova] = await Promise.all([ctx.waitForEvent('page', { timeout: 10000 }), p.click('#donaB')]); await nuova.waitForLoadState('load').catch(() => {});
    ok(nuova.url() === KOFI && kofi.length >= 1, nome + ': toccato, si apre in un\'altra scheda ' + nuova.url()); ok(await p.isVisible('#dona'), nome + ': e l\'app resta dov\'era'); ok(!errs.length, nome + ': nessun errore di pagina ' + errs.join(' | ')); await ctx.close(); }
  await b.close();
})();
