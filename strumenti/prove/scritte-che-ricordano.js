// v46.18 · le scritte che ricordano a turno: condividi, scarica, offri un caffè. Su PC largo le dice la faccina (#mascDice)
// al posto del conto degli eventi e toccandola si apre il foglietto giusto; su PC stretto e telefono si allunga il tasto.
// Chi ha toccato «offri un caffè» non viene richiamato per sette giorni. Non scrive niente sul server.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const U = process.env.SITO || 'https://sfuei.github.io/';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } });
  for (const [nome, vp] of [['pc largo', { viewport: { width: 1440, height: 900 } }], ['pc stretto', { viewport: { width: 1024, height: 768 } }], ['tel', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    const ctx = await b.newContext({ ...vp, locale: 'it-IT', timezoneId: 'Europe/Rome' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
    await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: '/tmp/t/tabler/package/dist/' + r.request().url().split('/dist/')[1].split('?')[0] }));
    const kofi = []; await ctx.route(/ko-fi\.com/, r => { kofi.push(r.request().url()); r.fulfill({ contentType: 'text/html', body: '<title>Ko-fi finto</title>' }); });
    await p.goto(U, { waitUntil: 'load' }); await p.waitForTimeout(4500); if (await p.isVisible('#introGo').catch(() => false)) { await p.click('#introGo'); await p.waitForTimeout(1500); }
    if (nome !== 'tel') await p.mouse.move(700, 600);
    const largo = nome === 'pc largo';
    const foto = () => p.evaluate(() => { const q = s => { const e = document.querySelector(s); if (!e || e.hidden) return null; const c = getComputedStyle(e), r = e.getBoundingClientRect(); return r.width && c.visibility !== 'hidden' && +c.opacity > .05 ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; }; const o = (a, b) => !!a && !!b && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
      const S = ['#masc', '#mascDice', '#count', '#caffe', '#spinta', '#scarica', '#leg', '#add', '#quiB'], R = Object.fromEntries(S.map(s => [s, q(s)])), urti = []; for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) if (o(R[S[i]], R[S[j]])) urti.push(S[i] + ' su ' + S[j]);
      const d = document.querySelector('#mascDice'), on = document.querySelector('#duo .is-on');
      return { dice: d && !d.hidden ? d.textContent.trim() : '', k: d && !d.hidden ? d.dataset.k : '', conto: !!R['#count'], tasto: on ? on.id + ': ' + on.querySelector('.duo__t').textContent.trim() : '', urti, fuori: S.filter(s => R[s] && (R[s].l < -1 || R[s].r > innerWidth + 1)), parla: document.querySelector('#app').classList.contains('masc-parla') }; });
    // il primo richiamo arriva da solo: l'apertura è appena stata vista, quindi dopo 40 secondi
    const t0 = Date.now(); let primo = null; while (Date.now() - t0 < 52000) { const f = await foto(); if (f.dice || f.tasto) { await p.waitForTimeout(900); primo = await foto(); break; }   /* il conto sfuma in qualche decimo: si guarda a cose ferme */ await p.waitForTimeout(700); }
    ok(!!primo && (largo ? /girare|amici|siamo/i.test(primo.dice) && primo.k === 'gira' : /^spinta: /.test(primo.tasto)) && !primo.urti.length && !primo.fuori.length, nome + ': dopo ' + Math.round((Date.now() - t0) / 1000) + ' s il primo richiamo arriva da solo ed è «condividi» ' + JSON.stringify(primo));
    await p.screenshot({ path: '/tmp/t/ricorda-' + nome.replace(' ', '-') + '-1.png' });
    // poi, a comando, tutti e tre uno dopo l'altro, due giri: le frasi cambiano e niente copre niente
    await p.evaluate(() => { window.__spinta.ferma(); window.__spinta.mostra(''); }); const frasi = { gira: new Set(), inst: new Set(), dona: new Set() }; let guai = [];
    for (let giro = 0; giro < 3; giro++) for (const k of ['gira', 'inst', 'dona']) { await p.evaluate(k => window.__spinta.mostra(k), k); await p.waitForTimeout(900); const f = await foto(); const t = largo ? f.dice : f.tasto.replace(/^\w+: /, '');
      if (!t && k === 'inst') continue; frasi[k].add(t); if (!t || f.urti.length || f.fuori.length || (largo && (f.conto || f.k !== k || !f.parla)) || (!largo && (f.dice || f.parla))) guai.push(k + ' ' + JSON.stringify(f));
      if (giro === 0 && k === 'dona') await p.screenshot({ path: '/tmp/t/ricorda-' + nome.replace(' ', '-') + '-dona.png' });
      await p.evaluate(() => window.__spinta.mostra('')); await p.waitForTimeout(300); }
    ok(!guai.length && frasi.gira.size >= 2 && frasi.dona.size === 3, nome + ': i tre richiami ' + (largo ? 'li dice la faccina al posto del conto' : 'allungano il loro tasto') + ', con frasi che cambiano e senza coprire niente ' + JSON.stringify({ gira: [...frasi.gira], inst: [...frasi.inst], dona: [...frasi.dona] }) + (guai.length ? ' GUAI ' + guai.join(' | ').slice(0, 600) : ''));
    ok([...frasi.dona].some(x => /tajut/i.test(x)) && [...frasi.dona].some(x => /caff/i.test(x)), nome + ': tra quelli del caffè ci sono sia il tajut sia il caffè');
    const dopo = await foto(); ok(dopo.conto && !dopo.dice && !dopo.tasto && !dopo.parla, nome + ': finito il richiamo torna il conto degli eventi e i tasti tornano corti');
    // toccare il richiamo apre il foglietto giusto
    await p.evaluate(() => window.__spinta.mostra('dona')); await p.waitForTimeout(900);
    if (largo) await p.click('#mascDice'); else if (nome === 'tel') await p.tap('#caffe'); else await p.click('#caffe'); await p.waitForTimeout(900);
    const fg = await p.evaluate(() => { const m = document.querySelector('#spintaM'), a = document.querySelector('#spintaM #donaP'); return { aperto: !!m && !m.hidden, k: m?.dataset.k, href: a?.href || '' }; });
    ok(fg.aperto && fg.k === 'dona' && fg.href === 'https://ko-fi.com/sfuei2027', nome + ': toccando il richiamo del caffè si apre il foglietto del caffè ' + JSON.stringify(fg)); await p.screenshot({ path: '/tmp/t/ricorda-' + nome.replace(' ', '-') + '-foglietto.png' });
    ok(kofi.length === 0, nome + ': fin qui a ko-fi.com non è partita nessuna richiesta');
    // chi tocca «offri un caffè» non viene richiamato per il caffè: il giro salta a condividi o scarica
    const [nuova] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null), nome === 'tel' ? p.tap('#donaP') : p.click('#donaP')]); await p.waitForTimeout(800); if (nuova) await nuova.close();
    const seg = await p.evaluate(() => { const v = Object.entries(localStorage).filter(([k]) => /donaFatto/.test(k)); return v.length ? v[0][0] + '=' + v[0][1] : ''; });
    ok(!!nuova && /donaFatto/.test(seg), nome + ': toccato il link, si apre Ko-fi in un\'altra scheda e l\'app se lo segna (' + seg.slice(0, 60) + ')');
    const visti = []; await p.bringToFront(); for (let i = 0; i < 3; i++) { await p.evaluate(() => { window.__spinta.ferma(); window.__spinta.mostra(''); window.__spinta.prossimo(50); }); await p.waitForTimeout(1200); const f = await foto(); visti.push(largo ? f.k : f.tasto.split(':')[0]); }
    ok(visti.filter(Boolean).length >= 2 && !visti.some(x => x === 'dona' || x === 'caffe'), nome + ': dopo, i richiami a turno non chiedono più il caffè (' + visti.join(', ') + ')');
    ok(!errs.length, nome + ': nessun errore di pagina ' + errs.join(' | ')); await ctx.close(); }
  await b.close(); })();
