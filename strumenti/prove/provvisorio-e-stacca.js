// v46.12 · mentre si compila il modulo il punto scelto resta segnato sulla mappa (pin provvisorio), e il proprio pin si
// stacca in due tocchi, sia dalla scheda piccola «Attaccato!» sia dal foglietto aperto. PC=1 per lo schermo grande.
// Lascia pulito: i pin li stacca la prova stessa, alla fine controlla sul server. Soprannome di prova: prova_stacca.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/', PC = !!process.env.PC, OUT = process.env.OUT || '/tmp/t/stacca-' + (PC ? 'pc-' : 'tel-');
const VP = PC ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const T = 'PROVA TECNICA stacca';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const ctx = await b.newContext({ ...VP, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
  const qui = async campo => { for (let i = 0; i < 4; i++) { await p.waitForTimeout(2300); if (await p.isVisible(campo)) return i; await p.click('#placeOk').catch(() => {}); await p.waitForTimeout(700); if (await p.isVisible(campo)) return i + 1; } return -1; };
  const prov = () => p.evaluate(() => { const e = document.querySelector('.prov-mk'), r = e?.getBoundingClientRect(); if (!r || !r.width) return null; const cx = r.left + r.width / 2, cy = r.top + r.height / 2, su = document.elementFromPoint(cx, cy); const f = document.querySelector('#f')?.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), inSchermo: cx > 0 && cx < innerWidth && cy > 0 && cy < innerHeight, coperto: !!f && cx > f.left && cx < f.right && cy > f.top && cy < f.bottom, forming: document.querySelector('#app').classList.contains('is-forming') }; });
  const miei = () => p.evaluate(async T => { const c = window.SF_CFG, s = JSON.parse(localStorage.getItem('sfuei.session')); if (!s) return -1; const r = await fetch(c.url + '/rest/v1/pins?select=id&title=eq.' + encodeURIComponent(T), { headers: { apikey: c.key, Authorization: 'Bearer ' + s.access_token } }); return (await r.json()).length; }, T);
  const attacca = async () => { if (!PC) { await p.click('[data-v="map"]').catch(() => {}); await p.waitForTimeout(500); } await p.click('#add'); await p.waitForTimeout(300); await p.click('#addMenu [data-m="pin"]'); const n = await qui('#nt');
    const pv = await prov(); await p.screenshot({ path: OUT + 'provvisorio.png' }); await p.fill('#nt', T); const pv2 = await prov(); await p.click('#f button[type=submit]'); await p.waitForTimeout(900);
    if (await p.isVisible('#nickQ')) { await p.fill('#nickQ', 'prova_stacca'); await p.press('#nickQ', 'Enter'); } await p.waitForTimeout(3500); return { n, pv, pv2 }; };
  try {
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(4500); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1500); }
    // 1 · pin provvisorio mentre si compila
    const a = await attacca(); ok(a.n > 0, 'modulo aperto dopo «Qui»');
    ok(!!a.pv && a.pv.inSchermo && a.pv.forming, 'con il modulo aperto il punto scelto resta segnato sulla mappa (' + JSON.stringify(a.pv) + ')');
    ok(!!a.pv && !a.pv.coperto, 'e il modulo non lo copre');
    ok(!!a.pv2 && a.pv2.inSchermo, 'resta lì anche mentre si scrive');
    ok(!(await prov()) && !(await p.evaluate(() => document.querySelector('#app').classList.contains('is-forming'))), 'attaccato il pin, il provvisorio se ne va');
    ok(await miei() === 1, 'il pin è sul server');
    // 2 · «Attaccato!»: stacca in due tocchi
    ok(await p.isVisible('#fatto') && await p.isVisible('#fattoStacca'), 'nella scheda «Attaccato!» c\'è «Hai sbagliato? Staccalo»'); await p.screenshot({ path: OUT + 'attaccato.png' });
    await p.click('#fattoStacca'); await p.waitForTimeout(500); const s1 = await p.evaluate(() => { const e = document.querySelector('#fattoStacca'); return e ? { sicuro: e.classList.contains('is-sicuro'), testo: e.innerText.trim() } : null; });
    ok(!!s1 && s1.sicuro && /sicuro/i.test(s1.testo) && await miei() === 1, 'primo tocco: chiede «Sicuro?» e non stacca ancora (' + JSON.stringify(s1) + ')');
    await p.waitForTimeout(4600); const s2 = await p.evaluate(() => { const e = document.querySelector('#fattoStacca'); return e ? e.classList.contains('is-sicuro') : null; }); ok(s2 === false && await miei() === 1, 'dopo 4 secondi torna com\'era, il pin è ancora lì');
    await p.click('#fattoStacca'); await p.waitForTimeout(400); await p.click('#fattoStacca'); await p.waitForTimeout(3000);
    const t2 = (await p.locator('#toast').innerText().catch(() => '')).trim(); ok(await miei() === 0, 'due tocchi: il pin è staccato anche sul server (avviso «' + t2 + '»)');
    ok(!(await p.isVisible('#fatto')), 'e la scheda «Attaccato!» si chiude');
    // 3 · dal foglietto aperto: «stacca» in vista sotto l'orario, due tocchi
    await attacca(); ok(await miei() === 1, 'secondo pin attaccato'); await p.click('#fattoVedi'); await p.waitForTimeout(1300);
    const d = await p.evaluate(() => { const e = document.querySelector('#del'), r = e?.getBoundingClientRect(), tuo = document.querySelector('#tuo'); return r && r.width ? { inTuo: !!tuo && tuo.contains(e), visibile: r.top >= 0 && r.bottom <= innerHeight, testo: e.innerText.trim(), h: Math.round(r.height) } : null; });
    ok(!!d && d.inTuo && d.visibile, 'nel foglietto del proprio pin «stacca» è nel riquadro in alto, in vista senza scorrere (' + JSON.stringify(d) + ')'); await p.screenshot({ path: OUT + 'foglietto.png' });
    await p.click('#del'); await p.waitForTimeout(500); ok(await p.evaluate(() => document.querySelector('#del')?.classList.contains('is-sicuro')) && await miei() === 1, 'primo tocco: «Sicuro?», non stacca');
    await p.click('#del'); await p.waitForTimeout(3000); ok(await miei() === 0, 'secondo tocco: staccato anche sul server (avviso «' + (await p.locator('#toast').innerText().catch(() => '')).trim() + '»)');
    ok(await p.evaluate(T => ![...document.querySelectorAll('.maplibregl-marker')].some(m => (m.getAttribute('aria-label') || m.innerText || '').includes(T)), T), 'e sulla mappa non c\'è più');
  } finally {
    const r = await p.evaluate(async T => { const c = window.SF_CFG, s = JSON.parse(localStorage.getItem('sfuei.session') || 'null'); if (!s) return 'nessuna sessione'; const h = { apikey: c.key, Authorization: 'Bearer ' + s.access_token };
      const a = await fetch(c.url + '/rest/v1/pins?title=eq.' + encodeURIComponent(T), { method: 'DELETE', headers: h }).then(r => r.status); return 'pulizia pin ' + a; }, T).catch(e => 'pulizia non riuscita: ' + e.message);
    console.log(r); console.log('errori di pagina: ' + (errs.length ? errs.join(' | ') : 'nessuno')); await b.close();
  }
})();
