#!/usr/bin/env python3
"""Dai campi grezzi letti su turismofvg.it al file aggiorna/raccolte/turismofvg.txt.

Uso: python3 aggiorna/strumenti/raccolta-tfvg.py grezzo.tsv "finestra letta" quante-schede
Il grezzo ha una riga per scheda, campi separati da tabulazione:
indirizzo, titolo, organizzatore, lat,lon, poi le righe della scheda così come sono
(categorie, date, comune, ora?, luogo, sito?, prezzo?, pubblico?).
Qui si tolgono mail, telefoni e organizzatori che non sono enti; la scelta degli eventi la fa aggiorna.mjs.
"""
import re, sys, datetime, pathlib
QUI = pathlib.Path(__file__).resolve().parent.parent
grezzo, finestra, lette = sys.argv[1], sys.argv[2], sys.argv[3]
ENTE = re.compile(re.search(r"const ENTE = /(.*)/i;", (QUI / 'aggiorna.mjs').read_text(encoding='utf8')).group(1), re.I)
MES = {m: i + 1 for i, m in enumerate('gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre'.split())}
PUB = re.compile(r'^(tutti|famiglie|bambini|adulti|giovani|ragazzi|anziani|scuole|studenti|coppie|gruppi|sportivi)(\s*[,/]\s*\w+)*$', re.I)
out, saltate, privati = [], 0, 0
for l in pathlib.Path(grezzo).read_text(encoding='utf8').split('\n'):
    r = l.split('\t')
    if len(r) < 7: saltate += 1; continue
    path, t, org, ll, cat, date, comune = r[:7]; rest = r[7:]
    dd = [f"{y}{MES[m.lower()]:02d}{int(d):02d}" for d, m, y in re.findall(r'(\d{1,2})\s+([a-zì]+)\s+(\d{4})', date, re.I) if m.lower() in MES]
    if not dd or not ll or not path.startswith('/eventi/'): saltate += 1; continue
    ora = ''
    if rest and re.match(r'^\d{1,2}[:.]\d{2}$', rest[0]):
        h, m = re.split('[:.]', rest.pop(0)); ora = f"{int(h):02d}:{m}"
    pub = rest.pop() if rest and PUB.match(rest[-1]) else ''
    rest = [x for x in rest if not re.match(r'^(https?://|www\.)\S+$', x, re.I)]
    posto = rest[0] if rest else ''; pr = rest[1] if len(rest) > 1 else ''; costo = ''
    if pr:
        if re.search(r'libero|gratuit|gratis|free', pr, re.I) and not re.search(r'pagamento|diversamente|€|euro|\d', pr, re.I): costo = 'f'
        elif re.fullmatch(r'\d+([.,]\d+)?', pr.strip()): costo = 'p:' + pr.strip() + ' €'
        elif re.search(r'€|euro|\d', pr, re.I) and not re.search(r'libero|gratuit', pr, re.I): costo = 'p:' + pr.strip()
        elif re.fullmatch(r'a pagamento.*', pr.strip(), re.I): costo = 'p:a pagamento'
    org = re.sub(r'\S+@\S+', '', org); org = re.sub(r'(\+39[ .]?)?\d[\d .\-/]{6,}\d', '', org); org = re.sub(r'\s+', ' ', org).strip(' ,;-')
    if org and not ENTE.search(org): org = ''; privati += 1
    out.append('\t'.join(x.replace('\t', ' ') for x in [path, t, org, ll, cat, dd[0], dd[-1] if dd[-1] != dd[0] else '', ora, comune, posto, costo, pub]))
head = f"""# Raccolta degli eventi di turismofvg.it (PromoTurismoFVG), tutte le categorie. Si aggiorna a mano dal browser, ogni una o due settimane.
# letto: {datetime.date.today().isoformat()} (finestra {finestra}: {lette} schede lette; qui quelle in italiano con data e punto sulla mappa. La scelta la fa aggiorna.mjs)
# campi separati da tabulazione: indirizzo  titolo  organizzatore (solo enti e associazioni)  lat,lon  categorie  primo giorno  ultimo giorno  ora  comune  luogo  prezzo  pubblico
"""
(QUI / 'raccolte' / 'turismofvg.txt').write_text(head + '\n'.join(out) + '\n', encoding='utf8')
print(len(out), 'righe; saltate', saltate, '; organizzatori privati tolti', privati)
