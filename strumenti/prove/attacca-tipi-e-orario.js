// v46.14 · nel modulo Attacca: i tipi sotto le categorie (diventano l'hashtag del pin) e «Scegli tu» per giorno e ora.
// Col deposito vero: il pin che parte fra tre giorni e quello fra dieci tornano dal server e si vedono nel loro giorno
// e in «poi»; senza titolo il tipo fa da titolo. Pulisce i suoi pin alla fine. PC=1 per lo schermo grande.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/', PC = !!process.env.PC, OUT = process.env.OUT || '/tmp/t/tipi-' + (PC ? 'pc-' : 'tel-');
const VP = PC ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const T = 'PROVA TECNICA tipi';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  const ctx = await b.newContext({ ...VP, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
  const qui = async campo => { for (let i = 0; i < 4; i++) { await p.waitForTimeout(2300); if (await p.isVisible(campo)) return i; await p.click('#placeOk').catch(() => {}); await p.waitForTimeout(700); if (await p.isVisible(campo)) return i + 1; } return -1; };
  const modulo = async () => { if (!PC) { await p.click('[data-v="map"]').catch(() => {}); await p.waitForTimeout(500); } await p.click('#add'); await p.waitForTimeout(300); await p.click('#addMenu [data-m="pin"]'); return qui('#nt'); };
  const manda = async () => { await p.click('#f button[type=submit]'); await p.waitForTimeout(900); if (await p.isVisible('#nickQ')) { await p.fill('#nickQ', 'prova_tipi'); await p.press('#nickQ', 'Enter'); } await p.waitForTimeout(3500); };
  const miei = () => p.evaluate(async () => { const c = window.SF_CFG, s = JSON.parse(localStorage.getItem('sfuei.session')); if (!s) return []; const r = await fetch(c.url + '/rest/v1/pins?select=id,title,tag,kind,starts_at,ends_at&author=eq.' + s.uid + '&order=created_at', { headers: { apikey: c.key, Authorization: 'Bearer ' + s.access_token } });
    return (await r.json()).map(x => { const a = new Date(x.starts_at), z = new Date(x.ends_at); return { title: x.title, tag: x.tag, kind: x.kind, fraGiorni: Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())) / 864e5), ora: a.getHours() + ':' + String(a.getMinutes()).padStart(2, '0'), durOre: Math.round((z - a) / 36e5 * 10) / 10 }; }); });
  const elenco = async w => { await p.click('#fattoOk').catch(() => {}); await p.click('#sheet .x, #sheetX').catch(() => {}); if (!PC) { await p.click('[data-v="map"]').catch(() => {}); await p.waitForTimeout(400); } await p.click('#days [data-w="' + w + '"]'); await p.waitForTimeout(1200); if (!PC) { await p.click('[data-v="list"]'); await p.waitForTimeout(1000); }
    return p.evaluate(() => (document.querySelector('#panel')?.innerText || '').replace(/\s+/g, ' ')); };
  try {
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(4500); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1500); }
    // 1 · tipi sotto le categorie
    ok(await modulo() > 0, 'modulo aperto'); await p.click('#nc [data-c="musica"]'); await p.waitForTimeout(400);
    const tipi = await p.evaluate(() => [...document.querySelectorAll('#ntp [data-t]')].map(x => x.dataset.t)); ok(tipi.length >= 8 && tipi.some(t => /classica/.test(t)), 'scelta «musica» si aprono i tipi (' + tipi.length + ': ' + tipi.slice(0, 6).join(', ') + '…)');
    await p.click('#nc [data-c="poi"]'); await p.waitForTimeout(300); ok(await p.evaluate(() => !document.querySelectorAll('#ntp [data-t]').length), '«posto» non ha tipi');
    await p.click('#nc [data-c="musica"]'); await p.waitForTimeout(300); await p.click('#ntp [data-t*="classica"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.querySelector('#ntp [data-t*="classica"]')?.classList.contains('is-on')), 'il tipo scelto resta acceso');
    const largo = await p.evaluate(() => { const f = document.querySelector('#f'); return [...f.querySelectorAll('#ntp, #nq, #ntp button')].every(e => { const r = e.getBoundingClientRect(); return !r.width || (r.left >= -1 && r.right <= innerWidth + 1); }) && document.documentElement.scrollWidth <= innerWidth + 1; }); ok(largo, 'niente esce dallo schermo di lato');
    // 2 · «Scegli tu»: fra tre giorni alle 21:30
    await p.click('#nsTu'); await p.waitForTimeout(400); ok(await p.isVisible('#nq'), '«Scegli tu» apre giorno, ora e minuti');
    await p.click('#nqG [data-o="3"]'); await p.click('#nqH [data-h="21"]'); await p.click('#nqM [data-m="30"]'); await p.waitForTimeout(300);
    const frase = (await p.locator('#nqD').innerText()).trim(); ok(/21[:.]30/.test(frase), 'la riga a parole dice l\'ora scelta («' + frase + '»)'); await p.locator('#nq').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + 'modulo.png' });
    await p.fill('#nt', T); await manda(); const f1 = (await p.locator('#fatto').innerText().catch(() => '')).replace(/\s+/g, ' ').trim(); ok(/parte/i.test(f1) && /21[:.]30/.test(f1), '«Attaccato!» dice quando parte («' + f1.slice(0, 90) + '»)'); await p.screenshot({ path: OUT + 'attaccato.png' });
    let m = await miei(); const a = m.find(x => x.title === T); ok(!!a && /classica/.test(a.tag || '') && a.fraGiorni === 3 && a.ora === '21:30' && a.durOre > 0 && a.durOre <= 168, 'sul server: tipo come hashtag, fra tre giorni alle 21:30, durata entro i 7 giorni (' + JSON.stringify(a) + ')');
    ok(new RegExp(T, 'i').test(await elenco(3)), 'si vede nell\'elenco del suo giorno'); ok(!new RegExp(T, 'i').test(await elenco(0)), 'e non in quello di oggi');
    await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(5000); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1500); } ok(new RegExp(T, 'i').test(await elenco(3)), 'ricaricata la pagina torna dal deposito, nel suo giorno');
    // 3 · fra dieci giorni, senza titolo: il tipo fa da titolo, e si trova in «poi»
    ok(await modulo() > 0, 'secondo modulo aperto'); await p.click('#nc [data-c="musica"]'); await p.waitForTimeout(300); await p.click('#ntp [data-t*="jazz"]'); await p.click('#nsTu'); await p.waitForTimeout(300); await p.click('#nqG [data-o="10"]'); await p.click('#nqH [data-h="2"]'); await p.click('#nqM [data-m="0"]'); await manda();
    m = await miei(); const c = m.find(x => x.title !== T); ok(!!c && /jazz/i.test(c.title || '') && /jazz/.test(c.tag || '') && c.ora === '2:00' && (c.fraGiorni === 10), 'senza titolo il tipo fa da titolo; sul server fra dieci giorni alle 2:00 (' + JSON.stringify(c) + ')');
    ok(/jazz/i.test(await elenco('later')), 'e si trova in «poi»');
  } finally {
    const r = await p.evaluate(async () => { const c = window.SF_CFG, s = JSON.parse(localStorage.getItem('sfuei.session') || 'null'); if (!s) return 'nessuna sessione'; const h = { apikey: c.key, Authorization: 'Bearer ' + s.access_token };
      const a = await fetch(c.url + '/rest/v1/pins?author=eq.' + s.uid, { method: 'DELETE', headers: h }).then(r => r.status); const n = await fetch(c.url + '/rest/v1/pins?select=id&author=eq.' + s.uid, { headers: h }).then(r => r.json()); return 'pulizia pin ' + a + ', rimasti ' + n.length; }).catch(e => 'pulizia non riuscita: ' + e.message);
    console.log(r); console.log('errori di pagina: ' + (errs.length ? errs.join(' | ') : 'nessuno')); await b.close();
  }
})();
