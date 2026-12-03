/**
 * G1-Prüfung — Tageszeit-Vorwahl
 * ==============================
 * Kein Browser verfügbar (Playwright bekommt in der Sandbox kein Chromium), deshalb
 * jsdom. Wichtig für die Aussagekraft: Der geprüfte Code wird **wortgleich aus
 * index.html extrahiert**, nicht hier nachgebaut. Ändert sich index.html, ändert sich
 * der Test mit. Läuft die Extraktion ins Leere, bricht der Test ab.
 *
 * Aufruf:  node g1-pruefung.js /Pfad/zu/index.html
 * Braucht: npm i jsdom
 */
const fs = require('fs');
const { JSDOM } = require('jsdom');

const DATEI = process.argv[2] || 'index.html';
const html = fs.readFileSync(DATEI, 'utf8');

/* ---- 1. Den echten Code aus index.html holen ---- */
function schneide(von, bis, was) {
  const a = html.indexOf(von);
  const b = html.indexOf(bis, a + 1);
  if (a < 0 || b < 0) { console.error('ABBRUCH: ' + was + ' nicht in ' + DATEI + ' gefunden.'); process.exit(2); }
  return html.slice(a, b);
}
const anlaesseSrc = schneide('const ANLAESSE = [', '// Anlass-Vorbelegung', 'ANLAESSE');
const g1Src       = schneide('/* ====== G1: Tageszeit-Vorwahl', '/* ====== Karte ====== */', 'G1-Block');
const panelSrc    = schneide('<div id="tzhint">', '<div class="row" id="togglerow">', 'Panel-Markup');

/* Gegenprobe: der Aufruf muss VOR buildUI() stehen, sonst greifen die Chips nicht */
if (!/applyHash\(\);\s*tageszeitVorwahl\(\);\s*buildUI\(\)/.test(html)) {
  console.error('ABBRUCH: Aufrufreihenfolge applyHash -> tageszeitVorwahl -> buildUI nicht gefunden.');
  process.exit(2);
}

/* ---- 2. Umgebung ---- */
function umgebung(stunde, hash, optOut) {
  const dom = new JSDOM(
    `<body><div id="panel">${panelSrc}<div class="row" id="anlassrow"></div></div></body>`,
    { url: 'https://vossmartin.github.io/restomap/' + (hash || ''), pretendToBeVisual: true });
  const w = dom.window;

  // Uhrzeit festnageln — nur getHours(), alles andere bleibt echt
  const EchtesDate = w.Date;
  class TestDate extends EchtesDate {
    constructor(...a) { super(...(a.length ? a : [2026, 7, 7, stunde, 30, 0])); }
    getHours() { return stunde; }
  }
  w.Date = TestDate;
  if (optOut) w.sessionStorage.setItem('rm_tageszeit_aus', '1');

  let filterLaeufe = 0;
  const ctx = {
    window: w, document: w.document, location: w.location,
    sessionStorage: w.sessionStorage, URLSearchParams: w.URLSearchParams, Date: TestDate,
    state: { anlass: new Set() },
    applyFilter: () => { filterLaeufe++; }
  };
  const vm = require('vm');
  vm.createContext(ctx);
  // `const` landet im lexikalischen Scope, nicht am Kontext-Objekt — deshalb am Ende
  // ausdrücklich herausreichen, was der Test anfassen muss.
  vm.runInContext(anlaesseSrc + '\n' + g1Src +
    '\n;globalThis.G1 = { ANLAESSE, tageszeitVorwahl, tzHintWeg, tzFenster, hatFilterInUrl };', ctx);
  const G1 = ctx.G1;
  ctx.tageszeitVorwahl = G1.tageszeitVorwahl;
  ctx.tzHintWeg = G1.tzHintWeg;

  // Das tut buildUI() mit den Anlass-Chips (Z. 853): on-Klasse aus state.anlass
  ctx.chipsBauen = () => {
    const row = w.document.getElementById('anlassrow');
    row.innerHTML = '';
    for (const a of G1.ANLAESSE) {
      const c = w.document.createElement('button');
      c.className = 'chip' + (ctx.state.anlass.has(a.key) ? ' on' : '');
      c.dataset.key = a.key;
      row.appendChild(c);
    }
  };
  return { ctx, w, laeufe: () => filterLaeufe };
}

/* ---- 3. Fälle ---- */
let ok = 0, fehler = 0;
function pruefe(name, ist, soll) {
  const gut = JSON.stringify(ist) === JSON.stringify(soll);
  console.log((gut ? '  ok   ' : '  FEHL ') + name + (gut ? '' : `\n         ist:  ${JSON.stringify(ist)}\n         soll: ${JSON.stringify(soll)}`));
  gut ? ok++ : fehler++;
}
function lauf(stunde, hash, optOut, vorbelegt) {
  const { ctx, w } = umgebung(stunde, hash, optOut);
  if (vorbelegt) vorbelegt.forEach(k => ctx.state.anlass.add(k));   // simuliert applyHash()
  ctx.tageszeitVorwahl();
  ctx.chipsBauen();
  const hint = w.document.getElementById('tzhint');
  return {
    anlass: [...ctx.state.anlass].sort(),
    hinweis: hint.style.display === 'flex',
    label: w.document.getElementById('tzlabel').textContent,
    chipsAn: [...w.document.querySelectorAll('#anlassrow .chip.on')].map(c => c.dataset.key).sort(),
    ctx, w
  };
}

console.log('=== G1: Zeitfenster (ohne Hash) ===');
[[7,'fruehstueck'],[12,'lunch'],[15,'kaffee'],[19,'dinner']].forEach(([h,k]) => {
  const r = lauf(h, '', false);
  pruefe(`${h}:30 Uhr -> ${k}`, r.anlass, [k]);
});
[[21],[23],[3],[5]].forEach(([h]) => {
  const r = lauf(h, '', false);
  pruefe(`${h}:30 Uhr -> drinks+music`, r.anlass, ['drinks','music']);
});

console.log('\n=== Fenstergrenzen (exakt) ===');
[[6,['fruehstueck']],[11,['lunch']],[14,['kaffee']],[18,['dinner']],[20,['dinner']],[21,['drinks','music']],[0,['drinks','music']]]
  .forEach(([h,soll]) => pruefe(`${h}:00 Uhr`, lauf(h,'',false).anlass, soll));

console.log('\n=== URL-Bedingung: s/r/t/p/a/tg/q sperren, m nicht ===');
pruefe('nur #m= (Kartenposition) -> Vorwahl greift',
       lauf(19, '#m=13.40,52.52,13.00', false).anlass, ['dinner']);
['s=besucht','r=gold','t=Pizza','p=%E2%82%AC%E2%82%AC','tg=lunch','q=katz'].forEach(par => {
  const r = lauf(19, '#' + par + '&m=13.4,52.5,13', false);
  pruefe(`#${par.split('=')[0]}= gesetzt -> keine Vorwahl`, { anlass: r.anlass, hinweis: r.hinweis }, { anlass: [], hinweis: false });
});
{
  const r = lauf(19, '#a=lunch&m=13.4,52.5,13', false, ['lunch']);
  pruefe('#a=lunch -> bleibt Lunch, kein Dinner dazu', { anlass: r.anlass, hinweis: r.hinweis }, { anlass: ['lunch'], hinweis: false });
}
pruefe('leerer Hash (#) -> Vorwahl greift', lauf(19, '#', false).anlass, ['dinner']);

console.log('\n=== Hinweiszeile und Chips ===');
{
  const r = lauf(19, '', false);
  pruefe('Hinweis sichtbar', r.hinweis, true);
  pruefe('Label "Dinner"', r.label, 'Dinner');
  pruefe('Chip markiert', r.chipsAn, ['dinner']);
}
{
  const r = lauf(22, '', false);
  pruefe('Label nachts "Drinks + Musik"', r.label, 'Drinks + Musik');
  pruefe('beide Chips markiert', r.chipsAn, ['drinks','music']);
}

console.log('\n=== Opt-out (nur fuer die Sitzung) ===');
{
  const r = lauf(19, '', true);
  pruefe('Flag gesetzt -> keine Vorwahl', { anlass: r.anlass, hinweis: r.hinweis }, { anlass: [], hinweis: false });
}
{
  const r = lauf(19, '', false);
  r.w.document.getElementById('tzoff').onclick();
  r.ctx.chipsBauen();
  pruefe('"alle zeigen" leert den Filter', [...r.ctx.state.anlass], []);
  pruefe('"alle zeigen" setzt das Sitzungs-Flag', r.w.sessionStorage.getItem('rm_tageszeit_aus'), '1');
  pruefe('"alle zeigen" blendet den Hinweis aus', r.w.document.getElementById('tzhint').style.display, 'none');
  pruefe('"alle zeigen" nimmt die Chip-Markierung', [...r.w.document.querySelectorAll('#anlassrow .chip.on')].length, 0);
}
{
  const r = lauf(19, '', false);
  r.ctx.tzHintWeg();
  pruefe('eigener Chip-Klick blendet den Hinweis aus', r.w.document.getElementById('tzhint').style.display, 'none');
}

console.log(`\n=== ${ok} ok, ${fehler} Fehler ===`);
process.exit(fehler ? 1 : 0);
