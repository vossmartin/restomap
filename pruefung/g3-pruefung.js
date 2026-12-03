/**
 * G3-Prüfung — Freunde-Modus
 * ==========================
 * Zwei Arten von Aussagen, bewusst getrennt gehalten:
 *
 *   AUSGEFÜHRT  — die Regelfunktionen (imFreundeSet, freundeRk, normQ, ratingKey)
 *                 werden wortgleich aus index.html extrahiert und gegen die echte
 *                 Bestandsverteilung gerechnet.
 *   IM QUELLTEXT — die Absicherungen im Popup, beim Laden und im CSS lassen sich
 *                 ohne Browser nicht ausführen. Sie werden als Textmuster geprüft.
 *                 Das ist schwächer als ein Klick-Test und wird unten so ausgewiesen.
 *
 * Aufruf:  node g3-pruefung.js /Pfad/zu/index.html
 */
const fs = require('fs');
const vm = require('vm');

const DATEI = process.argv[2] || 'index.html';
const html = fs.readFileSync(DATEI, 'utf8');

let ok = 0, fehler = 0;
function pruefe(name, ist, soll) {
  const gut = JSON.stringify(ist) === JSON.stringify(soll);
  console.log((gut ? '  ok   ' : '  FEHL ') + name +
    (gut ? '' : `\n         ist:  ${JSON.stringify(ist)}\n         soll: ${JSON.stringify(soll)}`));
  gut ? ok++ : fehler++;
}
function quelltext(name, muster) {
  const gut = muster.test(html);
  console.log((gut ? '  ok   ' : '  FEHL ') + name);
  gut ? ok++ : fehler++;
}
function schneide(von, bis, was) {
  const a = html.indexOf(von), b = html.indexOf(bis, a + 1);
  if (a < 0 || b < 0) { console.error('ABBRUCH: ' + was + ' nicht gefunden.'); process.exit(2); }
  return html.slice(a, b);
}

/* ---- Regelfunktionen wortgleich aus index.html holen ---- */
const src = schneide('function normQ(', '/* =====================', 'normQ/ratingKey')
          + schneide('const FREUNDE_LABEL', 'function getToken', 'FREUNDE_LABEL/PREISZEICHEN')
          + schneide('function imFreundeSet(', 'const FREUNDE_LABEL', 'imFreundeSet/freundeRk');
const ctx = { LEGACY_GUT: false };
vm.createContext(ctx);
vm.runInContext(src + '\n;globalThis.X={normQ,ratingKey,imFreundeSet,freundeRk,PREISZEICHEN,FREUNDE_LABEL};', ctx);
const X = ctx.X;

/* ---- Bestandsverteilung, gemessen 2026-08-07 direkt aus dem Sheet ----
   select F,G,count(A) group by F,G — Summe 1.003, deckt sich mit der Zeilenzahl. */
const BESTAND = [
  ['besucht',     'sehr_gut',   192], ['besucht',     'gut',        151],
  ['besucht',     'mittel',     172], ['besucht',     'unbewertet',  56],
  ['besucht',     'nie_wieder',   1],
  ['wunschliste', 'sehr_gut',   325], ['wunschliste', 'gut',          4],
  ['wunschliste', 'unbewertet', 102]
];

console.log('=== Datensatz-Regel gegen den echten Bestand (Stand 07.08.2026) ===');
pruefe('Bestand gesamt = 1.003', BESTAND.reduce((s, r) => s + r[2], 0), 1003);

let imSet = 0, setBes = 0, setWl = 0;
const drin = {};
for (const [status, q, n] of BESTAND) {
  if (X.imFreundeSet({ status, q, p: 'normal' })) {
    imSet += n; (status === 'besucht' ? setBes += n : setWl += n);
    drin[status + '/' + q] = n;
  }
}
pruefe('Freunde-Set gesamt', imSet, 668);
pruefe('davon besucht („Meine Empfehlungen")', setBes, 343);
pruefe('davon Watchlist („+ auf meiner Liste")', setWl, 325);
pruefe('welche Klassen drin sind', Object.keys(drin).sort(),
       ['besucht/gut', 'besucht/sehr_gut', 'wunschliste/sehr_gut']);

console.log('\n=== Was NICHT hineindarf ===');
[['besucht','mittel'],['besucht','unbewertet'],['besucht','nie_wieder'],
 ['wunschliste','gut'],['wunschliste','unbewertet'],['wunschliste','mittel'],
 ['wunschliste','nie_wieder']].forEach(([status,q]) =>
  pruefe(`${status} / ${q} bleibt draußen`, X.imFreundeSet({status,q,p:'normal'}), false));

console.log('\n=== Zwei Farben statt sechs ===');
const farben = new Set();
for (const [status, q] of BESTAND.map(r => [r[0], r[1]]))
  for (const p of ['guenstig','normal','teuer','ueberteuert'])
    if (X.imFreundeSet({status,q,p})) farben.add(X.freundeRk({status,q,p}));
pruefe('nur gold und blau kommen vor', [...farben].sort(), ['blau','gold']);
[['sehr_gut','normal','gold'],['sehr_gut','teuer','gold'],['sehr_gut','guenstig','gold'],
 ['gut','normal','blau'],['gut','teuer','blau'],['gut','ueberteuert','blau']]
  .forEach(([q,p,soll]) => pruefe(`${q} + ${p} -> ${soll}`, X.freundeRk({q,p}), soll));

console.log('\n=== Lila/Grün/Orange fallen korrekt zusammen ===');
[['sehr_gut','teuer','lila'],['sehr_gut','guenstig','gruen'],['gut','ueberteuert','orange']]
  .forEach(([q,p,alt]) => {
    pruefe(`bei dir ${alt} -> für Freunde ${X.freundeRk({q,p})} + ${X.PREISZEICHEN[p]}`,
           { alt: X.ratingKey(q,p), neu: X.freundeRk({q,p}) }, { alt, neu: X.freundeRk({q,p}) });
  });
pruefe('Preiszeichen vollständig', Object.keys(X.PREISZEICHEN).sort(),
       ['guenstig','normal','teuer','ueberteuert']);
pruefe('teuer und ueberteuert zeigen beide €€€',
       [X.PREISZEICHEN.teuer, X.PREISZEICHEN.ueberteuert], ['€€€','€€€']);

console.log('\n=== Alt-Werte (falls je wieder top/gut_blau im Sheet auftauchen) ===');
ctx.LEGACY_GUT = false;
pruefe('top zaehlt als sehr_gut -> gold', X.freundeRk({q:'top',p:'normal'}), 'gold');
pruefe('gut_blau zaehlt als gut -> blau', X.freundeRk({q:'gut_blau',p:'normal'}), 'blau');
pruefe('top ist im Set (besucht)', X.imFreundeSet({status:'besucht',q:'top',p:'normal'}), true);
ctx.LEGACY_GUT = true;
pruefe('LEGACY_GUT: gut+guenstig gilt als sehr_gut', X.freundeRk({q:'gut',p:'guenstig'}), 'gold');
pruefe('LEGACY_GUT: gut+guenstig kommt auf die Watchlist-Karte',
       X.imFreundeSet({status:'wunschliste',q:'gut',p:'guenstig'}), true);
ctx.LEGACY_GUT = false;

console.log('\n=== Absicherungen — IM QUELLTEXT geprüft, nicht ausgeführt ===');
quelltext('Modus kommt aus dem Query-String, nicht aus dem Hash',
          /const FREUNDE = urlParams\.get\('v'\) === 'freunde'/);
quelltext('Edit-UI hart aus: canEdit = !FREUNDE && …',
          /const canEdit = !FREUNDE && !!getToken\(\)/);
quelltext('Notiz wird im Popup unterdrückt',
          /pr\.notiz && !FREUNDE/);
quelltext('Notiz wird zusätzlich am Datensatz geleert',
          /pr\.notiz = '';/);
quelltext('Datensatz wird beim Laden reduziert (nicht nur gefiltert)',
          /allFeatures = allFeatures\.filter\(f => imFreundeSet\(f\.properties\)\)/);
quelltext('Startzustand nur „Meine Empfehlungen"',
          /state\.status = 'besucht';\s*\/\/ Start/);
quelltext('checkAuth laeuft im Freunde-Modus nicht',
          /if \(!FREUNDE\) checkAuth\(\)/);
quelltext('Teilen, Hinzufuegen, Roulette und Status-Segment sind ausgeblendet',
          /body\.freunde #sharebtn, body\.freunde #addbtn,\s*\n\s*body\.freunde #rolbtn,\s+body\.freunde #row1 \{ display:none !important; \}/);
quelltext('Legende zeigt im Freunde-Modus nur zwei Stufen',
          /FREUNDE \? \['gold','blau'\] : RATE_ORDER/);
quelltext('Umschalter wird mit Zahlen aus dem reduzierten Datensatz beschriftet',
          /Meine Empfehlungen \$\{nBes\}/);

console.log(`\n=== ${ok} ok, ${fehler} Fehler ===`);
if (fehler === 0) console.log('Hinweis: Die letzten 10 Zeilen sind Quelltext-Prüfungen. ' +
  'Sie belegen, dass die Absicherung im Code steht — nicht, dass sie im Browser greift. ' +
  'Das bleibt der Abnahme am Geraet vorbehalten.');
process.exit(fehler ? 1 : 0);
