// v46.4 · l'apertura da utente nuovo: i tre foglietti con le frasi nuove si leggono interi, il pulsante è in vista e porta alla mappa. Telefono, telefono piccolo e PC. Non scrive niente.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/';
const TITOLI = ['Non c’è mai niente da fare?', 'Non sai dov’è?', 'Organizzi tu?'];
let bad = 0; const ok = (c, t) => { console.log((c ? 'OK   ' : 'FAIL ') + t); if (!c) bad++; };
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  for (const [nome, vp] of [['tel', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ['piccolo', { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true }], ['pc', { viewport: { width: 1440, height: 900 } }]]) {
    const p = await (await b.newContext({ ...vp, locale: 'it-IT', timezoneId: 'Europe/Rome', deviceScaleFactor: 1 })).newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await p.goto(U, { waitUntil: 'load' }); await p.waitForSelector('#introGo', { state: 'visible', timeout: 20000 }).catch(() => {}); await p.waitForTimeout(2500);
    const m = await p.evaluate(() => { const s = document.querySelector('#introSteps'), g = document.querySelector('#introGo'), vis = r => r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5;
      const fogli = [...(s?.children || [])].map(f => { const r = f.getBoundingClientRect(), t = [...f.querySelectorAll('*')].filter(x => x.children.length === 0 && x.textContent.trim()); return { testo: f.textContent.replace(/\s+/g, ' ').trim(), dentro: vis(r), tagliato: t.some(x => x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1), righeTitolo: t[0] ? Math.round(t[0].getBoundingClientRect().height / parseFloat(getComputedStyle(t[0]).lineHeight || 1)) : 0 }; });
      return { fogli, go: g ? vis(g.getBoundingClientRect()) : false, scorre: document.documentElement.scrollHeight > innerHeight + 2 }; });
    ok(m.fogli.length === 3 && TITOLI.every((t, i) => m.fogli[i].testo.includes(t)), nome + ': i tre foglietti hanno i titoli nuovi');
    if (m.fogli.every(f => f.dentro)) ok(!m.fogli.some(f => f.tagliato), nome + ': tutti interi dentro lo schermo, niente tagliato');
    else { // schermo basso: l'apertura scorre col pulsante fermo in fondo; scorrendo fino in fondo l'ultimo foglietto deve restare intero e non sotto il pulsante
      await p.screenshot({ path: '/tmp/t/apertura-' + nome + '-inizio.png' });
      const f = await p.evaluate(async () => { const sc = document.querySelector('#intro'); sc.scrollTo(0, sc.scrollHeight); await new Promise(r => setTimeout(r, 700)); const u = document.querySelector('#introSteps').lastElementChild.getBoundingClientRect(), g = document.querySelector('#introGo').getBoundingClientRect(); return { top: Math.round(u.top), bottom: Math.round(u.bottom), go: Math.round(g.top), goB: Math.round(g.bottom), h: innerHeight }; });
      ok(!m.fogli.some(x => x.tagliato) && f.top >= 0 && f.bottom <= f.go + 1 && f.goB <= f.h, nome + ': non sta tutto in uno schermo, ma scorrendo l\'ultimo foglietto si legge intero sopra il pulsante (foglietto fino a ' + f.bottom + ', pulsante da ' + f.go + ')'); }
    ok(m.fogli.every(f => f.righeTitolo <= 1), nome + ': titoli su una riga (' + m.fogli.map(f => f.righeTitolo).join(', ') + ')');
    ok(m.go || await p.evaluate(() => { const r = document.querySelector('#introGo').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), nome + ': il pulsante per entrare è in vista');
    await p.screenshot({ path: '/tmp/t/apertura-' + nome + '.png' });
    await p.click('#introGo'); await p.waitForTimeout(3000);
    ok(!(await p.isVisible('#introGo').catch(() => false)) && await p.isVisible('#add').catch(() => false) && await p.locator('.mk').count() > 0, nome + ': il pulsante porta alla mappa, con i segnaposto');
    { // v46.9 · l'apertura si salta: persona nuova, pulsante «salta» dal primo istante; un tocco sui foglietti non chiude; Esc entra nella mappa
      const q = await (await b.newContext({ ...vp, locale: 'it-IT', timezoneId: 'Europe/Rome', deviceScaleFactor: 1 })).newPage();
      await q.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
      await q.goto(U, { waitUntil: 'domcontentloaded' }); await q.waitForSelector('#introSalta', { state: 'visible', timeout: 8000 }).catch(() => {});
      const s0 = await q.evaluate(() => { const e = document.querySelector('#introSalta'), r = e?.getBoundingClientRect(); return r ? { vis: r.width > 0 && r.top >= 0 && r.right <= innerWidth, w: Math.round(r.width), h: Math.round(r.height), go: (g => !!g && g.getBoundingClientRect().width > 0 && +getComputedStyle(g).opacity > 0.9)(document.querySelector('#introGo')) } : null; });
      ok(!!s0 && s0.vis, nome + ': persona nuova, il pulsante per saltare c\'è subito (' + JSON.stringify(s0) + ')'); await q.screenshot({ path: '/tmp/t/apertura-' + nome + '-salta.png' });
      // v46.10 · un tocco in qualsiasi punto entra nella mappa, e l'apertura esce a tendina verso l'alto (resta in vista con is-out per circa 0,6 s, poi hidden)
      const fuori = { x: 6, y: Math.round(vp.viewport.height * 0.62) }; if (vp.hasTouch) await q.touchscreen.tap(fuori.x, fuori.y); else await q.mouse.click(fuori.x, fuori.y);
      const t1 = await q.evaluate(async () => { const i = document.querySelector('#intro'), o = { out: false, su: 0, op: 1, passi: 0 }; for (let k = 0; k < 14 && !i.hidden; k++) { await new Promise(r => setTimeout(r, 60)); const r = i.getBoundingClientRect(); o.out = o.out || i.classList.contains('is-out'); if (!i.hidden) { o.su = Math.min(o.su, Math.round(r.top)); o.op = Math.min(o.op, +getComputedStyle(i).opacity); o.passi++; } } return o; });
      ok(t1.out && t1.su < -20 && t1.op > 0.9, nome + ': un tocco in un punto qualsiasi fa partire l\'uscita, e l\'apertura sale a tendina senza sfumare ' + JSON.stringify(t1));
      await q.screenshot({ path: '/tmp/t/apertura-' + nome + '-tendina.png' }); await q.waitForTimeout(1600);
      ok(await q.evaluate(() => document.querySelector('#intro').hidden) && await q.isVisible('#add').catch(() => false), nome + ': finita la tendina l\'apertura è via e si è sulla mappa');
      { const z = await (await b.newContext({ ...vp, locale: 'it-IT', timezoneId: 'Europe/Rome', deviceScaleFactor: 1 })).newPage(); await z.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
        await z.goto(U, { waitUntil: 'domcontentloaded' }); await z.waitForSelector('#introSalta', { state: 'visible', timeout: 8000 }).catch(() => {}); await z.keyboard.press('Escape'); await z.waitForTimeout(2200);
        ok(await z.evaluate(() => document.querySelector('#intro').hidden) && await z.isVisible('#add').catch(() => false), nome + ': Esc salta l\'apertura e si è sulla mappa'); await z.context().close(); }
      const r2 = await (async () => { const z = await q.context().newPage(); await z.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] })); await z.goto(U, { waitUntil: 'domcontentloaded' }); await z.waitForSelector('#introSalta', { state: 'visible', timeout: 3000 }).catch(() => {}); await z.click('#introSalta').catch(() => {}); await z.waitForTimeout(2000); return !(await z.isVisible('#intro').catch(() => false)) && await z.isVisible('#add').catch(() => false); })();
      console.log('     riaperta subito dopo nello stesso browser, sulla mappa (con o senza apertura): ' + r2); await q.context().close(); }
    ok(!errs.length, nome + ': nessun errore di pagina' + (errs.length ? ' (' + errs.join(' | ') + ')' : '')); await p.close(); }
  await b.close(); process.exit(bad ? 1 : 0); })();
