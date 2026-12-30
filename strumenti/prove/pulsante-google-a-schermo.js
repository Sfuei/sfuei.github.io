// v46.7 a schermo · il pulsante ufficiale di Google nel Profilo e nel modulo Attacca, senza passare da Google:
// lo script di Google è finto (disegna un pulsante che, toccato, rende un gettone finto) e la risposta di Supabase al
// gettone si simula con la sessione vera dell'ospite, fatta passare per «entrato». Non attacca niente: nessun pin resta.
// PC=1 per lo schermo grande. Soprannome di prova: prova_gsch.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/', PC = !!process.env.PC, OUT = process.env.OUT || '/tmp/t/gsch-' + (PC ? 'pc-' : 'tel-');
const VP = PC ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const T = 'PROVA TECNICA google';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const GSI = `window.__g = { init: 0, btn: [] }; window.google = { accounts: { id: {
  initialize(c) { __g.init++; __g.cfg = c; },
  renderButton(el, o) { __g.btn.push(o); el.innerHTML = '<div role="button" tabindex="0" class="g-finto" style="display:flex;align-items:center;justify-content:center;height:40px;width:' + o.width + 'px;background:#131314;color:#e3e3e3;border-radius:4px;font:500 14px Roboto,arial,sans-serif;cursor:pointer">Continua con Google</div>';
    el.firstChild.onclick = () => { if (o.click_listener) o.click_listener(); window.__aperto = window.SFCloud && SFCloud.googleOpen && SFCloud.googleOpen(); return __g.cfg.callback({ credential: 'gettone.finto.xyz', select_by: 'btn', state: o.state }); }; } } } };`;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const errs = [];
  const nuovo = async google => { const ctx = await b.newContext({ ...VP, locale: 'it-IT', timezoneId: 'Europe/Rome' }); await ctx.addInitScript(() => { window.SF_GSI = true; });   /* dal 30/12 il pulsante a finestrella dorme: le prove lo svegliano */ const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(String(e).slice(0, 200))); p.gsi = []; p.giri = []; p.tok = [];
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await p.route('https://accounts.google.com/**', r => { const u = r.request().url(); if (/\/gsi\/client/.test(u)) { p.gsi.push(u); return google ? r.fulfill({ contentType: 'text/javascript', body: GSI }) : r.abort('connectionrefused'); }
      if (r.request().isNavigationRequest()) p.giri.push(u); return r.fulfill({ contentType: 'text/html', body: '<title>google finto</title>' }); });
    await p.route('**/auth/v1/token?grant_type=id_token', async r => { const q = r.request(), body = JSON.parse(q.postData() || '{}'); p.tok.push(body);
      const s = await p.evaluate(() => JSON.parse(localStorage.getItem('sfuei.session')));
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at, expires_in: 3600, token_type: 'bearer', user: { id: s.uid, is_anonymous: false, email: 'prova@example.com', user_metadata: { full_name: 'Prova Finta' } } }) }); });
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(4500); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1200); }
    await p.evaluate(() => SFCloud.nick('prova_gsch')); return p; };
  const toast = async p => (await p.locator('#toast').innerText().catch(() => '')).trim();
  const profilo = async p => { await p.click('[data-v="me"]'); await p.waitForTimeout(1500); };
  const qui = async (p, campo) => { for (let i = 0; i < 4; i++) { await p.waitForTimeout(2300); if (await p.isVisible(campo)) return i; await p.click('#placeOk').catch(() => {}); await p.waitForTimeout(700); if (await p.isVisible(campo)) return i + 1; } return -1; };
  const modulo = async p => { if (!PC) { await p.click('[data-v="map"]').catch(() => {}); await p.waitForTimeout(600); } await p.click('#add'); await p.waitForTimeout(300); await p.click('#addMenu [data-m="pin"]'); return qui(p, '#nt'); };
  const dentroBox = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel), g = e?.querySelector('.g-finto'); if (!e || !g) return null; const a = e.getBoundingClientRect(), r = g.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), dentro: r.left >= -1 && r.right <= innerWidth + 1 && r.width <= a.width + 1 }; }, sel);
  try {
    // A · Profilo da ospite: il pulsante nero al posto del nostro, e toccato fa entrare senza lasciare la pagina
    const p = await nuovo(true); ok(p.gsi.length === 0, 'prima di aprire il Profilo lo script di Google non si scarica');
    await profilo(p); const bx = await dentroBox(p, '#accG');
    ok(await p.isVisible('#acc') && !!bx && !(await p.isVisible('#accIn')), 'Profilo da ospite: nel riquadro c\'è il pulsante di Google e il nostro «Entra con Google» è nascosto');
    ok(!!bx && bx.dentro && bx.w >= 200 && bx.w <= 400, 'il pulsante sta nel riquadro e nello schermo (' + JSON.stringify(bx) + ')');
    const o = await p.evaluate(() => __g.btn[__g.btn.length - 1]); ok(o && o.theme === 'filled_black' && o.text === 'continue_with' && o.shape === 'rectangular' && o.locale === 'it', 'aspetto: nero, rettangolare, «Continua con Google», italiano');
    await p.locator('#accG').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '1-profilo.png' });
    const url0 = p.url(); await p.click('#accG .g-finto'); await p.waitForTimeout(3500); const t1 = await toast(p);
    ok(p.tok.length === 1 && p.tok[0].link_identity === true && p.tok[0].provider === 'google', 'toccato: il gettone va a Supabase con link_identity (profilo e pin restano i suoi)');
    ok(/dentro con google/i.test(t1), 'avviso: «' + t1 + '»'); ok(p.url() === url0 && p.giri.length === 0, 'la pagina non è stata lasciata né ricaricata');
    ok(await p.isVisible('#avIn') && await p.isVisible('#accOut') && !(await p.isVisible('#accG')) && !(await p.isVisible('#accIn')), 'Profilo ridisegnato da entrato: foto profilo ed «Esci», niente più pulsanti di Google');
    await p.screenshot({ path: OUT + '2-profilo-dentro.png' }); await p.context().close();
    // B · modulo Attacca da ospite: lo script parte solo toccando la riga della foto; dopo l'accesso il modulo resta com'era
    const q = await nuovo(true); ok(await modulo(q) > 0, 'modulo Attacca aperto'); await q.fill('#nt', T);
    ok(await q.isVisible('#phEntra') && !(await q.isVisible('#phBox')) && q.gsi.length === 0, 'ospite, modulo: riga della foto col lucchetto, e lo script di Google non è ancora stato chiesto');
    await q.locator('#phEntra').scrollIntoViewIfNeeded(); await q.click('#phEntra'); await q.waitForTimeout(1800); const bq = await dentroBox(q, '#phG');
    ok(q.gsi.length === 1 && !!bq && bq.dentro && q.giri.length === 0, 'toccata la riga: compare il pulsante di Google dentro il modulo, senza partire per Google (' + JSON.stringify(bq) + ')');
    await q.locator('#phG').scrollIntoViewIfNeeded(); await q.screenshot({ path: OUT + '3-modulo.png' });
    await q.click('#phG .g-finto'); await q.waitForTimeout(3500);
    ok(q.tok.length === 1 && await q.isVisible('#nt') && (await q.inputValue('#nt')) === T, 'dopo l\'accesso il modulo è ancora aperto col titolo scritto');
    ok(await q.isVisible('#phBox') && !(await q.isVisible('#phEntra')) && !(await q.isVisible('#phG .g-finto')), 'e al posto del lucchetto c\'è il campo della foto');
    await q.locator('#phBox').scrollIntoViewIfNeeded(); await q.screenshot({ path: OUT + '4-modulo-dentro.png' }); await q.context().close();
    // C · Google non arriva (script bloccato): resta il nostro pulsante e il giro di prima
    const x = await nuovo(false); await profilo(x); await x.waitForTimeout(1000);
    ok(x.gsi.length >= 1 && await x.isVisible('#accIn') && !(await x.isVisible('#accG')), 'script di Google bloccato, Profilo: torna il nostro «Entra con Google»');
    await x.screenshot({ path: OUT + '5-riserva.png' });
    ok(await modulo(x) > 0, 'modulo Attacca aperto'); await x.locator('#phEntra').scrollIntoViewIfNeeded(); await x.click('#phEntra'); await x.waitForTimeout(6000);
    ok(x.giri.length >= 1 && /client_id=/.test(x.giri[0]), 'script bloccato, modulo: toccata la riga si parte col giro di prima verso Google (' + x.giri.length + ')');
  } catch (err) { ok(false, 'interrotta: ' + String(err).slice(0, 300)); }
  console.log('errori di pagina: ' + (errs.join(' | ') || 'nessuno')); await b.close(); })();
