// Quante volte, stando fermi nel Profilo da ospite, il pulsante di Google viene buttato e rifatto? E chi lo fa?
// Google finto. QUI=1 accende anche il puntino «sei qui» (posizione finta che si aggiorna ogni 2 s).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/', QUI = !!process.env.QUI, SEC = +(process.env.SEC || 45);
const GSI = `window.__g = { init: 0, btn: [] }; window.google = { accounts: { id: {
  initialize(c) { __g.init++; __g.cfg = c; },
  renderButton(el, o) { __g.btn.push(Math.round(performance.now())); el.innerHTML = '<div role="button" class="g-finto" style="height:40px;width:' + o.width + 'px;background:#131314;color:#fff">Continua con Google</div>';
    /* come il pulsante vero: la risposta arriva dopo un po' (la finestrella) e solo se questo stesso pulsante è ancora nella pagina */
    const nodo = el.firstChild; nodo.onclick = () => { if (o.click_listener) o.click_listener(); __g.clic = 1; setTimeout(() => { if (nodo.isConnected) { __g.reso = 1; __g.cfg.callback({ credential: 'gettone.finto.xyz', select_by: 'btn', state: o.state }); } else __g.perso = 1; }, 14000); }; } } } };`;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'it-IT', timezoneId: 'Europe/Rome', ...(QUI ? { permissions: ['geolocation'], geolocation: { latitude: 46.172, longitude: 13.243, accuracy: 30 } } : {}) });
  await ctx.addInitScript(() => { window.SF_GSI = true; });   /* dal 30/12 il pulsante a finestrella dorme: le prove lo svegliano */ const p = await ctx.newPage();
  await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
  await p.route('https://accounts.google.com/**', r => /\/gsi\/client/.test(r.request().url()) ? r.fulfill({ contentType: 'text/javascript', body: GSI }) : r.fulfill({ contentType: 'text/html', body: '' }));
  await p.route('**/auth/v1/token?grant_type=id_token', async r => { const z = await p.evaluate(() => JSON.parse(localStorage.getItem('sfuei.session'))) || { access_token: 'finto.finto.finto', refresh_token: 'finto', expires_at: Math.floor(Date.now() / 1000) + 3600, uid: '00000000-0000-4000-8000-000000000001' };   /* ospite che non ha ancora una sessione: il server ne darebbe una nuova */
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: z.access_token, refresh_token: z.refresh_token, expires_at: z.expires_at, expires_in: 3600, token_type: 'bearer', user: { id: z.uid, is_anonymous: false, email: 'prova@example.com', user_metadata: { full_name: 'Prova Finta' } } }) }); });
  const con = []; p.on('console', m => { if (/accesso con Google/.test(m.text())) con.push(m.text().slice(0, 110)); });
  await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(4500); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1500); }
  if (QUI) { await p.click('#quiB').catch(e => console.log('quiB', e.message.slice(0, 80))); await p.waitForTimeout(1200);
    for (const s of ['#quiSi', '#quiOk', '.quis button.btn', '.quis .btn']) { if (await p.isVisible(s).catch(() => false)) { await p.click(s).catch(() => {}); break; } } await p.waitForTimeout(2500); }
  await p.click('[data-v="me"]'); await p.waitForTimeout(2500);
  await p.evaluate(() => { window.__chi = {}; const conta = nome => { const f = window[nome]; if (typeof f !== 'function') return; window[nome] = function () { const st = (new Error().stack || '').split('\n').slice(2, 5).map(x => x.trim().replace(/https?:\/\/[^ )]*\//, '').slice(0, 70)).join(' < '); const k = nome + ' <- ' + st; __chi[k] = (__chi[k] || 0) + 1; return f.apply(this, arguments); }; }; conta('render'); conta('drawPanel'); window.__t0 = Math.round(performance.now()); __g.btn.length = 0; });
  let k = 0; const giro = setInterval(() => { if (QUI) ctx.setGeolocation({ latitude: 46.172 + (++k) * 0.00002, longitude: 13.243, accuracy: 25 + (k % 5) }).catch(() => {}); }, 2000);
  await p.mouse.move(900, 400); for (let i = 0; i < SEC; i++) { await p.waitForTimeout(1000); if (i % 7 === 3) await p.mouse.move(700 + i * 5, 380 + i * 3); }
  clearInterval(giro);
  const r = await p.evaluate(() => ({ rifatti: __g.btn.map(t => ((t - __t0) / 1000).toFixed(1)), chi: __chi, qui: !!document.querySelector('.quip, #quiP, .sei-qui, [class*="sei"]'), acceso: /acceso/i.test(document.querySelector('#panel')?.innerText || '') }));
  console.log((QUI ? 'con «sei qui»' : 'senza «sei qui»') + ', ' + SEC + ' s fermi nel Profilo: pulsante rifatto ' + r.rifatti.length + ' volte, ai secondi ' + r.rifatti.join(' '));
  console.log('puntino acceso secondo il pannello:', r.acceso); for (const [a, n] of Object.entries(r.chi).sort((x, y) => y[1] - x[1]).slice(0, 8)) console.log(n + ' × ' + a);
  // il clic: la «finestrella» finta resta aperta 14 secondi, poi risponde solo se il pulsante cliccato c'è ancora
  await p.evaluate(() => SFCloud.session ? 0 : 0); await p.click('#accG .g-finto'); await p.waitForTimeout(17000);
  const e = await p.evaluate(() => ({ reso: !!__g.reso, perso: !!__g.perso, chi: SFCloud.who(), toast: (document.querySelector('#toast')?.innerText || '').trim() }));
  const bene = e.reso && !e.perso && e.chi && e.chi.anon === false;
  console.log((bene ? 'OK   ' : 'FAIL ') + 'clic, 14 secondi di finestrella, risposta: ' + (e.perso ? 'PERSA, il pulsante cliccato non c\'era più' : 'arrivata') + '; dopo: ' + (e.chi && e.chi.anon === false ? 'dentro con Google' : 'ancora ospite') + '; avviso «' + e.toast + '»');
  console.log('console: ' + con.join(' | ')); if (!bene) process.exitCode = 1;
  await b.close();
})();
