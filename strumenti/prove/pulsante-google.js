// Prove di cloud.js per il pulsante ufficiale di Google (SFCloud.googleButton), senza passare da Google:
// lo script di Google è finto (registra initialize e renderButton), il gettone d'identità è finto e la risposta di
// /auth/v1/token?grant_type=id_token si simula con sessioni vere di ospiti anonimi. Una sola chiamata va al server vero,
// con un gettone falso: deve rispondere con un errore e l'app deve dirlo. Soprannomi di prova: prova_gbtn.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const crypto = require('crypto');
const U = process.env.SITO || 'https://sfuei.github.io/';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const GSI = `window.__g = { init: [], btn: [] }; window.google = { accounts: { id: {
  initialize(c) { __g.init.push(c); __g.cfg = c; },
  renderButton(el, o) { __g.btn.push(o); el.innerHTML = '<div role="button" class="g-finto" data-state="' + o.state + '">Continua con Google</div>'; } } } };`;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const errs = [];
  const nuovo = async (script = 'finto') => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome' }); await ctx.addInitScript(() => { window.SF_GSI = true; });   /* dal 30/12 il pulsante a finestrella dorme: le prove lo svegliano */ const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(String(e).slice(0, 200))); p.gsi = [];
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await p.route('https://accounts.google.com/**', r => { p.gsi.push(r.request().url()); return script === 'finto' ? r.fulfill({ contentType: 'text/javascript', body: GSI }) : r.abort('connectionrefused'); });
    p.tok = []; p.rispondi = null;   // richieste a grant_type=id_token e risposte finte, una per chiamata
    await p.route('**/auth/v1/token?grant_type=id_token', async r => { const q = r.request(); p.tok.push({ body: JSON.parse(q.postData() || '{}'), auth: q.headers().authorization || null });
      const f = p.rispondi && p.rispondi.shift(); if (!f) return r.continue(); return r.fulfill({ status: f.status || 200, contentType: 'application/json', body: JSON.stringify(f.body) }); });
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(3500); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(800); }
    await p.evaluate(() => { window.__esiti = []; addEventListener('sf-landed', e => __esiti.push(e.detail)); const d = document.createElement('div'); d.id = 'gprova'; d.style.cssText = 'position:fixed;left:10px;top:10px;width:320px;z-index:99999'; document.body.appendChild(d); const e = document.createElement('div'); e.id = 'gprova2'; e.style.cssText = 'position:fixed;left:10px;top:80px;width:900px;z-index:99999'; document.body.appendChild(e); });
    return p; };
  const ospite = p => p.evaluate(async () => { const c = window.SF_CFG; const r = await fetch(c.url + '/auth/v1/signup', { method: 'POST', headers: { apikey: c.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: {} }) }); return r.json(); });
  const dentro = s => ({ access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at, expires_in: 3600, token_type: 'bearer', user: { id: s.uid || s.user.id, is_anonymous: false, email: 'prova@example.com', user_metadata: { full_name: 'Prova Finta' } } });
  const tocca = (p, state, cred = 'gettone.finto.xyz') => p.evaluate(([state, cred]) => { __g.cfg.callback({ credential: cred, select_by: 'btn', state }); }, [state, cred]);
  const esito = async p => { for (let i = 0; i < 40; i++) { const e = await p.evaluate(() => __esiti.shift() || null); if (e) return e; await p.waitForTimeout(250); } return null; };
  const sha = t => crypto.createHash('sha256').update(t).digest('hex');
  const puliti = [];
  try {
    // 1 · ospite con soprannome: il pulsante si disegna e l'accesso collega Google al suo profilo
    const p = await nuovo(); await p.evaluate(() => SFCloud.nick('prova_gbtn')); const uidA = await p.evaluate(() => SFCloud.uid()), sA = await p.evaluate(() => JSON.parse(localStorage.getItem('sfuei.session'))); puliti.push([p, sA.access_token]);
    ok(p.gsi.length === 0, 'finché nessuno chiede il pulsante lo script di Google non si scarica');
    const r1 = await p.evaluate(() => SFCloud.googleButton(document.querySelector('#gprova'), { keep: { vista: 'me' } }));
    const g1 = await p.evaluate(() => ({ init: __g.init.map(c => ({ ...c, callback: typeof c.callback })), btn: __g.btn, html: document.querySelector('#gprova').innerHTML, stato: document.querySelector('#gprova').dataset.google }));
    ok(r1 === true && /g-finto/.test(g1.html) && g1.stato === 'pronto', 'googleButton() risponde true e il pulsante è dentro il contenitore');
    ok(p.gsi.length === 1 && /^https:\/\/accounts\.google\.com\/gsi\/client\?hl=it$/.test(p.gsi[0]), 'lo script chiesto è quello di Google, in italiano (' + p.gsi[0] + ')');
    const c1 = g1.init[0] || {}; ok(g1.init.length === 1 && /^266986694624-/.test(c1.client_id) && c1.ux_mode === 'popup' && c1.callback === 'function' && /^[0-9a-f]{64}$/.test(c1.nonce || ''), 'initialize: client giusto, finestrella (popup), nonce di 64 cifre esadecimali');
    const o1 = g1.btn[0] || {}; ok(o1.theme === 'filled_black' && o1.shape === 'rectangular' && o1.text === 'continue_with' && o1.size === 'large' && o1.locale === 'it' && o1.width === 320, 'aspetto scelto da Roberto: nero, rettangolare, «Continua con Google», grande, in italiano, largo quanto il contenitore (' + o1.width + ')');
    const r1b = await p.evaluate(() => SFCloud.googleButton(document.querySelector('#gprova2'), { keep: { bozza: 1 } })); const g1b = await p.evaluate(() => ({ n: __g.init.length, btn: __g.btn }));
    ok(r1b === true && g1b.n === 1 && g1b.btn.length === 2 && g1b.btn[1].width === 400 && g1b.btn[1].state !== g1b.btn[0].state, 'secondo contenitore: niente secondo initialize, larghezza fermata a 400, stato diverso');
    p.rispondi = [{ body: dentro(sA) }]; await tocca(p, g1b.btn[0].state); const e1 = await esito(p), t1 = p.tok[0] || {};
    ok(p.tok.length === 1 && t1.body.provider === 'google' && t1.body.id_token === 'gettone.finto.xyz' && t1.body.link_identity === true && t1.auth === 'Bearer ' + sA.access_token, 'al server: provider google, gettone di Google, link_identity e il gettone dell\'ospite');
    ok(sha(t1.body.nonce || '') === c1.nonce && t1.body.nonce !== c1.nonce, 'nonce: in chiaro a Supabase, il suo SHA-256 a Google');
    ok(e1 && e1.how === 'linked' && e1.other === false && e1.inpage === true && e1.keep && e1.keep.vista === 'me', 'esito sf-landed: linked, con il keep del pulsante toccato ' + JSON.stringify(e1));
    const w1 = await p.evaluate(() => SFCloud.who()); ok(w1 && w1.anon === false && w1.name === 'Prova Finta' && await p.evaluate(() => SFCloud.uid()) === uidA, 'who() è già aggiornato, stesso profilo di prima ' + JSON.stringify(w1));
    ok(await p.evaluate(() => SFCloud.googleButton(document.querySelector('#gprova'))) === false, 'chi è già entrato: googleButton() risponde false');
    // 2 · quell'account Google ha già un profilo: si rifà senza link_identity e si entra in quello
    const q = await nuovo(); await q.evaluate(() => SFCloud.nick('prova_gbtn')); const sB = await q.evaluate(() => JSON.parse(localStorage.getItem('sfuei.session'))), sC = await ospite(q); puliti.push([q, sB.access_token]);
    await q.evaluate(() => SFCloud.googleButton(document.querySelector('#gprova'), { keep: 7 })); const st2 = await q.evaluate(() => __g.btn[0].state);
    q.rispondi = [{ status: 422, body: { code: 422, error_code: 'identity_already_exists', msg: 'Identity is already linked to another user' } }, { body: dentro(sC) }]; await tocca(q, st2); const e2 = await esito(q);
    ok(q.tok.length === 2 && q.tok[0].body.link_identity === true && !('link_identity' in q.tok[1].body) && q.tok[1].auth !== 'Bearer ' + sB.access_token && q.tok[1].body.nonce === q.tok[0].body.nonce, 'account già di un altro profilo: seconda chiamata senza link_identity e senza il gettone dell\'ospite');
    ok(e2 && e2.how === 'entered' && e2.other === true && e2.keep === 7 && await q.evaluate(() => SFCloud.uid()) === sC.user.id, 'esito: entered con other true, si è nel profilo di Google ' + JSON.stringify(e2));
    // 3 · telefono nuovo, mai scritto niente: si entra e basta
    const n = await nuovo(); await n.evaluate(() => SFCloud.googleButton(document.querySelector('#gprova'))); const st3 = await n.evaluate(() => __g.btn[0].state), sD = await ospite(n);
    n.rispondi = [{ body: dentro(sD) }]; await tocca(n, st3); const e3 = await esito(n);
    ok(n.tok.length === 1 && !('link_identity' in n.tok[0].body) && e3 && e3.how === 'entered' && e3.other === false && e3.keep === null, 'telefono senza identità: una chiamata sola senza link_identity, esito entered ' + JSON.stringify(e3));
    // 4 · il server dice no per un altro motivo: failed, e l'ospite resta com'era
    const f = await nuovo(); await f.evaluate(() => SFCloud.nick('prova_gbtn')); const sF = await f.evaluate(() => JSON.parse(localStorage.getItem('sfuei.session'))); puliti.push([f, sF.access_token]);
    await f.evaluate(() => SFCloud.googleButton(document.querySelector('#gprova'))); const st4 = await f.evaluate(() => __g.btn[0].state);
    f.rispondi = [{ status: 400, body: { code: 400, error_code: 'validation_failed', msg: 'Manual linking is disabled' } }]; await tocca(f, st4); const e4 = await esito(f), w4 = await f.evaluate(() => SFCloud.who());
    ok(f.tok.length === 1 && e4 && e4.how === 'failed' && /Manual linking/.test(e4.error || '') && w4 && w4.anon === true && await f.evaluate(() => SFCloud.uid()) === sF.uid, 'errore diverso: una chiamata sola, esito failed col motivo, l\'ospite resta ospite ' + JSON.stringify(e4));
    // 5 · server vero con un gettone falso: deve rifiutare, e l'app dirlo senza rompersi
    await tocca(f, st4, 'eyJhbGciOiJub25lIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20ifQ.'); const e5 = await esito(f);
    ok(f.tok.length === 2 && e5 && e5.how === 'failed' && !!e5.error && (await f.evaluate(() => SFCloud.who())).anon === true, 'server vero con un gettone falso: rifiuta («' + (e5 && e5.error) + '»), esito failed');
    ok(await f.evaluate(() => document.querySelector('#gprova').dataset.google) === 'pronto', 'dopo l\'esito il contenitore torna «pronto»');
    // 6 · lo script di Google non arriva: false, così l'app tiene il pulsante di riserva
    const x = await nuovo('rotto'); const r6 = await x.evaluate(() => SFCloud.googleButton(document.querySelector('#gprova')));
    ok(r6 === false && await x.evaluate(() => document.querySelector('#gprova').innerHTML) === '', 'script di Google bloccato: googleButton() risponde false e non tocca il contenitore');
    ok(await x.evaluate(() => typeof SFCloud.login) === 'function', 'login(k), il giro di prima, c\'è ancora come riserva');
  } catch (err) { ok(false, 'interrotta: ' + String(err).slice(0, 300)); }
  finally { for (const [p, tok] of puliti) await p.evaluate(async tok => { const c = window.SF_CFG; await fetch(c.url + '/rest/v1/profiles?nick=eq.prova_gbtn_mai', { headers: { apikey: c.key, Authorization: 'Bearer ' + tok } }).catch(() => {}); }, tok).catch(() => {}); }
  console.log('errori di pagina: ' + (errs.join(' | ') || 'nessuno')); await b.close(); })();
