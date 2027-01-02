// v46.18 · la faccina non è più nella testata: sta in #masc sulla mappa, a sinistra del conto degli eventi.
// v46.8 e v46.9 · su PC gli occhi del logo battono ogni tanto e seguono il mouse; con «riduci movimento» non battono. Su telefono la tessera non c'è.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  for (const [nome, fermo] of [['normale', false], ['riduci movimento', true]]) {
    const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'it-IT', timezoneId: 'Europe/Rome', reducedMotion: fermo ? 'reduce' : 'no-preference' })).newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(5000); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1500); }
    const m = await p.evaluate(() => { const o = document.querySelector('#masc .fg-occhi'); if (!o) return null; const r = o.getBoundingClientRect(); const an = [o, ...o.querySelectorAll('*')].map(x => getComputedStyle(x)).filter(c => c.animationName && c.animationName !== 'none').map(c => c.animationName + ' ' + c.animationDuration + ' ' + c.animationIterationCount); return { w: Math.round(r.width), h: Math.round(r.height), an: [...new Set(an)], vive: o.getAnimations({ subtree: true }).filter(a => a.playState === 'running').length }; });
    if (!fermo) { ok(!!m && m.w > 0 && m.an.some(a => /batte/.test(a) && /infinite/.test(a)) && m.vive > 0, 'PC: gli occhi della faccina ci sono e battono senza fine ' + JSON.stringify(m));
      // v46.9 · gli occhi seguono il mouse: .top .brand prende la classe segue e le variabili --ox e --oy cambiano con la posizione
      const leggi = () => p.evaluate(() => { const b = document.querySelector('#masc'), c = getComputedStyle(b); return { segue: b.classList.contains('segue'), ox: c.getPropertyValue('--ox').trim(), oy: c.getPropertyValue('--oy').trim(), batte: b.querySelector('.fg-occhi').getAnimations({ subtree: true }).some(a => a.playState === 'running') }; });
      await p.mouse.move(1300, 800); await p.waitForTimeout(500); const a1 = await leggi(); await p.mouse.move(700, 300); await p.waitForTimeout(500); const a2 = await leggi();
      ok(a1.segue && a2.segue && (a1.ox !== a2.ox || a1.oy !== a2.oy) && a1.ox !== '' , 'col mouse in giro gli occhi lo seguono (in basso a destra ' + a1.ox + ' ' + a1.oy + ', più su ' + a2.ox + ' ' + a2.oy + ')');
      ok(a2.batte, 'e continuano a battere'); }
    else ok(!!m && m.w > 0 && m.vive === 0, 'PC con «riduci movimento»: gli occhi ci sono ma stanno fermi ' + JSON.stringify(m));
    if (!fermo) { const g = await p.evaluate(() => { const q = s => { const e = document.querySelector(s), r = e?.getBoundingClientRect(); return r && r.width ? { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) } : null; }; const et = document.querySelector('.top .brand');
        return { masc: q('#masc'), conto: q('#count'), testata: !!document.querySelector('.top .brand .lg-tile'), etichetta: et ? Math.round(et.getBoundingClientRect().height) : 0, fuori: !!document.querySelector('#masc') && document.documentElement.scrollWidth <= innerWidth + 1 }; });
      ok(!g.testata && g.etichetta > 0, 'PC: nella testata resta solo la scritta sfuei (alta ' + g.etichetta + ' px), senza la tessera');
      ok(!!g.masc && !!g.conto && g.masc.r <= g.conto.l + 2 && g.masc.b > g.conto.t && g.masc.t < g.conto.b && g.fuori, 'PC: la faccina sta sulla mappa, a sinistra del conto degli eventi, senza coprirlo ' + JSON.stringify({ masc: g.masc, conto: g.conto }));
      await p.screenshot({ path: '/tmp/t/occhi-pc.png', clip: { x: 0, y: 0, width: 1000, height: 200 } }); }
    ok(!errs.length, nome + ': nessun errore di pagina' + (errs.length ? ' (' + errs.join(' | ') + ')' : '')); await p.close(); }
  await b.close(); })();
