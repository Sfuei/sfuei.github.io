// Quante volte, stando fermi nel Profilo da ospite, il pulsante di Google viene buttato e rifatto? E chi lo fa?
// Google finto. QUI=1 accende anche il puntino «sei qui» (posizione finta che si aggiorna ogni 2 s).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/', QUI = !!process.env.QUI, SEC = +(process.env.SEC || 45);
const GSI = `window.__g = { init: 0, btn: [] }; window.google = { accounts: { id: {
  initialize(c) { __g.init++; __g.cfg = c; },
  renderButton(el, o) { __g.btn.push(Math.round(performance.now())); el.innerHTML = '<div role="button" class="g-finto" style="height:40px;width:' + o.width + 'px;background:#131314;color:#fff">Continua con Google</div>'; } } } };`;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'it-IT', timezoneId: 'Europe/Rome', ...(QUI ? { permissions: ['geolocation'], geolocation: { latitude: 46.172, longitude: 13.243, accuracy: 30 } } : {}) });
  const p = await ctx.newPage();
  await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
  await p.route('https://accounts.google.com/**', r => /\/gsi\/client/.test(r.request().url()) ? r.fulfill({ contentType: 'text/javascript', body: GSI }) : r.fulfill({ contentType: 'text/html', body: '' }));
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
  await b.close();
})();
