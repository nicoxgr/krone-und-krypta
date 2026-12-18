/* ============================================================
   KRONE & KRYPTA
   Reigns-Grundmechanik als Eingabe-Interface —
   Kern: Dungeon-Erkundung + taktisches, rundenbasiertes Kampfsystem.
   Struktur: CONFIG → Content → Utils → State → Rendering →
             Story → Dungeon → Kampf → Loot → Game Over → Input → Init
   ============================================================ */
(() => {
'use strict';

/* ============================================================
   CONFIG — alle Balancing-Zahlen zentral
   ============================================================ */
const CONFIG = {
  swipeX: 0.35,            // Schwellwert horizontal (Anteil Kartenbreite)
  swipeY: 0.35,            // Schwellwert vertikal (Anteil Kartenhöhe)
  flyMs: 380,              // Dauer Fly-Out
  dealMs: 340,             // Dauer Deal-In
  enemyDelayMs: 520,       // Pause vor Gegnerzug
  tickDelayMs: 360,        // Pause vor Status-Ticks

  resStart: { army: 50, faith: 50, treasury: 50, hp: 100 },
  hpMax: 100,
  warnLow: 15,
  warnHigh: 85,

  storyUpkeep: 1,          // Hofhaltung: Schatzkammer-Drain pro Tag
  driftHigh: 70,           // ab hier verstärken sich Extreme selbst …
  driftLow: 30,            // … bzw. fallen weiter ab
  driftAmount: 1,

  storyCooldown: 10,       // Tage, bevor eine Deck-Karte erneut gezogen werden kann
  npcCooldown: 3,          // dieselbe Figur frühestens nach so vielen Tagen wieder (außer Folgekarten)
  minPool: 6,              // darunter lockert sich die Abklingzeit stufenweise
  reactiveWeight: 2.5,     // Gewichts-Faktor für Karten mit req (reagieren auf Flags/Gunst)
  favorCap: 6,             // Gunst je Figur liegt in −6 … +6

  torchStart: 12,
  darkDmg: 5,
  sneakCost: 2,
  sneakCostElite: 3,
  mimicChance: 0.2,
  trapFailChance: 0.4,
  trapDmg: 12,
  altarHpCost: 10,
  altarTorches: 3,
  campfireHeal: 30,
  sharpenBonus: 2,
  antechamberHeal: 15,

  baseBlock: 4,
  perfectCounter: 0.3,     // Konter bei perfektem Block (Anteil Ø-Waffenschaden)
  critMult: 2,
  comboStep: 0.15,
  comboMax: 3,
  focusMax: 5,
  golemHeatMax: 5,

  bossReturnRes: 15,       // Ressourcen-Belohnung nach Boss-Sieg …
  bossReturnCap: 90,       // … gekappt, damit der Triumph nicht bei 100 tötet
  bossReturnHeal: 25,

  inventorySize: 6,
  rarityValue: { common: 10, rare: 25, epic: 55, legendary: 110 },
  sellMul: 0.5,
  merchantMul: 1.6,
  potionValue: 15,
  torchValue: 8,

  dropChanceNormal: 0.45,
  lootRarity: {
    normal:   { common: 70, rare: 25, epic: 5, legendary: 0 },
    chest:    { common: 55, rare: 34, epic: 10, legendary: 1 },
    elite:    { common: 25, rare: 50, epic: 22, legendary: 3 },
    boss:     { common: 0, rare: 25, epic: 55, legendary: 20 },
    merchant: { common: 40, rare: 40, epic: 18, legendary: 2 },
  },
  lootCategory: { weapon: 45, armor: 32, trinket: 23 },

  /* Reich ↔ Dungeon: Kriegsrat vor der Expedition, Beute bei der Heimkehr, Hofaufträge */
  prepCost: { army: 12, faith: 10, treasury: 12 },   // Reichswerte, die eine Expedition ausrüsten
  prepCostVoss: 8,         // krumme Bücher (Flag voss_krumm): Rüstkammer billiger
  prepMinRemain: 5,        // Ausgabe nur, wenn danach mehr als das übrig bleibt (kein 0-Tod)
  prepGold: 20,            // Reisegeld zusätzlich zur Ausrüstung aus der Rüstkammer
  blessTurns: 3,           // Ordenssegen: Regeneration zu Beginn jedes Kampfes
  lastRitesHp: 25,         // Letzte Gnade: einmal pro Run statt Tod zurück auf so viel ❤️
  ilvaTorches: 3,          // Ilvas Karten: Extra-Fackeln pro Expedition
  spoils: { normal: 2, elite: 4, boss: 8 },          // Kriegsbeute je Sieg …
  spoilsMin: 3, spoilsMax: 20,                       // … wird bei Heimkehr ins Reich gegeben
  questMax: 3,             // gleichzeitig offene Hofaufträge
  // Dungeon-Varianz
  eliteRelicChance: 0.5,   // Chance auf Reliktwahl nach Elite-Sieg (Boss: immer)
  phoenixHp: 30,           // Phönixfeder: so viele ❤️ nach dem Wiederaufstehen
  abyssBossEvery: 5,       // Endloser Abgrund: alle n Ebenen ein Boss
  abyssHpBase: 1.1,        // Gegner-Skalierung im Abgrund: Basis + Schritt × Tiefe
  abyssHpStep: 0.06,
  abyssDmgBase: 1.05,
  abyssDmgStep: 0.04,
  abyssDescendTorches: 4,  // Fackeln beim Weiterklettern nach einem Abgrund-Boss
  abyssBossHp: 180,        // Abgrund-Boss: HP auf Stufe 1 …
  abyssBossHpStep: 45,     // … plus so viel je weiterer Stufe
  abyssBossDmg: { skelettkoenig: 1.4, schmelzgolem: 1.15, chromdrache: 1.0 },
  abyssBossDmgStep: 0.08,
};

/* ============================================================
   CONTENT — Items
   ============================================================ */
const WEAPONS = [
  { id: 'rostschwert', tags: ['klinge'], name: 'Rostiges Schwert', emoji: '🗡️', rarity: 'common', min: 5, max: 8, crit: 0.10,
    special: { name: 'Entschlossener Hieb', cost: 3, type: 'mult', mult: 1.5, desc: '150 % Schaden' } },
  { id: 'gassendolch', tags: ['dolch', 'gift'], name: 'Gassendolch', emoji: '🔪', rarity: 'common', min: 4, max: 6, crit: 0.25,
    special: { name: 'Giftklinge', cost: 3, type: 'poison', v: 5, turns: 3, desc: 'Angriff + 5 Gift (3 Runden)' } },
  { id: 'kriegshammer', tags: ['wucht'], name: 'Kriegshammer', emoji: '🔨', rarity: 'rare', min: 8, max: 13, crit: 0.10,
    special: { name: 'Schildbrecher', cost: 3, type: 'shieldbreak', mult: 1.3, desc: 'Zerstört Block + 130 % Schaden' } },
  { id: 'ordensklinge', tags: ['klinge', 'heilig'], name: 'Ordensklinge', emoji: '⚔️', rarity: 'rare', min: 7, max: 11, crit: 0.15,
    special: { name: 'Gesegneter Hieb', cost: 3, type: 'lifesteal', mult: 1.0, leech: 0.5, desc: 'Angriff heilt 50 % des Schadens' } },
  { id: 'neonzepter', tags: ['arkan'], name: 'Neon-Zepter', emoji: '🪄', rarity: 'epic', min: 6, max: 10, crit: 0.15,
    special: { name: 'Arkanblitz', cost: 3, type: 'pierce', mult: 1.2, heal: 6, desc: 'Ignoriert Block, +6 ❤️' } },
  { id: 'giessereiklinge', tags: ['klinge', 'wucht'], name: 'Klinge der Gießerei', emoji: '🛠️', rarity: 'epic', min: 10, max: 15, crit: 0.15,
    special: { name: 'Wirbelschlag', cost: 4, type: 'mult', mult: 2.0, desc: '200 % Schaden' } },
  { id: 'phantomdolch', tags: ['dolch', 'schatten'], name: 'Phantomdolch', emoji: '🌘', rarity: 'epic', min: 6, max: 9, crit: 0.35,
    special: { name: 'Schattenstich', cost: 3, type: 'crit', mult: 1.1, desc: 'Garantierter Volltreffer' } },
  { id: 'chromzahn', tags: ['arkan', 'feuer'], name: 'Chromzahn', emoji: '⚡', rarity: 'legendary', min: 12, max: 18, crit: 0.20,
    special: { name: 'Neonsturm', cost: 4, type: 'burn', mult: 2.2, v: 5, turns: 3, desc: '220 % Schaden + Brennen' } },
];

const ARMORS = [
  { id: 'weste', name: 'Wattierte Weste', emoji: '🦺', rarity: 'common', block: 3 },
  { id: 'kette', name: 'Kettenhemd', emoji: '⛓️', rarity: 'common', block: 5 },
  { id: 'dornen', name: 'Dornenpanzer', emoji: '🌵', rarity: 'rare', block: 5, thorns: 2 },
  { id: 'platte', name: 'Gießerei-Platte', emoji: '🛡️', rarity: 'epic', block: 8 },
  { id: 'chromschuppe', name: 'Chromschuppen-Harnisch', emoji: '🐚', rarity: 'legendary', block: 10, thorns: 3 },
];

const TRINKETS = [
  { id: 'falkenauge', name: 'Falkenauge', emoji: '🦅', rarity: 'rare', desc: '+10 % Crit-Chance', crit: 0.10 },
  { id: 'fokuskristall', name: 'Fokuskristall', emoji: '🔷', rarity: 'rare', desc: 'Start jedes Kampfes mit 2 ⚡ Fokus' },
  { id: 'herzstein', name: 'Herzstein', emoji: '🫀', rarity: 'epic', desc: '+5 ❤️ nach jedem Kampf' },
  { id: 'ewigefackel', name: 'Ewige Fackel', emoji: '🏮', rarity: 'epic', desc: 'Jeder 2. Raumwechsel kostet keine Fackel' },
  { id: 'giftphiole', name: 'Giftphiole', emoji: '🧫', rarity: 'rare', desc: 'Gift auf Gegnern wirkt +2 stärker pro Runde' },
  { id: 'ambosssiegel', name: 'Ambosssiegel', emoji: '⚒️', rarity: 'rare', desc: '+2 Block', block: 2 },
  { id: 'blutrubin', name: 'Blutrubin', emoji: '🩸', rarity: 'epic', desc: 'Treffer heilen 10 % des Schadens' },
  { id: 'sturmkern', name: 'Sturmkern', emoji: '🌩️', rarity: 'legendary', desc: 'Combo baut sich doppelt so schnell auf' },
];

/* Waffen-Tags → Anzeigename (für Synergie-Hinweise) */
const TAG_NAMES = {
  klinge: 'Klingen', dolch: 'Dolche', gift: 'Giftwaffen', wucht: 'Wuchtwaffen',
  heilig: 'Heilige Waffen', arkan: 'Arkanwaffen', schatten: 'Schattenwaffen', feuer: 'Feuerwaffen',
};

/* Synergien: Talisman + Waffe mit passendem Tag → Bonus. Wirkung steckt im Kampfcode (hasSyn). */
const SYNERGIES = [
  { id: 'raubvogel',  trinket: 'falkenauge',    tag: 'dolch',    name: 'Raubvogelblick', desc: 'Volltreffer ×2,5 statt ×2' },
  { id: 'resonanz',   trinket: 'fokuskristall', tag: 'arkan',    name: 'Resonanz',       desc: 'Spezialfähigkeit kostet 1 ⚡ weniger' },
  { id: 'maertyrer',  trinket: 'herzstein',     tag: 'heilig',   name: 'Märtyrerherz',   desc: 'Herzstein heilt 12 statt 5 nach jedem Kampf' },
  { id: 'flammenbund',trinket: 'ewigefackel',   tag: 'feuer',    name: 'Flammenbund',    desc: 'Normale Angriffe setzen 3 Brennen (2 Runden)' },
  { id: 'seuche',     trinket: 'giftphiole',    tag: 'gift',     name: 'Seuchenbringer', desc: 'Normale Angriffe vergiften (3, 2 Runden)' },
  { id: 'amboss',     trinket: 'ambosssiegel',  tag: 'wucht',    name: 'Hammer und Amboss', desc: 'Perfekter Block kontert mit 100 % statt 30 %' },
  { id: 'blutklinge', trinket: 'blutrubin',     tag: 'klinge',   name: 'Blutklinge',     desc: 'Treffer heilen 25 % statt 10 %' },
  { id: 'sturmschatten', trinket: 'sturmkern',  tag: 'schatten', name: 'Sturmschatten',  desc: 'Volltreffer geben +1 ⚡ Fokus' },
];

const POTIONS = [
  { id: 'heiltrank', name: 'Heiltrank', emoji: '🧪', desc: '+30 ❤️' },
  { id: 'feuerbombe', name: 'Feuerbombe', emoji: '💣', desc: '12 Schaden + Brennen (ignoriert Block)' },
  { id: 'staerketrank', name: 'Stärketrank', emoji: '💪', desc: '+50 % Schaden für 3 Runden' },
  { id: 'reinigung', name: 'Reinigungsessenz', emoji: '🕊️', desc: 'Entfernt alle negativen Effekte' },
];
const potionById = (id) => POTIONS.find(p => p.id === id);

/* ============================================================
   CONTENT — Gegner, Affixe, Bosse
   ============================================================ */
const A = (v) => ({ t: 'attack', v });
const B = (v) => ({ t: 'block', v });
const C = () => ({ t: 'charge' });
const P = (v) => ({ t: 'poison', v });
const H = (v) => ({ t: 'heal', v });

const ENEMIES = {
  moderling:     { id: 'moderling', name: 'Moderling', emoji: '🧟', hp: 26, pattern: [A(6), A(6), H(6)], gold: [6, 12] },
  skelett:       { id: 'skelett', name: 'Skelettkrieger', emoji: '☠️', hp: 30, pattern: [A(7), B(7), A(8)], gold: [8, 14] },
  gruftspinne:   { id: 'gruftspinne', g: 'f', name: 'Gruftspinne', emoji: '🕷️', hp: 22, pattern: [P(3), A(5), A(6)], gold: [7, 13] },
  rostwaechter:  { id: 'rostwaechter', name: 'Rostwächter', emoji: '🤖', hp: 40, pattern: [B(9), A(9), C(), A(9)], gold: [12, 20] },
  alchemist:     { id: 'alchemist', name: 'Schwelender Alchemist', emoji: '⚗️', hp: 34, pattern: [P(4), A(8), A(9)], quirk: 'chargeLow', gold: [12, 20] },
  schrottgolem:  { id: 'schrottgolem', name: 'Schrottgolem', emoji: '🔩', hp: 48, pattern: [A(10), A(9), B(10)], gold: [14, 24] },
  neonviper:     { id: 'neonviper', g: 'f', name: 'Neonviper', emoji: '🐍', hp: 44, pattern: [P(5), A(11), C(), A(11)], gold: [18, 28] },
  arkanwaechter: { id: 'arkanwaechter', name: 'Arkanwächter', emoji: '🧿', hp: 52, pattern: [C(), A(11), B(12)], quirk: 'healLow', gold: [20, 32] },
  drachling:     { id: 'drachling', name: 'Drachling', emoji: '🐉', hp: 56, pattern: [A(12), C(), A(12)], gold: [22, 34] },
  mimic:         { id: 'mimic', g: 'f', name: 'Mimik', emoji: '🧰', hp: 34, pattern: [A(9), A(10), A(9)], gold: [25, 40] },
};

const AFFIXES = [
  { id: 'staehlern', name: 'Stählern', desc: '+50 % HP', hpMul: 1.5 },
  { id: 'vampirisch', name: 'Vampirisch', desc: 'Heilt um 50 % des verursachten Schadens', leech: 0.5 },
  { id: 'wuetend', name: 'Wütend', desc: '+30 % Schaden', dmgMul: 1.3 },
];

const BOSSES = {
  skelettkoenig: {
    id: 'skelettkoenig', name: 'Der Skelettkönig', emoji: '💀', hp: 90, boss: true, gold: [60, 90],
    p1: [A(10), A(10), B(10), { t: 'bonestorm', v: 16 }],
    p2: [A(13), C(), A(12), { t: 'bonestorm', v: 20 }],
  },
  schmelzgolem: {
    id: 'schmelzgolem', name: 'Schmelzofen-Golem', emoji: '🌋', hp: 130, boss: true, gold: [90, 130],
    p1: [A(12), B(12), A(14)],
    p2: [A(16), C(), A(14)],
  },
  chromdrache: {
    id: 'chromdrache', name: 'Der Chromdrache', emoji: '🐲', hp: 170, boss: true, gold: [140, 190],
    p1: [A(14), { t: 'chargebreath' }, { t: 'chargebreath' }, { t: 'breath', v: 28 }],
    p2: [A(18), { t: 'chargebreath' }, { t: 'breath', v: 32 }],
  },
};

/* ============================================================
   CONTENT — Dungeons
   ============================================================ */
/* Ereignis-Effekte (fx) für Dungeon-Events:
   hp, gold, torch (Sofortwerte) · dmg, block, crit (Run-Buffs) · potion: n (Zufallstrank)
   loot: Kontext aus CONFIG.lootRarity · relic: true (Reliktwahl) · skip: n (Ebenen überspringen)
   fight: Gegner-ID | 'random' (+ elite: true) · mod: Modifikator-ID | 'random' (neues Omen)
   gamble: { p, win: fx, lose: fx, winMsg, loseMsg }
   Negative Kosten (gold/hp/torch) werden vor dem Swipe automatisch geprüft. */
const DUNGEONS = [
  {
    id: 'katakomben', name: 'Katakomben der Vergessenen', emoji: '🕯️', theme: 'theme-katakomben',
    levels: 5, enemies: ['moderling', 'skelett', 'gruftspinne'], boss: 'skelettkoenig',
    intro: 'Moderluft und Knochenstaub schlagen dir entgegen. Irgendwo unten klappern Gebeine im Takt eines toten Herzens.',
    events: [
      { emoji: '👻', title: 'Geist eines Königs', text: 'Ein bleicher Schemen mit zerbrochener Krone verstellt den Gang. „Höre meine Geschichte — oder nimm, was mir blieb."',
        left: { label: 'Lauschen (+10 ❤️)', fx: { hp: 10 } }, right: { label: 'Grab plündern (+18 🪙)', fx: { gold: 18 } } },
      { emoji: '⚱️', title: 'Urnenkammer', text: 'Hunderte Urnen, eine davon glimmt. In der Asche: Glut, die nie erlosch.',
        left: { label: 'Ruhen lassen (+4 ❤️)', fx: { hp: 4 } }, right: { label: 'Glut entnehmen (+2 🔥)', fx: { torch: 2 } } },
      { emoji: '⚰️', title: 'Totenwache', text: 'Eine uralte Frau wacht an einem offenen Sarg. „Eine Münze für die Toten, Regent — und sie lassen dich heute in Ruhe."',
        left: { label: 'Münzen geben (−15 🪙, +2 Block)', fx: { gold: -15, block: 2 } },
        right: { label: 'In den Sarg greifen (Risiko)', fx: { gamble: { p: 0.5, win: { loot: 'chest' }, lose: { fight: 'moderling' },
          winMsg: '💍 Zwischen den Rippen: etwas Wertvolles!', loseMsg: '🧟 Der Tote greift zurück!' } } } },
      { emoji: '🎲', title: 'Knochenwürfel', text: 'Ein Skelett würfelt gegen sich selbst und verliert ständig. Es klappert erfreut, als es dich sieht. „Ein Spielchen, Lebender?"',
        left: { label: 'Höflich ablehnen (+3 ❤️)', fx: { hp: 3 } },
        right: { label: 'Um 20 🪙 würfeln (50 %)', need: { gold: 20 }, fx: { gamble: { p: 0.5, win: { gold: 25 }, lose: { gold: -20 },
          winMsg: '🎲 Doppelsechs! +25 🪙', loseMsg: '🎲 Schlangenaugen. Das Skelett kichert.' } } } },
      { emoji: '📜', title: 'Grabinschrift', text: '„Wer hier liest, der lernt. Wer hier gräbt, der zahlt." Die Buchstaben sind tief und frisch nachgezogen.',
        left: { label: 'Lesen (+5 % Crit)', fx: { crit: 0.05 } }, right: { label: 'Graben (−8 ❤️, Beute)', fx: { hp: -8, loot: 'chest' } } },
      { emoji: '🐀', title: 'Der Rattenkönig', text: 'Ein Knäuel aus Ratten, verwachsen zu einem Leib, trägt eine winzige Krone. Es zeigt mit hundert Schnauzen auf einen Spalt in der Wand.',
        left: { label: 'Füttern (−10 🪙, Abkürzung)', fx: { gold: -10, skip: 1 } }, right: { label: 'Zertreten (Kampf)', fx: { fight: 'random' } } },
      { emoji: '⛲', title: 'Weihwasserbecken', text: 'Ein Becken, randvoll mit klarem Wasser — das einzig Saubere hier unten. Es schimmert, als hätte jemand es eben erst gesegnet.',
        left: { label: 'Trinken (+15 ❤️)', fx: { hp: 15 } }, right: { label: 'Klinge eintauchen (+2 Schaden)', fx: { dmg: 2 } } },
      { emoji: '🎒', title: 'Gefallener Abenteurer', text: 'Er hat es fast geschafft. Seine Hand umklammert noch eine Karte der Katakomben — der Rucksack daneben ist prall gefüllt.',
        left: { label: 'Bestatten (+2 Block)', fx: { block: 2 } }, right: { label: 'Rucksack plündern (Trank, +10 🪙)', fx: { potion: 1, gold: 10 } } },
      { emoji: '🗝️', title: 'Versiegelte Gruft', text: 'Sieben Siegel aus Wachs und Blut. Hinter der Tür summt etwas — kein Laut, eher ein Druck auf den Ohren.',
        left: { label: 'Siegel achten (+8 ❤️)', fx: { hp: 8 } }, right: { label: 'Siegel brechen (−15 ❤️, Relikt)', fx: { hp: -15, relic: true } } },
    ],
  },
  {
    id: 'giesserei', name: 'Die Rostgießerei', emoji: '⚙️', theme: 'theme-giesserei',
    levels: 7, enemies: ['rostwaechter', 'alchemist', 'schrottgolem'], boss: 'schmelzgolem',
    intro: 'Kolben stampfen, obwohl hier seit hundert Jahren niemand mehr arbeitet. Öl tropft wie schwarzes Blut von den Decken.',
    events: [
      { emoji: '🔧', title: 'Wartungseinheit', text: 'Ein kleiner Golem piept hilflos — sein Kern flackert. Reparieren oder ausschlachten?',
        left: { label: 'Ausschlachten (+20 🪙)', fx: { gold: 20 } }, right: { label: 'Reparieren (+8 ❤️)', fx: { hp: 8 } } },
      { emoji: '🛢️', title: 'Leuchtöl-Fass', text: 'Ein Fass voll Leuchtöl. Deine Fackeln könnten davon lange zehren — oder du verkaufst es später.',
        left: { label: 'Öl abfüllen (+3 🔥)', fx: { torch: 3 } }, right: { label: 'Verkaufswert sichern (+14 🪙)', fx: { gold: 14 } } },
      { emoji: '⚙️', title: 'Zahnradrätsel', text: 'Eine Wand aus Zahnrädern, eines fehlt. Daneben ein Hebel mit der Aufschrift „NICHT ZIEHEN", dreimal unterstrichen.',
        left: { label: 'Mechanik studieren (+2 Block)', fx: { block: 2 } },
        right: { label: 'Hebel ziehen (60 %)', fx: { gamble: { p: 0.6, win: { loot: 'elite' }, lose: { hp: -14 },
          winMsg: '⚙️ Ein Fach springt auf!', loseMsg: '💥 Ein Kolben schlägt dir in die Rippen.' } } } },
      { emoji: '🔥', title: 'Schmiedeesse', text: 'Eine Esse, die nie erkaltet ist. Amboss und Hammer liegen bereit, als hätte der Schmied nur kurz Pause gemacht.',
        left: { label: 'Klinge härten (−10 ❤️, +3 Schaden)', fx: { hp: -10, dmg: 3 } }, right: { label: 'Rüstung nieten (−20 🪙, +3 Block)', fx: { gold: -20, block: 3 } } },
      { emoji: '🧪', title: 'Verlassenes Labor', text: 'Kolben blubbern über kalten Flammen. Eine Phiole ist beschriftet, die andere nur mit einem Totenkopf und einem Fragezeichen.',
        left: { label: 'Beschriftete einstecken (Trank)', fx: { potion: 1 } },
        right: { label: 'Unbekanntes trinken (50 %)', fx: { gamble: { p: 0.5, win: { hp: 25, crit: 0.05 }, lose: { hp: -15 },
          winMsg: '✨ Feuer in den Adern! +25 ❤️, +5 % Crit', loseMsg: '🤢 Das war … Lösungsmittel.' } } } },
      { emoji: '🤖', title: 'Verirrter Automat', text: 'Ein Automat dreht sich im Kreis. „BEFEHL ERWARTET. BEFEHL ERWARTET." Seine Karte der Gießerei leuchtet auf der Brust.',
        left: { label: 'Abschalten (+15 🪙)', fx: { gold: 15 } }, right: { label: 'Als Führer nutzen (−1 🔥, Abkürzung)', fx: { torch: -1, skip: 1 } } },
      { emoji: '🏭', title: 'Förderband', text: 'Ein Band rattert in die Tiefe, beladen mit Schrott und — zwischendrin — Dingen, die glänzen.',
        left: { label: 'Durchwühlen (Beute)', fx: { loot: 'normal' } }, right: { label: 'Aufspringen (−8 ❤️, Abkürzung)', fx: { hp: -8, skip: 1 } } },
      { emoji: '🔩', title: 'Druckventil', text: 'Ein Ventil zischt bedrohlich. Dahinter: eine versiegelte Kammer, in der etwas Schweres gegen die Wand schlägt.',
        left: { label: 'Leise schließen (+2 🔥)', fx: { torch: 2 } }, right: { label: 'Kammer öffnen (Elite-Kampf)', fx: { fight: 'schrottgolem', elite: true } } },
      { emoji: '🔔', title: 'Die Schichtglocke', text: 'Eine Glocke für die Schichtwechsel. Die Legende sagt: Wer sie läutet, ruft die letzte Schicht — und ihren Lohn.',
        left: { label: 'Klöppel abnehmen (+12 🪙)', fx: { gold: 12 } }, right: { label: 'Läuten (Elite-Kampf, Relikt)', fx: { fight: 'random', elite: true, relic: true } } },
    ],
  },
  {
    id: 'neonhort', name: 'Der Neon-Hort', emoji: '💠', theme: 'theme-neonhort',
    levels: 9, enemies: ['neonviper', 'arkanwaechter', 'drachling'], boss: 'chromdrache',
    intro: 'Kristalle summen in Farben, für die es keine Namen gibt. Tief unten atmet etwas Großes — im Takt der Lichter.',
    events: [
      { emoji: '🔮', title: 'Singender Kristall', text: 'Ein Kristall vibriert bei deiner Berührung. Sein Lied verspricht Kraft — oder Reichtum.',
        left: { label: 'Lied trinken (+12 ❤️)', fx: { hp: 12 } }, right: { label: 'Splitter brechen (+26 🪙)', fx: { gold: 26 } } },
      { emoji: '🌌', title: 'Riss im Raum', text: 'Ein flimmernder Riss zeigt die Schatzkammer des Drachen — zum Greifen nah und doch nicht ganz.',
        left: { label: 'Zurücktreten (+2 🔥)', fx: { torch: 2 } }, right: { label: 'Hineingreifen (+22 🪙)', fx: { gold: 22 } } },
      { emoji: '🪞', title: 'Spiegelsaal', text: 'Hundert Spiegel, hundert Regenten. Einer davon grinst, obwohl du es nicht tust.',
        left: { label: 'Wegsehen (+2 🔥)', fx: { torch: 2 } },
        right: { label: 'Spiegelbild berühren (50 %)', fx: { gamble: { p: 0.5, win: { crit: 0.10 }, lose: { hp: -12, torch: -1 },
          winMsg: '🪞 Es weicht zurück — und lässt dir seinen Blick. +10 % Crit', loseMsg: '🪞 Es packt zu. Glas splittert, Blut fließt.' } } } },
      { emoji: '🥚', title: 'Drachenei', text: 'Ein Ei, groß wie ein Fass, warm wie ein Ofen. Von irgendwo kommt ein Fauchen, das nach Mutter klingt.',
        left: { label: 'Wärmen (+20 ❤️)', fx: { hp: 20 } }, right: { label: 'Zerschlagen (+30 🪙, Elite-Kampf)', fx: { gold: 30, fight: 'drachling', elite: true } } },
      { emoji: '💎', title: 'Kristallader', text: 'Eine Ader aus reinem Neonkristall zieht sich durch den Fels. Man könnte sie abbauen — oder in den Stahl treiben.',
        left: { label: 'Abbauen (−1 🔥, +35 🪙)', fx: { torch: -1, gold: 35 } }, right: { label: 'In die Klinge (−6 ❤️, +3 Schaden)', fx: { hp: -6, dmg: 3 } } },
      { emoji: '🌀', title: 'Neonstrom', text: 'Ein Strudel aus Licht reißt alles in die Tiefe. Wer hineinspringt, landet weit unten. Irgendwie.',
        left: { label: 'Licht schöpfen (+3 🔥)', fx: { torch: 3 } }, right: { label: 'Hineinspringen (−10 ❤️, 2 Ebenen)', fx: { hp: -10, skip: 2 } } },
      { emoji: '👁️', title: 'Das Allsehende Auge', text: 'Ein Auge, so groß wie ein Tor, öffnet sich in der Wand. Es sieht dich. Es sieht alles, was du je getan hast.',
        left: { label: 'Augen schließen (+10 ❤️)', fx: { hp: 10 } }, right: { label: 'Zurückstarren (−20 ❤️, Relikt)', fx: { hp: -20, relic: true } } },
      { emoji: '🧞', title: 'Gebundener Dschinn', text: '„Ein Wunsch, Sterblicher. Nur einer. Und ich verspreche — fast — keine Hintergedanken."',
        left: { label: 'Gold wünschen (+60 🪙)', fx: { gold: 60 } }, right: { label: 'Macht wünschen (Boss-Beute, Blutmond)', fx: { loot: 'boss', mod: 'blutmond' } } },
      { emoji: '⚡', title: 'Überladener Kern', text: 'Ein Kristallkern knistert vor Energie. Die Luft schmeckt nach Kupfer.',
        left: { label: 'Ableiten (+2 Block)', fx: { block: 2 } },
        right: { label: 'Berühren (40 %)', fx: { gamble: { p: 0.4, win: { dmg: 4, crit: 0.05 }, lose: { hp: -18 },
          winMsg: '⚡ Die Kraft fließt in deinen Arm! +4 Schaden, +5 % Crit', loseMsg: '⚡ Der Schlag schleudert dich gegen die Wand.' } } } },
    ],
  },
  {
    id: 'abgrund', name: 'Der Endlose Abgrund', emoji: '🕳️', theme: 'theme-abgrund',
    levels: Infinity, endless: true,
    enemies: ['moderling', 'skelett', 'gruftspinne', 'rostwaechter', 'alchemist', 'schrottgolem', 'neonviper', 'arkanwaechter', 'drachling'],
    bosses: ['skelettkoenig', 'schmelzgolem', 'chromdrache'],
    intro: 'Unter dem Hort des Drachen geht es weiter. Kein Boden, nur Stufen, die sich ins Schwarze winden. Je tiefer du steigst, desto lauter flüstert es deinen Namen.',
    events: [
      { emoji: '🗣️', title: 'Echo der Tiefe', text: 'Eine Stimme, die wie deine klingt, flüstert ein Angebot. Sie kennt Namen, die du nie ausgesprochen hast.',
        left: { label: 'Schweigen (+12 ❤️)', fx: { hp: 12 } }, right: { label: 'Antworten (Relikt, neues Omen)', fx: { relic: true, mod: 'random' } } },
      { emoji: '⚖️', title: 'Waage der Seelen', text: 'Eine Waage schwebt im Nichts. Auf der einen Schale liegt dein Herzschlag, auf der anderen dein Gold.',
        left: { label: 'Leben für Kraft (−20 ❤️, +4 Schaden)', fx: { hp: -20, dmg: 4 } }, right: { label: 'Gold für Leben (−40 🪙, +30 ❤️)', fx: { gold: -40, hp: 30 } } },
      { emoji: '🪑', title: 'Thron im Nichts', text: 'Ein Thron, schöner als deiner, auf einer Insel aus Fels. Eine Krone liegt auf dem Sitz. Sie passt dir. Natürlich passt sie.',
        left: { label: 'Platz nehmen (50 %)', fx: { gamble: { p: 0.5, win: { block: 4 }, lose: { hp: -20 },
          winMsg: '👑 Der Thron erkennt dich an. +4 Block', loseMsg: '👑 Dornen wachsen aus den Lehnen.' } } },
        right: { label: 'Krone stehlen (+50 🪙, Elite-Kampf)', fx: { gold: 50, fight: 'random', elite: true } } },
      { emoji: '🕯️', title: 'Stille Flamme', text: 'Eine Flamme ohne Docht, ohne Wachs, ohne Wärme. Sie brennt einfach. Vielleicht seit dem Anfang der Welt.',
        left: { label: 'Fackeln entzünden (+5 🔥)', fx: { torch: 5 } }, right: { label: 'Schlucken (−2 🔥, +25 ❤️)', fx: { torch: -2, hp: 25 } } },
      { emoji: '⏳', title: 'Gebrochener Zeitstrom', text: 'Sand rieselt nach oben. Ein Schritt durch den Riss, und du bist schon dort, wo du erst später wärst.',
        left: { label: 'Splitter sammeln (+8 % Crit)', fx: { crit: 0.08 } }, right: { label: 'Hindurchgehen (2 Ebenen)', fx: { skip: 2 } } },
      { emoji: '🐲', title: 'Schlafender Wurm', text: 'Ein Wurm, lang wie ein Fluss, schläft quer über dem Pfad. Auf seinen Schuppen: Gold, verkrustet seit Äonen.',
        left: { label: 'Vorbeischleichen (−2 🔥)', fx: { torch: -2 } }, right: { label: 'Wecken (+40 🪙, Elite-Kampf)', fx: { gold: 40, fight: 'drachling', elite: true } } },
      { emoji: '👑', title: 'Gebeine früherer Regenten', text: 'Kronen. So viele Kronen. Alle hier unten gestorben, alle tiefer gekommen als du. Bis jetzt.',
        left: { label: 'Ehren (+3 Block)', fx: { block: 3 } }, right: { label: 'Plündern (−10 ❤️, Elite-Beute)', fx: { hp: -10, loot: 'elite' } } },
      { emoji: '🧙', title: 'Der Letzte Händler', text: 'Ein alter Mann sitzt auf einem Sack voller Phiolen. „Niemand kommt so tief. Für dich: Sonderpreis."',
        left: { label: 'Den Weg zeigen lassen (+3 🔥)', fx: { torch: 3 } }, right: { label: 'Zwei Tränke kaufen (−35 🪙)', fx: { gold: -35, potion: 2 } } },
    ],
  },
];
const dungeonById = (id) => DUNGEONS.find(d => d.id === id);

const ROOM_META = {
  fight:    { ico: '⚔️', label: 'Kampf' },
  elite:    { ico: '💀', label: 'Elite' },
  treasure: { ico: '💰', label: 'Schatz' },
  altar:    { ico: '🕯️', label: 'Altar' },
  merchant: { ico: '🧙', label: 'Händler' },
  campfire: { ico: '⛺', label: 'Lager' },
  trap:     { ico: '🕸️', label: 'Falle' },
  event:    { ico: '📜', label: 'Flüstern' },
};
const ROOM_WEIGHTS = { fight: 30, elite: 10, treasure: 14, altar: 9, merchant: 10, campfire: 10, trap: 10, event: 11 };

/* ============================================================
   CONTENT — Raumtexte (mehrere pro Raumtyp, zusätzlich je Dungeon)
   Platzhalter: {Ein}/{ein} Artikel, {e} Gegner, {a} Affix, {ad} Affix-Beschreibung
   ============================================================ */
const ROOM_TEXTS = {
  any: {
    fight: [
      '{Ein} {e} versperrt dir den Weg. Du könntest dich im Schatten vorbeistehlen — wenn das Licht reicht.',
      '{Ein} {e} hockt über etwas, das einmal ein Abenteurer war. Noch hat es dich nicht bemerkt.',
      'Schritte hinter dir. Als du dich umdrehst, steht {ein} {e} im Gang — und sieht hungrig aus.',
      '{Ein} {e} patrouilliert zwischen zwei Säulen, Schritt für Schritt im selben Takt. Eine Lücke gibt es. Vielleicht.',
      'Der Gang verengt sich. Dahinter wartet {ein} {e}. Ein Umweg wäre möglich, aber dunkel.',
    ],
    elite: [
      '{Ein} {e} — aber falsch, größer, zorniger. {a}: {ad}. Der Umweg wäre lang und dunkel.',
      'Etwas hat dieses Wesen verändert: {ein} {e} mit glühenden Augen. {a}: {ad}.',
      'Die Wände sind zerkratzt, der Boden voller Knochen. Hier haust {ein} {e} der übleren Sorte. {a}: {ad}.',
    ],
    treasure: [
      { title: 'Verstaubte Truhe', text: 'Eine Truhe, halb im Schutt versunken. Das Schloss ist längst Rost — aber Truhen in der Tiefe haben manchmal Zähne.' },
      { title: 'Eisenbeschlagene Kiste', text: 'Eine Kiste mit dem Wappen eines vergessenen Hauses. Das Schloss hängt lose. Fast zu einladend.' },
      { title: 'Opferschale', text: 'Eine Schale voller Münzen und Ringe, dargebracht für Götter, die keiner mehr kennt. Darunter: ein Deckel.' },
      { title: 'Zurückgelassener Tornister', text: 'Ein Rucksack, prall gefüllt, an die Wand gelehnt. Sein Besitzer ist nirgends zu sehen. Das sollte dich beunruhigen.' },
    ],
    altar: [
      { title: 'Vergessener Altar', text: 'Ein Altar aus schwarzem Stein. Die Inschrift verspricht Kraft für Blut — oder Licht für ein stilles Gebet.' },
      { title: 'Blutiger Schrein', text: 'Frische Kerzen auf einem uralten Schrein. Jemand betet hier noch. Oder etwas.' },
      { title: 'Statue ohne Gesicht', text: 'Eine Statue streckt die Hände aus. In der einen liegt Wachs, in der anderen getrocknetes Blut.' },
    ],
    campfire: [
      { title: 'Verlassenes Lager', text: 'Glut, die noch warm ist, und ein Wetzstein daneben. Wer auch immer hier rastete — er hatte es eilig.' },
      { title: 'Stille Nische', text: 'Eine trockene Nische, geschützt vor Zugluft. Jemand hat Holz gestapelt und einen Schleifstein vergessen.' },
      { title: 'Glimmende Feuerstelle', text: 'Asche, noch warm. Daneben ein Kessel mit etwas, das nach Eintopf riecht. Fast.' },
    ],
    trap: [
      { title: 'Alte Fallgrube', text: 'Der Boden vor dir ist eingebrochen — rostige Spitzen glitzern unten. Ein schmaler Sims führt außen herum, aber er kostet Zeit und Licht.' },
      { title: 'Pendelklingen', text: 'Rostige Klingen schwingen quer durch den Gang. Das Timing scheint machbar. Scheint.' },
      { title: 'Brüchige Brücke', text: 'Eine Hängebrücke über einer Schlucht, die Hälfte der Planken fehlt. Ein Umweg führt durch einen engen Spalt.' },
    ],
    crossroad: [
      'Zwei Durchgänge liegen vor dir. Deine Fackel reicht nicht weit genug, um beide zu deuten.',
      'Der Gang gabelt sich. Aus dem einen Weg weht kalte Luft, aus dem anderen ein Geruch, den du nicht zuordnen kannst.',
      'Zwei Tore, beide angelehnt. Kratzspuren am Boden verraten, dass hier vor Kurzem etwas hindurchgeschleift wurde.',
      'Eine Kreuzung, markiert mit Kreidezeichen früherer Abenteurer. Die meisten sind durchgestrichen.',
    ],
    merchant: [
      'Ein vermummter Händler breitet seine Waren aus.',
      'Eine Händlerin mit Laterne und zu vielen Ringen winkt dich heran.',
      'Ein Goblin auf einem Stapel Kisten grinst mit Goldzähnen.',
    ],
  },
  katakomben: {
    fight: ['Zwischen umgestürzten Sarkophagen regt sich {ein} {e}. Knochenstaub rieselt zu Boden.'],
    treasure: [{ title: 'Grabbeigaben', text: 'Ein Sarkophag mit verschobenem Deckel. Zwischen den Rippen glänzt etwas.' }],
    altar: [{ title: 'Schädelaltar', text: 'Ein Altar aus Schädeln, sorgfältig gestapelt. Die leeren Augen folgen dir.' }],
    campfire: [{ title: 'Wachstube', text: 'Eine kleine Wachstube mit Kohlebecken. An der Wand: Kerben von hundert gezählten Nächten.' }],
    trap: [{ title: 'Knochenfalle', text: 'Der Boden ist mit Knochen übersät — zu ordentlich verteilt. Darunter klickt etwas.' }],
    crossroad: ['Zwei Grabgänge, gesäumt von Nischen voller Gebeine. Irgendwo tropft Wasser. Oder etwas anderes.'],
  },
  giesserei: {
    fight: ['Funken regnen von einem Förderkran. Darunter, im Schein der Glut, wartet {ein} {e}.'],
    treasure: [{ title: 'Werkzeugspind', text: 'Ein verbeulter Spind, die Tür klemmt. Drinnen klappert etwas Metallisches.' }],
    altar: [{ title: 'Maschinengott', text: 'Ein Altar aus Zahnrädern, geschmiert mit Öl und Opfergaben. Ein Kolben hebt und senkt sich wie ein Herz.' }],
    campfire: [{ title: 'Pausenraum', text: 'Der Pausenraum der Gießer. Der Ofen bollert noch, ein Schleifbock steht bereit.' }],
    trap: [{ title: 'Dampfventile', text: 'Heißer Dampf schießt im Takt aus dem Boden. Ein Sprint könnte reichen.' }],
    crossroad: ['Zwei Schächte, beide von Rohren durchzogen. Der eine dampft, der andere vibriert.'],
  },
  neonhort: {
    fight: ['Im Flimmern der Kristalle zeichnet sich eine Silhouette ab: {ein} {e}, umspielt von kaltem Licht.'],
    treasure: [{ title: 'Kristallgeode', text: 'Eine aufgebrochene Geode, groß wie ein Fass. In ihrem Inneren pulsiert etwas.' }],
    altar: [{ title: 'Prisma-Altar', text: 'Ein Prisma bricht dein Fackellicht in sieben Farben. Eine davon ist Rot — und sie tropft.' }],
    campfire: [{ title: 'Warmer Kristall', text: 'Ein Kristall strahlt Wärme ab wie ein Herdfeuer. Sein Summen lullt dich ein.' }],
    trap: [{ title: 'Lichtgitter', text: 'Ein Gitter aus summenden Neonfäden versperrt den Weg. Eine Berührung brennt bis auf den Knochen.' }],
    crossroad: ['Zwei Kristalltunnel, der eine leuchtet violett, der andere grün. Beide summen eine andere Melodie.'],
  },
  abgrund: {
    fight: ['Aus der Schwärze schält sich {ein} {e}. Größer, als es sein dürfte — der Abgrund nährt seine Kinder.'],
    treasure: [{ title: 'Schwebende Truhe', text: 'Eine Truhe schwebt lautlos über dem Nichts. Sie dreht sich langsam zu dir, als hätte sie gewartet.' }],
    altar: [{ title: 'Altar der Leere', text: 'Ein Altar, der keinen Schatten wirft. Die Inschrift ändert sich, während du liest.' }],
    campfire: [{ title: 'Letztes Licht', text: 'Ein Feuer ohne Holz und ohne Rauch. Das einzig Warme im ganzen Abgrund.' }],
    trap: [{ title: 'Schwerkraftbruch', text: 'Hier fällt man nach oben. Meistens. Der Sprung über den Riss ist kurz, wenn die Welt mitspielt.' }],
    crossroad: ['Zwei Pfade über dem Nichts. Einer davon war eben noch nicht da.'],
    merchant: ['Ein Händler ohne Gesicht hält dir seine Waren hin. Er nimmt Gold. Hoffentlich nur Gold.'],
  },
};

/* ============================================================
   CONTENT — Run-Modifikatoren („Omen"): bei jedem Dungeon-Eintritt
   zwei zur Wahl, im Abgrund nach jedem Boss ein weiteres.
   Felder werden über modMul/modAdd/modRoomMul ausgewertet.
   ============================================================ */
const MODS = [
  { id: 'blutmond',    emoji: '🌕', name: 'Blutmond',          curse: true,  desc: 'Gegner +25 % Schaden, Gold ×1,5', enemyDmgMul: 1.25, goldMul: 1.5 },
  { id: 'ewigenacht',  emoji: '🌑', name: 'Ewige Nacht',       curse: true,  desc: '−4 Fackeln, Truhen enthalten Elite-Beute', torchDelta: -4, chestElite: true },
  { id: 'gilde',       emoji: '🧙', name: 'Händlergilde',      curse: false, desc: 'Händler doppelt so häufig, 30 % Rabatt', roomMul: { merchant: 2 }, merchantMul: 0.7 },
  { id: 'gier',        emoji: '🦷', name: 'Gierige Tiefe',     curse: true,  desc: 'Doppelte Mimik-Chance, Truhengold ×2', mimicAdd: 0.2, chestGoldMul: 2 },
  { id: 'heiligeerde', emoji: '⛪', name: 'Heilige Erde',      curse: false, desc: 'Lager heilen doppelt, Altäre verlangen 20 ❤️', campfireMul: 2, altarCostAdd: 10 },
  { id: 'elitejagd',   emoji: '💀', name: 'Elitejagd',         curse: true,  desc: 'Doppelt so viele Elite-Räume, Elite-Gold ×2', roomMul: { elite: 2 }, eliteGoldMul: 2 },
  { id: 'fluestern',   emoji: '📜', name: 'Flüsternde Hallen', curse: false, desc: 'Ereignisse dreimal so häufig', roomMul: { event: 3 } },
  { id: 'glasknochen', emoji: '🦴', name: 'Glasknochen',       curse: true,  desc: 'Du und die Gegner verursacht +30 % Schaden', enemyDmgMul: 1.3, playerDmgMul: 1.3 },
  { id: 'reichebeute', emoji: '🎁', name: 'Reiche Beute',      curse: false, desc: 'Normale Gegner lassen öfter etwas fallen, haben aber +20 % HP', dropAdd: 0.3, enemyHpMul: 1.2 },
  { id: 'zaehebrut',   emoji: '🪳', name: 'Zähe Brut',         curse: true,  desc: 'Gegner +30 % HP, du startest jeden Kampf mit +1 ⚡', enemyHpMul: 1.3, startFocus: 1 },
  { id: 'fackelsegen', emoji: '🏮', name: 'Fackelsegen',       curse: false, desc: '+5 Fackeln, aber keine Lager', torchDelta: 5, roomMul: { campfire: 0 } },
  { id: 'alchemie',    emoji: '⚗️', name: 'Alchemistennebel',  curse: false, desc: 'Jeder Kampfsieg: 30 % Chance auf einen Trank', potionOnWin: 0.3 },
];
const modById = (id) => MODS.find(m => m.id === id);

/* ============================================================
   CONTENT — Relikte: dauerhafte Passivboni bis zum Tod.
   Reliktwahl aus drei nach Bossen, oft nach Elite-Siegen, durch Ereignisse.
   ============================================================ */
const RELICS = [
  { id: 'wetzstein',      emoji: '🪨', name: 'Ewiger Wetzstein',   desc: '+2 Schaden' },
  { id: 'eisenhaut',      emoji: '🦾', name: 'Eisenhaut',          desc: '+2 Block' },
  { id: 'adlerfeder',     emoji: '🪶', name: 'Adlerfeder',         desc: '+7 % Crit-Chance' },
  { id: 'glutherz',       emoji: '❤️‍🔥', name: 'Glutherz',           desc: 'Gegner brennen zu Kampfbeginn (3, 2 Runden)' },
  { id: 'vampirzahn',     emoji: '🦇', name: 'Vampirzahn',         desc: 'Volltreffer heilen 4 ❤️' },
  { id: 'kriegstrommel',  emoji: '🥁', name: 'Kriegstrommel',      desc: 'Start jedes Kampfes mit +1 ⚡' },
  { id: 'laterne',        emoji: '🏮', name: 'Grubenlaterne',      desc: '+3 Fackeln bei jedem Dungeon-Eintritt' },
  { id: 'goldwaage',      emoji: '⚖️', name: 'Goldwaage',          desc: '+25 % Gold aus Kämpfen' },
  { id: 'dornenkrone',    emoji: '👑', name: 'Dornenkrone',        desc: '+3 Dornenschaden' },
  { id: 'phoenixfeder',   emoji: '🔥', name: 'Phönixfeder',        desc: `Einmal pro Expedition: tödlicher Schaden lässt dich mit ${CONFIG.phoenixHp} ❤️ aufstehen` },
  { id: 'gluecksmuenze',  emoji: '🍀', name: 'Glücksmünze',        desc: 'Halbe Mimik-Chance, Truhen +10 🪙' },
  { id: 'sanduhr',        emoji: '⌛', name: 'Sanduhr des Henkers', desc: 'Gegner beginnen mit −10 % HP' },
  { id: 'kettenbrecher',  emoji: '⛓️‍💥', name: 'Kettenbrecher',      desc: 'Combo-Maximum +2' },
  { id: 'alchemistengurt',emoji: '🎽', name: 'Alchemistengurt',    desc: 'Nach Elite- und Bosskämpfen: ein Zufallstrank' },
  { id: 'kraeuterbeutel', emoji: '🌿', name: 'Kräuterbeutel',      desc: 'Lager und Vorkammer heilen +15 ❤️ mehr' },
  { id: 'schattenumhang', emoji: '🥷', name: 'Schattenumhang',     desc: 'Schleichen kostet 1 Fackel weniger' },
  { id: 'runenschild',    emoji: '🔰', name: 'Runenschild',        desc: 'Perfekter Block gibt +1 ⚡' },
  { id: 'sternensplitter',emoji: '🌠', name: 'Sternensplitter',    desc: 'Spezialfähigkeiten +25 % Schaden' },
];
const relicById = (id) => RELICS.find(r => r.id === id);

/* ============================================================
   CONTENT — Story-Deck (Reigns-Rahmen)
   fx-Schlüssel: army, faith, treasury, hp (Ressourcen 0–100) · gold (Beutel)
   ============================================================ */
const STORY_DECK = [
  { id: 'mutter', npc: 'mutter', emoji: '👵', who: 'Die alte Königin', text: 'Deine Mutter mustert dich vom Krankenbett aus. „Merke dir eines, Kind: Ein Reich stirbt an seinen Extremen — an zu viel genauso wie an zu wenig."',
    left: { mood: 1, label: 'Ihre Hand halten', fx: { hp: 4 } }, right: { mood: 1, label: '„Ich werde es beherzigen."', fx: { faith: 4 } } },
  { id: 'sold', npc: 'aldric', emoji: '💂', who: 'Hauptmann Aldric', text: 'Die Grenztruppen murren, mein Regent. Ein Sold-Bonus würde die Stimmung heben — und mein Ansehen bei den Männern.',
    req: { none: ['aldric_weg', 'aldric_tot'] },
    textIf: [
      { req: { all: ['aldric_marschall'] }, text: 'Marschall Aldric, die Narbe vom Rabenpass noch frisch: „Die Männer folgen mir überallhin, Majestät. Aber sie essen trotzdem."' },
      { req: { favorMin: { aldric: 2 } }, text: '„Wieder der Sold, mein Regent. Die Männer haben nicht vergessen, wie Ihr letztes Mal entschieden habt. Ich auch nicht."' },
      { req: { favorMax: { aldric: -2 } }, text: 'Aldric spricht, ohne dich anzusehen. „Der Sold. Ich frage nur, weil es meine Pflicht ist. Eure Antwort kenne ich ja."' }],
    left: { mood: -1, label: 'Sie dienen der Krone!', fx: { army: -8, faith: 4 } }, right: { mood: 1, label: 'Zahlt den Bonus', fx: { army: 10, treasury: -10 } } },
  { id: 'kathedrale', npc: 'lyra', req: { none: ['kathedrale_gebaut', 'lyra_abgesetzt'] }, emoji: '👩‍🦳', who: 'Hohepriesterin Lyra', text: 'Der Orden verlangt eine Kathedrale aus Neonglas — ein Leuchtfeuer des Glaubens, sichtbar bis zu den Grenzbergen.',
    left: { mood: -2, label: 'Zu teuer', fx: { faith: -10, treasury: 5 } }, right: { mood: 2, label: 'Baut sie', fx: { faith: 12, treasury: -12 }, set: ['kathedrale_gebaut'], follow: [['kathedrale2', 3, 5]] } },
  { id: 'steuern', npc: 'voss', emoji: '🎩', who: 'Schatzmeister Voss', text: '„Ich könnte die Bücher … kreativ führen. Niemand würde es merken. Fast niemand."',
    req: { none: ['voss_weg'] },
    textIf: [{ req: { all: ['voss_krumm'] }, text: 'Voss schiebt dir ein zweites Buch zu, das, von dem der Prüfer nichts weiß. „Noch ein kleiner Kunstgriff, Majestät? Wir sind doch längst Komplizen."' }],
    left: { mood: -1, label: 'Bleib ehrlich', fx: { treasury: -6, faith: 6 } }, right: { mood: 1, label: 'Tu, was nötig ist', fx: { treasury: 12, faith: -8 }, set: ['voss_krumm'], follow: [['pruefer', 3, 6]] } },
  { id: 'fest', npc: 'pip', req: { none: ['pip_weg'] }, emoji: '🤡', who: 'Hofnarr Pip', text: '„Ein Fest, Majestät! Wer tanzt, vergisst den Hunger — und wer lacht, vergisst die Steuern!"',
    left: { mood: -1, label: 'Keine Narreteien', fx: { faith: -5, treasury: 3 } }, right: { mood: 1, label: 'Lasst tanzen!', fx: { treasury: -8, faith: 8 }, follow: [['pip_theater', 2, 5]] } },
  { id: 'ernte', npc: 'marla', emoji: '👩‍🌾', who: 'Bäuerin Marla', text: 'Der Frost hat die halbe Ernte geholt. Ohne Korn aus den königlichen Speichern hungern drei Dörfer.',
    left: { mood: -2, label: 'Abweisen', fx: { faith: -8, treasury: 4 }, follow: [['landflucht', 3, 6]] }, right: { mood: 2, label: 'Speicher öffnen', fx: { treasury: -8, faith: 8 }, follow: [['erntedank', 4, 8]] } },
  { id: 'tribut', npc: 'vharan', req: { none: ['vharan_zorn', 'vharan_vasall', 'vharan_bund', 'vharan_besiegt', 'vharan_handel'] }, emoji: '🤵', who: 'Gesandter von Vharan', text: '„Mein Fürst fordert Tribut. Zahlt — oder seine Banner stehen zur Schneeschmelze vor euren Toren."',
    left: { mood: -2, label: 'Niemals!', fx: { army: -8, faith: 6 }, set: ['vharan_zorn'], follow: [['scharmuetzel', 2, 4]] }, right: { mood: 1, label: 'Zahlen', fx: { treasury: -10, army: 4 }, follow: [['vharan_mehr', 5, 9]] } },
  { id: 'schmiede', npc: 'kara', emoji: '🔨', who: 'Waffenschmiedin Kara', text: 'Der Stahl reicht nur für eines: neue Klingen für die Garde — oder Pflugscharen für das Volk.',
    left: { label: 'Pflugscharen', fx: { faith: 7, army: -6 } }, right: { mood: 1, label: 'Klingen', fx: { army: 9, treasury: -8 } } },
  { id: 'elixier', npc: 'fenn', emoji: '🧪', who: 'Alchemist Fenn', text: '„Ein Elixier der Vitalität, Majestät. Frisch destilliert. Für Euch nur zwanzig Goldstücke — aus dem privaten Beutel, versteht sich."',
    left: { label: 'Ablehnen', fx: {} }, right: { mood: 1, label: 'Kaufen (−20 🪙)', fx: { gold: -20, hp: 15 } },
    canRight: (s) => s.player.gold >= 20 || 'Zu wenig Gold im Beutel.' },
  { id: 'spionin', npc: 'nyx', req: { none: ['nyx_ermittelt', 'aldric_weg', 'aldric_loyal', 'aldric_tot'] }, emoji: '🕵️‍♀️', who: 'Spionin Nyx', text: '„Der Hauptmann trifft sich nachts mit Fremden, mein Regent. Soll ich … genauer hinsehen?"',
    left: { mood: { nyx: -1, aldric: 1 }, label: 'Ich vertraue ihm', fx: { army: 5, faith: -5 } }, right: { mood: 1, label: 'Untersuchen', fx: { army: -7, faith: 6 }, set: ['nyx_ermittelt'], follow: [['spionin2', 2, 4]] } },
  { id: 'sterne', npc: 'ora', textIf: [{ req: { favorMin: { ora: 2 } }, text: '„Ihr habt mir schon einmal geglaubt, Majestät. Die Sterne stehen wieder schlecht. Ein Ritual, nur ein kleines …"' }], emoji: '🔮', who: 'Sternendeuterin Ora', text: '„Die Sterne stehen schlecht, Majestät. Ein Schutzritual würde das Unheil abwenden — gegen eine kleine Spende."',
    left: { mood: -1, label: 'Aberglaube!', fx: { faith: -7, treasury: 3 } }, right: { mood: 1, label: 'Das Ritual zahlen', fx: { treasury: -6, faith: 7 } } },
  { id: 'taverne', emoji: '🍻', who: 'Wirt Bromm', text: '„Das ganze Viertel feiert Euren Namenstag, Majestät! Kommt herab — oder besteuert wenigstens das Bier."',
    left: { label: 'Mitfeiern', fx: { hp: 8, treasury: -4 } }, right: { label: 'Biersteuer!', fx: { treasury: 8, faith: -7 } } },
  { id: 'mauer', emoji: '👷', who: 'Baumeister Gorm', text: 'Die Stadtmauer bröckelt an drei Stellen. Noch hält sie — aber „noch" ist kein Wort, das Mauern gerne hören.',
    left: { label: 'Vertagen', fx: { army: -7, treasury: 3 } }, right: { label: 'Sanieren', fx: { treasury: -10, army: 9 } } },
  { id: 'banditen', npc: 'sella', emoji: '🗺️', who: 'Kriegsrätin Sella', text: 'Banditen würgen die Handelsstraße ab. Ein Kopfgeld wäre billig — die Garde loszuschicken wäre gründlich.',
    left: { label: 'Kopfgeld aussetzen', fx: { treasury: -7, army: 5 } }, right: { label: 'Garde schicken', fx: { army: -5, treasury: 7 } } },
  { id: 'moench', emoji: '🧎', who: 'Bettelmönch Ilo', text: '„Eine Münze für die Armen, Majestät. Der Himmel führt Buch — genauer als Euer Schatzmeister."',
    left: { label: 'Fortschicken', fx: { faith: -6, treasury: 3 } }, right: { label: 'Almosen geben', fx: { treasury: -5, faith: 7 } } },
  { id: 'golems', npc: 'vex', once: true, emoji: '⚙️', who: 'Erfinderin Vex', text: '„Dampfgolems für die Armee! Unermüdlich, furchtlos, gehorsam. Sie brauchen nur … ein beträchtliches Budget."',
    left: { mood: -1, label: 'Zu riskant', fx: { army: -4, faith: 4 } }, right: { mood: 1, label: 'Bauen lassen', fx: { treasury: -12, army: 12 }, set: ['golems_gebaut'], follow: [['golem_amok', 3, 6]] } },
  { id: 'seuche', npc: 'halm', emoji: '🤒', who: 'Stadtmedicus Halm', text: 'Ein Fieber kriecht durch die Gassen. Wir können die Viertel abriegeln — oder teure Heiler aus dem Süden rufen.',
    left: { label: 'Abriegeln', fx: { faith: -8, treasury: 4 } }, right: { mood: 1, label: 'Heiler rufen', fx: { treasury: -9, faith: 7, hp: 4 } } },
  { id: 'turnier', emoji: '🏇', who: 'Herold Jasper', text: 'Die Ritterschaft erwartet das Frühlingsturnier. Absagen spart Gold — und kostet Ehre.',
    left: { label: 'Absagen', fx: { army: -6, treasury: 5 } }, right: { label: 'Ausrichten', fx: { treasury: -9, army: 9 } } },
  { id: 'eintreiber', npc: 'voss', emoji: '🧾', who: 'Steuereintreiber Kroll', text: '„Die Dörfer im Osten sind säumig, Majestät. Ein härterer Griff würde die Kassen füllen. Ein deutlich härterer."',
    left: { mood: -1, label: 'Milde walten lassen', fx: { treasury: -6, faith: 5 } }, right: { mood: 1, label: 'Eintreiben', fx: { treasury: 11, faith: -9 } } },
  { id: 'nachtmahr', emoji: '🌙', who: 'Nachtmahr', text: 'Du träumst von Chrom und Feuer: ein Drache, zusammengerollt um einen Berg aus Gold, öffnet ein Auge — und sieht dich.',
    left: { label: 'Ausschlafen', fx: { hp: 6 } }, right: { label: 'Wachen verdoppeln', fx: { army: 6, hp: -6 } } },
  { id: 'reliquie', emoji: '📿', who: 'Reliquienhändler Zed', text: '„Der Fingerknochen des heiligen Ottmar! Garantiert echt. Zu neunzig Prozent. Für die Krone: ein Freundschaftspreis."',
    left: { label: 'Hinauswerfen', fx: { faith: 3 } }, right: { label: 'Für den Orden kaufen', fx: { treasury: -6, faith: 8 } } },
  { id: 'prediger', npc: 'ansgar', once: true, emoji: '🗣️', who: 'Wanderprediger Ansgar', text: 'Auf dem Marktplatz predigt ein Fremder: „Die Krone ist hohl! Nur der Orden ist ewig!" Die Menge lauscht.',
    left: { mood: 1, label: 'Reden lassen', fx: { faith: 6, army: -5 }, set: ['ansgar_frei'], follow: [['sekte', 3, 6]] }, right: { mood: -2, label: 'Verhaften', fx: { army: 6, faith: -8 }, follow: [['maertyrer', 2, 4]] } },
  { id: 'triumph', emoji: '🎉', who: 'Das Reich', cond: (s) => s.cleared.neonhort,
    text: 'Drei Abgründe hast du geleert, drei Ungeheuer erschlagen. Auf den Straßen singen sie vom Drachentöter auf dem Thron.',
    left: { label: 'Bescheiden bleiben', fx: { faith: 8 } }, right: { label: 'Den Triumph feiern', fx: { treasury: -5, army: 8, faith: 5 } } },

  /* ---- Folgekarten (chainOnly: erscheinen nur über follow-Einplanung) ---- */

  /* Strang: Die Verschwörung um Hauptmann Aldric */
  { id: 'spionin2', npc: 'nyx', emoji: '🕵️‍♀️', who: 'Spionin Nyx', chainOnly: true, once: true,
    text: 'Nyx legt Papiere auf den Thron. „Beweise. Der Hauptmann trifft Agenten aus Vharan — seit Monaten. Was befehlt Ihr?"',
    left: { mood: -1, label: 'Beweise verbrennen', fx: { army: 6, faith: -6 }, set: ['aldric_geschont'] },
    right: { mood: 1, label: 'Ihn konfrontieren', fx: {}, follow: [['aldric_konfront', 1, 2]] } },
  { id: 'aldric_konfront', npc: 'aldric', emoji: '💂', who: 'Hauptmann Aldric', chainOnly: true, once: true,
    text: '„Ihr wisst es also." Aldric legt sein Schwert vor dir ab. „Ich wollte einen Krieg verhindern, den wir nicht gewinnen können. Richtet über mich."',
    left: { mood: -3, label: 'Verbannung!', fx: { army: -12, faith: 6 }, set: ['aldric_weg'], follow: [['sella_garde', 2, 4]] },
    right: { mood: 2, label: 'Beweise deine Treue', fx: { army: 10, treasury: -6 }, set: ['aldric_loyal'], follow: [['aldric_treue', 3, 6]] } },
  { id: 'aldric_treue', npc: 'aldric', emoji: '💂', who: 'Hauptmann Aldric', chainOnly: true, once: true,
    text: 'Aldric kniet nieder und übergibt dir das Banner seiner Familie — dreihundert Jahre alt. „Mein Leben gehört der Krone. Diesmal wirklich."',
    left: { mood: 1, label: 'Das Banner ehren', fx: { army: 9, faith: 4 } },
    right: { mood: -2, label: 'Es verkaufen', fx: { treasury: 9, army: -5 } } },
  { id: 'sella_garde', npc: 'sella', emoji: '🗺️', who: 'Kriegsrätin Sella', chainOnly: true, once: true,
    text: 'Sella übernimmt die verwaiste Garde. „Die Männer murren wegen Aldric. Ich kann sie mit Härte führen — oder mit Sold."',
    left: { label: 'Mit Härte', fx: { army: 7, faith: -6 } },
    right: { mood: 1, label: 'Mit Sold', fx: { army: 8, treasury: -9 } } },

  /* Strang: Die Neonglas-Kathedrale */
  { id: 'kathedrale2', npc: 'lyra', emoji: '👩‍🦳', who: 'Hohepriesterin Lyra', chainOnly: true, once: true,
    text: 'Die Neonglas-Kathedrale ist vollendet — sie summt leise im Abendlicht. Lyra fragt: „Wie feiern wir die Einweihung, Majestät?"',
    left: { mood: 1, label: 'In stiller Andacht', fx: { faith: 6 }, follow: [['neonwunder', 4, 7]] },
    right: { mood: 1, label: 'Mit großem Pomp', fx: { faith: 10, treasury: -8 }, follow: [['neonwunder', 4, 7]] } },
  { id: 'neonwunder', emoji: '✨', who: 'Das singende Glas', chainOnly: true, once: true,
    text: 'Bei Sonnenaufgang beginnt das Neonglas zu singen. Pilger strömen zu Tausenden in die Stadt — sie nennen es ein Wunder.',
    left: { label: 'Pilgerzoll erheben', fx: { treasury: 11, faith: -7 }, set: ['neonwunder'] },
    right: { label: 'Freier Zugang für alle', fx: { faith: 10, treasury: -5 }, set: ['neonwunder'] } },

  /* Strang: Voss und der Rechnungsprüfer */
  { id: 'pruefer', npc: 'voss', emoji: '🧐', who: 'Königlicher Rechnungsprüfer', chainOnly: true, once: true,
    text: '„Interessante Bücher, Majestät. Sehr … kreativ. Es wäre bedauerlich, wenn der Hohe Rat davon erführe."',
    left: { mood: -4, label: 'Voss opfern', fx: { faith: 8, treasury: -7 }, set: ['voss_weg'], follow: [['voss_rache', 6, 10]] },
    right: { mood: 1, label: 'Ihn bestechen', fx: { treasury: -12 }, follow: [['pruefer2', 4, 8]] } },
  { id: 'pruefer2', emoji: '🧐', who: 'Königlicher Rechnungsprüfer', chainOnly: true, once: true,
    text: 'Der Prüfer ist zurück, sein Lächeln breiter als zuvor. „Die Preise für mein Schweigen sind gestiegen. Die Zeiten, Ihr versteht."',
    left: { label: 'Zähneknirschend zahlen', fx: { treasury: -14 } },
    right: { label: 'Verhaften lassen', fx: { army: 5, faith: -8 } } },

  /* Strang: Pips Theater */
  { id: 'pip_theater', npc: 'pip', emoji: '🤡', who: 'Hofnarr Pip', chainOnly: true, once: true,
    text: '„Majestät! Das Fest war grandios — aber flüchtig. Ein Theater! Ein Haus des ewigen Gelächters! Kostet nur ein klitzekleines Vermögen."',
    left: { mood: -2, label: 'Keine Zeit für Träume', fx: { faith: -5 } },
    right: { mood: 2, label: 'Bau dein Theater', fx: { treasury: -10, faith: 8 }, follow: [['premiere', 3, 6]] } },
  { id: 'premiere', npc: 'pip', emoji: '🎭', who: 'Die Premiere', chainOnly: true, once: true,
    text: 'Pips erstes Stück verspottet — den Orden. Das Volk johlt vor Lachen, Lyra sitzt versteinert in der ersten Reihe.',
    left: { mood: -2, label: 'Das Stück verbieten', fx: { faith: 7, treasury: -4 } },
    right: { mood: 2, label: 'Lauthals mitlachen', fx: { faith: -9, hp: 6 }, set: ['pip_frech'], follow: [['pip_satire', 5, 9]] } },

  /* Strang: Vex und der Amok-Golem */
  { id: 'golem_amok', npc: 'vex', emoji: '🦾', who: 'Alarm im Hafenviertel', chainOnly: true, once: true,
    text: 'Ein Dampfgolem läuft Amok! Vex schreit über den Lärm: „Ein Kalibrierungsfehler! Haltet ihn auf — aber zerstört ihn nicht!"',
    left: { label: 'Die Garde opfert sich', fx: { army: -10, faith: 4 }, follow: [['vex_reue', 2, 4]] },
    right: { mood: 1, label: 'Selbst eingreifen', fx: { hp: -14, army: 8 }, follow: [['vex_reue', 2, 4]] } },
  { id: 'vex_reue', npc: 'vex', emoji: '⚙️', who: 'Erfinderin Vex', chainOnly: true, once: true,
    text: 'Vex steht vor dir, ölverschmiert und kleinlaut. „Ich kann sie sicherer machen. Oder wir schmelzen alles ein. Eure Entscheidung."',
    left: { mood: -2, label: 'Alles einschmelzen', fx: { army: -8, treasury: 7 } },
    right: { mood: 2, label: 'Weiterforschen', fx: { army: 10, treasury: -8 }, set: ['vex_forscht'], follow: [['vex_durchbruch', 5, 9]] } },

  /* Strang: Der Konflikt mit Vharan */
  { id: 'scharmuetzel', emoji: '🏴', who: 'Bote von der Grenze', chainOnly: true, once: true,
    text: 'Vharans Reiter brennen Grenzdörfer nieder. Die Bauern fliehen in die Städte, die Garde erwartet deine Befehle.',
    left: { label: 'Truppen entsenden', fx: { army: -8, treasury: -6 }, follow: [['vharan_sieg', 4, 7]] },
    right: { mood: { vharan: 2 }, label: 'Diplomaten schicken', fx: { treasury: -10, faith: 4 }, follow: [['friedensgipfel', 5, 8]] } },
  { id: 'vharan_sieg', emoji: '🎺', who: 'Bote von der Grenze', chainOnly: true, once: true,
    text: 'Sieg! Deine Garde hat Vharans Reiter über den Fluss getrieben. In den Grenzdörfern rufen sie deinen Namen.',
    left: { label: 'Die Garde belohnen', fx: { army: 11, treasury: -7 }, set: ['vharan_geschlagen'], follow: [['feldzug', 4, 7]] },
    right: { mood: { vharan: 2 }, label: 'Frieden anbieten', fx: { faith: 8, army: 4 }, follow: [['friedensgipfel', 4, 7]] } },
  { id: 'vharan_mehr', npc: 'vharan', emoji: '🤵', who: 'Gesandter von Vharan', chainOnly: true, once: true,
    text: '„Mein Fürst dankt für den Tribut — und verdoppelt seine Forderung. Gehorsam macht Appetit, Majestät."',
    left: { mood: -2, label: 'Jetzt reicht es!', fx: { army: 4, faith: 4 }, set: ['vharan_zorn'], follow: [['scharmuetzel', 2, 4]] },
    right: { mood: 1, label: 'Erneut zahlen', fx: { treasury: -14, army: -4 }, set: ['vharan_vasall'], follow: [['vasall', 5, 8]] } },

  /* Strang: Ansgars Bewegung */
  { id: 'sekte', npc: 'ansgar', emoji: '🕯️', who: 'Ansgars Anhänger', chainOnly: true, once: true,
    text: 'Ansgars Anhänger tragen jetzt Roben und singen vor den Toren. Aus dem Prediger ist eine Bewegung geworden.',
    left: { mood: -2, label: 'Die Bewegung verbieten', fx: { faith: -9, army: 5 }, set: ['ansgar_verboten'], follow: [['ansgar_untergrund', 4, 7]] },
    right: { mood: 2, label: 'In den Orden eingliedern', fx: { faith: 12, treasury: -5 }, set: ['ansgar_orden'], follow: [['ansgar_aufstieg', 4, 7]] } },
  { id: 'maertyrer', npc: 'ansgar', emoji: '⛓️', who: 'Stimmen aus dem Volk', chainOnly: true, once: true,
    text: 'Im Kerker schweigt Ansgar — und wird dadurch nur lauter. Auf den Märkten nennt man ihn bereits einen Märtyrer.',
    left: { mood: 1, label: 'Freilassen', fx: { faith: 7, army: -6 }, set: ['ansgar_frei'], follow: [['sekte', 4, 7]] },
    right: { mood: -2, label: 'Im Kerker lassen', fx: { faith: -9, army: 6 }, set: ['ansgar_kerker'], follow: [['kerkerfeuer', 4, 8]] } },

  /* Strang: Marlas Dörfer */
  { id: 'erntedank', npc: 'marla', emoji: '🍞', who: 'Bäuerin Marla', chainOnly: true, once: true,
    text: 'Marla bringt den ersten Laib der neuen Ernte — noch warm. Drei Dörfer haben deinen Namen in die Felder gepflügt.',
    left: { mood: 1, label: 'Bescheiden danken', fx: { faith: 8 }, set: ['marla_dank'] },
    right: { mood: 1, label: 'Ein Erntefest stiften', fx: { faith: 10, treasury: -6 }, set: ['marla_dank'] } },
  { id: 'landflucht', emoji: '🏚️', who: 'Verlassene Dörfer', chainOnly: true, once: true,
    text: 'Die Dörfer, denen du das Korn verweigert hast, stehen leer. Die Felder liegen brach, die Steuern bleiben aus.',
    left: { label: 'Neue Siedler anwerben', fx: { treasury: -9, faith: 4 } },
    right: { label: 'Land der Krone einverleiben', fx: { treasury: 6, faith: -8 }, set: ['doerfer_leer'] } },

  /* Strang: Ilvas Expedition */
  { id: 'ilva2', npc: 'ilva', emoji: '🗺️', who: 'Kartografin Ilva', chainOnly: true, once: true,
    text: 'Ilva kehrt zurück — mit Karten, Erzproben und Geschichten von Höhlen, die im Dunkeln singen.',
    left: { label: 'Das Erz schürfen', fx: { treasury: 12, faith: -5 }, set: ['ilva_mine'], follow: [['mine_tief', 5, 8]] },
    right: { mood: 1, label: 'Die Täler schonen', fx: { faith: 8 }, set: ['ilva_taeler'] } },

  /* ---- Eskalationskarten (erscheinen nur bei gefährlichen Werten) ---- */
  { id: 'edge_armee_hoch', npc: 'kessra', cd: 4, emoji: '⚔️', who: 'Generalin Kessra', w: 3, cond: (s) => s.res.army >= 75,
    text: 'Kessra breitet Karten auf dem Thron aus. „Die Armee ist stark wie nie. Gebt den Befehl, und ich schenke Euch Vharan bis zum Winter."',
    left: { mood: -2, label: 'Es gibt keinen Krieg', fx: { army: -10, faith: 5 } },
    right: { mood: 1, label: 'Zieht ins Feld!', fx: { army: 9, treasury: -11 } } },
  { id: 'edge_armee_tief', cd: 4, emoji: '🏃', who: 'Hauptmann der Nachtwache', w: 3, cond: (s) => s.res.army <= 25,
    text: 'Heute Nacht sind wieder zwölf Mann desertiert. Die Kasernen leeren sich — und die Straßen werden unsicher.',
    left: { label: 'Deserteure jagen', fx: { army: 8, faith: -7 } },
    right: { label: 'Laufen lassen', fx: { army: -7, treasury: 4 } } },
  { id: 'edge_orden_hoch', npc: 'lyra', req: { none: ['lyra_abgesetzt'] }, cd: 4, emoji: '⛪', who: 'Hohepriesterin Lyra', w: 3, cond: (s) => s.res.faith >= 75,
    text: '„Der Orden trägt dieses Reich, Majestät. Es ist Zeit, dass er auch mitregiert: ein Sitz im Thronrat. Als Zeichen des Vertrauens."',
    left: { mood: -2, label: 'Der Thron bleibt weltlich', fx: { faith: -10, army: 5 } },
    right: { mood: 1, label: 'Gewährt', fx: { faith: 9, treasury: -6 } } },
  { id: 'edge_orden_tief', cd: 4, emoji: '🔥', who: 'Flüsternde Gassen', w: 3, cond: (s) => s.res.faith <= 25,
    text: 'In den Tavernen erzählt man sich, die Krone habe die Götter verhöhnt — und die Götter würden bald zurückschlagen.',
    left: { label: 'Öffentliche Buße', fx: { faith: 9, treasury: -7 } },
    right: { label: 'Gerüchte verbieten', fx: { faith: -6, army: 5 } } },
  { id: 'edge_schatz_hoch', cd: 4, emoji: '🗝️', who: 'Gilde der Schattenhand', w: 3, cond: (s) => s.res.treasury >= 75,
    text: 'Ein Brief ohne Absender: „Eure Schatzkammer ist beeindruckend. Wir hätten sie gerne. Man kann sich einigen — oder auch nicht."',
    left: { label: 'Wachen verdoppeln', fx: { treasury: -8, army: 6 } },
    right: { label: 'Ignorieren', fx: { treasury: -12, hp: -4 } } },
  { id: 'edge_schatz_tief', cd: 4, emoji: '🪙', who: 'Söldnerführer Dregg', w: 3, cond: (s) => s.res.treasury <= 25,
    text: '„Sold, Majestät. Meine Klingen kämpfen für Gold, nicht für Ehre. Heute noch — oder wir suchen uns einen zahlungskräftigeren Thron."',
    left: { label: 'Vertrösten', fx: { army: -9, faith: -4 } },
    right: { label: 'Kronjuwelen verpfänden', fx: { treasury: 10, faith: -7 } } },
  { id: 'edge_hp_tief', npc: 'halm', cd: 4, emoji: '🩺', who: 'Stadtmedicus Halm', w: 3, cond: (s) => s.res.hp <= 30,
    text: 'Halm misst deinen Puls und runzelt die Stirn. „Majestät, Euer Körper ist ein belagertes Schloss. Ruhe — oder Ihr regiert bald vom Grab aus."',
    left: { mood: -1, label: 'Durchregieren', fx: { hp: -6, army: 4 } },
    right: { mood: 1, label: 'Eine Woche Kur', fx: { hp: 15, treasury: -8, army: -4 } } },

  /* ---- Weitere Charaktere & Alltag am Hof ---- */
  { id: 'kessra', npc: 'kessra', emoji: '⚔️', who: 'Generalin Kessra', text: '„Die Truppen rosten ein, Majestät. Ein großes Manöver würde sie schärfen — und den Nachbarn zeigen, dass wir wach sind."',
    textIf: [{ req: { all: ['vharan_bund'] }, text: '„Frieden mit Vharan, schön und gut. Aber eine Armee ohne Feind verlernt das Kämpfen. Ein Manöver, Majestät, nur zur Übung."' }],
    left: { mood: -1, label: 'Zu teuer', fx: { army: -6, treasury: 4 } }, right: { mood: 1, label: 'Abhalten lassen', fx: { army: 8, treasury: -7 } } },
  { id: 'ilva', npc: 'ilva', once: true, emoji: '🗺️', who: 'Kartografin Ilva', text: '„Hinter den Grenzbergen liegen unkartierte Täler. Finanziert meine Expedition — was ich finde, gehört der Krone."',
    left: { mood: -1, label: 'Träumerei', fx: { faith: -4, treasury: 3 } }, right: { mood: 1, label: 'Finanzieren', fx: { treasury: -9, faith: 6 }, follow: [['ilva2', 5, 9]] } },
  { id: 'brauer', emoji: '🍺', who: 'Braumeister Humbold', text: '„Gebt mir das Bier-Monopol der Hauptstadt, und die Krone trinkt mit — fünf Prozent an jedem Fass."',
    left: { label: 'Freier Markt', fx: { faith: 5, treasury: -4 } }, right: { label: 'Monopol gewähren', fx: { treasury: 9, faith: -6 } } },
  { id: 'nachtwache', emoji: '🌃', who: 'Die Nachtwache', text: 'Die Wachen schwören, auf der Stadtmauer gehe nachts ein Schemen um — er trage eine Krone und weine.',
    left: { label: 'Unsinn — Doppelschichten!', fx: { army: 5, faith: -5 } }, right: { label: 'Einen Priester schicken', fx: { faith: 6, treasury: -4 } } },
  { id: 'astronom', npc: 'ora', emoji: '🔭', who: 'Astronom Fedik', text: '„Die Sternendeuterin ist eine Scharlatanin! Gebt mir ihr Observatorium, und ich gebe Euch echte Wissenschaft."',
    left: { mood: 1, label: 'Ora vertrauen', fx: { faith: 6, treasury: -3 } }, right: { mood: -2, label: 'Fedik übernimmt', fx: { faith: -7, treasury: 6 } } },
  { id: 'waise', emoji: '🧒', who: 'Ein Kind am Tor', text: 'Ein Waisenkind hat sich an allen Wachen vorbei bis vor den Thron geschlichen. Es will nur eines: einmal die Krone berühren.',
    left: { label: 'Wache!', fx: { faith: -6, army: 3 } }, right: { label: 'Es gewähren', fx: { faith: 7, hp: 4 } } },
  { id: 'arena', emoji: '🏟️', who: 'Gladiatorenmeister Rukk', text: '„Eine Arena, Majestät! Brot und Spiele! Das Volk vergisst jede Steuer, wenn Blut auf Sand tropft."',
    left: { label: 'Barbarei!', fx: { faith: 6, army: -4 } }, right: { label: 'Bauen lassen', fx: { army: 7, faith: -8, treasury: -5 } } },
  { id: 'fischersfrau', emoji: '🎣', who: 'Fischersfrau Edda', text: '„Im Nebel vorm Kap — ein Schatten, groß wie drei Schiffe. Die Fischer weigern sich auszulaufen, und die Stadt braucht Fisch."',
    left: { label: 'Fanggründe verlegen', fx: { treasury: -6, faith: 4 } }, right: { label: 'Die Garde aufs Meer!', fx: { army: -7, treasury: 7 } } },
  { id: 'mutter2', npc: 'mutter', req: { none: ['mutter_tot'] }, emoji: '👵', who: 'Die alte Königin', cond: (s) => s.day >= 10,
    text: 'Deine Mutter betrachtet dein müdes Gesicht. „Du regierst wie dein Vater — zu viel Kopf, zu wenig Schlaf. Das Reich braucht dich lebendig."',
    left: { mood: -1, label: 'Die Arbeit wartet', fx: { hp: -4, treasury: 4 } }, right: { mood: 1, label: 'Einen Tag ruhen', fx: { hp: 8, army: -3 } } },
  { id: 'diebin', emoji: '🦝', who: 'Gefasste Diebin', text: 'Die Wachen bringen eine Diebin vor den Thron — sie stahl Brot für ihre Geschwister. Das Gesetz verlangt die Hand, das Volk schaut zu.',
    left: { label: 'Das Gesetz ist das Gesetz', fx: { army: 5, faith: -8 } }, right: { label: 'Begnadigen', fx: { faith: 8, army: -5 } } },
  { id: 'giftprobe', emoji: '🍷', who: 'Mundschenk Talin', text: 'Talin zögert beim Vorkosten des Weins — eine Sekunde zu lang. Dann trinkt er. Nichts passiert. Diesmal.',
    left: { label: 'Alle Küchen durchsuchen', fx: { army: 4, treasury: -6 } }, right: { label: 'Talin belohnen', fx: { treasury: -4, faith: 5, hp: 3 } } },

  /* ---- Hofaufträge: Angebote (Zufalls-Pool) ---- */
  { id: 'qa_lyra', emoji: '👩‍🦳', who: 'Hohepriesterin Lyra', w: 2, cond: (s) => questOfferable(s, 'q_lyra'),
    text: '„In den Katakomben finden die Toten keine Ruhe. Nachts klopfen sie an die Krypta des Ordens. Erlöst fünf dieser Kreaturen, Majestät — der Orden wird es nicht vergessen."',
    left: { label: 'Die Toten sind nicht mein Problem', fx: { faith: -4 } }, right: { label: 'Auftrag: 5 Gegner besiegen', fx: {}, quest: 'q_lyra' } },
  { id: 'qa_kessra', emoji: '⚔️', who: 'Generalin Kessra', w: 2, cond: (s) => questOfferable(s, 'q_kessra'),
    text: '„Eure Klinge ist königlich. Aber ist sie scharf? Erschlagt zwei der Abscheulichkeiten dort unten, vor denen sich selbst meine Männer fürchten. Dann folgen sie Euch überallhin."',
    left: { label: 'Ich muss nichts beweisen', fx: { army: -4 } }, right: { label: 'Auftrag: 2 Elite besiegen', fx: {}, quest: 'q_kessra' } },
  { id: 'qa_vex', emoji: '⚙️', who: 'Erfinderin Vex', w: 2,
    cond: (s) => s.cleared.katakomben && !s.cleared.giesserei && questOfferable(s, 'q_vex'),
    text: '„Der Schmelzofen-Golem trägt einen Kern, der nie erkaltet. Bringt ihn mir, und meine Golems laufen nie wieder Amok. Versprochen. Ziemlich sicher."',
    left: { label: 'Zu gefährlich', fx: { army: -3 } }, right: { label: 'Auftrag: Schmelzofen-Golem', fx: {}, quest: 'q_vex' } },
  { id: 'qa_voss', emoji: '🎩', who: 'Schatzmeister Voss', w: 2, cond: (s) => questOfferable(s, 'q_voss'),
    text: '„Die Krone braucht Gold, das in keinem Buch steht. Bringt aus einer einzigen Expedition hundert Goldstücke mit, und ich zeige Euch, was eine gut geölte Rüstkammer kann."',
    left: { label: 'Ich bin kein Schatzsucher', fx: { treasury: -3 } }, right: { label: 'Auftrag: 100 🪙 in einer Expedition', fx: {}, quest: 'q_voss' } },
  { id: 'qa_ilva', emoji: '🗺️', who: 'Kartografin Ilva', w: 2, cond: (s) => questOfferable(s, 'q_ilva'),
    text: '„Keine Karte reicht tiefer als bis zur dritten Ebene. Steigt hinab bis zur vierten und erzählt mir, was Ihr seht. Jede Einzelheit."',
    left: { label: 'Später vielleicht', fx: { faith: -3 } }, right: { label: 'Auftrag: Ebene 4 erreichen', fx: {}, quest: 'q_ilva' } },
  { id: 'qa_pip', emoji: '🤡', who: 'Hofnarr Pip', w: 2, cond: (s) => questOfferable(s, 'q_pip'),
    text: '„Majestät! Mein nächstes Stück braucht ein echtes Ungeheuer. Eine Truhe mit Zähnen! Erlegt mir eine Mimik, und ich schreibe Euch die Heldenrolle."',
    left: { label: 'Ich bin kein Requisit', fx: { faith: -3 } }, right: { label: 'Auftrag: eine Mimik erlegen', fx: {}, quest: 'q_pip' } },
  { id: 'qa_ora', emoji: '🔮', who: 'Sternendeuterin Ora', w: 2,
    cond: (s) => s.cleared.giesserei && !s.cleared.neonhort && questOfferable(s, 'q_ora'),
    text: '„Der Drache träumt von Euch, Majestät, so wie Ihr von ihm. Einer von Euch beiden muss aufwachen. Erschlagt ihn, bevor er es tut."',
    left: { label: 'Träume sind Schäume', fx: { faith: -5 } }, right: { label: 'Auftrag: den Chromdrachen töten', fx: {}, quest: 'q_ora' } },

  /* ---- Hofaufträge: Belohnungen (chainOnly, kommen nach der Heimkehr) ---- */
  { id: 'lyra_dank', emoji: '👩‍🦳', who: 'Hohepriesterin Lyra', chainOnly: true,
    text: 'Die Krypta ist still. Lyra legt dir die Hand auf die Stirn. „Der Orden steht in Eurer Schuld. Wählt: Ehre für Euer Haus, oder meine letzte Gnade für jede Eurer Reisen."',
    left: { label: 'Ehre für das Haus', fx: { faith: 9 } },
    right: { label: 'Letzte Gnade (einmal pro Run vom Tod zurück)', fx: { faith: 3 }, set: ['lyra_segen'] } },
  { id: 'kessra_dank', emoji: '⚔️', who: 'Generalin Kessra', chainOnly: true,
    text: 'Kessra grinst zum ersten Mal, seit du sie kennst. „Die Männer reden von nichts anderem. Sie wollen mit Euch hinab. Oder Ihr gebt ihnen den Sold, den sie verdient haben."',
    left: { label: 'Sold auszahlen', fx: { army: 9, treasury: -4 } },
    right: { label: 'Sie sollen mitkommen (Veteranen)', fx: { army: 3 }, set: ['kessra_veteranen'] } },
  { id: 'vex_kern', emoji: '⚙️', who: 'Erfinderin Vex', chainOnly: true,
    text: 'Vex hält den glühenden Kern mit einer Zange hoch und lacht wie ein Kind. „Damit laufen meine Golems ewig! Oder Ihr verkauft ihn an Vharan, die zahlen jeden Preis."',
    left: { label: 'An Vharan verkaufen', fx: { treasury: 12, faith: -4 } },
    right: { label: 'Bau mir einen Golem (ganzer Run)', fx: { army: 4 }, set: ['vex_golem'] } },
  { id: 'voss_dank', emoji: '🎩', who: 'Schatzmeister Voss', chainOnly: true,
    text: 'Voss zählt die Münzen zweimal. „Hundert, und keiner hat sie gesehen." Er lächelt dünn. „Ich kann sie in die Kasse buchen. Oder in Kontakte stecken: Gute Klingen kennen gute Händler."',
    left: { label: 'In die Kasse', fx: { treasury: 10 } },
    right: { label: 'Kontakte knüpfen (bessere Rüstkammer)', fx: { treasury: 2 }, set: ['voss_kontakte'] } },
  { id: 'ilva_karten_card', emoji: '🗺️', who: 'Kartografin Ilva', chainOnly: true,
    text: 'Ilva zeichnet nach deinen Worten, bis die Kerze heruntergebrannt ist. Eine Karte der vierten Ebene! „Ich kann sie drucken lassen. Oder nur Euch geben: Mit ihr verliert Ihr unten weniger Licht."',
    left: { label: 'Für alle drucken', fx: { faith: 7, treasury: 3 } },
    right: { label: `Nur für mich (+${CONFIG.ilvaTorches} 🔥 pro Expedition)`, fx: {}, set: ['ilva_karten'] } },
  { id: 'pip_mimik', emoji: '🎭', who: 'Hofnarr Pip', chainOnly: true,
    text: 'Die Mimik steht ausgestopft auf Pips Bühne. Das Stück heißt „Der König und die hungrige Truhe", und das Volk tobt vor Begeisterung.',
    left: { label: 'Selbst mitspielen', fx: { faith: 6, hp: 8 } },
    right: { label: 'Anteil am Eintritt (+35 🪙)', fx: { faith: 2, gold: 35 } } },
  { id: 'ora_prophezeiung', emoji: '🔮', who: 'Sternendeuterin Ora', chainOnly: true,
    text: 'Ora starrt lange in ihre Kugel, dann zu dir. „Er ist fort, und mit ihm der Traum. Was jetzt kommt, schreibt Ihr selbst."',
    left: { label: 'Ein Feiertag für alle', fx: { faith: 8, treasury: -4 } },
    right: { label: 'Ruhig schlafen', fx: { hp: 15 } } },

  /* ---- Hofaufträge: verpasste Fristen ---- */
  { id: 'lyra_enttaeuscht', emoji: '👩‍🦳', who: 'Hohepriesterin Lyra', chainOnly: true,
    text: 'Die Toten klopfen lauter. Lyra erwähnt dich in der Messe mit keinem Wort, und das sagt alles.',
    left: { label: 'Schweigen', fx: { faith: -6 } }, right: { label: 'Öffentlich bedauern', fx: { faith: -3, treasury: -4 } } },
  { id: 'kessra_spott', emoji: '⚔️', who: 'Generalin Kessra', chainOnly: true,
    text: 'In den Kasernen lacht man über einen König, der dort unten nicht einmal zwei Ungeheuer findet.',
    left: { label: 'Ignorieren', fx: { army: -6 } }, right: { label: 'Doppelte Ration ausgeben', fx: { army: -2, treasury: -5 } } },
  { id: 'vex_frust', emoji: '⚙️', who: 'Erfinderin Vex', chainOnly: true,
    text: 'Vex\' Werkstatt ist verschlossen. An der Tür ein Zettel: „Bin bei Leuten, die liefern."',
    left: { label: 'Soll sie gehen', fx: { army: -4 } }, right: { label: 'Ihr Geld nachschicken', fx: { treasury: -6 } } },
  { id: 'voss_seufzer', emoji: '🎩', who: 'Schatzmeister Voss', chainOnly: true,
    text: '„Ich hatte mit mehr gerechnet, Majestät." Voss schließt sein Buch eine Spur zu laut.',
    left: { label: 'Dann eben Steuern', fx: { treasury: 4, faith: -6 } }, right: { label: 'Gürtel enger schnallen', fx: { treasury: -5 } } },
  { id: 'ilva_verloren', emoji: '🧭', who: 'Ilvas Kompass', chainOnly: true,
    text: 'Ilva ist allein hinabgestiegen, weil du nicht kamst. Gefunden hat man nur ihren Kompass.',
    left: { label: 'Trauern', fx: { faith: -4, hp: -3 } }, right: { label: 'Einen Suchtrupp schicken', fx: { army: -6 } } },
  { id: 'pip_traurig', emoji: '🤡', who: 'Hofnarr Pip', chainOnly: true,
    text: 'Pips Stück fällt aus. Stattdessen spielt er eine traurige Truhe. Niemand lacht.',
    left: { label: 'Ihn trösten', fx: { faith: -4 } }, right: { label: 'Das Theater schließen', fx: { faith: -3, treasury: 2 } } },
  { id: 'ora_dunkel', emoji: '🔮', who: 'Sternendeuterin Ora', chainOnly: true,
    text: 'Ora hat aufgehört zu schlafen. „Er sieht mich, Majestät. Er sieht uns alle."',
    left: { label: 'Wachen verdoppeln', fx: { army: 4, hp: -5 } }, right: { label: 'Ein Schlaftrunk für sie', fx: { hp: -3, treasury: -4 } } },
  /* ============================================================
     FOLGEN — Karten, die auf Flags und Gunst reagieren.
     Lange Stränge enden in einem der ENDINGS (optional: eine Seite beendet,
     die andere regiert weiter).
     ============================================================ */

  /* Strang: Aldric — Treue, Verrat oder Heldentod */
  { id: 'aldric_dank', npc: 'aldric', emoji: '💂', who: 'Hauptmann Aldric', once: true, req: { all: ['aldric_geschont'], minDay: 8 },
    text: 'Aldric tritt allein vor den Thron. „Nyx hat geplaudert. Ich weiß, dass Ihr die Beweise verbrannt habt. Warum?"',
    left: { mood: 1, label: '„Ich weiß von nichts."', fx: { army: 4 } },
    right: { mood: 3, label: '„Ich brauche dich."', fx: { army: 8, faith: -3 }, set: ['aldric_loyal'] } },
  { id: 'aldric_pass', npc: 'aldric', emoji: '🏔️', who: 'Hauptmann Aldric', once: true, req: { all: ['aldric_loyal', 'vharan_zorn'] },
    text: '„Vharans Vorhut zieht zum Rabenpass. Gebt mir hundert Mann, und ich halte ihn — oder sterbe bei dem Versuch."',
    textIf: [{ req: { favorMin: { aldric: 4 } }, text: '„Ihr habt mir zweimal vertraut, als niemand es tat. Lasst mich den Rabenpass halten. Für Euch."' }],
    left: { mood: -1, label: 'Ich brauche dich hier', fx: { army: -4, faith: 3 } },
    right: { mood: 1, label: 'Halte den Pass', fx: { army: -6 }, set: ['aldric_am_pass'], follow: [['aldric_held', 3, 5]] } },
  { id: 'aldric_held', npc: 'aldric', emoji: '🎖️', who: 'Hauptmann Aldric', chainOnly: true, once: true,
    alt: [{ req: { res: { army: [0, 44] } }, id: 'aldric_fall' }],
    text: 'Aldric kehrt zurück: verwundet, verdreckt, Vharans zerfetztes Banner über der Schulter. Der Pass hat gehalten.',
    left: { mood: 2, label: 'Zum Marschall ernennen', fx: { army: 10, treasury: -5 }, set: ['aldric_marschall'] },
    right: { mood: 1, label: 'Ein Fest für die Helden', fx: { faith: 8, treasury: -8 } } },
  { id: 'aldric_fall', npc: 'aldric', emoji: '🛡️', who: 'Bote vom Rabenpass', chainOnly: true, once: true,
    text: 'Vom Rabenpass kommt nur Aldrics Schild zurück, gespalten. Zu wenige Männer, zu viele Feinde. Er hat nicht gezögert.',
    left: { label: 'Staatstrauer', fx: { faith: 8, treasury: -6 }, set: ['aldric_tot'] },
    right: { label: 'Rache an Vharan!', fx: { army: 6, faith: -4 }, set: ['aldric_tot'], follow: [['feldzug', 2, 4]] } },
  { id: 'aldric_verrat', npc: 'aldric', emoji: '🐺', who: 'Vharans Vorhut', once: true, w: 2, req: { all: ['aldric_weg', 'vharan_zorn'] },
    alt: [{ req: { res: { army: [0, 30] } }, id: 'aldric_tor' }],
    text: 'An der Spitze von Vharans Vorhut reitet ein bekanntes Gesicht. Aldric. Er kennt jede Lücke in deinen Mauern — du hast ihn verbannt, er hat sich gemerkt, wohin.',
    left: { mood: -1, label: 'Die Lücken schließen', fx: { army: -9, treasury: -6 } },
    right: { mood: 2, label: 'Ihn zurückholen', fx: { treasury: -12, faith: -4 }, unset: ['aldric_weg'], set: ['aldric_loyal'] } },
  { id: 'aldric_tor', npc: 'aldric', emoji: '🚪', who: 'Das Nordtor', chainOnly: true, once: true,
    text: 'Das Nordtor steht offen. Niemand hat es aufgebrochen, jemand kannte den Schlüssel. Aldric reitet in den Burghof, deine Garde ist zu dünn, um ihn aufzuhalten.',
    left: { label: 'Den Thron verteidigen', fx: {}, end: 'verrat' },
    right: { mood: 1, label: 'Freies Geleit erkaufen', fx: { treasury: -22, faith: -6 } } },

  /* Strang: Vharan — Eroberung, Friedensbund oder Marionette */
  { id: 'feldzug', npc: 'kessra', emoji: '⚔️', who: 'Generalin Kessra', chainOnly: true, once: true,
    text: '„Vharan blutet, Majestät. Ein Feldzug jetzt, und ihr Fürst kniet vor dem ersten Schnee."',
    textIf: [{ req: { all: ['aldric_tot'] }, text: '„Aldric liegt am Rabenpass. Gebt den Befehl, und Vharan zahlt für jeden Mann, den wir dort verloren haben."' }],
    left: { mood: -1, label: 'Genug Blut', fx: { faith: 6, army: -5 } },
    right: { mood: 2, label: 'Marsch auf Vharan', fx: { army: -8, treasury: -10 }, set: ['feldzug'], follow: [['vharan_hauptstadt', 4, 6]] } },
  { id: 'vharan_hauptstadt', npc: 'kessra', emoji: '🏰', who: 'Vor den Mauern Vharans', chainOnly: true, once: true,
    alt: [{ req: { res: { army: [0, 39] } }, id: 'feldzug_fall' }],
    text: 'Vharans Hauptstadt brennt. Ihr Fürst schickt einen Unterhändler mit weißer Fahne und seiner Krone auf einem Samtkissen.',
    textIf: [{ req: { all: ['aldric_marschall'] }, text: 'Marschall Aldric reicht dir die Krone Vharans, noch warm vom Kopf ihres Fürsten. „Für Euch, Majestät. Wie versprochen."' }],
    left: { label: 'Gnade gewähren', fx: { faith: 9, army: 4, treasury: 10 }, set: ['vharan_besiegt'], unset: ['vharan_zorn'] },
    right: { label: 'Die Krone Vharans nehmen', req: { res: { army: [55, 100] } }, lock: '🛡️ Für eine Besatzung braucht es mindestens 55 % Armee.', fx: {}, end: 'eroberer' } },
  { id: 'feldzug_fall', npc: 'kessra', emoji: '🌧️', who: 'Generalin Kessra', chainOnly: true, once: true,
    text: 'Der Feldzug versinkt im Herbstschlamm. Zu wenig Männer, zu lange Wege. Kessra schreibt: „Rückzug — oder alles auf eine Karte."',
    left: { mood: -1, label: 'Rückzug', fx: { army: -10, faith: -4 } },
    right: { mood: 1, label: 'Alles auf eine Karte', fx: { army: -16, hp: -8, treasury: 8 } } },
  { id: 'friedensgipfel', npc: 'vharan', emoji: '🕊️', who: 'Gesandter von Vharan', chainOnly: true, once: true,
    text: 'Vharans Fürst lädt zum Gipfel am Grenzfluss. Er bringt seine Tochter mit: als Pfand, sagt er, oder als Braut.',
    left: { mood: 1, label: 'Ein Handelsvertrag genügt', fx: { treasury: 10, army: -4 }, set: ['vharan_handel'] },
    right: { mood: 3, label: 'Ein Bund durch Heirat', req: { favorMin: { vharan: 1 } }, lock: '🤵 Vharans Fürst traut dir dafür nicht genug.', fx: { faith: 6, army: 4 }, set: ['vharan_bund'], unset: ['vharan_zorn'], follow: [['hochzeit', 4, 7]] } },
  { id: 'hochzeit', npc: 'vharan', emoji: '💍', who: 'Die Hochzeit', chainOnly: true, once: true,
    text: 'Zwei Banner wehen über der Burg. Auf den Straßen tanzen Soldaten, die sich vor einem Jahr noch erschlagen hätten.',
    textIf: [{ req: { all: ['kathedrale_gebaut'] }, text: 'Im singenden Licht der Neonglas-Kathedrale gibt Lyra euch den Segen. Zwei Völker, die sich gestern noch erschlagen hätten, weinen gemeinsam.' }],
    left: { label: 'Das Reich in Frieden übergeben', fx: {}, end: 'friedenskoenig' },
    right: { label: 'Weiterregieren', fx: { faith: 10, treasury: -10, army: 5 } } },
  { id: 'vasall', npc: 'vharan', emoji: '🎩', who: 'Statthalter aus Vharan', chainOnly: true, once: true,
    text: 'Ein Statthalter aus Vharan bezieht Gemächer in deiner Burg, „zur Beratung", wie er sagt. Er setzt sich ungefragt in den Thronrat.',
    left: { mood: -3, label: 'Hinauswerfen!', fx: { army: -6, faith: 6 }, set: ['vharan_zorn'], unset: ['vharan_vasall'], follow: [['scharmuetzel', 2, 3]] },
    right: { mood: 1, label: 'Gewähren lassen', fx: { treasury: 6, army: -8 }, follow: [['vasall2', 5, 8]] } },
  { id: 'vasall2', npc: 'vharan', emoji: '📜', who: 'Statthalter aus Vharan', chainOnly: true, once: true,
    text: 'Der Statthalter legt dir Gesetze zur Unterschrift vor, in Vharans Sprache geschrieben. „Reine Formsache, Majestät. Unterschreibt einfach hier."',
    left: { mood: -4, label: 'Ein letztes Aufbäumen', fx: { army: -14, faith: 9 }, set: ['vharan_zorn'], unset: ['vharan_vasall'], follow: [['scharmuetzel', 1, 2]] },
    right: { label: 'Unterschreiben', fx: {}, end: 'marionette' } },

  /* Strang: Ansgar — vom Straßenprediger zum Gottkönig */
  { id: 'ansgar_aufstieg', npc: 'ansgar', emoji: '🕯️', who: 'Wanderprediger Ansgar', chainOnly: true, once: true,
    text: 'Im Orden steigt Ansgar schneller auf als jeder vor ihm. Nun verlangt er Lyras Platz als Hohepriester.',
    textIf: [{ req: { all: ['kathedrale_gebaut'] }, text: 'Ansgar predigt längst von der Kanzel deiner Neonglas-Kathedrale. Nun verlangt er auch Lyras Amt als Hohepriester.' }],
    left: { mood: { ansgar: -2, lyra: 2 }, label: 'Lyra stützen', fx: { faith: -6, army: 3 } },
    right: { mood: { ansgar: 2, lyra: -3 }, label: 'Ansgar erheben', fx: { faith: 10, treasury: -4 }, set: ['ansgar_hohepriester'], follow: [['gottkoenig', 5, 8]] } },
  { id: 'gottkoenig', npc: 'ansgar', emoji: '👼', who: 'Hohepriester Ansgar', chainOnly: true, once: true,
    text: 'Ansgar kniet vor dir, hinter ihm zehntausend Kerzen. „Das Volk will keinen König mehr. Es will einen Heiligen. Lasst Euch salben."',
    textIf: [{ req: { all: ['neonwunder'] }, text: 'Das Neonglas singt, Ansgar kniet. „Das Wunder geschah unter Eurer Krone. Das Volk will keinen König mehr, es will einen Heiligen. Lasst Euch salben."' }],
    left: { mood: -2, label: 'Ich bin nur ein Mensch', fx: { faith: -10, army: 4 } },
    right: { label: 'Lasst mich salben', req: { favorMin: { ansgar: 3 } }, lock: '🗣️ Ansgar glaubt noch nicht genug an dich.', fx: {}, end: 'gottkoenig' } },
  { id: 'ansgar_untergrund', npc: 'ansgar', emoji: '🕳️', who: 'Hauptmann der Nachtwache', chainOnly: true, once: true,
    text: 'Ansgars verbotene Anhänger treffen sich jetzt unten in den alten Katakomben. Man hört ihre Gesänge durch die Kellermauern.',
    left: { mood: -2, label: 'Ausräuchern', fx: { army: -5, faith: -6 }, follow: [['kerkerfeuer', 3, 6]] },
    right: { mood: 1, label: 'Singen lassen', fx: { faith: -3 } } },
  { id: 'kerkerfeuer', npc: 'ansgar', emoji: '🔥', who: 'Das Kerkerviertel', chainOnly: true, once: true,
    text: 'In der Nacht brennt das Kerkerviertel. Hunderte Stimmen rufen: „Befreit den Heiligen!" Die Nachtwache weicht zurück.',
    left: { mood: -2, label: 'Niederschlagen', fx: { army: -8, faith: -8 } },
    right: { mood: 3, label: 'Ansgar freilassen', fx: { faith: 8, army: -6 }, set: ['ansgar_frei'], unset: ['ansgar_kerker'] } },

  /* Strang: Das Schattennetz — Nyx und Voss */
  { id: 'schattenrat', npc: 'nyx', emoji: '🕸️', who: 'Spionin Nyx & Schatzmeister Voss', once: true,
    req: { all: ['voss_krumm', 'nyx_ermittelt'], none: ['voss_weg'] },
    text: 'Nyx und Voss, ausgerechnet, stehen gemeinsam vor dir. „Wir haben ein Angebot: Augen in jedem Haus. Gold aus jeder Lüge."',
    left: { mood: { nyx: -1, voss: -1 }, label: 'Kein Spitzelstaat', fx: { faith: 6, treasury: -3 } },
    right: { mood: { nyx: 2, voss: 2 }, label: 'Baut das Netz', fx: { treasury: 8, faith: -6 }, set: ['schattennetz'], follow: [['schatten2', 4, 7]] } },
  { id: 'schatten2', npc: 'nyx', emoji: '🗝️', who: 'Spionin Nyx', chainOnly: true, once: true,
    text: 'Das Netz liefert: Namen, Pläne, Schulden. Selbst der Hohe Rat flüstert nur noch, wenn er von dir spricht.',
    left: { mood: -1, label: 'Ein paar Namen opfern', fx: { army: 6, faith: -4 } },
    right: { mood: 2, label: 'Alle Fäden in meine Hand', fx: { treasury: 10, faith: -8 }, follow: [['schattenkrone', 4, 7]] } },
  { id: 'schattenkrone', npc: 'nyx', emoji: '🎭', who: 'Die Schattenkrone', chainOnly: true, once: true,
    text: 'Niemand sieht dich mehr auf dem Thron, und doch fällt kein Blatt im Reich ohne dein Wissen. Nyx fragt leise: „Wollt Ihr je wieder ins Licht?"',
    left: { mood: -2, label: 'Zurück ins Licht', fx: { faith: 8, treasury: -6 }, unset: ['schattennetz'] },
    right: { label: 'Aus dem Schatten herrschen', fx: {}, end: 'schattenkrone' } },
  { id: 'voss_rache', npc: 'voss', emoji: '✉️', who: 'Brief aus dem Exil', chainOnly: true, once: true,
    text: 'Voss schreibt aus dem Exil: Er kenne jede Leiche im Keller der Schatzkammer, und Vharan zahle gut für Geheimnisse.',
    textIf: [{ req: { all: ['vharan_zorn'] }, text: 'Voss schreibt aus Vharan, wo er jetzt dem Fürsten dient. Er kenne jede Leiche im Keller der Schatzkammer, und sein neuer Herr höre gern zu.' }],
    left: { mood: 2, label: 'Schweigegeld zahlen', fx: { treasury: -10 } },
    right: { mood: -2, label: 'Nyx soll ihn finden', fx: { army: -4, faith: 3 }, set: ['voss_gejagt'] } },

  /* Strang: Vex — das Zeitalter der Zahnräder */
  { id: 'vex_durchbruch', npc: 'vex', emoji: '🤖', who: 'Erfinderin Vex', chainOnly: true, once: true,
    text: 'Vex führt dir die neuen Golems vor: ruhig, präzise, kein Funkenflug. „Mit richtigen Schmelzöfen könnte ich Tausende bauen. Die alte Rostgießerei hätte welche …"',
    textIf: [{ req: { cleared: ['giesserei'] }, text: 'Seit du die Rostgießerei befreit hast, arbeitet Vex an ihren uralten Öfen. Ihre neuen Golems laufen ruhig und präzise, und es könnten Tausende werden.' }],
    left: { mood: -1, label: 'Nur für die Feldarbeit', fx: { treasury: 9, faith: 4 } },
    right: { mood: 2, label: 'Eine Golem-Legion', fx: { army: 11, treasury: -10 }, set: ['golem_legion'] } },
  { id: 'zahnrad', npc: 'vex', emoji: '🏭', who: 'Erfinderin Vex', once: true, w: 2, req: { all: ['golem_legion'], cleared: ['giesserei'] },
    text: 'Die Öfen der Rostgießerei glühen wieder, diesmal für dich. Vex zeigt dir die erste Stadt, die von Dampf und Zahnrad lebt: kein Hunger, keine Plackerei, nur Takt.',
    left: { mood: -2, label: 'Menschen, nicht Maschinen', fx: { faith: 8, army: -6 } },
    right: { label: 'Das Zeitalter der Zahnräder', fx: {}, end: 'zahnrad' } },

  /* Die Alte Königin — ihr Abschied hängt davon ab, ob du zugehört hast */
  { id: 'mutter_abschied', npc: 'mutter', emoji: '🕯️', who: 'Die alte Königin', once: true, req: { minDay: 18, seen: ['mutter2'] },
    text: 'Deine Mutter ist sehr schwach geworden. Sie sieht dich lange an, dann dreht sie den Kopf zum Fenster.',
    textIf: [{ req: { favorMin: { mutter: 2 } }, text: 'Deine Mutter lächelt, als du eintrittst. „Du hast zugehört, Kind. Nicht immer, aber oft genug." Ihre Hand ist kalt und ruhig.' }],
    left: { mood: 1, label: 'Bei ihr wachen', fx: { hp: -4, faith: 8 }, set: ['mutter_tot'] },
    right: { mood: -1, label: 'Die Staatsgeschäfte rufen', fx: { treasury: 6, faith: -5 }, set: ['mutter_tot'] } },

  /* Kleine Echos früherer Entscheidungen */
  { id: 'marla_miliz', npc: 'marla', emoji: '🌾', who: 'Bäuerin Marla', once: true, req: { all: ['marla_dank'], res: { army: [0, 38] } },
    text: 'Marla steht vor dem Tor, hinter ihr dreihundert Bauern mit geschulterten Sensen. „Ihr habt uns im Frost nicht vergessen. Jetzt seid Ihr dran."',
    left: { mood: -1, label: 'Schickt sie heim', fx: { faith: 4 } },
    right: { mood: 1, label: 'Willkommen in der Garde', fx: { army: 12, treasury: -4 } } },
  { id: 'wolfsjahr', emoji: '🐺', who: 'Verlassene Dörfer', once: true, req: { all: ['doerfer_leer'] },
    text: 'In den Dörfern, die du hast verhungern lassen, hausen jetzt Wölfe. Und manche schwören, nicht alle davon gingen auf vier Beinen.',
    left: { label: 'Jäger schicken', fx: { army: -5, treasury: -4 } },
    right: { label: 'Alles abbrennen', fx: { faith: -8, army: 3 } } },
  { id: 'mine_tief', npc: 'ilva', emoji: '⛏️', who: 'Kartografin Ilva', chainOnly: true, once: true,
    text: 'Ilvas Bergleute sind auf eine Halle aus glattem Chrom gestoßen. Die Wände sind warm, und irgendetwas darin atmet.',
    textIf: [{ req: { cleared: ['neonhort'] }, text: 'Ilvas Bergleute sind auf eine Halle aus Chrom gestoßen, leer und kalt. Ein zweites Nest? Nach deinem Sieg im Neon-Hort lachen die Männer nur und graben weiter.' }],
    left: { mood: -1, label: 'Die Mine fluten', fx: { treasury: -8, faith: 4 } },
    right: { mood: 1, label: 'Weitergraben', fx: { treasury: 14, hp: -6 }, set: ['mine_offen'] } },
  { id: 'taeler_volk', npc: 'ilva', emoji: '🏞️', who: 'Kartografin Ilva', once: true, req: { all: ['ilva_taeler'] },
    text: 'Aus den Tälern, die du verschont hast, kommen Händler mit Kräutern, Fellen und seltsam leuchtenden Steinen. Ilva führt sie an.',
    left: { mood: 1, label: 'Handel treiben', fx: { treasury: 8, faith: 2 } },
    right: { mood: 2, label: 'Ein Bündnis schließen', fx: { faith: 6, army: 4 } } },
  { id: 'pip_satire', npc: 'pip', emoji: '🤹', who: 'Hofnarr Pip', chainOnly: true, once: true,
    text: 'Pips neues Stück handelt von einem König, der nur nach links und rechts wischen kann und dabei glaubt, er regiere. Das Volk kugelt sich.',
    left: { mood: -3, label: 'Pip verbannen', fx: { faith: -4, army: 4 }, set: ['pip_weg'] },
    right: { mood: 2, label: 'Selbst mitspielen!', fx: { faith: 8, treasury: -4, hp: 4 } } },
  { id: 'lyra_segen', npc: 'lyra', emoji: '🙌', who: 'Hohepriesterin Lyra', once: true, req: { favorMin: { lyra: 3 }, none: ['lyra_abgesetzt'] },
    text: 'Lyra legt dir die Hände auf. „Der Orden betet jeden Abend für Euch, Majestät. Ihr habt ihn nie im Stich gelassen."',
    left: { mood: 1, label: 'Den Segen annehmen', fx: { hp: 12 } },
    right: { mood: 1, label: 'Für das Volk beten lassen', fx: { faith: 7 } } },
  { id: 'lyra_bann', npc: 'lyra', emoji: '📢', who: 'Hohepriesterin Lyra', once: true, req: { favorMax: { lyra: -3 } },
    text: 'Von der Kanzel predigt Lyra gegen dich. Nicht offen, nur in Gleichnissen, aber jeder in der Stadt versteht sie.',
    left: { mood: 2, label: 'Um Versöhnung bitten', fx: { treasury: -8, faith: 6 } },
    right: { mood: -1, label: 'Sie absetzen lassen', fx: { faith: -10, army: 5 }, set: ['lyra_abgesetzt'] } },
  { id: 'kessra_putsch', npc: 'kessra', emoji: '🗡️', who: 'Spionin Nyx', once: true, req: { favorMax: { kessra: -2 }, res: { army: [55, 100] } },
    text: '„Generalin Kessra zählt Euch die Tage, Majestät. Sie sagt den Offizieren, Ihr hättet sie zu oft zurückgepfiffen."',
    left: { mood: 2, label: 'Kessra ein Kommando geben', fx: { army: 6, treasury: -6 } },
    right: { mood: -2, label: 'Kessra an die Grenze versetzen', fx: { army: -9, faith: 3 } } },

  /* Krönende Abschlüsse */
  { id: 'drachenthron', emoji: '🐉', who: 'Der Hohe Rat', once: true, w: 3, req: { cleared: ['neonhort'] },
    text: 'Aus den Schuppen des Chromdrachen haben die Schmiede dir einen Thron gebaut. Barden singen schon jetzt von dir, als wärst du längst tot.',
    left: { label: 'Weiterregieren', fx: { army: 5, faith: 5 } },
    right: { label: 'Als Legende abdanken', fx: {}, end: 'drachentoeter' } },
  { id: 'weiser_regent', emoji: '⚖️', who: 'Der Hohe Rat', once: true, w: 3,
    req: { minDay: 40, res: { army: [35, 65], faith: [35, 65], treasury: [35, 65] } },
    text: 'Vierzig Tage ohne Hungersnot, ohne Putsch, ohne Bankrott. Der Rat fragt, ob du die Krone an einen Nachfolger übergeben willst, solange das Reich im Gleichgewicht ist.',
    left: { label: 'Noch nicht', fx: { faith: 3 } },
    right: { label: 'Die Krone weitergeben', fx: {}, end: 'weiser' } },


  /* Portale — Übergang in den Dungeon-Modus */
  { id: 'portal_katakomben', emoji: '🌀', who: 'Riss im Fundament', portal: 'katakomben', w: 4, cd: 3,
    cond: (s) => !s.cleared.katakomben && s.day >= 3,
    text: 'Ein Riss klafft in der Kellermauer der Burg. Dahinter: Stufen, Moderluft, Knochenstaub — die Katakomben der Vergessenen. Etwas dort unten klopft im Takt deines Herzschlags.',
    left: { label: 'Zumauern lassen', fx: { army: -5, faith: -3 } }, right: { label: 'Hinabsteigen', enter: 'katakomben' } },
  { id: 'portal_giesserei', emoji: '🌀', who: 'Lärm aus der Tiefe', portal: 'giesserei', w: 4, cd: 3,
    cond: (s) => s.cleared.katakomben && !s.cleared.giesserei,
    text: 'Seit dem Fall des Skelettkönigs stampfen in der stillgelegten Rostgießerei wieder die Maschinen. Niemand hat sie angeworfen. Niemand Lebendiges.',
    left: { label: 'Tore verketten', fx: { army: -6, treasury: -3 } }, right: { label: 'Die Gießerei betreten', enter: 'giesserei' } },
  { id: 'portal_neonhort', emoji: '🌀', who: 'Der flackernde Himmel', portal: 'neonhort', w: 4, cd: 3,
    cond: (s) => s.cleared.giesserei && !s.cleared.neonhort,
    text: 'Über dem alten Bergwerk flackert der Nachthimmel in unmöglichen Farben. Die Sternendeuterin flüstert nur ein Wort: „Chromdrache." Der Neon-Hort ruft.',
    left: { label: 'Das Tal räumen lassen', fx: { faith: -7, treasury: -4 } }, right: { label: 'Dem Ruf folgen', enter: 'neonhort' } },
  { id: 'portal_abgrund', emoji: '🕳️', who: 'Der Endlose Abgrund', portal: 'abgrund', w: 3,
    cond: (s) => s.cleared.neonhort,
    text: 'Wo der Chromdrache fiel, hat sich der Boden geöffnet. Stufen führen hinab, weiter als jedes Seil reicht. Die Bergleute sagen, unten flüstert es Kronennamen.',
    left: { label: 'Den Schacht bewachen lassen', fx: { army: -4, treasury: -2 } }, right: { label: 'In den Abgrund steigen', enter: 'abgrund' } },
];

/* ============================================================
   CONTENT — Figuren mit Gedächtnis (Schlüssel = npc-Feld der Karten)
   ============================================================ */
const NPCS = {
  mutter: { name: 'Die alte Königin', emoji: '👵' },
  aldric: { name: 'Aldric', emoji: '💂' },
  lyra:   { name: 'Lyra', emoji: '👩‍🦳' },
  voss:   { name: 'Voss', emoji: '🎩' },
  pip:    { name: 'Pip', emoji: '🤡' },
  marla:  { name: 'Marla', emoji: '👩‍🌾' },
  vharan: { name: 'Vharan', emoji: '🤵' },
  nyx:    { name: 'Nyx', emoji: '🕵️‍♀️' },
  vex:    { name: 'Vex', emoji: '⚙️' },
  ansgar: { name: 'Ansgar', emoji: '🗣️' },
  kessra: { name: 'Kessra', emoji: '⚔️' },
  ilva:   { name: 'Ilva', emoji: '🗺️' },
  ora:    { name: 'Ora', emoji: '🔮' },
  kara:   { name: 'Kara', emoji: '🔨' },
  fenn:   { name: 'Fenn', emoji: '🧪' },
  halm:   { name: 'Halm', emoji: '🩺' },
  sella:  { name: 'Sella', emoji: '🗺️' },
};

/* ============================================================
   CONTENT — Enden (über end: auf einer Kartenseite; Sammlung in localStorage kk-endings)
   ============================================================ */
const ENDINGS = {
  friedenskoenig: { good: true, skull: '🕊️', title: 'Der Friedensbund',
    r: 'Zwei Kronen, ein Tisch. Deine Kinder wuchsen zweisprachig auf, und an der Grenze rosteten die Wachtürme. Man nannte dich nicht groß, nur gut, und das hielt länger.' },
  eroberer: { good: true, skull: '👑', title: 'Der Eroberer von Vharan',
    r: 'Du trugst zwei Kronen übereinander, und keine saß bequem. Doch auf den Landkarten deiner Enkel gab es keine Grenze mehr, nur noch dein Reich.' },
  gottkoenig: { good: false, skull: '👼', title: 'Der Gottkönig',
    r: 'Sie salbten dich mit Öl und Neonlicht. Von da an betete das Volk zu dir, statt mit dir zu sprechen. Du hast nie wieder jemanden widersprechen hören.' },
  schattenkrone: { good: false, skull: '🎭', title: 'Die Schattenkrone',
    r: 'Offiziell regierte ein Rat. Tatsächlich regierte ein Netz aus Flüstern, und in seiner Mitte saßest du. Niemand stürzte dich, denn niemand wusste, wo du warst.' },
  zahnrad: { good: true, skull: '⚙️', title: 'Das Zeitalter der Zahnräder',
    r: 'Die Golems pflügten, schmiedeten und bauten. Aus der Rostgießerei wurde das Herz eines neuen Zeitalters. Die Chronisten zählten die Jahre fortan in Dampf.' },
  drachentoeter: { good: true, skull: '🐉', title: 'Legende vom Drachenthron',
    r: 'Du gingst, solange die Lieder noch neu waren. Drei Abgründe, drei Ungeheuer, ein Thron aus Chrom. Kein Herrscher nach dir wagte es, sich daraufzusetzen.' },
  weiser: { good: true, skull: '⚖️', title: 'Der weise Regent',
    r: 'Kein Krieg, kein Wunder, keine Katastrophe, nur vierzig ruhige Tage und eine geordnete Übergabe. Die Chronik widmet dir eine Zeile. Deine Mutter wäre stolz gewesen.' },
  marionette: { good: false, skull: '🪆', title: 'Vasall von Vharan',
    r: 'Du hast unterschrieben, wieder und wieder. Irgendwann fragte niemand mehr nach deiner Unterschrift. Du trugst die Krone noch, aber regiert hat Vharan.' },
  verrat: { good: false, skull: '🐺', title: 'Verrat am Nordtor',
    r: 'Du hast Aldric verbannt, und er kam mit Vharans Heer zurück. Er kannte jede Tür, jeden Gang, jede Schwäche. Am Ende sogar deine.' },
};

/* ============================================================
   CONTENT — Todesarten
   ============================================================ */
const DEATHS = {
  army_low:      { skull: '🏴', title: 'Überrannt', r: 'Ohne Schwerter stand dein Reich nackt da. Plünderer nahmen die Städte, und niemand hob auch nur eine Mistgabel für dich.' },
  army_high:     { skull: '⚔️', title: 'Militärputsch', r: 'Die Generäle brauchten keinen König mehr — sie hatten ja die Armee. Man fand deine Krone auf einer Lanzenspitze.' },
  faith_low:     { skull: '🔥', title: 'Als Ketzer verbrannt', r: 'Der Orden erklärte dich zum Gottlosen. Das Volk trug Fackeln zur Burg — und diesmal nicht, um den Weg zu leuchten.' },
  faith_high:    { skull: '⛪', title: 'Geopfert', r: 'Zu mächtig wurde der Orden — sie krönten einen Gott, nicht dich. Für das größte aller Rituale brauchte es nur noch eines: königliches Blut.' },
  treasury_low:  { skull: '🕳️', title: 'Bankrott', r: 'Leere Kassen, leere Treue. Deine eigene Garde verkaufte die Burgtore — von innen geöffnet, versteht sich.' },
  treasury_high: { skull: '🪙', title: 'Im Gold ertrunken', r: 'Dein Schatz weckte Gier in jedem Herzen. Der Wein des Schatzmeisters schmeckte an jenem Abend seltsam bitter.' },
  hp_story:      { skull: '🥀', title: 'Entkräftet', r: 'Die Bürde der Krone zehrte dich auf. Eines Morgens blieb der Thron einfach leer.' },
  hp_combat:     { skull: '💀', title: 'Erschlagen', r: '' },
  darkness:      { skull: '🌑', title: 'Von der Dunkelheit verschlungen', r: 'Die letzte Fackel verlosch. Was dann kam, hatte keine Augen — es brauchte keine.' },
};

/* ============================================================
   CONTENT — Reich ↔ Dungeon: Begleiter und Hofaufträge
   Begleiter kommen aus dem Heer (Kriegsrat vor jeder Expedition).
   Welcher kommt, entscheiden Story-Flags: der beste verfügbare gewinnt.
   fights: Anzahl Kämpfe, danach zieht er ab · 0 = bleibt den ganzen Run.
   ============================================================ */
const COMPANIONS = {
  soeldner:  { id: 'soeldner', name: 'Söldnertrupp', emoji: '🪖', min: 3, max: 5, guard: 0, fights: 4,
    intro: 'Söldnerführer Dregg bietet dir ein Dutzend Klingen an. „Vier Gefechte, dann wollen meine Leute nach Hause."' },
  sella:     { id: 'sella', name: 'Sellas Garde', emoji: '🗺️', min: 4, max: 6, guard: 1, fights: 5,
    intro: 'Kriegsrätin Sella stellt dir einen Trupp der Garde zur Seite. „Aldric hätte sie verweichlicht. Ich nicht."' },
  golem:     { id: 'golem', name: 'Dampfgolem', emoji: '🦾', min: 2, max: 4, guard: 5, fights: 5,
    intro: 'Vex schiebt einen ihrer Dampfgolems vor. „Er schlägt nicht hart, aber er steht vor Euch wie eine Mauer."' },
  veteranen: { id: 'veteranen', name: 'Kessras Veteranen', emoji: '⚔️', min: 5, max: 7, guard: 2, fights: 6,
    intro: 'Generalin Kessra hält Wort: Ihre Veteranen, die du in der Tiefe erprobt hast, folgen dir erneut.' },
  aldric:    { id: 'aldric', name: 'Hauptmann Aldric', emoji: '💂', min: 6, max: 9, guard: 2, fights: 0,
    intro: 'Aldric gürtet sein Schwert. „Ich habe Euch Treue geschworen. Die gilt auch unter der Erde."' },
};

/* Hofaufträge: Figuren am Hof schicken dich mit einem Ziel in die Tiefe.
   goal.type: slay (n Siege) · elite (n Elite-Siege) · boss (Boss eines Dungeons) ·
              hunt (bestimmter Gegner) · deep (Ebene n erreichen) · gold (n Gold in einer Expedition)
   Erfüllt → bei der Heimkehr folgt die done-Karte, abgelaufen → die fail-Karte. */
const QUESTS = {
  q_lyra:   { id: 'q_lyra', giver: 'Lyra', emoji: '👩‍🦳', title: 'Die Ruhelosen', goal: { type: 'slay', n: 5 }, days: 14,
    done: 'lyra_dank', fail: 'lyra_enttaeuscht' },
  q_kessra: { id: 'q_kessra', giver: 'Kessra', emoji: '⚔️', title: 'Klingenprobe', goal: { type: 'elite', n: 2 }, days: 16,
    done: 'kessra_dank', fail: 'kessra_spott' },
  q_vex:    { id: 'q_vex', giver: 'Vex', emoji: '⚙️', title: 'Ein Herz aus Glut', goal: { type: 'boss', dungeon: 'giesserei', n: 1 }, days: 22,
    done: 'vex_kern', fail: 'vex_frust' },
  q_voss:   { id: 'q_voss', giver: 'Voss', emoji: '🎩', title: 'Tiefe Taschen', goal: { type: 'gold', n: 100 }, days: 14,
    done: 'voss_dank', fail: 'voss_seufzer' },
  q_ilva:   { id: 'q_ilva', giver: 'Ilva', emoji: '🗺️', title: 'Karten der Tiefe', goal: { type: 'deep', n: 4 }, days: 12,
    done: 'ilva_karten_card', fail: 'ilva_verloren' },
  q_pip:    { id: 'q_pip', giver: 'Pip', emoji: '🤡', title: 'Ein Ungeheuer für die Bühne', goal: { type: 'hunt', enemy: 'mimic', n: 1 }, days: 20,
    done: 'pip_mimik', fail: 'pip_traurig' },
  q_ora:    { id: 'q_ora', giver: 'Ora', emoji: '🔮', title: 'Der Traum des Drachen', goal: { type: 'boss', dungeon: 'neonhort', n: 1 }, days: 26,
    done: 'ora_prophezeiung', fail: 'ora_dunkel' },
};

/* ============================================================
   UTILS
   ============================================================ */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rndInt = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
/** Pacing-Pause; in versteckten Tabs sofort, damit gedrosselte Timer keine Runde aufhängen. */
const wait = (ms) => document.hidden ? Promise.resolve() : new Promise(res => setTimeout(res, ms));

function pickWeighted(map) {
  const entries = Object.entries(map).filter(([, w]) => w > 0);
  let sum = entries.reduce((s, [, w]) => s + w, 0);
  let roll = Math.random() * sum;
  for (const [key, w] of entries) { roll -= w; if (roll <= 0) return key; }
  return entries[entries.length - 1][0];
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/* ============================================================
   AUDIO — reine Web-Audio-Synthese, keine Sample-Dateien.
   SFX + subtiler Ambient-Pad je Modus. Ein Master-Mute (in localStorage).
   ============================================================ */
const Sound = (() => {
  let ctx = null, master = null, sfxGain = null;
  let enabled = true;

  function ensure() {
    if (ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
      sfxGain = ctx.createGain(); sfxGain.gain.value = 1; sfxGain.connect(master);
    } catch (e) { ctx = null; }
  }

  /** Ton mit weicher Hüllkurve (kein Klicken); optionaler Frequenz-Slide. */
  function tone({ freq = 440, type = 'sine', dur = 0.15, gain = 0.2, attack = 0.006, slideTo = null, when = 0 }) {
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(sfxGain);
    osc.start(t); osc.stop(t + dur + 0.03);
  }
  /** Abklingender Rausch-Impuls (Treffer, Clang). */
  function noise({ dur = 0.15, gain = 0.2, type = 'highpass', freq = 1000, when = 0 }) {
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const filt = ctx.createBiquadFilter(); filt.type = type; filt.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(filt); filt.connect(g); g.connect(sfxGain);
    src.start(t);
  }

  const SFX = {
    swipe:   () => noise({ dur: 0.12, gain: 0.10, type: 'highpass', freq: 1400 }),
    attack:  () => { noise({ dur: 0.11, gain: 0.16, type: 'bandpass', freq: 2200 }); tone({ freq: 320, type: 'sawtooth', dur: 0.1, gain: 0.07, slideTo: 170 }); },
    crit:    () => { noise({ dur: 0.16, gain: 0.2, type: 'bandpass', freq: 3200 }); tone({ freq: 880, type: 'square', dur: 0.16, gain: 0.09, slideTo: 1500 }); },
    block:   () => { noise({ dur: 0.16, gain: 0.18, type: 'highpass', freq: 2600 }); tone({ freq: 190, type: 'triangle', dur: 0.12, gain: 0.08 }); },
    hurt:    () => { tone({ freq: 220, type: 'sawtooth', dur: 0.18, gain: 0.16, slideTo: 85 }); noise({ dur: 0.1, gain: 0.09, type: 'lowpass', freq: 700 }); },
    special: () => { tone({ freq: 600, type: 'triangle', dur: 0.26, gain: 0.11, slideTo: 1250 }); tone({ freq: 900, type: 'sine', dur: 0.26, gain: 0.07, slideTo: 1550, when: 0.04 }); },
    potion:  () => tone({ freq: 400, type: 'sine', dur: 0.3, gain: 0.1, slideTo: 950 }),
    heal:    () => { tone({ freq: 523, type: 'sine', dur: 0.22, gain: 0.09, slideTo: 784 }); tone({ freq: 784, type: 'sine', dur: 0.22, gain: 0.07, slideTo: 1046, when: 0.09 }); },
    poison:  () => tone({ freq: 300, type: 'sine', dur: 0.14, gain: 0.07, slideTo: 190 }),
    coin:    () => { tone({ freq: 1250, type: 'square', dur: 0.06, gain: 0.07 }); tone({ freq: 1720, type: 'square', dur: 0.08, gain: 0.06, when: 0.06 }); },
    click:   () => tone({ freq: 460, type: 'square', dur: 0.05, gain: 0.05 }),
    door:    () => { noise({ dur: 0.26, gain: 0.13, type: 'lowpass', freq: 420 }); tone({ freq: 120, type: 'sine', dur: 0.2, gain: 0.07 }); },
    portal:  () => { tone({ freq: 180, type: 'sine', dur: 0.6, gain: 0.09, slideTo: 820 }); tone({ freq: 240, type: 'triangle', dur: 0.6, gain: 0.06, slideTo: 1100, when: 0.05 }); },
    enemyDie:() => { tone({ freq: 300, type: 'sawtooth', dur: 0.4, gain: 0.13, slideTo: 70 }); noise({ dur: 0.3, gain: 0.09, type: 'lowpass', freq: 500 }); },
    victory: () => [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.32, gain: 0.11, when: i * 0.12 })),
    boss:    () => { [110, 110, 146].forEach((f, i) => tone({ freq: f, type: 'sawtooth', dur: 0.5, gain: 0.15, when: i * 0.18 })); noise({ dur: 0.6, gain: 0.11, type: 'lowpass', freq: 320 }); },
    gameover:() => [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.55, gain: 0.13, when: i * 0.24 })),
  };

  function resume() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); }
  function play(name) {
    if (!enabled) return;
    ensure(); if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const fn = SFX[name];
    if (fn) { try { fn(); } catch (e) {} }
  }
  function setEnabled(on) {
    enabled = on;
    try { localStorage.setItem('kk-sound', on ? '1' : '0'); } catch (e) {}
    if (on) resume();
  }
  function load() { try { enabled = localStorage.getItem('kk-sound') !== '0'; } catch (e) {} return enabled; }

  return { play, setEnabled, isEnabled: () => enabled, load, resume };
})();

/* ============================================================
   STATE
   ============================================================ */
let state = null;
let inputLocked = false;

function initState() {
  state = {
    mode: 'STORY',
    day: 1,
    res: { ...CONFIG.resStart },
    player: {
      gold: 30,
      weapon: WEAPONS[0],
      armor: ARMORS[0],
      trinket: null,
      potions: [POTIONS[0], null, null],
      inventory: [],   // nicht angelegte Ausrüstung: {cat, def}, max CONFIG.inventorySize
      relics: [],      // Relikt-IDs, bleiben bis zum Tod
    },
    relicPending: 0,     // offene Reliktwahlen (werden beim nächsten Fortsetzen angeboten)
    cleared: {},
    flags: {},           // gesetzte Story-Flags (Dialogpfad-Freischaltungen)
    pending: [],         // eingeplante Folgekarten: {id, day}
    quests: [],          // offene Hofaufträge: {id, progress, deadline, done}
    prep: null,          // laufender Kriegsrat vor einer Expedition
    seen: {},            // bereits gespielte once-Karten
    cooldown: {},        // Deck-Karte → frühester Tag der Wiederkehr
    memory: {},          // Gedächtnis der Figuren: npc → { favor, last, day }
    lastStoryId: null,
    chronicle: [],
    dungeon: null,
    combat: null,
    reward: null,
    stats: { slain: 0, goldEarned: 0, dungeons: 0, abyssDepth: 0 },
    dyn: { relic: null, heirloom: null, amuletUsed: false },   // Dynastie: Startrelikt, Erbstück
    currentCard: null,
    view: null,          // serialisierbarer Deskriptor der aktuell gezeigten Karte (für Speichern)
  };
}

/* ============================================================
   DOM-REFERENZEN
   ============================================================ */
const el = {};
function bindDom() {
  ['game', 'swipe-card', 'card-emoji', 'card-title', 'card-doors', 'door-left', 'door-right',
    'ov-left', 'ov-right', 'ov-up', 'ov-down', 'situation-text', 'card-caption', 'pips-row', 'toast',
    'gold-val', 'equip-list', 'inv-list', 'relic-list', 'door-mid', 'door-sep', 'potion-list', 'stats-box', 'player-statuses', 'player-status-wrap',
    'panel-story', 'panel-dungeon', 'panel-combat', 'day-val', 'chronicle', 'dungeon-status', 'court-list', 'endings-val',
    'dungeon-name', 'depth-val', 'depth-fill', 'torch-val', 'runbuff-list', 'retreat-btn',
    'intent-main', 'intent-desc', 'enemy-portrait', 'enemy-name', 'enemy-tag', 'enemy-hp-fill',
    'enemy-hp-ghost', 'enemy-hp-text', 'enemy-chips', 'combat-log', 'hint-bar',
    'overlay-gameover', 'go-skull', 'go-title', 'go-reason', 'go-endings', 'go-stats', 'restart-btn', 'fx-layer',
    'overlay-tutorial', 'tut-start-btn', 'help-btn', 'sound-btn', 'quest-wrap', 'quest-list', 'dquest-list']
    .forEach(id => { el[id.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = $(id); });
}

/* ============================================================
   FX — Floating Numbers, Shake, Toast
   ============================================================ */
function floatNum(targetEl, text, cls = 'dmg') {
  if (!targetEl) return;
  const r = targetEl.getBoundingClientRect();
  const n = document.createElement('div');
  n.className = `float-num ${cls}`;
  n.textContent = text;
  n.style.left = `${r.left + r.width / 2 + rndInt(-14, 14)}px`;
  n.style.top = `${r.top + r.height / 2}px`;
  el.fxLayer.appendChild(n);
  n.addEventListener('animationend', () => n.remove());
}
function shake(hard = false) {
  const cls = hard ? 'shake-hard' : 'shake';
  el.game.classList.remove('shake', 'shake-hard');
  void el.game.offsetWidth;
  el.game.classList.add(cls);
  setTimeout(() => el.game.classList.remove(cls), 480);
}
function playerHitFx() {
  el.game.classList.remove('player-hit');
  void el.game.offsetWidth;
  el.game.classList.add('player-hit');
  setTimeout(() => el.game.classList.remove('player-hit'), 480);
}
let toastTimer = null;
function toast(msg, ms = 2100) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), ms);
}

/* ============================================================
   RENDERING
   ============================================================ */
const RES_KEYS = ['army', 'faith', 'treasury', 'hp'];

function renderResources() {
  for (const k of RES_KEYS) {
    const v = Math.round(state.res[k]);
    $(`val-${k}`).textContent = `${v}%`;
    $(`fill-${k}`).style.width = `${v}%`;
    $(`ghost-${k}`).style.width = `${v}%`;
    const box = $(`res-${k}`);
    const inDungeon = state.mode !== 'STORY' && state.mode !== 'GAME_OVER';
    box.classList.toggle('frozen', inDungeon && k !== 'hp');
    const warn = k === 'hp' ? v <= CONFIG.warnLow : (v <= CONFIG.warnLow || v >= CONFIG.warnHigh);
    box.classList.toggle('warn', warn && !(inDungeon && k !== 'hp'));
  }
}

function rarityCls(r) { return `rarity-${r}`; }

/** Synergie-Zeile unter der Ausrüstung: aktiv, oder Hinweis auf den passenden Waffentyp. */
function synergyLine() {
  const p = state.player;
  const syn = activeSynergy();
  if (syn) return `<div class="synergy on" title="${syn.desc}">🔗 <b>${syn.name}</b> — ${syn.desc}</div>`;
  if (!p.trinket) return '';
  const cand = SYNERGIES.find(x => x.trinket === p.trinket.id);
  return cand ? `<div class="synergy">🔗 Mit ${TAG_NAMES[cand.tag]}: ${cand.name}</div>` : '';
}

function calcStats() {
  const p = state.player;
  const run = state.dungeon ? state.dungeon.run : { dmg: 0, block: 0, crit: 0 };
  const rm = relicMods();
  const relDmg = hasRelic('wetzstein') ? 2 : 0;
  return {
    min: p.weapon.min + run.dmg + rm.dmg + relDmg,
    max: p.weapon.max + run.dmg + rm.dmg + relDmg,
    block: CONFIG.baseBlock + p.armor.block + run.block + rm.block + companionGuard() + (p.trinket && p.trinket.block ? p.trinket.block : 0) + (hasRelic('eisenhaut') ? 2 : 0),
    crit: p.weapon.crit + (p.trinket && p.trinket.crit ? p.trinket.crit : 0) + run.crit + rm.crit + (hasRelic('adlerfeder') ? 0.07 : 0),
  };
}

function renderLeft() {
  const p = state.player;
  el.goldVal.textContent = p.gold;

  const w = p.weapon, a = p.armor, t = p.trinket;
  el.equipList.innerHTML = `
    <div class="slot"><span class="slot-ico">${w.emoji}</span><div class="slot-body">
      <div class="slot-name ${rarityCls(w.rarity)}">${w.name}</div>
      <div class="slot-sub">${w.min}–${w.max} Schaden · Crit ${Math.round(w.crit * 100)} % · ✨ ${w.special.name} (${specialCost()}⚡)${w.tags ? ` · 🏷️ ${w.tags.map(tg => TAG_NAMES[tg]).join(', ')}` : ''}</div>
    </div></div>
    <div class="slot"><span class="slot-ico">${a.emoji}</span><div class="slot-body">
      <div class="slot-name ${rarityCls(a.rarity)}">${a.name}</div>
      <div class="slot-sub">+${a.block} Block${a.thorns ? ` · 🌵 ${a.thorns} Dornen` : ''}</div>
    </div></div>
    ${t ? `<div class="slot"><span class="slot-ico">${t.emoji}</span><div class="slot-body">
      <div class="slot-name ${rarityCls(t.rarity)}">${t.name}</div>
      <div class="slot-sub">${t.desc}</div>
    </div></div>`
      : `<div class="slot empty"><span class="slot-ico">💍</span><div class="slot-body"><div class="slot-name">Kein Trinket</div></div></div>`}
    ${synergyLine()}
  `;

  const rel = p.relics.map(relicById).filter(Boolean);
  el.relicList.hidden = !rel.length;
  el.relicList.innerHTML = rel.length
    ? `<span class="relic-h">🏺 Relikte</span>${rel.map(r => `<span class="relic" title="${r.name}: ${r.desc}">${r.emoji}</span>`).join('')}`
    : '';
  el.relicList.title = rel.length ? rel.map(r => `${r.emoji} ${r.name}: ${r.desc}`).join('\n') : '';

  $('inv-count').textContent = `(${p.inventory.length}/${CONFIG.inventorySize})`;
  const inCombat = state.mode === 'COMBAT';
  el.invList.innerHTML = p.inventory.length
    ? p.inventory.map((it, i) => `
      <div class="inv-row">
        <span class="inv-ico">${it.def.emoji}</span>
        <span class="inv-name ${rarityCls(it.def.rarity)}" title="${gearDetail(it)}">${it.def.name}</span>
        <button class="inv-btn" data-act="equip" data-idx="${i}" ${inCombat ? 'disabled' : ''} title="${inCombat ? 'Nicht im Kampf' : 'Ausrüsten (Getauschtes wandert ins Inventar)'}">⇄</button>
        <button class="inv-btn" data-act="sell" data-idx="${i}" title="Verkaufen (+${itemValue(it)} 🪙)">🪙</button>
      </div>`).join('')
    : '<div class="inv-empty">Leer — abgelegte Ausrüstung sammelt sich hier.</div>';

  el.potionList.innerHTML = `<div class="chip-row">${p.potions.map(pt =>
    pt ? `<span class="chip">${pt.emoji} ${pt.name}</span>` : `<span class="chip neutral">◌ leer</span>`).join('')}</div>`;

  const s = calcStats();
  el.statsBox.innerHTML =
    `⚔️ Schaden: <b>${s.min}–${s.max}</b><br>` +
    `🛡️ Block: <b>${s.block}</b><br>` +
    `🎯 Crit-Chance: <b>${Math.round(s.crit * 100)} %</b>`;

  const st = state.combat ? state.combat.pStatuses : [];
  el.playerStatusWrap.style.display = st.length ? '' : 'none';
  el.playerStatuses.innerHTML = `<div class="chip-row">${st.map(statusChip).join('')}</div>`;
}

const STATUS_META = {
  poison:   { ico: '☠️', name: 'Gift', bad: true },
  burn:     { ico: '🔥', name: 'Brennen', bad: true },
  stun:     { ico: '💫', name: 'Betäubt', bad: true },
  weak:     { ico: '🌫️', name: 'Schwäche', bad: true },
  regen:    { ico: '🌿', name: 'Regeneration', bad: false },
  strength: { ico: '💪', name: 'Stärke', bad: false },
};
function statusChip(s) {
  const m = STATUS_META[s.id];
  return `<span class="chip ${m.bad ? 'debuff' : 'buff'}" title="${m.name}">${m.ico}${s.v ? ' ' + s.v : ''} · ${s.t}⏳</span>`;
}

function renderStoryPanel() {
  el.dayVal.textContent = state.day;
  const met = Object.entries(state.memory).filter(([n]) => NPCS[n])
    .sort((a, b) => Math.abs(b[1].favor) - Math.abs(a[1].favor) || b[1].day - a[1].day).slice(0, 5);
  el.courtList.innerHTML = met.map(([n, m]) => {
    const f = favorWord(m.favor);
    return `<div class="court-row" title="Zuletzt: ${m.last}"><span>${NPCS[n].emoji} ${NPCS[n].name}</span>`
      + `<span class="court-mood ${m.favor > 1 ? 'pos' : m.favor < -1 ? 'neg' : ''}">${f.ico} ${f.w}</span></div>`;
  }).join('') || '<div class="chron-entry">Noch kennt dich niemand bei Hofe.</div>';
  el.endingsVal.textContent = `${Object.keys(loadEndings()).filter(k => ENDINGS[k]).length}/${Object.keys(ENDINGS).length}`;
  el.chronicle.innerHTML = state.chronicle.slice(-8).reverse()
    .map(c => `<div class="chron-entry"><b>Tag ${c.day}</b> — ${c.text}</div>`).join('')
    || '<div class="chron-entry">Deine Herrschaft beginnt …</div>';
  el.dungeonStatus.innerHTML = DUNGEONS.map(d => {
    if (d.endless) {
      if (!state.cleared.neonhort) return '';
      return `<div class="dstat">${d.emoji} ${d.name} <span class="st open">Rekord: Tiefe ${abyssBest()}</span></div>`;
    }
    const cleared = state.cleared[d.id];
    const locked = (d.id === 'giesserei' && !state.cleared.katakomben) || (d.id === 'neonhort' && !state.cleared.giesserei);
    const st = cleared ? '<span class="st done">bezwungen</span>'
      : locked ? '<span class="st locked">verschlossen</span>'
        : '<span class="st open">offen</span>';
    return `<div class="dstat">${d.emoji} ${d.name} ${st}</div>`;
  }).join('');
  el.questWrap.hidden = !state.quests.length;
  el.questList.innerHTML = questListHtml();
}

function renderDungeonPanel() {
  const d = state.dungeon;
  if (!d) return;
  el.dungeonName.textContent = `${d.def.emoji} ${d.def.name}`;
  if (d.def.endless) {
    // Abgrund: Fortschritt bis zum nächsten Boss
    const every = CONFIG.abyssBossEvery;
    const into = d.level % every === 0 && d.level > 0 ? every : d.level % every;
    $('depth-label').textContent = 'Tiefe';
    el.depthVal.textContent = `${d.level} · Rekord ${abyssBest()}`;
    el.depthFill.style.width = `${(into / every) * 100}%`;
  } else {
    $('depth-label').textContent = 'Ebene';
    el.depthVal.textContent = `${Math.max(1, d.level)}/${d.def.levels}`;
    el.depthFill.style.width = `${(Math.max(1, d.level) / d.def.levels) * 100}%`;
  }
  el.torchVal.textContent = d.torches;
  el.torchVal.parentElement.classList.toggle('dark', d.torches <= 0);
  const buffs = [];
  if (d.run.dmg) buffs.push(`<span class="chip buff">⚔️ +${d.run.dmg} Schaden (Run)</span>`);
  if (d.run.block) buffs.push(`<span class="chip buff">🛡️ +${d.run.block} Block (Run)</span>`);
  if (d.run.crit) buffs.push(`<span class="chip buff">🎯 +${Math.round(d.run.crit * 100)} % Crit (Run)</span>`);
  if (d.companion) {
    const cd = COMPANIONS[d.companion.id];
    buffs.push(`<span class="chip buff" title="${cd.min}–${cd.max} Schaden pro Runde${cd.guard ? `, +${cd.guard} Block` : ''}">${cd.emoji} ${cd.name} (${d.companion.fightsLeft === null ? 'ganzer Run' : `noch ${d.companion.fightsLeft} Kämpfe`})</span>`);
  }
  if (d.blessing) buffs.push(`<span class="chip buff" title="${blessingDesc(d.blessing)}">🙏 ${d.blessing.name}${d.blessing.lastRites && d.lastRitesUsed ? ' (Gnade verbraucht)' : ''}</span>`);
  if (d.spoils) buffs.push(`<span class="chip neutral">🎒 Kriegsbeute ${Math.min(d.spoils, CONFIG.spoilsMax)}</span>`);
  const omens = activeMods().map(m => `<span class="chip ${m.curse ? 'debuff' : 'buff'} omen" title="${m.desc}">${m.emoji} ${m.name}</span>`);
  el.runbuffList.innerHTML =
    (omens.length ? `<div class="omen-h">Omen</div><div class="chip-row">${omens.join('')}</div>` : '') +
    (buffs.length ? `<div class="chip-row">${buffs.join('')}</div>` : '');
  el.dquestList.innerHTML = questListHtml();
  const locked = noReturn(d);
  el.retreatBtn.disabled = state.mode !== 'DUNGEON' || locked;
  el.retreatBtn.textContent = locked ? '🚪 Kein Zurück mehr' : '🏳️ Rückzug zur Burg';
}

const INTENT_TEXT = {
  attack:      (i) => [`⚔️ ${i.v}`, 'Angriff — Blocken verringert den Schaden.'],
  block:       (i) => [`🛡️ ${i.v}`, 'Der Schild ist bereits oben — Angriffe werden abgeblockt!'],
  charge:      () => ['⚡ ×2', 'Lädt auf: Der nächste Schlag trifft doppelt so hart!'],
  poison:      (i) => [`☠️ ${i.v}`, 'Giftangriff — umgeht deinen Block!'],
  heal:        (i) => [`✨ +${i.v}`, 'Heilt sich — jetzt zuschlagen!'],
  bonestorm:   (i) => [`🌪️ ${i.v}`, 'KNOCHENSTURM — blocken, sonst Schaden + Schwäche!'],
  eruption:    (i) => [`🌋 ${i.v}`, 'ERUPTION — nur Blocken halbiert den Ausbruch!'],
  chargebreath:() => ['🔆 …', 'Der Neon-Atem lädt sich auf …'],
  breath:      (i) => [`🔥 ${i.v}`, 'NEON-ATEM — ungeblockt fängst du Feuer!'],
};
function intentLine(i) {
  const [main, desc] = INTENT_TEXT[i.t](i);
  return { main, desc };
}

function renderCombatPanel() {
  const c = state.combat;
  if (!c) return;
  const en = c.enemy;
  const { main, desc } = intentLine(c.intent);
  el.intentMain.textContent = main;
  el.intentDesc.textContent = desc;
  el.enemyPortrait.textContent = en.def.emoji;
  el.enemyPortrait.classList.toggle('phase2', !!en.phase2);
  el.enemyName.textContent = en.def.name;
  const abyss = state.dungeon && state.dungeon.def.endless ? ` · Tiefe ${state.dungeon.level}` : '';
  el.enemyTag.textContent = (c.affix ? `${c.affix.name} — ${c.affix.desc}` : (en.def.boss ? (en.phase2 ? '⚠️ PHASE 2' : 'Boss') : '')) + abyss;
  const pct = clamp((en.hp / en.maxHp) * 100, 0, 100);
  el.enemyHpFill.style.width = `${pct}%`;
  el.enemyHpGhost.style.width = `${pct}%`;
  el.enemyHpText.textContent = `${Math.max(0, Math.ceil(en.hp))} / ${en.maxHp} HP`;
  const chips = [];
  if (en.block > 0) chips.push(`<span class="chip buff">🛡️ ${en.block} Block</span>`);
  if (en.charged) chips.push(`<span class="chip debuff">⚡ aufgeladen</span>`);
  if (en.def.id === 'schmelzgolem') chips.push(`<span class="chip ${en.heat >= 4 ? 'debuff' : 'neutral'}">🌡️ Hitze ${en.heat}/${CONFIG.golemHeatMax}</span>`);
  chips.push(...en.statuses.map(statusChip));
  el.enemyChips.innerHTML = chips.join('');
}

function log(html) {
  const c = state.combat;
  if (!c) return;
  c.log.push(`<div class="log-line">${html}</div>`);
  if (c.log.length > 60) c.log.shift();
  el.combatLog.innerHTML = c.log.join('');
  el.combatLog.scrollTop = el.combatLog.scrollHeight;
}
function logRound(n) {
  const c = state.combat;
  c.log.push(`<div class="log-line log-round">— Runde ${n} —</div>`);
  el.combatLog.innerHTML = c.log.join('');
  el.combatLog.scrollTop = el.combatLog.scrollHeight;
}

function renderPips() {
  if (state.mode !== 'COMBAT' || !state.combat) { el.pipsRow.innerHTML = ''; return; }
  const c = state.combat;
  const cost = specialCost();
  let focus = '';
  for (let i = 0; i < CONFIG.focusMax; i++) focus += `<span class="pip ${i < c.focus ? 'on' : ''}">⚡</span>`;
  let combo = '';
  const cmax = comboMaxEff();
  for (let i = 0; i < cmax; i++) combo += `<span class="pip ${i < Math.min(c.combo, cmax) ? 'combo-on' : ''}">🔥</span>`;
  el.pipsRow.innerHTML =
    `<span class="pip-group"><span class="pip-label">Fokus (${c.focus}/${cost}⚡ für ✨)</span>${focus}</span>` +
    `<span class="pip-group"><span class="pip-label">Combo</span>${combo}</span>`;
}

function renderContext() {
  const m = state.mode;
  el.game.className = el.game.className.replace(/mode-\w+/g, '').trim();
  el.game.classList.add(`mode-${m.toLowerCase()}`);
  DUNGEONS.forEach(d => el.game.classList.remove(d.theme));
  if (state.dungeon) el.game.classList.add(state.dungeon.def.theme);

  el.panelStory.hidden = m !== 'STORY';
  el.panelDungeon.hidden = !(m === 'DUNGEON' || m === 'REWARD');
  el.panelCombat.hidden = m !== 'COMBAT';

  if (m === 'STORY') renderStoryPanel();
  if (m === 'DUNGEON' || m === 'REWARD') renderDungeonPanel();
  if (m === 'COMBAT') renderCombatPanel();
  renderResources();
  renderPips();
}

function renderHint() {
  const card = state.currentCard;
  if (!card) { el.hintBar.innerHTML = ''; return; }
  const L = card.labels;
  let h = `◀ <b>${L.left}</b> · <b>${L.right}</b> ▶`;
  if (L.up) h += ` · ▲ <b>${L.up}</b>`;
  if (L.down) h += ` · ▼ <b>${L.down}</b>`;
  el.hintBar.innerHTML = h + ' · ⌨️ Pfeiltasten';
}

/* ============================================================
   KARTEN-RENDERING & DEAL
   ============================================================ */
function dealCard(card) {
  state.currentCard = card;
  const c = el.swipeCard;

  c.style.transition = 'none';
  c.style.transform = 'translate(0,0)';
  c.style.opacity = '1';
  c.classList.remove('flying', 'dragging');
  void c.offsetWidth;
  c.style.transition = '';
  c.classList.add('deal-in');
  setTimeout(() => c.classList.remove('deal-in'), CONFIG.dealMs + 40);

  el.cardEmoji.textContent = card.emoji;
  el.cardTitle.textContent = card.title || '';
  el.situationText.textContent = card.text || '';
  el.cardCaption.textContent = card.caption || '';

  if (card.doors) {
    el.cardDoors.hidden = false;
    el.doorLeft.querySelector('.door-ico').textContent = card.doors.left.ico;
    el.doorLeft.querySelector('.door-label').textContent = card.doors.left.label;
    el.doorRight.querySelector('.door-ico').textContent = card.doors.right.ico;
    el.doorRight.querySelector('.door-label').textContent = card.doors.right.label;
    const mid = card.doors.up;
    el.doorMid.hidden = !mid;
    el.doorSep.hidden = !!mid;
    if (mid) {
      el.doorMid.querySelector('.door-ico').textContent = mid.ico;
      el.doorMid.querySelector('.door-label').textContent = mid.label;
    }
  } else {
    el.cardDoors.hidden = true;
  }

  el.ovLeft.textContent = `◀ ${card.labels.left}`;
  el.ovRight.textContent = `${card.labels.right} ▶`;
  el.ovUp.textContent = card.labels.up ? `▲ ${card.labels.up}` : '';
  el.ovDown.textContent = card.labels.down ? `▼ ${card.labels.down}` : '';
  [el.ovLeft, el.ovRight, el.ovUp, el.ovDown].forEach(o => o.style.opacity = 0);

  renderHint();
  renderPips();
  inputLocked = false;

  // Stabiler Punkt: aktuellen Kartendeskriptor merken und Spielstand sichern
  state.view = card.save || { kind: card.kind };
  persist();
}

/* ============================================================
   TUTORIAL — Ein-Seiten-Overlay mit dem Spielprinzip (Start + ❔-Button)
   ============================================================ */
const tutorialOpen = () => !el.overlayTutorial.hidden;
function showTutorial() { el.overlayTutorial.hidden = false; }
function closeTutorial() { el.overlayTutorial.hidden = true; }

/* ============================================================
   STORY-SYSTEM
   Karten-Schema (alle Felder optional außer id/who/text/left/right):
     npc        Figur aus NPCS — sie merkt sich, wie du entschieden hast
     req        Bedingung (siehe meetsReq), cond bleibt als freie Funktion erlaubt
     textIf     [{ req, text }] — erste passende Variante ersetzt den Text
     alt        [{ req, id }]   — beim Ziehen auf eine andere Karte umleiten
     left/right { label, fx, set, unset, follow, mood, enter, end }
       mood     Gunst-Änderung der npc-Figur (oder { npcId: n } für mehrere)
       unset    Flags wieder löschen
       end      beendet die Herrschaft mit einem ENDINGS-Schlüssel
       cd       eigene Abklingzeit in Tagen (sonst CONFIG.storyCooldown)
       req/lock Seite nur wählbar, wenn req erfüllt; lock ist der Hinweis-Text
   ============================================================ */
const storyDefById = (id) => STORY_DECK.find(c => c.id === id);
const hasFlag = (s, f) => !!s.flags[f];
const favorOf = (s, npc) => (s.memory[npc] ? s.memory[npc].favor : 0);

/**
 * Prüft ein req-Objekt gegen den Zustand. Alle Angaben müssen zutreffen:
 *   all/none/any: Flag-Listen · favorMin/favorMax: { npc: n } · res: { army: [min, max] }
 *   minDay · cleared: [dungeonId] · seen: [cardId] · met: [npcId] (Figur schon getroffen)
 */
function meetsReq(req, s = state) {
  if (!req) return true;
  if (req.all && !req.all.every(f => hasFlag(s, f))) return false;
  if (req.none && req.none.some(f => hasFlag(s, f))) return false;
  if (req.any && !req.any.some(f => hasFlag(s, f))) return false;
  if (req.minDay && s.day < req.minDay) return false;
  if (req.cleared && !req.cleared.every(d => s.cleared[d])) return false;
  if (req.seen && !req.seen.every(id => s.seen[id])) return false;
  if (req.met && !req.met.every(n => s.memory[n])) return false;
  if (req.favorMin && !Object.entries(req.favorMin).every(([n, v]) => favorOf(s, n) >= v)) return false;
  if (req.favorMax && !Object.entries(req.favorMax).every(([n, v]) => favorOf(s, n) <= v)) return false;
  if (req.res && !Object.entries(req.res).every(([k, [lo, hi]]) => s.res[k] >= lo && s.res[k] <= hi)) return false;
  return true;
}
const cardAllowed = (c) => meetsReq(c.req) && (!c.cond || c.cond(state));

/** Folgt alt-Umleitungen (z. B. Ausgang eines Strangs je nach Vorgeschichte). */
function resolveAlt(def) {
  for (let i = 0; def && def.alt && i < 5; i++) {
    const hit = def.alt.find(a => meetsReq(a.req));
    if (!hit) break;
    def = storyDefById(hit.id) || def;
  }
  return def;
}

/**
 * Zufalls-Pool: ohne Ketten-Karten, gespielte once-Karten, eingeplante Karten
 * und ohne Karten in der Abklingzeit. Wird der Pool zu klein, lockert sich die
 * Abklingzeit stufenweise, damit das Deck nie leerläuft.
 */
function storyPool() {
  const pendingIds = new Set(state.pending.map(p => p.id));
  const base = STORY_DECK.filter(c =>
    !c.chainOnly &&
    c.id !== state.lastStoryId &&
    !(c.once && state.seen[c.id]) &&
    !pendingIds.has(c.id) &&
    cardAllowed(c));
  const cooling = (c, slack) => (state.cooldown[c.id] || 0) - slack > state.day;
  const npcBusy = (c, slack) => c.npc && state.memory[c.npc] && state.day - state.memory[c.npc].day < CONFIG.npcCooldown - slack;
  for (const slack of [0, Math.ceil(CONFIG.storyCooldown / 2), Infinity]) {
    const pool = base.filter(c => !cooling(c, slack) && !npcBusy(c, slack));
    if (pool.length >= CONFIG.minPool || slack === Infinity) return pool.length ? pool : base;
  }
  return base;
}

function drawStoryDef(forceId = null) {
  if (forceId) return storyDefById(forceId);
  // Fällige Folgekarten haben Vorrang vor dem Zufalls-Deck
  while (state.pending.length) {
    const dueIdx = state.pending.findIndex(p => state.day >= p.day);
    if (dueIdx < 0) break;
    const [p] = state.pending.splice(dueIdx, 1);
    const def = resolveAlt(storyDefById(p.id));
    if (def && !(def.once && state.seen[def.id]) && meetsReq(def.req)) return def;
  }
  const pool = storyPool();
  const weights = {};
  // Karten, die auf Flags oder Gunst reagieren, kommen bevorzugt — die Welt soll auf dich antworten
  pool.forEach((c, i) => { weights[i] = (c.w || 1) * (c.req ? CONFIG.reactiveWeight : 1); });
  return resolveAlt(pool[Number(pickWeighted(weights))]);
}

/** Tägliche Dynamik: Hofhaltung kostet, Extreme verstärken sich selbst (Todesspirale). */
function dailyDriftFx() {
  const fx = { treasury: -CONFIG.storyUpkeep };
  for (const k of ['army', 'faith', 'treasury']) {
    const v = state.res[k];
    let d = fx[k] || 0;
    if (v >= CONFIG.driftHigh) d += CONFIG.driftAmount;
    else if (v <= CONFIG.driftLow) d -= CONFIG.driftAmount;
    if (d) fx[k] = d; else delete fx[k];
  }
  return fx;
}

/** Stimmungswort zur Gunst einer Figur. */
function favorWord(f) {
  if (f >= 4) return { ico: '💛', w: 'ergeben' };
  if (f >= 2) return { ico: '🙂', w: 'gewogen' };
  if (f <= -4) return { ico: '😠', w: 'verfeindet' };
  if (f <= -2) return { ico: '😒', w: 'verstimmt' };
  return { ico: '😐', w: 'neutral' };
}

/** Text der Karte inkl. Gedächtnis-Zeile („Er erinnert sich …"). */
function storyText(def) {
  let text = def.text;
  if (def.textIf) { const v = def.textIf.find(t => meetsReq(t.req)); if (v) text = v.text; }
  return typeof text === 'function' ? text(state) : text;
}
function memoryLine(def) {
  const m = def.npc && state.memory[def.npc];
  if (!m || !m.last) return '';
  const f = favorWord(m.favor);
  return `${f.ico} ${NPCS[def.npc].name} ist ${f.w} · erinnert sich: „${m.last}"`;
}

/** Wendet Gunst-Änderungen an und merkt sich die letzte Entscheidung je Figur. */
function applyMood(def, side) {
  const changes = typeof side.mood === 'object' ? { ...side.mood } : {};
  if (typeof side.mood === 'number' && def.npc) changes[def.npc] = side.mood;
  if (def.npc && !(def.npc in changes)) changes[def.npc] = 0;
  const remembered = [];
  for (const [npc, d] of Object.entries(changes)) {
    if (!NPCS[npc]) continue;
    const m = state.memory[npc] || (state.memory[npc] = { favor: 0, last: '', day: 0 });
    m.favor = clamp(m.favor + d, -CONFIG.favorCap, CONFIG.favorCap);
    if (npc === def.npc) { m.last = side.label; m.day = state.day; }
    if (d) remembered.push(`${NPCS[npc].emoji} ${NPCS[npc].name} ${d > 0 ? 'wird das nicht vergessen' : 'wird sich das merken'}.`);
  }
  return remembered;
}

function makeStoryCard(def) {
  state.lastStoryId = def.id;
  const mem = memoryLine(def);
  return {
    kind: 'story',
    save: { kind: 'story', id: def.id },
    emoji: def.emoji,
    title: def.who,
    text: storyText(def),
    caption: mem || `Tag ${state.day} deiner Herrschaft`,
    labels: {
      left: def.left.label + (meetsReq(def.left.req) ? '' : ' 🔒'),
      right: def.right.label + (meetsReq(def.right.req) ? '' : ' 🔒'),
      up: '', down: '',
    },
    preview: {
      left: Object.keys(def.left.fx || {}).filter(k => RES_KEYS.includes(k)),
      right: def.right.fx ? Object.keys(def.right.fx).filter(k => RES_KEYS.includes(k)) : [],
    },
    canSwipe(dir) {
      const side = dir === 'left' ? def.left : def.right;
      if (side && side.req && !meetsReq(side.req)) return side.lock || 'Dafür fehlt dir die Vorgeschichte.';
      if (dir === 'right' && def.canRight) return def.canRight(state);
      if (dir === 'left' && def.canLeft) return def.canLeft(state);
      return true;
    },
    onResolve(dir) {
      const side = dir === 'left' ? def.left : def.right;
      state.day++;
      state.chronicle.push({ day: state.day - 1, text: `${def.who}: <b>${side.label}</b>` });
      if (def.once) state.seen[def.id] = true;
      questExpiry();
      if (side.quest) acceptQuest(side.quest);
      if (!def.chainOnly) state.cooldown[def.id] = state.day + (def.cd ?? CONFIG.storyCooldown);
      if (side.set) side.set.forEach(f => { state.flags[f] = true; });
      if (side.unset) side.unset.forEach(f => { delete state.flags[f]; });
      const remembered = applyMood(def, side);
      if (remembered.length) toast(`💭 ${remembered.join(' ')}`, 2600);
      if (side.follow) side.follow.forEach(([fid, min, max]) =>
        state.pending.push({ id: fid, day: state.day + rndInt(min, max) }));
      if (side.enter) { startPrep(side.enter); return; }
      let death = applyStoryFx(side.fx || {});
      if (!death && side.end) { renderContext(); gameOver(ENDINGS[side.end], side.end); return; }
      if (!death) death = applyStoryFx(dailyDriftFx());
      renderContext();
      if (death) { gameOver(death); return; }
      dealCard(makeStoryCard(drawStoryDef()));
    },
  };
}

/** Wendet Story-Effekte an; Reichs-Ressourcen töten bei 0 UND 100. */
function applyStoryFx(fx) {
  let death = null;
  for (const [k, v] of Object.entries(fx)) {
    if (k === 'gold') { state.player.gold = Math.max(0, state.player.gold + v); continue; }
    if (!RES_KEYS.includes(k)) continue;
    const raw = state.res[k] + v;
    state.res[k] = clamp(raw, 0, 100);
    if (k === 'hp') { if (raw <= 0) death = death || DEATHS.hp_story; }
    else if (raw <= 0) death = death || DEATHS[`${k}_low`];
    else if (raw >= 100) death = death || DEATHS[`${k}_high`];
  }
  death = amuletSave(death);
  renderResources();
  renderLeft();
  return death;
}

/* ---------- Helfer: Relikte, Omen, Synergien, Texte ---------- */
const hasRelic = (id) => state.player.relics.includes(id);
const activeMods = () => state.dungeon ? state.dungeon.mods.map(modById).filter(Boolean) : [];
const modMul = (key) => activeMods().reduce((m, x) => m * (x[key] ?? 1), 1);
const modAdd = (key) => activeMods().reduce((m, x) => m + (x[key] || 0), 0);
const modAny = (key) => activeMods().some(x => x[key]);

function activeSynergy() {
  const p = state.player;
  if (!p.trinket) return null;
  return SYNERGIES.find(s => s.trinket === p.trinket.id && (p.weapon.tags || []).includes(s.tag)) || null;
}
const hasSyn = (id) => { const s = activeSynergy(); return !!s && s.id === id; };
const specialCost = () => Math.max(1, state.player.weapon.special.cost - (hasSyn('resonanz') ? 1 : 0));
const comboMaxEff = () => CONFIG.comboMax + (hasRelic('kettenbrecher') ? 2 : 0);
const comboGain = () => (state.player.trinket && state.player.trinket.id === 'sturmkern') ? 2 : 1;

/** Meldet per Toast, wenn durch einen Ausrüstungswechsel eine Synergie entsteht. */
function announceSynergy(before) {
  const now = activeSynergy();
  if (now && (!before || before.id !== now.id)) {
    Sound.play('special');
    toast(`🔗 Synergie: ${now.name} — ${now.desc}`, 3200);
  }
}

const article = (def, cap = false) => {
  const a = def.g === 'f' ? 'eine' : 'ein';
  return cap ? a[0].toUpperCase() + a.slice(1) : a;
};
const affixAdj = (affix, def) => affix.name + (def.g === 'f' ? 'e' : 'er');
const fillText = (t, vars) => t.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));

/** Alle Texte eines Raumtyps: allgemeine + die des aktuellen Dungeons. */
function roomTexts(type) {
  const d = state.dungeon;
  const own = d && ROOM_TEXTS[d.def.id] ? (ROOM_TEXTS[d.def.id][type] || []) : [];
  return [...(ROOM_TEXTS.any[type] || []), ...own];
}
/** Wählt einen Text (oder stellt den gespeicherten Index wieder her). */
function pickRoomText(type, idx) {
  const list = roomTexts(type);
  const i = Number.isInteger(idx) && idx < list.length ? idx : Math.floor(Math.random() * list.length);
  return { idx: i, entry: list[i] };
}

/** Ebene, auf der der nächste Boss wartet (Abgrund: alle n Ebenen). */
function bossLevel(d, from = d.level + 1) {
  if (!d.def.endless) return d.def.levels;
  const e = CONFIG.abyssBossEvery;
  return Math.max(e, Math.ceil(from / e) * e);
}
const levelLabel = (d, lvl = d.level) => d.def.endless ? `Tiefe ${lvl}` : `Ebene ${lvl}/${d.def.levels}`;
const noReturn = (d) => bossLevel(d) - d.level <= 1;

function abyssBossId(d) {
  const tier = bossLevel(d, Math.max(1, d.level)) / CONFIG.abyssBossEvery;
  return d.def.bosses[(tier - 1) % d.def.bosses.length];
}
const currentBoss = (d) => BOSSES[d.def.endless ? abyssBossId(d) : d.def.boss];

/** Abgrund-Rekord: läuft über Tode hinweg weiter (eigener localStorage-Schlüssel). */
const ABYSS_KEY = 'kk-abyss-best';
function abyssBest() { try { return Number(localStorage.getItem(ABYSS_KEY)) || 0; } catch (e) { return 0; } }
function recordAbyss(depth) {
  state.stats.abyssDepth = Math.max(state.stats.abyssDepth || 0, depth);
  if (depth > abyssBest()) {
    try { localStorage.setItem(ABYSS_KEY, String(depth)); } catch (e) {}
  }
}

/** Gegner-Skalierung aus Omen und Abgrund-Tiefe. */
function combatScale(enemyDef, boss) {
  let hp = modMul('enemyHpMul');
  let dmg = modMul('enemyDmgMul');
  const d = state.dungeon;
  if (d && d.def.endless) {
    if (boss) {
      const tier = bossLevel(d, Math.max(1, d.level)) / CONFIG.abyssBossEvery;
      hp *= (CONFIG.abyssBossHp + CONFIG.abyssBossHpStep * (tier - 1)) / enemyDef.hp;
      dmg *= (CONFIG.abyssBossDmg[enemyDef.id] || 1) * (1 + CONFIG.abyssBossDmgStep * (tier - 1));
    } else {
      hp *= CONFIG.abyssHpBase + CONFIG.abyssHpStep * d.level;
      dmg *= CONFIG.abyssDmgBase + CONFIG.abyssDmgStep * d.level;
    }
  }
  return { hp, dmg };
}

/** Phönixfeder: fängt tödlichen Schaden einmal pro Expedition ab. Gibt false zurück, wenn der Held stirbt. */
function survives() {
  if (state.res.hp > 0) return true;
  const d = state.dungeon;
  if (d && hasRelic('phoenixfeder') && !d.phoenixUsed) {
    d.phoenixUsed = true;
    state.res.hp = CONFIG.phoenixHp;
    if (state.combat) {
      ['poison', 'burn'].forEach(id => removeStatus(state.combat.pStatuses, id));
      log(`🔥 <span class="heal">Die Phönixfeder verglüht — du erhebst dich mit ${CONFIG.phoenixHp} ❤️!</span>`);
    }
    Sound.play('heal');
    floatNum($('res-hp'), `+${CONFIG.phoenixHp}`, 'heal');
    toast('🔥 Die Phönixfeder verglüht — du erhebst dich erneut!', 3000);
    renderResources(); renderLeft();
    return true;
  }
  return false;
}

/* ============================================================
   DUNGEON-SYSTEM
   ============================================================ */
function enterDungeon(id) {
  const def = dungeonById(id);
  state.dungeon = {
    def, level: 0, torches: CONFIG.torchStart + relicMods().torches + (hasRelic('laterne') ? 3 : 0), steps: 0,
    run: { dmg: 0, block: 0, crit: 0 },
    spoils: 0, goldStart: state.stats.goldEarned, lastRitesUsed: false,
    mods: [], seenEvents: [], phoenixUsed: false, bossesSlain: 0,
  };
  applyPrep(state.dungeon);
  state.mode = 'DUNGEON';
  state.chronicle.push({ day: state.day, text: `Expedition in ${def.name} begonnen.` });
  Sound.play('portal');
  renderContext();
  renderLeft();
  toast(def.endless ? `${def.emoji} ${def.name} — Rekord: Tiefe ${abyssBest()}` : `${def.emoji} ${def.name} — Ebenen: ${def.levels}`);
  offerOmen(def.intro);
}

/* ---------- Omen (Run-Modifikatoren) ---------- */
function rollOmenPair() {
  const own = new Set(state.dungeon.mods);
  const pool = MODS.filter(m => !own.has(m.id));
  if (pool.length < 2) return null;
  const a = pick(pool);
  const b = pick(pool.filter(m => m !== a));
  return [a.id, b.id];
}
function offerOmen(introText = null) {
  const pair = rollOmenPair();
  if (!pair) { dungeonContinue(introText); return; }
  state.mode = 'REWARD';
  renderContext();
  dealCard(makeOmenCard(pair, introText));
}
function makeOmenCard(pair, introText = null) {
  const d = state.dungeon;
  const [a, b] = pair.map(modById);
  return {
    kind: 'omen', emoji: '🔮',
    save: { kind: 'omen', pair, introText },
    title: 'Omen der Tiefe',
    text: `Zwei Zeichen glimmen an der Wand. Eines davon wird diese Expedition prägen. ◀ ${a.emoji} ${a.name}: ${a.desc} · ${b.emoji} ${b.name}: ${b.desc} ▶`,
    caption: `${d.def.name} — Omen ${d.mods.length + 1}`,
    doors: { left: { ico: a.emoji, label: a.name }, right: { ico: b.emoji, label: b.name } },
    labels: { left: `${a.emoji} ${a.name}`, right: `${b.emoji} ${b.name}`, up: '', down: '' },
    onResolve(dir) {
      addMod(dir === 'left' ? a.id : b.id);
      dungeonContinue(introText);
    },
  };
}
function addMod(id) {
  const d = state.dungeon;
  const m = modById(id);
  if (!m || d.mods.includes(id)) return;
  d.mods.push(id);
  if (m.torchDelta) d.torches = Math.max(1, d.torches + m.torchDelta);
  toast(`${m.emoji} Omen: ${m.name} — ${m.desc}`, 2800);
  renderDungeonPanel();
}
/** Zufälliges neues Omen (für Ereignisse) — bevorzugt Flüche. */
function randomNewMod() {
  const own = new Set(state.dungeon.mods);
  const curses = MODS.filter(m => m.curse && !own.has(m.id));
  const any = MODS.filter(m => !own.has(m.id));
  const pool = curses.length ? curses : any;
  return pool.length ? pick(pool).id : null;
}

/* ---------- Reliktwahl aus drei ---------- */
function rollRelicOptions() {
  const pool = RELICS.filter(r => !hasRelic(r.id)).map(r => r.id);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, 3);
}
/** Zeigt eine offene Reliktwahl, falls eine aussteht. then: 'continue' | 'victory' | 'abyss'. */
function offerPendingRelic(then) {
  if (!state.relicPending) return false;
  const opts = rollRelicOptions();
  if (!opts.length) {
    // Alle Relikte gesammelt — Trostgold
    state.player.gold += 40 * state.relicPending;
    toast(`👑 Alle Relikte gehören dir. +${40 * state.relicPending} 🪙`);
    state.relicPending = 0;
    renderLeft();
    return false;
  }
  state.mode = 'REWARD';
  renderContext();
  dealCard(makeRelicCard(opts, then));
  return true;
}
function makeRelicCard(opts, then) {
  const rs = opts.map(relicById);
  const map = rs.length >= 3 ? { left: 0, up: 1, right: 2 } : rs.length === 2 ? { left: 0, right: 1 } : { left: 0, right: 0 };
  const line = (r) => `${r.emoji} ${r.name}: ${r.desc}`;
  const text = rs.length >= 3
    ? `◀ ${line(rs[0])} · ▲ ${line(rs[1])} · ${line(rs[2])} ▶`
    : rs.map(line).join(' · ');
  const door = (r) => ({ ico: r.emoji, label: r.name });
  return {
    kind: 'relic', emoji: '🏺',
    save: { kind: 'relic', opts, then },
    title: 'Reliktwahl',
    text: `Drei Relikte schimmern im Staub. Nur eines lässt sich lösen, die anderen zerfallen zu Asche. ${text}`,
    caption: `Relikte bleiben bis zum Tod · ${state.player.relics.length} gesammelt`,
    doors: { left: door(rs[map.left]), right: door(rs[map.right]), up: map.up !== undefined ? door(rs[map.up]) : null },
    dirs: map.up !== undefined ? ['left', 'right', 'up'] : ['left', 'right'],
    labels: { left: line(rs[map.left]).split(':')[0], right: line(rs[map.right]).split(':')[0], up: map.up !== undefined ? line(rs[map.up]).split(':')[0] : '', down: '' },
    onResolve(dir) {
      const r = rs[map[dir]];
      state.player.relics.push(r.id);
      state.relicPending = Math.max(0, state.relicPending - 1);
      Sound.play('victory');
      toast(`🏺 Relikt erhalten: ${r.emoji} ${r.name}`, 2600);
      state.chronicle.push({ day: state.day, text: `Relikt gefunden: ${r.emoji} ${r.name}` });
      state.mode = 'DUNGEON';
      renderLeft();
      afterFromTag(then)();
    },
  };
}

/** Verbraucht eine Fackel (Ewige Fackel: jeder 2. Wechsel frei). Bei 0: Dunkelheits-Schaden. */
function consumeTorch() {
  const d = state.dungeon;
  d.steps++;
  if (d.def.endless) recordAbyss(d.level);
  const free = state.player.trinket && state.player.trinket.id === 'ewigefackel' && d.steps % 2 === 0;
  if (d.torches > 0) {
    if (!free) d.torches--;
  } else {
    state.res.hp = clamp(state.res.hp - CONFIG.darkDmg, 0, 100);
    floatNum($('res-hp'), `−${CONFIG.darkDmg}`, 'dmg');
    shake();
    toast(`🌑 Die Dunkelheit nagt an dir (−${CONFIG.darkDmg} ❤️)`);
    if (!survives() && !tryLastRites()) { gameOver(DEATHS.darkness); return false; }
  }
  renderDungeonPanel();
  renderResources();
  return true;
}

/** Setzt die Expedition nach jedem abgeschlossenen Raum fort. */
function dungeonContinue(introText = null) {
  const d = state.dungeon;
  if (!d) return;
  state.mode = 'DUNGEON';
  questEvent('depth', { level: d.level });
  questEvent('gold', { amount: runGold() });
  renderContext();
  if (offerPendingRelic('continue')) return;
  const next = d.level + 1;
  const bossAt = bossLevel(d);
  if (next >= bossAt) {
    d.level = bossAt;
    if (!consumeTorch()) return;
    dealCard(makeBossCard());
  } else if (next === bossAt - 1) {
    d.level = next;
    if (!consumeTorch()) return;
    dealCard(makeAntechamberCard());
  } else {
    dealCard(makeCrossroadCard(next, introText));
  }
}

function rollDoor() {
  const w = { ...ROOM_WEIGHTS };
  activeMods().forEach(m => { if (m.roomMul) for (const [k, v] of Object.entries(m.roomMul)) w[k] = (w[k] || 0) * v; });
  return { type: pickWeighted(w), hidden: Math.random() < 0.35 };
}

function makeCrossroadCard(targetLevel, introText = null, saved = {}) {
  const d = state.dungeon;
  let left = saved.left || rollDoor();
  let right = saved.right || rollDoor();
  if (!saved.left && !saved.right && left.type === right.type) right = rollDoor();
  const t = pickRoomText('crossroad', saved.textIdx);
  const doorInfo = (door) => door.hidden
    ? { ico: '❓', label: 'Unbekannt' }
    : { ico: ROOM_META[door.type].ico, label: ROOM_META[door.type].label };
  return {
    kind: 'crossroad',
    emoji: '⛩️',
    save: { kind: 'crossroad', targetLevel, left, right, introText, textIdx: t.idx },
    title: `Weggabelung`,
    text: introText || t.entry,
    caption: `${d.def.name} — vor ${d.def.endless ? 'Tiefe' : 'Ebene'} ${targetLevel}`,
    doors: { left: doorInfo(left), right: doorInfo(right) },
    labels: {
      left: `Linke Tür: ${doorInfo(left).label}`,
      right: `Rechte Tür: ${doorInfo(right).label}`,
      up: '', down: '',
    },
    onResolve(dir) {
      const door = dir === 'left' ? left : right;
      d.level = targetLevel;
      Sound.play('door');
      if (!consumeTorch()) return;
      dealCard(makeRoomCard(door.type));
    },
  };
}

function makeEnemyInstance(defOrId, { affix = null } = {}) {
  const def = typeof defOrId === 'string' ? (ENEMIES[defOrId] || BOSSES[defOrId]) : defOrId;
  let maxHp = def.hp;
  if (affix && affix.hpMul) maxHp = Math.round(maxHp * affix.hpMul);
  return {
    def, hp: maxHp, maxHp, block: 0, charged: false, statuses: [],
    pi: 0, phase2: false, heat: 0, healCd: 0, quirkUsed: false,
  };
}

function healHp(n) {
  const before = state.res.hp;
  state.res.hp = clamp(state.res.hp + n, 0, 100);
  const diff = Math.round(state.res.hp - before);
  if (diff) floatNum($('res-hp'), `${diff > 0 ? '+' : ''}${diff}`, diff > 0 ? 'heal' : 'dmg');
  return diff;
}

/** Prüft die Kosten einer Ereignis-Option (Gold/Fackeln/❤️). */
function eventCostCheck(side) {
  const fx = side.fx || {};
  const need = { ...(side.need || {}) };
  if (fx.gold < 0) need.gold = Math.max(need.gold || 0, -fx.gold);
  if (fx.torch < 0) need.torch = Math.max(need.torch || 0, -fx.torch);
  if (fx.hp < 0) need.hp = Math.max(need.hp || 0, -fx.hp);
  if (need.gold && state.player.gold < need.gold) return `Zu wenig Gold (${need.gold} 🪙 nötig).`;
  if (need.torch && state.dungeon.torches < need.torch) return `Zu wenig Licht (${need.torch} 🔥 nötig).`;
  if (need.hp && state.res.hp <= need.hp) return 'Zu geschwächt dafür.';
  return true;
}

/** Wendet Ereignis-Effekte an und führt die Expedition fort (ggf. über Kampf oder Beute). */
function applyDungeonFx(fx, msg = null) {
  const d = state.dungeon;
  if (fx.gamble) {
    const g = fx.gamble;
    const win = Math.random() < g.p;
    if (win) Sound.play('coin'); else shake();
    applyDungeonFx(win ? g.win : g.lose, win ? g.winMsg : g.loseMsg);
    return;
  }
  const notes = [];
  if (fx.hp) { healHp(fx.hp); if (fx.hp < 0) playerHitFx(); }
  if (fx.gold) {
    state.player.gold = Math.max(0, state.player.gold + fx.gold);
    if (fx.gold > 0) { state.stats.goldEarned += fx.gold; Sound.play('coin'); }
  }
  if (fx.torch) d.torches = Math.max(0, d.torches + fx.torch);
  if (fx.dmg) { d.run.dmg += fx.dmg; notes.push(`+${fx.dmg} Schaden (Run)`); }
  if (fx.block) { d.run.block += fx.block; notes.push(`+${fx.block} Block (Run)`); }
  if (fx.crit) { d.run.crit += fx.crit; notes.push(`+${Math.round(fx.crit * 100)} % Crit (Run)`); }
  for (let i = 0; i < (fx.potion || 0); i++) {
    if (state.player.potions.includes(null)) { const pt = pick(POTIONS); takePotion(pt); notes.push(`${pt.emoji} ${pt.name}`); }
    else { state.player.gold += CONFIG.potionValue; notes.push(`Beutel voll: +${CONFIG.potionValue} 🪙`); }
  }
  if (fx.mod) { const id = fx.mod === 'random' ? randomNewMod() : fx.mod; if (id) addMod(id); }
  if (fx.relic) state.relicPending++;
  if (fx.skip) {
    const before = d.level;
    d.level = Math.max(d.level, Math.min(bossLevel(d) - 2, d.level + fx.skip));
    if (d.level > before) notes.push(`Abkürzung: ${d.level - before} ${d.level - before > 1 ? 'Ebenen' : 'Ebene'} übersprungen`);
    if (d.def.endless) recordAbyss(d.level);
  }
  if (msg || notes.length) toast([msg, ...notes].filter(Boolean).join(' · '), 2800);
  renderResources(); renderLeft(); renderDungeonPanel();
  if (!survives() && !tryLastRites()) { gameOver(DEATHS.hp_story); return; }
  if (fx.fight) {
    const enemyDef = fx.fight === 'random' ? ENEMIES[pick(d.def.enemies)] : ENEMIES[fx.fight];
    const affix = fx.elite ? pick(AFFIXES) : null;
    startCombat(makeEnemyInstance(enemyDef, { affix }), { elite: !!fx.elite, affix, after: dungeonContinue });
    return;
  }
  if (fx.loot) { startReward([rollGearLoot(fx.loot)], dungeonContinue); return; }
  dungeonContinue();
}

function makeRoomCard(type, saved = {}) {
  const d = state.dungeon;
  const caption = `${d.def.name} — ${levelLabel(d)}`;

  switch (type) {
    case 'fight': case 'elite': {
      const elite = type === 'elite';
      const affix = elite ? (saved.affix ? AFFIXES.find(a => a.id === saved.affix) : pick(AFFIXES)) : null;
      const enemyDef = ENEMIES[saved.enemyId] || ENEMIES[pick(d.def.enemies)];
      const cost = Math.max(1, (elite ? CONFIG.sneakCostElite : CONFIG.sneakCost) - (hasRelic('schattenumhang') ? 1 : 0));
      const t = pickRoomText(type, saved.textIdx);
      const vars = { Ein: article(enemyDef, true), ein: article(enemyDef), e: enemyDef.name, a: affix ? affix.name : '', ad: affix ? affix.desc : '' };
      return {
        kind: 'room', emoji: enemyDef.emoji,
        save: { kind: 'room', roomType: type, enemyId: enemyDef.id, affix: affix ? affix.id : null, textIdx: t.idx },
        title: elite ? `${affixAdj(affix, enemyDef)} ${enemyDef.name}` : enemyDef.name,
        text: fillText(t.entry, vars),
        caption,
        labels: { left: `Vorbeischleichen (−${cost} 🔥)`, right: 'Angreifen!', up: '', down: '' },
        onResolve(dir) {
          if (dir === 'left' && d.torches >= cost) {
            d.torches -= cost;
            renderDungeonPanel();
            toast(`🤫 Vorbeigeschlichen (−${cost} 🔥)`);
            dungeonContinue();
          } else {
            if (dir === 'left') toast('🌑 Zu dunkel zum Schleichen — es hat dich gewittert!');
            startCombat(makeEnemyInstance(enemyDef, { affix }), { elite, affix, after: dungeonContinue });
          }
        },
      };
    }
    case 'treasure': {
      const t = pickRoomText('treasure', saved.textIdx);
      return {
        kind: 'room', save: { kind: 'room', roomType: 'treasure', textIdx: t.idx }, emoji: '🧰', title: t.entry.title,
        text: t.entry.text,
        caption,
        labels: { left: 'Stehen lassen', right: 'Öffnen', up: '', down: '' },
        onResolve(dir) {
          if (dir === 'left') { toast('Du lässt die Truhe unberührt.'); dungeonContinue(); return; }
          const mimic = (CONFIG.mimicChance + modAdd('mimicAdd')) * (hasRelic('gluecksmuenze') ? 0.5 : 1);
          if (Math.random() < mimic) {
            toast('😱 Die Truhe hat Zähne — eine MIMIK!');
            startCombat(makeEnemyInstance(ENEMIES.mimic), { elite: true, after: dungeonContinue });
          } else {
            const gold = Math.round(rndInt(12, 28) * modMul('chestGoldMul')) + (hasRelic('gluecksmuenze') ? 10 : 0);
            state.player.gold += gold;
            state.stats.goldEarned += gold;
            floatNum(el.swipeCard, `+${gold} 🪙`, 'heal');
            renderLeft();
            startReward([rollGearLoot(modAny('chestElite') ? 'elite' : 'chest')], dungeonContinue, `Darin: ${gold} Gold — und etwas Glänzendes.`);
          }
        },
      };
    }
    case 'altar': {
      const t = pickRoomText('altar', saved.textIdx);
      const hpCost = CONFIG.altarHpCost + modAdd('altarCostAdd');
      return {
        kind: 'room', save: { kind: 'room', roomType: 'altar', textIdx: t.idx }, emoji: '🕯️', title: t.entry.title,
        text: t.entry.text,
        caption,
        labels: { left: `Beten (+${CONFIG.altarTorches} 🔥)`, right: `${hpCost} ❤️ opfern (Segen)`, up: '', down: '' },
        canSwipe(dir) {
          if (dir === 'right' && state.res.hp <= hpCost) return 'Zu geschwächt für ein Blutopfer.';
          return true;
        },
        onResolve(dir) {
          if (dir === 'left') {
            d.torches += CONFIG.altarTorches;
            toast(`🙏 Dein Gebet wird erhört: +${CONFIG.altarTorches} 🔥`);
          } else {
            state.res.hp = clamp(state.res.hp - hpCost, 0, 100);
            floatNum($('res-hp'), `−${hpCost}`, 'dmg');
            const buff = pick(['dmg', 'block', 'crit']);
            if (buff === 'dmg') { d.run.dmg += 3; toast('🩸 Segen des Zorns: +3 Schaden für diesen Run'); }
            if (buff === 'block') { d.run.block += 3; toast('🩸 Segen des Steins: +3 Block für diesen Run'); }
            if (buff === 'crit') { d.run.crit += 0.10; toast('🩸 Segen des Auges: +10 % Crit für diesen Run'); }
          }
          renderDungeonPanel(); renderResources(); renderLeft();
          dungeonContinue();
        },
      };
    }
    case 'merchant': {
      d.offers = makeMerchantOffers();
      d.merchantText = pickRoomText('merchant').idx;
      return makeMerchantCard(0);
    }
    case 'campfire': {
      const t = pickRoomText('campfire', saved.textIdx);
      const heal = Math.round(CONFIG.campfireHeal * modMul('campfireMul')) + (hasRelic('kraeuterbeutel') ? 15 : 0);
      return {
        kind: 'room', save: { kind: 'room', roomType: 'campfire', textIdx: t.idx }, emoji: '⛺', title: t.entry.title,
        text: t.entry.text,
        caption,
        labels: { left: `Rasten (+${heal} ❤️)`, right: `Waffe schärfen (+${CONFIG.sharpenBonus} Schaden)`, up: '', down: '' },
        onResolve(dir) {
          if (dir === 'left') {
            healHp(heal);
            toast('⛺ Du rastest am Feuer.');
          } else {
            d.run.dmg += CONFIG.sharpenBonus;
            toast(`🔪 Klinge geschärft: +${CONFIG.sharpenBonus} Schaden für diesen Run`);
          }
          renderResources(); renderLeft(); renderDungeonPanel();
          dungeonContinue();
        },
      };
    }
    case 'trap': {
      const t = pickRoomText('trap', saved.textIdx);
      return {
        kind: 'room', save: { kind: 'room', roomType: 'trap', textIdx: t.idx }, emoji: '🕸️', title: t.entry.title,
        text: t.entry.text,
        caption,
        labels: { left: 'Vorsichtig umgehen (−1 🔥)', right: 'Riskant hinüber', up: '', down: '' },
        onResolve(dir) {
          if (dir === 'left') {
            if (!consumeTorch()) return;
            toast('🐾 Sicher umgangen — eine Fackel weniger.');
            dungeonContinue();
          } else if (Math.random() < CONFIG.trapFailChance) {
            state.res.hp = clamp(state.res.hp - CONFIG.trapDmg, 0, 100);
            floatNum($('res-hp'), `−${CONFIG.trapDmg}`, 'dmg');
            shake(true); playerHitFx();
            toast(`🩸 Erwischt! −${CONFIG.trapDmg} ❤️`);
            renderResources();
            if (!survives() && !tryLastRites()) { gameOver(DEATHS.hp_story); return; }
            dungeonContinue();
          } else {
            toast('🤸 Sauber durchgekommen!');
            dungeonContinue();
          }
        },
      };
    }
    case 'event': {
      const evs = d.def.events;
      let idx = saved.eventIdx;
      if (!Number.isInteger(idx) || !evs[idx]) {
        // Kein Ereignis doppelt pro Expedition, solange noch ungesehene übrig sind
        const unseen = evs.map((_, i) => i).filter(i => !d.seenEvents.includes(i));
        idx = pick(unseen.length ? unseen : evs.map((_, i) => i));
        d.seenEvents.push(idx);
      }
      const ev = evs[idx];
      return {
        kind: 'room', save: { kind: 'room', roomType: 'event', eventIdx: idx }, emoji: ev.emoji, title: ev.title, text: ev.text, caption,
        labels: { left: ev.left.label, right: ev.right.label, up: '', down: '' },
        canSwipe(dir) { return eventCostCheck(dir === 'left' ? ev.left : ev.right); },
        onResolve(dir) { applyDungeonFx((dir === 'left' ? ev.left : ev.right).fx || {}); },
      };
    }
  }
}

function makeMerchantOffers() {
  const offers = [];
  const disc = modMul('merchantMul');
  for (let i = 0; i < 3; i++) {
    const roll = pickWeighted({ potion: 40, gear: 40, torch: 20 });
    if (roll === 'potion') {
      const p = pick(POTIONS);
      offers.push({ type: 'potion', item: p, price: Math.round(CONFIG.potionValue * CONFIG.merchantMul * disc) });
    } else if (roll === 'torch') {
      offers.push({ type: 'torch', n: 4, price: Math.round(CONFIG.torchValue * 2 * disc) });
    } else {
      const g = rollGearLoot('merchant');
      offers.push({ type: 'gear', item: g, price: Math.round(CONFIG.rarityValue[g.def.rarity] * CONFIG.merchantMul * disc) });
    }
  }
  return offers;
}

function makeMerchantCard(idx) {
  const d = state.dungeon;
  const o = d.offers[idx];
  const name = o.type === 'torch' ? `Fackelbündel (+${o.n} 🔥)` : (o.type === 'gear' ? o.item.def.name : o.item.name);
  const detail = o.type === 'gear' ? gearDetail(o.item) : (o.type === 'potion' ? o.item.desc : 'Licht für die Tiefe');
  const intro = pickRoomText('merchant', d.merchantText).entry;
  return {
    kind: 'room', save: { kind: 'merchant', idx }, emoji: '🧙', title: `Angebot ${idx + 1}/3: ${name}`,
    text: `${intro} „${name} — ${detail}. Für dich: ${o.price} Gold."`,
    caption: `${d.def.name} — ${levelLabel(d)} · 🪙 ${state.player.gold} Gold`,
    labels: { left: 'Weitergehen', right: `Kaufen (−${o.price} 🪙)`, up: '', down: '' },
    canSwipe(dir) {
      if (dir !== 'right') return true;
      if (state.player.gold < o.price) return 'Zu wenig Gold.';
      if (o.type === 'potion' && !state.player.potions.includes(null)) return 'Beutel voll.';
      if (o.type === 'gear' && state.player.inventory.length >= CONFIG.inventorySize) return 'Inventar voll.';
      return true;
    },
    onResolve(dir) {
      if (dir === 'right') {
        state.player.gold -= o.price;
        Sound.play('coin');
        if (o.type === 'torch') { d.torches += o.n; toast(`🔥 +${o.n} Fackeln`); }
        else if (o.type === 'potion') { takePotion(o.item); toast(`🧪 ${o.item.name} eingesteckt`); }
        else { takeToInventory(o.item); toast(`🎒 ${o.item.def.name} im Inventar`); }
        renderLeft(); renderDungeonPanel();
      }
      if (idx < 2) dealCard(makeMerchantCard(idx + 1));
      else { toast('🧙 „Gute Geschäfte, Regent."'); dungeonContinue(); }
    },
  };
}

function makeAntechamberCard() {
  const d = state.dungeon;
  const boss = currentBoss(d);
  const heal = CONFIG.antechamberHeal + (hasRelic('kraeuterbeutel') ? 15 : 0);
  return {
    kind: 'room', save: { kind: 'antechamber' }, emoji: '🚪', title: 'Die Vorkammer',
    text: d.def.endless
      ? `Aus der Tiefe dringt ein vertrautes Grollen: ${boss.name} — oder das, was der Abgrund aus ihm gemacht hat. Dahinter gibt es kein Zurück.`
      : `Hinter dem Tor wummert etwas Gewaltiges: ${boss.name} wartet. Dies ist der letzte Ort zum Atemholen — dahinter gibt es kein Zurück.`,
    caption: `${d.def.name} — ${levelLabel(d)} · Point of no Return`,
    labels: { left: `Rasten (+${heal} ❤️)`, right: 'Klinge wetzen (+2 Schaden)', up: '', down: '' },
    onResolve(dir) {
      if (dir === 'left') {
        healHp(heal);
        toast('😮‍💨 Ein letzter ruhiger Atemzug.');
      } else {
        d.run.dmg += 2;
        toast('⚔️ +2 Schaden für diesen Run');
      }
      renderResources(); renderLeft(); renderDungeonPanel();
      dungeonContinue();
    },
  };
}

function makeBossCard() {
  const d = state.dungeon;
  const boss = currentBoss(d);
  return {
    kind: 'room', save: { kind: 'boss' }, emoji: boss.emoji, title: boss.name,
    text: d.def.endless
      ? `${boss.name} erhebt sich aus dem Nichts, größer als je zuvor, die Augen leer und schwarz. Der Abgrund hat ihn zurückgeholt — für dich.`
      : `Das Tor birst. ${boss.name} erhebt sich vor dir — Herr über ${d.def.name}. Es gibt nur einen Weg zurück ans Tageslicht: durch ihn hindurch.`,
    caption: `${d.def.name} — ${levelLabel(d)} · BOSS`,
    labels: { left: 'Angriff!', right: 'Angriff!', up: '', down: '' },
    onResolve() {
      startCombat(makeEnemyInstance(boss), { boss: true, after: d.def.endless ? abyssBossVictory : dungeonVictory });
    },
  };
}

function retreat() {
  const d = state.dungeon;
  if (!d || state.mode !== 'DUNGEON' || inputLocked) return;
  if (noReturn(d)) return;
  state.chronicle.push({ day: state.day, text: d.def.endless ? `Aus dem Abgrund zurückgekehrt (Tiefe ${d.level}).` : `Rückzug zur Burg — ${d.def.name} wartet weiter.` });
  state.dungeon = null;
  state.combat = null;
  state.mode = 'STORY';
  renderContext(); renderLeft();
  toast('🏳️ Du kehrst zur Burg zurück. Die Beute bleibt dein.');
  finishExpedition(d);
}

/** Rückkehr nach einem Boss: Triumph-Bonus fürs Reich, bewusst bei 90 gekappt. */
function returnTriumphant(d, chronText, toastText) {
  state.chronicle.push({ day: state.day, text: chronText });
  for (const k of ['army', 'faith', 'treasury']) {
    if (state.res[k] < CONFIG.bossReturnCap) {
      state.res[k] = Math.min(CONFIG.bossReturnCap, state.res[k] + CONFIG.bossReturnRes);
    }
  }
  state.res.hp = clamp(state.res.hp + CONFIG.bossReturnHeal, 0, 100);
  state.dungeon = null;
  state.mode = 'STORY';
  renderContext(); renderLeft();
  toast(toastText, 3200);
  finishExpedition(d);
}

/* ============================================================
   REICH ↔ DUNGEON — Kriegsrat, Begleiter, Segen, Heimkehr, Hofaufträge
   Vor jeder Expedition rüstet das Reich dich aus (Armee → Begleiter,
   Orden → Segen, Schatz → Ausrüstung). Siege bringen Kriegsbeute, die bei
   der Heimkehr ins Reich fließt. Hofaufträge geben Dungeon-Ziele, deren
   Belohnungen Flags setzen, die wiederum bessere Begleiter/Segen freischalten.
   ============================================================ */
const RES_LABEL = { army: '🛡️ Armee', faith: '🙏 Orden', treasury: '💰 Schatz', hp: '❤️ Leben' };
const PREP_STEPS = ['army', 'faith', 'treasury'];

/** Bester verfügbarer Begleiter laut Story-Flags. */
function availableCompanion() {
  const f = state.flags;
  if (f.aldric_loyal) return COMPANIONS.aldric;
  if (f.kessra_veteranen) return COMPANIONS.veteranen;
  if (f.vex_golem || f.golems_gebaut) return COMPANIONS.golem;
  if (f.aldric_weg) return COMPANIONS.sella;
  return COMPANIONS.soeldner;
}
/** Kampfeinsätze eines Begleiters; null = ganzer Run. */
function companionFights(def) {
  if (def.id === 'golem' && state.flags.vex_golem) return null;
  return def.fights || null;
}
function companionGuard() {
  const d = state.dungeon;
  return d && d.companion ? COMPANIONS[d.companion.id].guard : 0;
}

function makeBlessing() {
  const f = state.flags;
  const b = f.kathedrale_gebaut
    ? { name: 'Neonglas-Segen', regen: 4, focus: 1 }
    : { name: 'Segen des Ordens', regen: 3, focus: 0 };
  if (f.lyra_segen) { b.lastRites = true; b.name += ' · Letzte Gnade'; }
  return b;
}
function blessingDesc(b) {
  return `🌿 ${b.regen} Regeneration für ${CONFIG.blessTurns} Runden zu Beginn jedes Kampfes`
    + (b.focus ? `, +${b.focus} ⚡ Fokus` : '')
    + (b.lastRites ? ', einmal pro Run Rettung vor dem Tod' : '');
}
const prepCost = (key) => key === 'treasury' && state.flags.voss_krumm ? CONFIG.prepCostVoss : CONFIG.prepCost[key];

/** Portal angenommen: drei Kriegsrats-Karten, danach geht es hinab. */
function startPrep(dungeonId) {
  state.prep = { dungeonId, step: 0, companion: null, blessing: null };
  dealCard(makePrepCard(0));
}

function makePrepCard(step) {
  const pr = state.prep;
  const def = dungeonById(pr.dungeonId);
  const key = PREP_STEPS[step];
  const cost = prepCost(key);
  let c;
  if (key === 'army') {
    const comp = availableCompanion();
    const fights = companionFights(comp);
    c = {
      emoji: comp.emoji, title: `Kriegsrat: ${comp.name}`,
      text: `${comp.intro} (${comp.min}–${comp.max} Schaden pro Runde${comp.guard ? `, +${comp.guard} Block` : ''}, ${fights ? `${fights} Kämpfe` : 'ganzer Run'})`,
      left: 'Allein gehen', right: `${comp.name} mitnehmen (−${cost} 🛡️)`,
      apply() { pr.companion = comp.id; toast(`${comp.emoji} ${comp.name} schließt sich dir an.`); },
    };
  } else if (key === 'faith') {
    const b = makeBlessing();
    c = {
      emoji: '👩‍🦳', title: `Kriegsrat: ${b.name}`,
      text: `Lyra hebt die Hände über dich. „Der Orden geht mit Euch hinab, wenn Ihr ihn lasst." ${blessingDesc(b)}.`,
      left: 'Ohne Segen gehen', right: `Segen empfangen (−${cost} 🙏)`,
      apply() { pr.blessing = b; toast(`🙏 ${b.name} liegt auf dir.`); },
    };
  } else {
    const better = !!state.flags.voss_kontakte;
    c = {
      emoji: '🎩', title: 'Kriegsrat: Die Rüstkammer',
      text: `Voss öffnet die Rüstkammer${state.flags.voss_krumm ? ' und zwinkert: „Die Bücher geben mehr her, als man denkt."' : '.'} „Ein Stück ${better ? 'aus meinen besonderen Quellen' : 'aus dem Bestand'} und ${CONFIG.prepGold} Gold Reisegeld. Die Schatzkammer zahlt."`,
      left: 'Mit eigenem Beutel gehen', right: `Ausrüsten lassen (−${cost} 💰)`,
      apply() {
        const item = rollGearLoot(better ? 'elite' : 'chest');
        let gold = CONFIG.prepGold;
        if (state.player.inventory.length < CONFIG.inventorySize) {
          takeToInventory(item);
          toast(`🎒 ${item.def.name} und ${gold} 🪙 aus der Rüstkammer`);
        } else {
          gold += itemValue(item);
          toast(`🎒 Inventar voll, Voss zahlt den Wert aus: +${gold} 🪙`);
        }
        state.player.gold += gold;
      },
    };
  }
  return {
    kind: 'prep', save: { kind: 'prep', step },
    emoji: c.emoji, title: c.title, text: c.text,
    caption: `Kriegsrat vor ${def.name} · ${step + 1}/3`,
    labels: { left: c.left, right: c.right, up: '', down: '' },
    preview: { left: [], right: [key] },
    canSwipe(dir) {
      if (dir === 'right' && state.res[key] - cost <= CONFIG.prepMinRemain) return `Zu wenig ${RES_LABEL[key]} für diese Ausgabe.`;
      return true;
    },
    onResolve(dir) {
      if (dir === 'right') {
        state.res[key] = clamp(state.res[key] - cost, 0, 100);
        floatNum($(`res-${key}`), `−${cost}`, 'dmg');
        Sound.play('coin');
        c.apply();
        renderResources(); renderLeft();
      }
      if (step < PREP_STEPS.length - 1) { pr.step = step + 1; dealCard(makePrepCard(step + 1)); }
      else enterDungeon(pr.dungeonId);
    },
  };
}

/** Überträgt den Kriegsrat auf die frische Expedition (aufgerufen von enterDungeon). */
function applyPrep(d) {
  const pr = state.prep;
  state.prep = null;
  d.companion = pr && pr.companion ? { id: pr.companion, fightsLeft: companionFights(COMPANIONS[pr.companion]) } : null;
  d.blessing = pr ? pr.blessing : null;
  if (state.flags.ilva_karten) d.torches += CONFIG.ilvaTorches;
}

/** Begleiter schlägt nach dem Spielerzug zu (Gegner-Block fängt ab). */
function companionAct() {
  const d = state.dungeon, c = state.combat;
  if (!d || !d.companion || !c) return false;
  const comp = COMPANIONS[d.companion.id], en = c.enemy;
  let dmg = rndInt(comp.min, comp.max);
  let absorbed = 0;
  if (en.block > 0) { absorbed = Math.min(en.block, dmg); en.block -= absorbed; dmg -= absorbed; }
  en.hp = Math.max(0, en.hp - dmg);
  if (dmg > 0) floatNum(el.enemyPortrait, `−${dmg}`, 'dmg');
  log(`${comp.emoji} ${comp.name} greift ein: <span class="dmg">${dmg}</span>${absorbed ? ` <span class="info">(${absorbed} geblockt)</span>` : ''}.`);
  return true;
}

/** Ordenssegen zu Kampfbeginn. */
function applyBlessingToCombat() {
  const d = state.dungeon, c = state.combat;
  if (!d || !d.blessing || !c) return;
  const b = d.blessing;
  addStatus(c.pStatuses, 'regen', b.regen, CONFIG.blessTurns);
  if (b.focus) gainFocus(b.focus);
}

/** Letzte Gnade: einmal pro Run statt des Todes zurück ins Leben. */
function tryLastRites() {
  const d = state.dungeon;
  if (!d || !d.blessing || !d.blessing.lastRites || d.lastRitesUsed) return false;
  d.lastRitesUsed = true;
  state.res.hp = CONFIG.lastRitesHp;
  Sound.play('heal');
  floatNum($('res-hp'), `+${CONFIG.lastRitesHp}`, 'heal');
  log('🕊️ <span class="heal">Letzte Gnade!</span> Lyras Segen reißt dich zurück ins Leben.');
  toast('🕊️ Letzte Gnade! Lyras Segen reißt dich zurück ins Leben.', 2800);
  renderResources();
  return true;
}

/** Nach jedem gewonnenen Kampf im Dungeon: Beute, Auftragsfortschritt, Söldnervertrag. */
function onCombatWon(c) {
  const d = state.dungeon;
  if (!d) return;
  d.spoils = (d.spoils || 0) + (c.boss ? CONFIG.spoils.boss : c.elite ? CONFIG.spoils.elite : CONFIG.spoils.normal);
  questEvent('kill', { enemyId: c.enemy.def.id, elite: c.elite, boss: c.boss, dungeonId: d.def.id });
  questEvent('gold', { amount: runGold() });
  const comp = d.companion;
  if (comp && comp.fightsLeft !== null) {
    comp.fightsLeft--;
    if (comp.fightsLeft <= 0) {
      const def = COMPANIONS[comp.id];
      log(`${def.emoji} ${def.name} hat genug gekämpft und zieht ab.`);
      state.chronicle.push({ day: state.day, text: `${def.name} kehrt zur Burg zurück.` });
      d.companion = null;
    }
  }
}
const runGold = () => state.dungeon ? state.stats.goldEarned - (state.dungeon.goldStart || 0) : 0;

/** Heimkehr (Sieg oder Rückzug): Aufträge abrechnen, Beute verteilen, dann weiter im Story-Deck. */
function finishExpedition(d) {
  const qs = state.quests;
  qs.filter(q => q.done).forEach(q => {
    const def = QUESTS[q.id];
    state.pending.push({ id: def.done, day: state.day });
    state.flags[`${q.id}_fertig`] = true;
    state.chronicle.push({ day: state.day, text: `Hofauftrag erfüllt: <b>${def.title}</b> (${def.giver})` });
  });
  state.quests = qs.filter(q => !q.done);
  if (d && d.spoils > 0) {
    const amount = clamp(d.spoils, CONFIG.spoilsMin, CONFIG.spoilsMax);
    const keys = ['army', 'faith', 'treasury'].sort((a, b) => state.res[a] - state.res[b]).slice(0, 2);
    dealCard(makeHomecomingCard({ amount, keys }));
  } else {
    dealCard(makeStoryCard(drawStoryDef()));
  }
}

const SPOILS_USE = {
  army: 'Waffen und Sold für die Garde',
  faith: 'Reliquien und Opfergaben für den Orden',
  treasury: 'Gold und Edelsteine in die Schatzkammer',
};
/** Kriegsbeute geht an einen der beiden niedrigsten Reichswerte (gekappt wie der Boss-Triumph). */
function makeHomecomingCard(h) {
  const [k1, k2] = h.keys;
  const gain = (k) => Math.max(0, Math.min(h.amount, CONFIG.bossReturnCap - Math.round(state.res[k])));
  return {
    kind: 'homecoming', save: { kind: 'homecoming', amount: h.amount, keys: h.keys },
    emoji: '🎒', title: 'Heimkehr mit Beute',
    text: `Die Packpferde ächzen unter der Kriegsbeute aus der Tiefe. ${SPOILS_USE[k1]} oder ${SPOILS_USE[k2]}? Der Hof wartet auf dein Wort.`,
    caption: `Kriegsbeute ${h.amount} · zurück auf der Burg`,
    labels: { left: `${RES_LABEL[k1]} +${gain(k1)}`, right: `${RES_LABEL[k2]} +${gain(k2)}`, up: '', down: '' },
    preview: { left: [k1], right: [k2] },
    onResolve(dir) {
      const k = dir === 'left' ? k1 : k2;
      const g = gain(k);
      state.res[k] = clamp(state.res[k] + g, 0, 100);
      if (g) floatNum($(`res-${k}`), `+${g}`, 'heal');
      Sound.play('coin');
      state.chronicle.push({ day: state.day, text: `Kriegsbeute an ${RES_LABEL[k]} (+${g})` });
      renderResources();
      dealCard(makeStoryCard(drawStoryDef()));
    },
  };
}

/* ---- Hofaufträge ---- */
function questOfferable(s, id) {
  const qs = s.quests || [];
  return s.day >= 3 && !s.cleared.neonhort && !s.flags[`${id}_fertig`]
    && !qs.some(q => q.id === id) && qs.length < CONFIG.questMax;
}

function acceptQuest(id) {
  const def = QUESTS[id];
  if (!def || state.quests.some(q => q.id === id)) return;
  state.quests.push({ id, progress: 0, deadline: state.day + def.days, done: false });
  state.chronicle.push({ day: state.day, text: `Hofauftrag angenommen: <b>${def.title}</b>` });
  toast(`📜 Hofauftrag: ${def.title} (${def.days} Tage)`, 2600);
}

/** Fortschritt melden. type: kill {enemyId, elite, boss, dungeonId} · depth {level} · gold {amount} */
function questEvent(type, info) {
  for (const q of state.quests) {
    if (q.done) continue;
    const g = QUESTS[q.id].goal;
    if (type === 'kill') {
      if (g.type === 'slay') q.progress++;
      else if (g.type === 'elite' && info.elite) q.progress++;
      else if (g.type === 'boss' && info.boss && g.dungeon === info.dungeonId) q.progress++;
      else if (g.type === 'hunt' && info.enemyId === g.enemy) q.progress++;
    } else if (type === 'depth' && g.type === 'deep') q.progress = Math.max(q.progress, info.level);
    else if (type === 'gold' && g.type === 'gold') q.progress = Math.max(q.progress, info.amount);
    if (q.progress >= g.n) {
      q.done = true;
      Sound.play('victory');
      toast(`📜 Hofauftrag erfüllt: ${QUESTS[q.id].title}. Berichte bei Hofe!`, 3000);
    }
  }
}

/** Abgelaufene Fristen: Enttäuschungs-Karte wird sofort fällig. */
function questExpiry() {
  const expired = state.quests.filter(q => !q.done && state.day > q.deadline);
  expired.forEach(q => {
    const def = QUESTS[q.id];
    state.pending.push({ id: def.fail, day: state.day });
    state.flags[`${q.id}_fertig`] = true;
    state.chronicle.push({ day: state.day, text: `Hofauftrag verfallen: ${def.title}` });
  });
  if (expired.length) state.quests = state.quests.filter(q => !expired.includes(q));
}

function questGoalText(q) {
  const g = QUESTS[q.id].goal;
  const p = Math.min(q.progress, g.n);
  switch (g.type) {
    case 'slay': return `Gegner besiegt ${p}/${g.n}`;
    case 'elite': return `Elite besiegt ${p}/${g.n}`;
    case 'boss': return `Besiege ${BOSSES[dungeonById(g.dungeon).boss].name}`;
    case 'hunt': return `Erlege: ${ENEMIES[g.enemy].name}`;
    case 'deep': return `Tiefste Ebene ${p}/${g.n}`;
    case 'gold': return `Gold in einer Expedition ${p}/${g.n}`;
  }
  return '';
}
function questListHtml() {
  return state.quests.map(q => {
    const def = QUESTS[q.id];
    const sub = q.done ? '✅ erfüllt, bei Hofe berichten' : `${questGoalText(q)} · noch ${Math.max(0, q.deadline - state.day)} Tage`;
    return `<div class="quest${q.done ? ' done' : ''}"><span class="quest-ico">${def.emoji}</span><div class="quest-body">`
      + `<div class="quest-title">${def.title}</div><div class="quest-sub">${sub}</div></div></div>`;
  }).join('');
}

function dungeonVictory() {
  if (offerPendingRelic('victory')) return;
  const d = state.dungeon;
  state.cleared[d.def.id] = true;
  state.stats.dungeons++;
  metaOnDungeonCleared(d.def.id);
  returnTriumphant(d, `<b>${BOSSES[d.def.boss].name} bezwungen!</b> ${d.def.name} ist befreit.`, `🏆 ${d.def.name} bezwungen! Das Reich jubelt.`);
}

/** Abgrund-Boss besiegt: Reliktwahl, dann Aufstieg oder tiefer hinab. */
function abyssBossVictory() {
  if (offerPendingRelic('abyss')) return;
  const d = state.dungeon;
  d.bossesSlain++;
  recordAbyss(d.level);
  state.chronicle.push({ day: state.day, text: `<b>Abgrund, Tiefe ${d.level}:</b> ${currentBoss(d).name} erneut bezwungen.` });
  state.mode = 'REWARD';
  renderContext();
  dealCard(makeAbyssGateCard());
}

function makeAbyssGateCard() {
  const d = state.dungeon;
  const best = abyssBest();
  return {
    kind: 'room', save: { kind: 'abyssgate' }, emoji: '🌀', title: `Tiefe ${d.level}`,
    text: `Der Wächter zerfällt. Ein Lichtschacht führt nach oben zur Burg — und eine Treppe weiter ins Schwarze. Dein Rekord: Tiefe ${best}. Wer weitergeht, nimmt ein neues Omen auf sich.`,
    caption: `${d.def.name} · ${d.mods.length} Omen aktiv`,
    labels: { left: 'Aufsteigen (Triumph)', right: `Tiefer hinab (+${CONFIG.abyssDescendTorches} 🔥, neues Omen)`, up: '', down: '' },
    onResolve(dir) {
      if (dir === 'left') {
        returnTriumphant(d, `<b>Aus dem Abgrund aufgestiegen</b> — Tiefe ${d.level} erreicht.`, `🏆 Zurück aus Tiefe ${d.level}! Das Reich staunt.`);
      } else {
        d.torches += CONFIG.abyssDescendTorches;
        offerOmen();
      }
    },
  };
}

/* ============================================================
   KAMPF-SYSTEM
   ============================================================ */
function startCombat(enemy, { elite = false, boss = false, affix = null, after = null } = {}) {
  const p = state.player;
  const sc = combatScale(enemy.def, boss);
  enemy.maxHp = Math.max(1, Math.round(enemy.maxHp * sc.hp));
  enemy.hp = hasRelic('sanduhr') ? Math.round(enemy.maxHp * 0.9) : enemy.maxHp;
  if (hasRelic('glutherz')) addStatus(enemy.statuses, 'burn', 3, 2);
  const focus = ((p.trinket && p.trinket.id === 'fokuskristall') ? 2 : 0) + (hasRelic('kriegstrommel') ? 1 : 0) + modAdd('startFocus');
  state.combat = {
    enemy, elite, boss, affix,
    dmgMul: sc.dmg,
    after: after || dungeonContinue,
    round: 1,
    focus: Math.min(CONFIG.focusMax, focus),
    combo: 0,
    pStatuses: [],
    playerBlocked: false, playerBlockVal: 0,
    intent: null,
    log: [],
  };
  state.mode = 'COMBAT';
  applyBlessingToCombat();
  announceIntent();
  renderContext(); renderLeft();
  log(`⚔️ <span class="info">${enemy.def.name}</span> stellt sich dir entgegen${affix ? ` (<span class="crit">${affix.name}</span>)` : ''}!`);
  if (state.dungeon && state.dungeon.blessing) log(`🙏 <span class="heal">${state.dungeon.blessing.name}</span> umgibt dich.`);
  shake();
  dealCard(makeCombatCard());
}

function makeCombatCard() {
  const c = state.combat;
  const en = c.enemy;
  const s = calcStats();
  const w = state.player.weapon;
  const cost = specialCost();
  const pot = state.player.potions.find(Boolean);
  const { main } = intentLine(c.intent);
  return {
    kind: 'combat',
    save: { kind: 'combat' },
    emoji: en.def.emoji,
    title: `Runde ${c.round}`,
    text: `${en.def.name} kündigt an: ${main}. Was tust du?`,
    caption: `${en.def.name}${c.affix ? ` · ${c.affix.name}` : ''}${en.phase2 ? ' · PHASE 2' : ''}`,
    labels: {
      left: `Blocken (${s.block}🛡️)`,
      right: `Angreifen (${s.min}–${s.max})`,
      up: `${w.special.name} (${cost}⚡)`,
      down: pot ? `${pot.emoji} ${pot.name}` : 'Beutel leer',
    },
    canSwipe(dir) {
      if (dir === 'up' && c.focus < cost) return `Nicht genug Fokus (${c.focus}/${cost} ⚡).`;
      if (dir === 'down' && !pot) return 'Dein Beutel ist leer.';
      return true;
    },
    onResolve(dir) { return combatAction(dir); },
  };
}

const hasStatus = (list, id) => list.some(s => s.id === id);
function addStatus(list, id, v, t) {
  const ex = list.find(s => s.id === id);
  if (ex) { ex.v = (ex.v || 0) + (v || 0); ex.t = Math.max(ex.t, t); }
  else list.push({ id, v, t });
}
function removeStatus(list, id) {
  const i = list.findIndex(s => s.id === id);
  if (i >= 0) list.splice(i, 1);
}

function comboMult() {
  return 1 + CONFIG.comboStep * Math.min(state.combat.combo, comboMaxEff());
}
function gainFocus(n) {
  state.combat.focus = clamp(state.combat.focus + n, 0, CONFIG.focusMax);
}

/** Spielerschlag inkl. Combo, Stärke/Schwäche, Crit und Gegner-Block. */
function playerStrike(mult, { ignoreBlock = false, forceCrit = false, special = false } = {}) {
  const c = state.combat, en = c.enemy, s = calcStats();
  let dmg = rndInt(s.min, s.max) * mult * comboMult() * modMul('playerDmgMul');
  if (special && hasRelic('sternensplitter')) dmg *= 1.25;
  if (hasStatus(c.pStatuses, 'strength')) dmg *= 1.5;
  if (hasStatus(c.pStatuses, 'weak')) dmg *= 0.7;
  const crit = forceCrit || Math.random() < s.crit;
  if (crit) dmg *= hasSyn('raubvogel') ? 2.5 : CONFIG.critMult;
  dmg = Math.max(1, Math.round(dmg));
  let absorbed = 0;
  if (!ignoreBlock && en.block > 0) {
    absorbed = Math.min(en.block, dmg);
    en.block -= absorbed;
    dmg -= absorbed;
  }
  en.hp = Math.max(0, en.hp - dmg);
  el.enemyPortrait.classList.remove('hit'); void el.enemyPortrait.offsetWidth;
  el.enemyPortrait.classList.add('hit');
  Sound.play(crit ? 'crit' : 'attack');
  floatNum(el.enemyPortrait, `−${dmg}`, crit ? 'crit' : 'dmg');
  log(`Du triffst für <span class="${crit ? 'crit' : 'dmg'}">${dmg}${crit ? ' ⚡KRITISCH' : ''}</span>${absorbed ? ` <span class="info">(${absorbed} geblockt)</span>` : ''}${c.combo > 0 ? ` <span class="info">[Combo ×${comboMult().toFixed(2)}]</span>` : ''}.`);
  // Treffer-Effekte aus Talismanen, Synergien und Relikten
  const t = state.player.trinket;
  if (dmg > 0 && t && t.id === 'blutrubin') healPlayer(Math.max(1, Math.round(dmg * (hasSyn('blutklinge') ? 0.25 : 0.10))), '(Blutrubin)');
  if (crit && hasRelic('vampirzahn')) healPlayer(4, '(Vampirzahn)');
  if (crit && hasSyn('sturmschatten')) { gainFocus(1); log('🌩️ Sturmschatten: +1 ⚡'); }
  return { dmg, crit };
}

function healPlayer(n, label = '') {
  const before = state.res.hp;
  state.res.hp = clamp(state.res.hp + n, 0, 100);
  const healed = Math.round(state.res.hp - before);
  if (healed > 0) {
    Sound.play('heal');
    floatNum($('res-hp'), `+${healed}`, 'heal');
    log(`<span class="heal">+${healed} ❤️</span>${label ? ' ' + label : ''}`);
  }
}

function doSpecial() {
  const c = state.combat, en = c.enemy;
  const sp = state.player.weapon.special;
  Sound.play('special');
  log(`✨ <span class="info">${sp.name}!</span>`);
  switch (sp.type) {
    case 'mult': playerStrike(sp.mult, { special: true }); break;
    case 'poison': {
      playerStrike(0.6, { special: true });
      addStatus(en.statuses, 'poison', sp.v, sp.turns);
      log(`☠️ ${en.def.name} ist vergiftet (${sp.v}/Runde).`);
      break;
    }
    case 'shieldbreak': {
      if (en.block > 0) { log(`🔨 Block des Gegners (${en.block}) zerschmettert!`); en.block = 0; }
      playerStrike(sp.mult, { ignoreBlock: true, special: true });
      break;
    }
    case 'lifesteal': {
      const { dmg } = playerStrike(sp.mult, { special: true });
      healPlayer(Math.round(dmg * sp.leech), '(Gesegneter Hieb)');
      break;
    }
    case 'pierce': {
      playerStrike(sp.mult, { ignoreBlock: true, special: true });
      healPlayer(sp.heal, '(Arkanblitz)');
      break;
    }
    case 'crit': playerStrike(sp.mult, { forceCrit: true, special: true }); break;
    case 'burn': {
      playerStrike(sp.mult, { special: true });
      addStatus(en.statuses, 'burn', sp.v, sp.turns);
      log(`🔥 ${en.def.name} brennt (${sp.v}/Runde).`);
      break;
    }
  }
}

function usePotion() {
  const p = state.player;
  const idx = p.potions.findIndex(Boolean);
  const pot = p.potions[idx];
  p.potions[idx] = null;
  const c = state.combat, en = c.enemy;
  Sound.play('potion');
  log(`🧪 Du nutzt <span class="info">${pot.name}</span>.`);
  switch (pot.id) {
    case 'heiltrank': healPlayer(30, '(Heiltrank)'); break;
    case 'feuerbombe': {
      const dmg = 12;
      en.hp = Math.max(0, en.hp - dmg);
      addStatus(en.statuses, 'burn', 4, 3);
      floatNum(el.enemyPortrait, `−${dmg}`, 'dmg');
      log(`💣 Feuerbombe: <span class="dmg">${dmg}</span> Schaden, ${en.def.name} brennt.`);
      break;
    }
    case 'staerketrank': addStatus(c.pStatuses, 'strength', 0, 3); log('💪 +50 % Schaden für 3 Runden.'); break;
    case 'reinigung': {
      ['poison', 'burn', 'weak', 'stun'].forEach(id => removeStatus(c.pStatuses, id));
      log('🕊️ Alle negativen Effekte entfernt.');
      break;
    }
  }
  renderLeft();
}

/** Gegner-KI: Quirks → Boss-Logik (Phase 2, Hitze) → Pattern-Rotation. */
function nextIntent(en) {
  const def = en.def;
  if (en.healCd > 0) en.healCd--;
  if (def.quirk === 'chargeLow' && !en.quirkUsed && en.hp <= en.maxHp * 0.5) { en.quirkUsed = true; return { t: 'charge' }; }
  if (def.quirk === 'healLow' && en.hp <= en.maxHp * 0.4 && en.healCd <= 0) { en.healCd = 3; return { t: 'heal', v: 10 }; }
  if (def.boss) {
    if (!en.phase2 && en.hp <= en.maxHp / 2) {
      en.phase2 = true; en.pi = 0;
      shake(true);
      Sound.play('boss');
      log(`⚠️ <span class="crit">${def.name} tritt in PHASE 2!</span>`);
      toast(`⚠️ ${def.name} — PHASE 2!`);
    }
    if (def.id === 'schmelzgolem' && en.heat >= CONFIG.golemHeatMax) {
      en.heat = 0;
      return { t: 'eruption', v: en.phase2 ? 30 : 26 };
    }
    const pat = en.phase2 ? def.p2 : def.p1;
    return pat[en.pi++ % pat.length];
  }
  return def.pattern[en.pi++ % def.pattern.length];
}

/** Kündigt den nächsten Intent an. Ein angekündigter Schild geht SOFORT hoch
    und blockt bereits die Spieler-Angriffe derselben Runde. */
function announceIntent() {
  const c = state.combat, en = c.enemy;
  c.intent = nextIntent(en);
  en.block = c.intent.t === 'block' ? c.intent.v : 0;
}

/** Führt den ANGEKÜNDIGTEN Intent des Gegners aus. */
async function enemyTurn() {
  const c = state.combat, en = c.enemy, it = c.intent;
  if (hasStatus(en.statuses, 'stun')) {
    removeStatus(en.statuses, 'stun');
    en.block = 0; // der Schild fällt mit der verlorenen Aktion
    log(`💫 ${en.def.name} ist betäubt und setzt aus!`);
    return;
  }

  const attackLike = ['attack', 'bonestorm', 'eruption', 'breath'].includes(it.t);
  if (attackLike) {
    let dmg = it.v;
    if (c.affix && c.affix.dmgMul) dmg = Math.round(dmg * c.affix.dmgMul);
    if (c.dmgMul && c.dmgMul !== 1) dmg = Math.round(dmg * c.dmgMul);
    if (en.charged) { dmg *= 2; en.charged = false; log(`⚡ Der aufgeladene Schlag entlädt sich!`); }
    if (hasStatus(en.statuses, 'weak')) dmg = Math.round(dmg * 0.7);

    let taken;
    let perfect = false;
    if (it.t === 'eruption') {
      taken = c.playerBlocked ? Math.ceil(dmg / 2) : dmg;
      log(c.playerBlocked ? `🌋 Eruption — dein Schild halbiert die Glut!` : `🌋 Eruption trifft dich mit voller Wucht!`);
    } else if (c.playerBlocked) {
      taken = Math.max(0, dmg - c.playerBlockVal);
      perfect = taken === 0;
    } else {
      taken = dmg;
    }

    if (taken > 0) {
      state.res.hp = clamp(state.res.hp - taken, 0, 100);
      c.combo = 0; // erlittener Treffer bricht die Combo
      Sound.play('hurt');
      floatNum($('res-hp'), `−${taken}`, 'dmg');
      playerHitFx();
      shake(en.def.boss);
      log(`${en.def.name} trifft dich für <span class="dmg">${taken}</span>${c.playerBlocked ? ` <span class="info">(${Math.min(c.playerBlockVal, dmg)} geblockt)</span>` : ''}.`);
    } else {
      floatNum(el.swipeCard, 'GEBLOCKT', 'block');
      log(`🛡️ Du blockst den Angriff (${dmg}) vollständig!`);
    }

    if (perfect) {
      const s = calcStats();
      const counter = Math.max(1, Math.round(((s.min + s.max) / 2) * (hasSyn('amboss') ? 1 : CONFIG.perfectCounter)));
      en.hp = Math.max(0, en.hp - counter);
      floatNum(el.enemyPortrait, `−${counter}`, 'block');
      log(`✨ <span class="info">Perfekter Block!</span> Konter für <span class="dmg">${counter}</span>.`);
      if (hasRelic('runenschild')) { gainFocus(1); log('🔰 Runenschild: +1 ⚡'); }
    }
    if (it.t === 'bonestorm' && !c.playerBlocked) {
      // Blocken verhindert die Schwäche; t:3, weil der Status noch in derselben Runde tickt
      addStatus(c.pStatuses, 'weak', 0, 3);
      log(`🌫️ Der Knochensturm schwächt dich (−30 % Schaden, 2 Runden).`);
    }
    if (it.t === 'breath' && !c.playerBlocked) {
      addStatus(c.pStatuses, 'burn', 5, 3);
      log(`🔥 Der Neon-Atem setzt dich in Brand!`);
    }
    const th = (state.player.armor.thorns || 0) + (hasRelic('dornenkrone') ? 3 : 0);
    if (th) {
      en.hp = Math.max(0, en.hp - th);
      floatNum(el.enemyPortrait, `−${th}`, 'block');
      log(`🌵 Dornen: ${en.def.name} erleidet <span class="dmg">${th}</span>.`);
    }
    if (c.affix && c.affix.leech && taken > 0) {
      const heal = Math.round(taken * c.affix.leech);
      en.hp = Math.min(en.maxHp, en.hp + heal);
      floatNum(el.enemyPortrait, `+${heal}`, 'heal');
      log(`🧛 ${en.def.name} saugt <span class="heal">${heal} HP</span>.`);
    }
  } else if (it.t === 'block') {
    // Schild ging bereits bei der Ankündigung hoch — hier hält er ihn nur weiter
    log(`🛡️ ${en.def.name} hält den Schild hoch${en.block > 0 ? ` (${en.block} Block übrig)` : ' — doch er ist zerborsten!'}.`);
  } else if (it.t === 'charge') {
    en.charged = true;
    log(`⚡ ${en.def.name} lädt einen mächtigen Schlag auf!`);
  } else if (it.t === 'poison') {
    const pv = Math.round(it.v * (c.dmgMul || 1));
    addStatus(c.pStatuses, 'poison', pv, 3);
    log(`☠️ ${en.def.name} vergiftet dich (${pv}/Runde, umgeht Block).`);
    playerHitFx();
  } else if (it.t === 'heal') {
    en.hp = Math.min(en.maxHp, en.hp + it.v);
    floatNum(el.enemyPortrait, `+${it.v}`, 'heal');
    log(`✨ ${en.def.name} heilt sich um <span class="heal">${it.v}</span>.`);
  } else if (it.t === 'chargebreath') {
    log(`🔆 ${en.def.name} sammelt Neon-Energie … der Atem naht!`);
  }

  if (en.def.id === 'schmelzgolem' && it.t !== 'eruption') {
    en.heat = Math.min(CONFIG.golemHeatMax, en.heat + 1);
    log(`🌡️ Hitze steigt: ${en.heat}/${CONFIG.golemHeatMax}.`);
  }
}

/** Statuseffekte beider Seiten ticken am Rundenende. */
function tickStatuses() {
  const c = state.combat, en = c.enemy;
  const tickList = (list, who, isPlayer) => {
    for (const s of list) {
      if (s.id === 'poison' || s.id === 'burn') {
        const ico = STATUS_META[s.id].ico;
        let v = s.v;
        if (isPlayer) {
          state.res.hp = clamp(state.res.hp - v, 0, 100);
          floatNum($('res-hp'), `−${v}`, 'dmg');
        } else {
          if (s.id === 'poison' && state.player.trinket && state.player.trinket.id === 'giftphiole') v += 2;
          en.hp = Math.max(0, en.hp - v);
          floatNum(el.enemyPortrait, `−${v}`, 'dmg');
        }
        Sound.play('poison');
        log(`${ico} ${who} ${isPlayer ? 'erleidest' : 'erleidet'} <span class="dmg">${v}</span> (${STATUS_META[s.id].name}).`);
      }
      if (s.id === 'regen') {
        if (isPlayer) healPlayer(s.v, '(Regeneration)');
        else { en.hp = Math.min(en.maxHp, en.hp + s.v); log(`🌿 ${who} regeneriert ${s.v}.`); }
      }
      s.t--;
    }
    for (let i = list.length - 1; i >= 0; i--) if (list[i].t <= 0) list.splice(i, 1);
  };
  tickList(c.pStatuses, 'Du', true);
  tickList(en.statuses, en.def.name, false);
}

/** Zentrale Rundenauflösung: Spieler → Gegner-Intent → Ticks → neuer Intent. */
async function combatAction(dir) {
  const c = state.combat, en = c.enemy, w = state.player.weapon;
  c.playerBlocked = false;
  c.playerBlockVal = 0;
  logRound(c.round);

  if (hasStatus(c.pStatuses, 'stun')) {
    removeStatus(c.pStatuses, 'stun');
    log('💫 Du bist betäubt und verlierst deine Aktion!');
  } else if (dir === 'left') {
    c.playerBlocked = true;
    c.playerBlockVal = calcStats().block;
    c.combo = 0;
    gainFocus(1);
    Sound.play('block');
    floatNum(el.swipeCard, `🛡️ ${c.playerBlockVal}`, 'block');
    log(`🛡️ Du gehst in Deckung (Block ${c.playerBlockVal}).`);
  } else if (dir === 'right') {
    const { dmg } = playerStrike(1);
    c.combo += comboGain();
    gainFocus(1);
    if (dmg > 0 && hasSyn('flammenbund')) { addStatus(en.statuses, 'burn', 3, 2); log(`🔥 Flammenbund: ${en.def.name} fängt Feuer.`); }
    if (dmg > 0 && hasSyn('seuche')) { addStatus(en.statuses, 'poison', 3, 2); log(`☠️ Seuchenbringer: ${en.def.name} ist vergiftet.`); }
  } else if (dir === 'up') {
    c.focus -= specialCost();
    doSpecial();
    c.combo += comboGain();
  } else if (dir === 'down') {
    usePotion();
    c.combo = 0;
    gainFocus(1);
  }
  if (en.hp > 0) companionAct();

  renderCombatPanel(); renderLeft(); renderPips(); renderResources();
  if (en.hp <= 0) { await victory(); return; }

  await wait(CONFIG.enemyDelayMs);
  await enemyTurn();
  renderCombatPanel(); renderResources(); renderLeft();
  if (!survives() && !tryLastRites()) { combatDeath(); return; }
  if (en.hp <= 0) { await victory(); return; }

  await wait(CONFIG.tickDelayMs);
  tickStatuses();
  renderCombatPanel(); renderResources(); renderLeft();
  if (!survives() && !tryLastRites()) { combatDeath(); return; }
  if (en.hp <= 0) { await victory(); return; }

  c.round++;
  announceIntent();
  renderCombatPanel(); renderPips();
  dealCard(makeCombatCard());
}

function combatDeath() {
  const en = state.combat.enemy;
  const d = { ...DEATHS.hp_combat };
  d.r = `${en.def.name} streckt dich nieder. ${state.dungeon ? 'Die Tiefe behält, was ihr gehört.' : ''} Deine Geschichte endet hier, im Dunkel.`;
  gameOver(d);
}

async function victory() {
  const c = state.combat, en = c.enemy, p = state.player;
  state.stats.slain++;
  const [gMin, gMax] = en.def.gold;
  let gold = rndInt(gMin, gMax);
  if (c.elite) gold = Math.round(gold * 1.6 * modMul('eliteGoldMul'));
  gold = Math.round(gold * modMul('goldMul') * (hasRelic('goldwaage') ? 1.25 : 1));
  p.gold += gold;
  state.stats.goldEarned += gold;
  Sound.play('enemyDie');
  Sound.play(c.boss ? 'victory' : 'coin');
  log(`🏆 <span class="crit">${en.def.name} besiegt!</span> +${gold} 🪙`);
  floatNum(el.enemyPortrait, '💀', 'crit');
  if (p.trinket && p.trinket.id === 'herzstein') healPlayer(hasSyn('maertyrer') ? 12 : 5, hasSyn('maertyrer') ? '(Märtyrerherz)' : '(Herzstein)');
  // Reliktwahl: Boss immer, Elite mit Chance — wird beim nächsten Fortsetzen angeboten
  if (state.dungeon && (c.boss || (c.elite && Math.random() < CONFIG.eliteRelicChance))) state.relicPending++;
  toast(`🏆 ${en.def.name} besiegt! +${gold} 🪙`);
  onCombatWon(c);
  renderLeft();
  await wait(650);

  const items = rollCombatLoot(c);
  const extraPotion = (hasRelic('alchemistengurt') && (c.elite || c.boss)) || Math.random() < modAdd('potionOnWin');
  if (extraPotion) items.push({ cat: 'potion', def: pick(POTIONS) });
  const after = c.after;
  state.combat = null;
  if (items.length) startReward(items, after);
  else after();
}

/* ============================================================
   LOOT & REWARD
   ============================================================ */
function rollGearLoot(context) {
  const rarity = pickWeighted(CONFIG.lootRarity[context]);
  const cat = pickWeighted(CONFIG.lootCategory);
  const pools = { weapon: WEAPONS, armor: ARMORS, trinket: TRINKETS };
  const order = ['common', 'rare', 'epic', 'legendary'];
  let pool = pools[cat].filter(i => i.rarity === rarity);
  let step = order.indexOf(rarity);
  while (!pool.length && step > 0) { step--; pool = pools[cat].filter(i => i.rarity === order[step]); }
  while (!pool.length && step < order.length - 1) { step++; pool = pools[cat].filter(i => i.rarity === order[step]); }
  return { cat, def: pick(pool) };
}

function rollCombatLoot(c) {
  const items = [];
  if (c.boss) {
    items.push(rollGearLoot('boss'), rollGearLoot('boss'));
  } else if (c.elite) {
    items.push(rollGearLoot('elite'));
    if (Math.random() < 0.5) items.push({ cat: 'potion', def: pick(POTIONS) });
  } else if (Math.random() < CONFIG.dropChanceNormal + modAdd('dropAdd')) {
    const roll = pickWeighted({ potion: 45, torch: 30, gear: 25 });
    if (roll === 'potion') items.push({ cat: 'potion', def: pick(POTIONS) });
    else if (roll === 'torch') items.push({ cat: 'torch', n: 3 });
    else items.push(rollGearLoot('normal'));
  }
  return items;
}

function gearDetail(g) {
  if (g.cat === 'weapon') {
    const tags = g.def.tags ? ` · 🏷️ ${g.def.tags.map(t => TAG_NAMES[t]).join(', ')}` : '';
    const t = state.player.trinket;
    const syn = t && SYNERGIES.find(x => x.trinket === t.id && (g.def.tags || []).includes(x.tag));
    return `${g.def.min}–${g.def.max} Schaden · Crit ${Math.round(g.def.crit * 100)} % · ✨ ${g.def.special.name}: ${g.def.special.desc}${tags}${syn ? ` · 🔗 ${syn.name} mit ${t.name}!` : ''}`;
  }
  if (g.cat === 'armor') return `+${g.def.block} Block${g.def.thorns ? ` · 🌵 ${g.def.thorns} Dornen` : ''}`;
  if (g.cat === 'trinket') {
    const syn = SYNERGIES.find(x => x.trinket === g.def.id);
    const on = syn && (state.player.weapon.tags || []).includes(syn.tag);
    return `${g.def.desc}${syn ? ` · 🔗 ${syn.name} mit ${TAG_NAMES[syn.tag]}${on ? ' (passt zu deiner Waffe!)' : ''}` : ''}`;
  }
  return '';
}
function itemValue(item) {
  if (item.cat === 'torch') return CONFIG.torchValue;
  if (item.cat === 'potion') return CONFIG.potionValue;
  return CONFIG.rarityValue[item.def.rarity];
}

const slotKeyFor = (cat) => cat === 'weapon' ? 'weapon' : cat === 'armor' ? 'armor' : 'trinket';

/** Legt Beute unangetastet ins Inventar (z. B. Händler-Kauf). */
function takeToInventory(item) {
  state.player.inventory.push(item);
}

/** Rüstet Beute direkt an; das bisher getragene Stück rutscht ins Inventar —
    es wird nie verkauft oder verworfen, man kann jederzeit zurückwechseln. */
function equipDirect(item) {
  const p = state.player;
  const slotKey = slotKeyFor(item.cat);
  const old = p[slotKey];
  const synBefore = activeSynergy();
  p[slotKey] = item.def;
  if (old) p.inventory.push({ cat: item.cat, def: old });
  announceSynergy(synBefore);
  return old;
}

/** Tauscht Inventar-Slot gegen den Ausrüstungs-Slot (Getauschtes bleibt im Inventar). */
function equipFromInventory(idx) {
  if (state.mode === 'COMBAT') { toast('Nicht mitten im Kampf!'); return; }
  const p = state.player;
  const item = p.inventory[idx];
  if (!item) return;
  const slotKey = slotKeyFor(item.cat);
  const old = p[slotKey];
  const synBefore = activeSynergy();
  p[slotKey] = item.def;
  if (old) p.inventory[idx] = { cat: item.cat, def: old };
  else p.inventory.splice(idx, 1);
  Sound.play('click');
  toast(`✅ ${item.def.name} ausgerüstet`);
  announceSynergy(synBefore);
  renderLeft();
  persist();
}

function sellFromInventory(idx) {
  const p = state.player;
  const item = p.inventory[idx];
  if (!item) return;
  const value = itemValue(item);
  p.gold += value;
  state.stats.goldEarned += value;
  Sound.play('coin');
  p.inventory.splice(idx, 1);
  toast(`🪙 ${item.def.name} für ${value} Gold verkauft`);
  renderLeft();
  persist();
}
function takePotion(potDef) {
  const idx = state.player.potions.indexOf(null);
  state.player.potions[idx] = potDef;
}

function startReward(items, after, introText = null) {
  state.reward = { queue: items, after };
  state.mode = 'REWARD';
  renderContext();
  dealCard(makeLootCard(items[0], introText));
}

function makeLootCard(item, introText = null) {
  const isTorch = item.cat === 'torch';
  const isPotion = item.cat === 'potion';
  const name = isTorch ? `Fackelbündel (+${item.n} 🔥)` : item.def.name;
  const emoji = isTorch ? '🔥' : (isPotion ? item.def.emoji : item.def.emoji);
  const rarity = isTorch || isPotion ? 'common' : item.def.rarity;
  const value = itemValue(item);
  const detail = isTorch ? 'Licht für die Tiefe' : (isPotion ? item.def.desc : gearDetail(item));
  const rarityName = { common: 'Gewöhnlich', rare: 'Selten', epic: 'Episch', legendary: 'LEGENDÄR' }[rarity];
  return {
    kind: 'loot',
    save: { kind: 'loot' },
    emoji,
    title: name,
    text: introText || `Beute: ${name} — ${detail}. ${isTorch || isPotion ? '' : `(${rarityName})`}`,
    caption: `Beute · Wert ${value} 🪙`,
    labels: { left: `Verkaufen (+${value} 🪙)`, right: isTorch ? 'Einstecken' : (isPotion ? 'In den Beutel' : 'Ausrüsten'), up: '', down: '' },
    canSwipe(dir) {
      if (dir !== 'right') return true;
      if (isPotion && !state.player.potions.includes(null)) return 'Beutel voll — links verkaufen.';
      if (!isPotion && !isTorch) {
        // Beim Ausrüsten rutscht das getragene Stück ins Inventar — dafür braucht es dort Platz
        const sk = slotKeyFor(item.cat);
        if (state.player[sk] && state.player.inventory.length >= CONFIG.inventorySize)
          return 'Inventar voll — erst Platz schaffen oder verkaufen.';
      }
      return true;
    },
    onResolve(dir) {
      const r = state.reward;
      if (dir === 'left') {
        state.player.gold += value;
        state.stats.goldEarned += value;
        Sound.play('coin');
        toast(`🪙 +${value} Gold`);
      } else if (isTorch) {
        if (state.dungeon) state.dungeon.torches += item.n;
        Sound.play('coin');
        toast(`🔥 +${item.n} Fackeln`);
      } else if (isPotion) {
        takePotion(item.def);
        Sound.play('click');
        toast(`🧪 ${item.def.name} eingesteckt`);
      } else {
        const old = equipDirect(item);
        Sound.play('click');
        toast(old ? `✅ ${item.def.name} ausgerüstet · ${old.name} ➜ Inventar` : `✅ ${item.def.name} ausgerüstet`);
      }
      renderLeft(); renderDungeonPanel();
      r.queue.shift();
      if (r.queue.length) dealCard(makeLootCard(r.queue[0]));
      else { const after = r.after; state.reward = null; after(); }
    },
  };
}

/* ============================================================
   DYNASTIE & META-FORTSCHRITT
   Überdauert den Tod: Herrscherfolge, Sammlung der Todesarten,
   Ruhm, freischaltbare Figuren und Startrelikte, ein Erbstück.
   Persistent in localStorage unter `kk-dynasty` (getrennt vom Run-Save).
   ============================================================ */
const META_KEY = 'kk-dynasty';
const META_VERSION = 1;

Object.entries(DEATHS).forEach(([k, d]) => { d.key = k; });

const RULER_NAMES = {
  m: ['Aldwin', 'Bertram', 'Konrad', 'Leopold', 'Ottokar', 'Ruprecht', 'Wenzel', 'Gottfried', 'Heinrich', 'Lothar'],
  f: ['Adelheid', 'Gisela', 'Hildegard', 'Kunigunde', 'Mathilde', 'Richardis', 'Theodora', 'Irmgard', 'Elisabeth', 'Walburga'],
};
const ROMAN = ['I.', 'II.', 'III.', 'IV.', 'V.', 'VI.', 'VII.', 'VIII.', 'IX.', 'X.', 'XI.', 'XII.'];

/** Beinamen: [männlich, weiblich]. Vergabe nach Priorität in epithetFor(). */
const EPITHETS = {
  drache:        ['der Drachentöter', 'die Drachentöterin'],
  kurz:          ['der Kurze', 'die Kurze'],
  bestaendig:    ['der Beständige', 'die Beständige'],
  army_low:      ['der Wehrlose', 'die Wehrlose'],
  army_high:     ['der Gestürzte', 'die Gestürzte'],
  faith_low:     ['der Ketzer', 'die Ketzerin'],
  faith_high:    ['der Fromme', 'die Fromme'],
  treasury_low:  ['der Arme', 'die Arme'],
  treasury_high: ['der Goldene', 'die Goldene'],
  hp_story:      ['der Müde', 'die Müde'],
  hp_combat:     ['der Kühne', 'die Kühne'],
  darkness:      ['der Verirrte', 'die Verirrte'],
};

/** Mahnung eines Ahnengeists, passend zu seiner Todesart. */
const GHOST_WARN = {
  army_low: 'Ein Reich ohne Schwerter ist eine offene Tür.',
  army_high: 'Trau keinem General, der zu laut jubelt.',
  faith_low: 'Die Götter vergessen nicht. Ihre Priester noch weniger.',
  faith_high: 'Wer dem Orden alles gibt, dem nimmt er am Ende das Blut.',
  treasury_low: 'Leere Kassen kaufen keine Treue.',
  treasury_high: 'Zu viel Gold lockt Messer in die Nacht.',
  hp_story: 'Schlaf, Kind. Ein toter Herrscher regiert nicht.',
  hp_combat: 'Lies, was die Bestie vorhat — dann schlag zu.',
  darkness: 'Zähle deine Fackeln. Die Dunkelheit zählt mit.',
};

/** Startrelikte: eines pro Herrschaft wählbar, Freischaltung über Meilensteine. */
const START_RELICS = [
  { id: 'siegelring', name: 'Siegelring der Ahnen', emoji: '💍', desc: '+40 🪙 Startgold',
    hint: 'Stirb zum ersten Mal.', check: (m) => m.gen >= 2 },
  { id: 'kraeutergurt', name: 'Kräutergürtel', emoji: '🌿', desc: 'Start mit 2 Heiltränken + Stärketrank',
    hint: 'Falle im Kampf.', check: (m) => !!m.deaths.hp_combat },
  { id: 'fackelbuendel', name: 'Fackelbündel', emoji: '🔥', desc: '+4 🔥 Fackeln pro Expedition',
    hint: 'Verirre dich in der Dunkelheit — oder bezwinge einen Dungeon.', check: (m) => !!m.deaths.darkness || Object.keys(m.cleared).length > 0 },
  { id: 'ahnenschild', name: 'Ahnenschild', emoji: '🛡️', desc: '+2 Block dauerhaft',
    hint: 'Bezwinge die Katakomben.', check: (m) => !!m.cleared.katakomben },
  { id: 'kronenamulett', name: 'Kronenamulett', emoji: '📿', desc: 'Verhindert einmal pro Herrschaft den Sturz durch Armee, Orden oder Schatz',
    hint: 'Sammle 5 verschiedene Todesarten.', check: (m) => Object.keys(m.deaths).length >= 5 },
  { id: 'drachenzahn', name: 'Drachenzahn', emoji: '🦷', desc: '+1 Schaden, +5 % Crit',
    hint: 'Erschlage den Chromdrachen.', check: (m) => !!m.cleared.neonhort },
];
const startRelicById = (id) => START_RELICS.find(r => r.id === id);

/** Erbstück-Kosten in Ruhm nach Seltenheit. */
const HEIRLOOM_COST = { common: 0, rare: 10, epic: 25, legendary: 50 };

/* ---- Figuren, die nur Erben begegnen: freigeschaltet durch Tod oder Generation ---- */
/** Name des jüngsten Ahnen, der auf diese Weise starb (ohne Beinamen, damit kein Kasus bricht). */
const ahn = (deathKey) => {
  const r = meta.rulers.slice().reverse().find(x => x.death === deathKey);
  return r ? r.name : 'Euer Ahn';
};
const predName = () => meta.lastRuler ? `${meta.lastRuler.name} ${meta.lastRuler.epithet}` : 'dein Ahn';
const DYNASTY_CARDS = [
  { id: 'kroenung', emoji: '👑', who: 'Die Krönung', chainOnly: true,
    text: () => `Die Totenglocken für ${meta.lastRuler ? meta.lastRuler.name : 'deinen Ahn'} sind kaum verklungen${meta.lastRuler ? ` — schon nennt das Volk ${meta.lastRuler.g === 'f' ? 'sie' : 'ihn'} „${meta.lastRuler.epithet}"` : ''}. Nun liegt die Krone vor dir, ${meta.ruler.name} ${meta.ruler.ord} — ${meta.gen}. Generation des Hauses ${meta.house}.${state.dyn.heirloom ? ' Im Schatzraum wartet ein Erbstück deiner Ahnen.' : ''}`,
    left: { label: 'Stille Trauerfeier', fx: { faith: 5, treasury: 2 } },
    right: { label: 'Prunkvolle Krönung', fx: { treasury: -6, army: 4, faith: 3 } } },

  { id: 'veteranin', emoji: '🪖', who: 'Veteranin Brunhild', unlock: 'death:army_low',
    text: () => `„Ich habe gesehen, wie das Reich unter ${ahn('army_low')} überrannt wurde. Gebt mir Bauern und Spieße, und ich mache eine Landwehr daraus."`,
    left: { label: 'Kein Bauer an die Front', fx: { faith: 4, army: -3 } },
    right: { label: 'Landwehr aufstellen', fx: { army: 10, faith: -4, treasury: -3 } } },
  { id: 'leibgarde', emoji: '🗡️', who: 'Leibgardist Oswin', unlock: 'death:army_high',
    text: () => `„Die Generäle haben schon einmal einen Thron gestürzt — fragt nur ${ahn('army_high')}. Lasst mich die halbe Garnison in ferne Grenzforts versetzen."`,
    left: { label: 'Die Generäle bleiben', fx: { army: 4 } },
    right: { label: 'Versetzen', fx: { army: -10, faith: 3 } } },
  { id: 'beichtvater', emoji: '📖', who: 'Beichtvater Amon', unlock: 'death:faith_low',
    text: () => `„${ahn('faith_low')} brannte, weil die Götter vergessen wurden. Eine Pilgerfahrt würde zeigen, dass dieses Haus gelernt hat."`,
    left: { label: 'Die Krone pilgert nicht', fx: { faith: -4, army: 3 } },
    right: { label: 'Barfuß zur Abtei', fx: { faith: 11, hp: -5 } } },
  { id: 'gelehrte', emoji: '🎓', who: 'Gelehrte Mirelle', unlock: 'death:faith_high',
    text: () => `„Der Orden hat ${ahn('faith_high')} auf den Altar gelegt. Stiftet eine Universität — Vernunft ist ein gutes Gegengift."`,
    left: { label: 'Zu gefährlich', fx: { faith: 3 } },
    right: { label: 'Universität stiften', fx: { faith: -10, treasury: -4 } } },
  { id: 'geldverleiher', emoji: '⚖️', who: 'Geldverleiher Ezra', unlock: 'death:treasury_low',
    text: () => `„Als die Kassen leer waren, hat ${ahn('treasury_low')} niemand Geld geliehen. Ich schon — zu fairen Zinsen. Fast fair."`,
    left: { label: 'Keine Schulden', fx: { treasury: -3, faith: 3 } },
    right: { label: 'Kredit aufnehmen', fx: { treasury: 12, faith: -3 }, follow: [['ezra_zins', 4, 7]] } },
  { id: 'ezra_zins', emoji: '⚖️', who: 'Geldverleiher Ezra', chainOnly: true, once: true,
    text: '„Die Zinsen, Majestät. Ich sagte ja: fast fair." Ezra lächelt und hält die Hand auf.',
    left: { label: 'Zahlen', fx: { treasury: -9 } },
    right: { label: 'Ihn ausweisen', fx: { faith: -6, army: -3 } } },
  { id: 'maezenin', emoji: '🎨', who: 'Mäzenin Alvine', unlock: 'death:treasury_high',
    text: () => `„Gold, das herumliegt, vergiftet Herzen — ${ahn('treasury_high')} wusste das zu spät. Gebt es Künstlern, dann vergiftet es höchstens den Geschmack."`,
    left: { label: 'Der Schatz bleibt', fx: { treasury: 3, faith: -3 } },
    right: { label: 'Kunst fördern', fx: { treasury: -11, faith: 6 } } },
  { id: 'leibaerztin', emoji: '🩹', who: 'Leibärztin Seraphine', unlock: 'death:hp_story',
    text: () => `„${ahn('hp_story')} ist an der Krone zugrunde gegangen, nicht an einem Feind. Ich lasse das nicht noch einmal geschehen. Eine Kräuterkur — jetzt."`,
    left: { label: 'Keine Zeit', fx: { hp: -3, treasury: 3 } },
    right: { label: 'Kräuterkur', fx: { hp: 14, treasury: -5 } } },
  { id: 'waffenmeister', emoji: '🤺', who: 'Waffenmeister Gunnar', unlock: 'death:hp_combat',
    text: () => `„${ahn('hp_combat')} fiel in der Tiefe. Mutig, ja — aber ohne Deckung. Eine Woche Übung im Burghof, und Ihr kehrt zurück."`,
    left: { label: 'Später', fx: { army: 2 } },
    right: { label: 'Üben bis zum Umfallen', fx: { army: 5, hp: 4, treasury: -3 } } },
  { id: 'laternen', emoji: '🏮', who: 'Laternenträgerin Wenna', unlock: 'death:darkness',
    text: () => `„${ahn('darkness')} ist im Dunkel unter der Burg verschollen — samt Beutel. Bezahlt meine Leute, und ich hole heraus, was noch dort liegt."`,
    left: { label: 'Die Toten ruhen lassen', fx: { faith: 4 } },
    right: { label: 'Bergung bezahlen', fx: { treasury: -6, gold: 35 } } },

  { id: 'ahnengeist', emoji: '👻', who: 'Ein Ahnengeist', unlock: 'gen:3',
    text: () => meta.lastRuler
      ? `Nachts steht ${predName()} an deinem Bett, bleich und durchscheinend. „${GHOST_WARN[meta.lastRuler.death] || 'Hüte die Krone.'}"`
      : 'Nachts steht ein bleicher Schemen an deinem Bett und schweigt.',
    left: { label: 'Dem Rat lauschen', fx: { faith: 6, hp: -3 } },
    right: { label: 'Den Spuk vertreiben', fx: { faith: -5, army: 5 } } },
  { id: 'ahnengruft', emoji: '⚰️', who: 'Hüter der Ahnengruft', unlock: 'gen:5',
    text: () => `„${meta.rulers.length} Herrscher des Hauses ${meta.house} ruhen schon hier unten, Majestät. Die Gruft ist voll. Eine neue Kammer — oder gleich ein Mausoleum, das die Welt bestaunt?"`,
    left: { label: 'Schlichte Kammer', fx: { treasury: -4, faith: 4 } },
    right: { label: 'Prachtmausoleum', fx: { treasury: -12, faith: 9, army: 3 } } },
];
DYNASTY_CARDS.forEach(c => {
  if (c.unlock) c.cond = () => !!meta.unlocked[c.unlock];
  STORY_DECK.push(c);
});

/** Beschreibung jeder freischaltbaren Figur für die Ahnengalerie. */
const CARD_UNLOCK_HINT = (u) => {
  const [kind, v] = u.split(':');
  if (kind === 'death') return `Stirb: ${DEATHS[v].title}`;
  return `Erreiche Generation ${v}`;
};

/* ---- Persistenz ---- */
function freshMeta() {
  return {
    v: META_VERSION, house: 'Aldenmark', gen: 1, ruler: null, lastRuler: null,
    renown: 0, renownTotal: 0,
    deaths: {}, killers: {}, cleared: {}, unlocked: {}, rulers: [],
    best: { days: 0, dungeons: 0 }, totals: { days: 0, slain: 0, gold: 0, dungeons: 0 },
    lastRelic: null,
  };
}
let meta = freshMeta();
/** Auswahl für den nächsten Erben, getroffen im Game-Over-Bildschirm. */
let heirPick = { heirloom: null, relic: null };

function loadMeta() {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (raw) {
      const m = JSON.parse(raw);
      if (m && m.v === META_VERSION) meta = Object.assign(freshMeta(), m);
    }
  } catch (e) {}
  if (!meta.ruler) meta.ruler = makeRuler();
}
function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) {} }

function makeRuler() {
  const g = Math.random() < 0.5 ? 'm' : 'f';
  const prev = meta.lastRuler ? meta.lastRuler.base : null;
  const name = pick(RULER_NAMES[g].filter(n => n !== prev));
  const ord = ROMAN[Math.min(ROMAN.length - 1, meta.rulers.filter(r => r.base === name).length)];
  return { name, ord, g };
}
const rulerTitle = (r) => `${r.name} ${r.ord}`;

function epithetFor(r, death, run) {
  let key = death.key;
  if (run.cleared.neonhort) key = 'drache';
  else if (run.day < 8) key = 'kurz';
  else if (run.day >= 60) key = 'bestaendig';
  const pair = EPITHETS[key] || (death.ending ? EPITHETS.bestaendig : EPITHETS.kurz);
  return r.g === 'f' ? pair[1] : pair[0];
}

/** Prüft Meilensteine, trägt neue Freischaltungen ein und liefert sie zurück. */
function checkUnlocks() {
  const fresh = [];
  START_RELICS.forEach(r => {
    const id = `relic:${r.id}`;
    if (!meta.unlocked[id] && r.check(meta)) { meta.unlocked[id] = meta.gen; fresh.push({ emoji: r.emoji, text: `Startrelikt: ${r.name}` }); }
  });
  DYNASTY_CARDS.forEach(c => {
    if (!c.unlock || meta.unlocked[c.unlock]) return;
    const [kind, v] = c.unlock.split(':');
    const ok = kind === 'death' ? !!meta.deaths[v] : meta.gen >= Number(v);
    if (ok) { meta.unlocked[c.unlock] = meta.gen; fresh.push({ emoji: c.emoji, text: `Neue Figur am Hof: ${c.who}` }); }
  });
  return fresh;
}

/** Dungeon bezwungen: in der Dynastie vermerken, ggf. sofort Freischaltung melden. */
function metaOnDungeonCleared(id) {
  meta.cleared[id] = (meta.cleared[id] || 0) + 1;
  const fresh = checkUnlocks();
  saveMeta();
  if (fresh.length) setTimeout(() => toast(`🔓 ${fresh.map(f => f.text).join(' · ')} — für alle künftigen Erben`, 3600), 3300);
}

/** Tod des Herrschers: Ruhm, Sammlung, Ahnenreihe, Freischaltungen, nächster Erbe. */
function metaOnDeath(death) {
  const r = meta.ruler;
  const isNew = !death.ending && !meta.deaths[death.key];
  if (!death.ending) meta.deaths[death.key] = (meta.deaths[death.key] || 0) + 1;
  if (death.key === 'hp_combat' && state.combat) {
    const id = state.combat.enemy.def.id;
    meta.killers[id] = (meta.killers[id] || 0) + 1;
  }
  const runDungeons = Object.keys(state.cleared).length;
  const gained = state.day + runDungeons * 12 + state.stats.slain + (isNew ? 15 : 0);
  meta.renown += gained;
  meta.renownTotal += gained;
  meta.totals.days += state.day;
  meta.totals.slain += state.stats.slain;
  meta.totals.gold += state.stats.goldEarned;
  meta.totals.dungeons += state.stats.dungeons;
  const isBest = state.day > meta.best.days;
  meta.best.days = Math.max(meta.best.days, state.day);
  meta.best.dungeons = Math.max(meta.best.dungeons, runDungeons);

  const epithet = epithetFor(r, death, state);
  const entry = { name: rulerTitle(r), base: r.name, g: r.g, epithet, days: state.day, death: death.key,
    deathTitle: death.title, dungeons: runDungeons, gen: meta.gen };
  meta.rulers.push(entry);
  meta.lastRuler = entry;
  meta.gen++;
  const fresh = checkUnlocks();
  meta.ruler = makeRuler();
  saveMeta();
  return { gained, isNew, isBest, fresh, entry };
}

/* ---- Wirkung von Relikt und Erbstück im Run ---- */
function relicActive(id) { return !!(state && state.dyn && state.dyn.relic === id); }
function relicMods() {
  return {
    dmg: relicActive('drachenzahn') ? 1 : 0,
    crit: relicActive('drachenzahn') ? 0.05 : 0,
    block: relicActive('ahnenschild') ? 2 : 0,
    torches: relicActive('fackelbuendel') ? 4 : 0,
  };
}

/** Kronenamulett: fängt einen Reichs-Sturz einmal ab (Wert springt zurück Richtung Mitte). */
function amuletSave(death) {
  if (!death || !relicActive('kronenamulett') || state.dyn.amuletUsed) return death;
  const k = ['army', 'faith', 'treasury'].find(x => death === DEATHS[`${x}_low`] || death === DEATHS[`${x}_high`]);
  if (!k) return death;
  state.dyn.amuletUsed = true;
  state.res[k] = state.res[k] <= 0 ? 30 : 70;
  Sound.play('victory');
  toast(`📿 Das Kronenamulett zerspringt — ${death.title} abgewendet!`, 3400);
  state.chronicle.push({ day: state.day, text: '<b>Das Kronenamulett</b> rettete die Krone.' });
  return null;
}

/** Wendet die getroffene Erben-Auswahl auf einen frischen Run an. */
function applyHeirStart() {
  const p = state.player;
  const want = heirPick.relic === null ? meta.lastRelic : heirPick.relic;
  state.dyn.relic = want && meta.unlocked[`relic:${want}`] ? want : null;
  meta.lastRelic = state.dyn.relic;
  if (state.dyn.relic === 'siegelring') p.gold += 40;
  if (state.dyn.relic === 'kraeutergurt') p.potions = [potionById('heiltrank'), potionById('heiltrank'), potionById('staerketrank')];
  const h = heirPick.heirloom;
  if (h) {
    const def = findGear(h.cat, h.id);
    const cost = def ? HEIRLOOM_COST[def.rarity] || 0 : 0;
    if (def && meta.renown >= cost) {
      meta.renown -= cost;
      p[slotKeyFor(h.cat)] = def;
      state.dyn.heirloom = { cat: h.cat, id: h.id };
    }
  }
  heirPick = { heirloom: null, relic: null };
  saveMeta();
}

/* ---- Darstellung ---- */
function renderRuler() {
  const r = meta.ruler;
  if (!r) return;
  $('portrait').textContent = r.g === 'f' ? '👸' : '🤴';
  $('portrait-name').textContent = `${rulerTitle(r)} von ${meta.house}`;
  const relic = state && state.dyn && state.dyn.relic ? startRelicById(state.dyn.relic) : null;
  const h = state && state.dyn && state.dyn.heirloom ? findGear(state.dyn.heirloom.cat, state.dyn.heirloom.id) : null;
  $('portrait-dyn').innerHTML = `Generation ${meta.gen} · ⚜️ ${meta.renown} Ruhm`
    + (relic ? `<br><span title="${relic.desc}">${relic.emoji} ${relic.name}</span>` : '')
    + (h ? `<br><span title="Erbstück der Ahnen">🏺 Erbstück: ${h.name}</span>` : '');
}

/** Erbe-Auswahl im Game-Over-Bildschirm. */
function renderHeirChoice() {
  const p = state.player;
  const opts = [['weapon', p.weapon], ['armor', p.armor], ['trinket', p.trinket]]
    .filter(([, d]) => d && HEIRLOOM_COST[d.rarity] > 0);
  const relics = START_RELICS.filter(r => meta.unlocked[`relic:${r.id}`]);
  if (heirPick.relic === null && meta.lastRelic && relics.some(r => r.id === meta.lastRelic)) heirPick.relic = meta.lastRelic;

  const heirHtml = opts.length ? opts.map(([cat, d]) => {
    const cost = HEIRLOOM_COST[d.rarity];
    const sel = heirPick.heirloom && heirPick.heirloom.id === d.id;
    const afford = meta.renown >= cost;
    return `<button type="button" class="dyn-opt ${sel ? 'sel' : ''}" data-heir="${cat}:${d.id}" ${afford ? '' : 'disabled'}>
      ${d.emoji} <span class="${rarityCls(d.rarity)}">${d.name}</span> <small>⚜️ ${cost}</small></button>`;
  }).join('') : '<span class="dyn-none">Nichts Wertvolles am Leib — nur gewöhnliche Ausrüstung.</span>';
  const relicHtml = relics.length ? relics.map(r =>
    `<button type="button" class="dyn-opt ${heirPick.relic === r.id ? 'sel' : ''}" data-relic="${r.id}" title="${r.desc}">${r.emoji} ${r.name}</button>`).join('')
    : '<span class="dyn-none">Noch keine Relikte — Meilensteine schalten sie frei.</span>';

  $('go-heir').innerHTML = `
    <div class="dyn-heir-title">Thronfolge: <b>${meta.ruler.g === 'f' ? '👸' : '🤴'} ${rulerTitle(meta.ruler)}</b> · ⚜️ ${meta.renown} Ruhm verfügbar</div>
    <div class="dyn-row"><span class="dyn-lbl">🏺 Erbstück</span>${heirHtml}</div>
    <div class="dyn-row"><span class="dyn-lbl">✨ Relikt</span>${relicHtml}</div>`;
  el.restartBtn.textContent = `⚜️ ${rulerTitle(meta.ruler)} besteigt den Thron`;
}

function renderDeathSummary(res) {
  const total = Object.keys(DEATHS).length;
  const have = Object.keys(meta.deaths).length;
  const r = res.entry;
  $('go-dynasty').innerHTML = `
    <div class="dyn-epitaph">${r.g === 'f' ? '👸' : '🤴'} ${r.name} <i>${r.epithet}</i> · ${meta.rulers.length}. Herrschaft des Hauses ${meta.house}</div>
    <div class="dyn-badges">
      <span class="dyn-badge gold">⚜️ +${res.gained} Ruhm</span>
      ${res.isNew ? `<span class="dyn-badge new">💀 Neue Todesart! ${have}/${total}</span>` : `<span class="dyn-badge">💀 Todesarten ${have}/${total}</span>`}
      ${res.isBest ? '<span class="dyn-badge new">🏆 Längste Herrschaft</span>' : ''}
    </div>
    ${res.fresh.length ? `<div class="dyn-unlocks">${res.fresh.map(f => `<div class="dyn-unlock">🔓 ${f.emoji} ${f.text}</div>`).join('')}</div>` : ''}`;
}

/** Ahnengalerie: Herrscherfolge, Todesarten-Sammlung, Freischaltungen. */
function renderGallery() {
  const deathTiles = Object.entries(DEATHS).map(([k, d]) => meta.deaths[k]
    ? `<div class="gal-tile got" title="${d.r || d.title}"><div class="gal-ico">${d.skull}</div><div class="gal-name">${d.title}</div><div class="gal-sub">${meta.deaths[k]}×</div></div>`
    : `<div class="gal-tile"><div class="gal-ico">❓</div><div class="gal-name">???</div><div class="gal-sub">unbekannt</div></div>`).join('');
  const relicTiles = START_RELICS.map(r => meta.unlocked[`relic:${r.id}`]
    ? `<div class="gal-tile got"><div class="gal-ico">${r.emoji}</div><div class="gal-name">${r.name}</div><div class="gal-sub">${r.desc}</div></div>`
    : `<div class="gal-tile"><div class="gal-ico">🔒</div><div class="gal-name">???</div><div class="gal-sub">${r.hint}</div></div>`).join('');
  const cardTiles = DYNASTY_CARDS.filter(c => c.unlock).map(c => meta.unlocked[c.unlock]
    ? `<div class="gal-tile got"><div class="gal-ico">${c.emoji}</div><div class="gal-name">${c.who}</div><div class="gal-sub">am Hof</div></div>`
    : `<div class="gal-tile"><div class="gal-ico">🔒</div><div class="gal-name">???</div><div class="gal-sub">${CARD_UNLOCK_HINT(c.unlock)}</div></div>`).join('');
  const rulers = meta.rulers.slice().reverse().map(r =>
    `<div class="gal-ruler"><span>${r.g === 'f' ? '👸' : '🤴'} <b>${r.name}</b> <i>${r.epithet}</i></span><span>${r.days} Tage · ${DEATHS[r.death] ? DEATHS[r.death].skull : '💀'} ${r.deathTitle}</span></div>`).join('')
    || '<div class="gal-ruler"><span>Noch ruht niemand in der Gruft.</span></div>';
  const killers = Object.entries(meta.killers).map(([id, n]) => {
    const d = ENEMIES[id] || BOSSES[id];
    return d ? `<span class="chip">${d.emoji} ${d.name} ${n}×</span>` : '';
  }).join('');

  $('gal-body').innerHTML = `
    <div class="gal-head">Haus ${meta.house} · Generation ${meta.gen} · ⚜️ ${meta.renown} Ruhm <small>(gesamt ${meta.renownTotal})</small>
      <br><small>Rekord: ${meta.best.days} Tage · ${meta.totals.days} Tage regiert · ${meta.totals.slain} Gegner · ${meta.totals.dungeons} Dungeons</small></div>
    <h3 class="panel-h">Todesarten ${Object.keys(meta.deaths).length}/${Object.keys(DEATHS).length}</h3>
    <div class="gal-grid">${deathTiles}</div>
    ${killers ? `<div class="chip-row gal-killers">Erschlagen von: ${killers}</div>` : ''}
    <h3 class="panel-h">Startrelikte</h3>
    <div class="gal-grid">${relicTiles}</div>
    <h3 class="panel-h">Figuren der Erben</h3>
    <div class="gal-grid">${cardTiles}</div>
    <h3 class="panel-h">Ahnenreihe</h3>
    <div class="gal-rulers">${rulers}</div>`;
}
const galleryOpen = () => !$('overlay-gallery').hidden;
function showGallery() { renderGallery(); $('overlay-gallery').hidden = false; }
function closeGallery() { $('overlay-gallery').hidden = true; }

function setupDynastyInput() {
  $('dynasty-btn').addEventListener('click', () => { Sound.play('click'); showGallery(); });
  $('gal-close').addEventListener('click', () => { Sound.play('click'); closeGallery(); });
  $('go-heir').addEventListener('click', (e) => {
    const b = e.target.closest('.dyn-opt');
    if (!b || b.disabled) return;
    Sound.play('click');
    if (b.dataset.heir) {
      const [cat, id] = b.dataset.heir.split(':');
      heirPick.heirloom = heirPick.heirloom && heirPick.heirloom.id === id ? null : { cat, id };
    } else if (b.dataset.relic) {
      heirPick.relic = heirPick.relic === b.dataset.relic ? '' : b.dataset.relic;
    }
    renderHeirChoice();
  });
}

/* ============================================================
   GAME OVER & NEUSTART
   ============================================================ */
const ENDINGS_KEY = 'kk-endings';
function loadEndings() { try { return JSON.parse(localStorage.getItem(ENDINGS_KEY)) || {}; } catch (e) { return {}; } }
function saveEnding(key) {
  const all = loadEndings();
  const isNew = !all[key];
  all[key] = (all[key] || 0) + 1;
  try { localStorage.setItem(ENDINGS_KEY, JSON.stringify(all)); } catch (e) {}
  return isNew;
}

/** Beendet den Run. endingKey gesetzt → eines der Enden statt eines Sturzes. */
function gameOver(death, endingKey = null) {
  state.mode = 'GAME_OVER';
  inputLocked = true;
  clearSave();               // toter Run soll nicht fortgesetzt werden
  Sound.play(endingKey && death.good ? 'victory' : 'gameover');
  const isNew = endingKey ? saveEnding(endingKey) : false;
  const found = Object.keys(loadEndings()).filter(k => ENDINGS[k]).length;
  el.overlayGameover.classList.toggle('ending', !!endingKey);
  el.overlayGameover.classList.toggle('ending-good', !!(endingKey && death.good));
  // An ending closes the reign like a death, but does not count as a cause of death.
  const dynRes = metaOnDeath(endingKey ? { ...death, key: `ending_${endingKey}`, ending: true } : death);
  renderDeathSummary(dynRes);
  renderHeirChoice();
  renderRuler();
  el.goSkull.textContent = death.skull || '💀';
  el.goTitle.textContent = endingKey ? `Ende: ${death.title}` : death.title;
  el.goReason.textContent = death.r;
  el.goEndings.innerHTML = `📜 Enden entdeckt: <b>${found}/${Object.keys(ENDINGS).length}</b>`
    + (isNew ? ' · <span class="new">Neues Ende!</span>' : '')
    + (endingKey ? '' : ' · Deine Entscheidungen öffnen andere Wege.');
  el.goStats.innerHTML = `
    <div class="go-stat"><div class="n">${state.day}</div><div class="l">Tage regiert</div></div>
    <div class="go-stat"><div class="n">${state.stats.dungeons}</div><div class="l">Dungeons bezwungen</div></div>
    <div class="go-stat"><div class="n">${state.stats.slain}</div><div class="l">Gegner besiegt</div></div>
    <div class="go-stat"><div class="n">${state.stats.goldEarned}</div><div class="l">Gold erbeutet</div></div>
    ${state.stats.abyssDepth ? `<div class="go-stat"><div class="n">${state.stats.abyssDepth}</div><div class="l">Abgrund-Tiefe (Rekord ${abyssBest()})</div></div>` : ''}`;
  el.overlayGameover.hidden = false;
  renderContext();
}

function restart() {
  initState();
  applyHeirStart();
  el.overlayGameover.hidden = true;
  el.combatLog.innerHTML = '';
  inputLocked = false;
  renderContext(); renderLeft(); renderRuler();
  dealCard(makeStoryCard(drawStoryDef(firstCardId())));
}

/** Erste Karte einer Herrschaft: die alte Königin für den Gründer, sonst die Krönung des Erben. */
const firstCardId = () => meta.gen > 1 ? 'kroenung' : 'mutter';

/* ============================================================
   SPEICHERN & FORTSETZEN — vollständiger Run-State in localStorage.
   Gesichert an jedem stabilen Punkt (dealCard); Karten werden aus einem
   serialisierbaren Deskriptor (state.view) deterministisch neu erzeugt.
   ============================================================ */
const SAVE_KEY = 'kk-save';
const SAVE_VERSION = 3;
const SAVE_COMPAT = [2, 3];   // v2-Stände laden weiter, Gedächtnis startet dann leer

const afterTag = (fn) => fn === dungeonVictory ? 'victory' : fn === abyssBossVictory ? 'abyss' : 'continue';
const afterFromTag = (tag) => tag === 'victory' ? dungeonVictory : tag === 'abyss' ? abyssBossVictory : dungeonContinue;
const findGear = (cat, id) => ({ weapon: WEAPONS, armor: ARMORS, trinket: TRINKETS }[cat] || []).find(x => x.id === id);

function itemToSave(it) {
  return it.cat === 'torch' ? { cat: 'torch', n: it.n } : { cat: it.cat, id: it.def.id };
}
function itemFromSave(s) {
  if (!s) return null;
  if (s.cat === 'torch') return { cat: 'torch', n: s.n };
  const def = s.cat === 'potion' ? potionById(s.id) : findGear(s.cat, s.id);
  return def ? { cat: s.cat, def } : null;
}
function offerToSave(o) {
  if (o.type === 'torch') return { type: 'torch', n: o.n, price: o.price };
  if (o.type === 'potion') return { type: 'potion', id: o.item.id, price: o.price };
  return { type: 'gear', cat: o.item.cat, id: o.item.def.id, price: o.price };
}
function offerFromSave(s) {
  if (s.type === 'torch') return { type: 'torch', n: s.n, price: s.price };
  if (s.type === 'potion') return { type: 'potion', item: potionById(s.id), price: s.price };
  return { type: 'gear', item: { cat: s.cat, def: findGear(s.cat, s.id) }, price: s.price };
}
function combatToSave(c) {
  const en = c.enemy;
  return {
    enemy: { id: en.def.id, hp: en.hp, maxHp: en.maxHp, block: en.block, charged: en.charged,
      statuses: en.statuses, pi: en.pi, phase2: en.phase2, heat: en.heat, healCd: en.healCd, quirkUsed: en.quirkUsed },
    elite: c.elite, boss: c.boss, affix: c.affix ? c.affix.id : null, dmgMul: c.dmgMul,
    round: c.round, focus: c.focus, combo: c.combo, pStatuses: c.pStatuses,
    intent: c.intent, log: c.log, after: afterTag(c.after),
  };
}
function combatFromSave(s) {
  const def = ENEMIES[s.enemy.id] || BOSSES[s.enemy.id];
  const en = { def, hp: s.enemy.hp, maxHp: s.enemy.maxHp, block: s.enemy.block, charged: s.enemy.charged,
    statuses: s.enemy.statuses, pi: s.enemy.pi, phase2: s.enemy.phase2, heat: s.enemy.heat, healCd: s.enemy.healCd, quirkUsed: s.enemy.quirkUsed };
  return { enemy: en, elite: s.elite, boss: s.boss, affix: s.affix ? AFFIXES.find(a => a.id === s.affix) : null, dmgMul: s.dmgMul || 1,
    after: afterFromTag(s.after), round: s.round, focus: s.focus, combo: s.combo,
    pStatuses: s.pStatuses, playerBlocked: false, playerBlockVal: 0, intent: s.intent, log: s.log };
}

/** Schreibt den kompletten Run-State nach localStorage (No-Op bei Game Over / kein Storage). */
function persist() {
  if (!state || state.mode === 'GAME_OVER') return;
  try {
    const p = state.player;
    const snap = {
      v: SAVE_VERSION, mode: state.mode, day: state.day, res: state.res,
      player: {
        gold: p.gold, weapon: p.weapon.id, armor: p.armor.id, trinket: p.trinket ? p.trinket.id : null,
        potions: p.potions.map(x => x ? x.id : null), inventory: p.inventory.map(itemToSave), relics: p.relics,
      },
      relicPending: state.relicPending,
      cleared: state.cleared, flags: state.flags, pending: state.pending, seen: state.seen,
      quests: state.quests, prep: state.prep,
      cooldown: state.cooldown, memory: state.memory,
      lastStoryId: state.lastStoryId, chronicle: state.chronicle.slice(-40), stats: state.stats, view: state.view,
      dyn: state.dyn,
      dungeon: state.dungeon ? {
        defId: state.dungeon.def.id, level: state.dungeon.level, torches: state.dungeon.torches,
        steps: state.dungeon.steps, run: state.dungeon.run,
        offers: state.dungeon.offers ? state.dungeon.offers.map(offerToSave) : null,
        companion: state.dungeon.companion, blessing: state.dungeon.blessing, spoils: state.dungeon.spoils,
        goldStart: state.dungeon.goldStart, lastRitesUsed: state.dungeon.lastRitesUsed,
        merchantText: state.dungeon.merchantText, mods: state.dungeon.mods, seenEvents: state.dungeon.seenEvents,
        phoenixUsed: state.dungeon.phoenixUsed, bossesSlain: state.dungeon.bossesSlain,
      } : null,
      combat: state.combat ? combatToSave(state.combat) : null,
      reward: state.reward ? { queue: state.reward.queue.map(itemToSave), after: afterTag(state.reward.after) } : null,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(snap));
  } catch (e) {}
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }

/** Stellt einen gespeicherten Run wieder her und deckt die aktuelle Karte auf. */
function loadSave() {
  let snap;
  try { const raw = localStorage.getItem(SAVE_KEY); if (!raw) return false; snap = JSON.parse(raw); }
  catch (e) { return false; }
  if (!snap || !SAVE_COMPAT.includes(snap.v) || snap.mode === 'GAME_OVER') { clearSave(); return false; }
  try {
    initState();
    state.mode = snap.mode; state.day = snap.day; state.res = snap.res;
    const P = snap.player, pl = state.player;
    pl.gold = P.gold;
    pl.weapon = findGear('weapon', P.weapon) || WEAPONS[0];
    pl.armor = findGear('armor', P.armor) || ARMORS[0];
    pl.trinket = P.trinket ? findGear('trinket', P.trinket) : null;
    pl.potions = P.potions.map(id => id ? potionById(id) : null);
    pl.inventory = P.inventory.map(itemFromSave).filter(Boolean);
    pl.relics = (P.relics || []).filter(relicById);
    state.relicPending = snap.relicPending || 0;
    state.cleared = snap.cleared; state.flags = snap.flags; state.pending = snap.pending; state.seen = snap.seen;
    state.quests = snap.quests || []; state.prep = snap.prep || null;
    state.cooldown = snap.cooldown || {}; state.memory = snap.memory || {};   // fehlen in v2-Ständen
    state.lastStoryId = snap.lastStoryId; state.chronicle = snap.chronicle; state.stats = { abyssDepth: 0, ...snap.stats };
    if (snap.dyn) state.dyn = snap.dyn;
    if (snap.dungeon) {
      state.dungeon = {
        def: dungeonById(snap.dungeon.defId), level: snap.dungeon.level, torches: snap.dungeon.torches,
        steps: snap.dungeon.steps, run: snap.dungeon.run,
        offers: snap.dungeon.offers ? snap.dungeon.offers.map(offerFromSave) : undefined,
        companion: snap.dungeon.companion || null, blessing: snap.dungeon.blessing || null,
        spoils: snap.dungeon.spoils || 0, goldStart: snap.dungeon.goldStart ?? state.stats.goldEarned,
        lastRitesUsed: !!snap.dungeon.lastRitesUsed,
        merchantText: snap.dungeon.merchantText, mods: snap.dungeon.mods || [], seenEvents: snap.dungeon.seenEvents || [],
        phoenixUsed: !!snap.dungeon.phoenixUsed, bossesSlain: snap.dungeon.bossesSlain || 0,
      };
    }
    if (snap.combat) state.combat = combatFromSave(snap.combat);
    if (snap.reward) state.reward = { queue: snap.reward.queue.map(itemFromSave).filter(Boolean), after: afterFromTag(snap.reward.after) };
    if (state.combat) el.combatLog.innerHTML = (state.combat.log || []).join('');
    renderContext(); renderLeft();
    rebuildCard(snap.view);
    return true;
  } catch (e) { clearSave(); return false; }
}

/** Erzeugt die zuletzt gezeigte Karte aus ihrem Deskriptor neu. */
function rebuildCard(view) {
  const v = view || { kind: 'story' };
  switch (v.kind) {
    case 'crossroad': dealCard(makeCrossroadCard(v.targetLevel, v.introText, v)); break;
    case 'omen': dealCard(makeOmenCard(v.pair, v.introText)); break;
    case 'relic': dealCard(makeRelicCard(v.opts, v.then)); break;
    case 'abyssgate': dealCard(makeAbyssGateCard()); break;
    case 'room': dealCard(makeRoomCard(v.roomType, v)); break;
    case 'merchant': dealCard(makeMerchantCard(v.idx || 0)); break;
    case 'antechamber': dealCard(makeAntechamberCard()); break;
    case 'boss': dealCard(makeBossCard()); break;
    case 'combat': dealCard(makeCombatCard()); break;
    case 'loot': dealCard(makeLootCard(state.reward.queue[0])); break;
    case 'prep': dealCard(state.prep ? makePrepCard(v.step || 0) : makeStoryCard(drawStoryDef())); break;
    case 'homecoming': dealCard(makeHomecomingCard({ amount: v.amount, keys: v.keys })); break;
    default: dealCard(makeStoryCard(storyDefById(v.id) || storyDefById(state.lastStoryId) || drawStoryDef('mutter'))); break;
  }
}

/* ============================================================
   INPUT — Pointer-Physik (Drag, Spring-Back, Fly-Out, 4 Richtungen)
   ============================================================ */
const drag = { active: false, sx: 0, sy: 0, dx: 0, dy: 0, raf: 0 };

function setupInput() {
  const card = el.swipeCard;

  card.addEventListener('pointerdown', (e) => {
    Sound.resume();   // Audio-Context beim ersten Nutzer-Gesture aktivieren
    if (inputLocked || state.mode === 'GAME_OVER') return;
    drag.active = true;
    drag.sx = e.clientX; drag.sy = e.clientY;
    drag.dx = 0; drag.dy = 0;
    card.classList.add('dragging');
    card.setPointerCapture(e.pointerId);
  });

  card.addEventListener('pointermove', (e) => {
    if (!drag.active) return;
    drag.dx = e.clientX - drag.sx;
    drag.dy = e.clientY - drag.sy;
    if (!drag.raf) drag.raf = requestAnimationFrame(applyDrag);
  });

  card.addEventListener('pointerup', finishDrag);
  card.addEventListener('pointercancel', finishDrag);

  el.retreatBtn.addEventListener('click', () => { Sound.play('click'); retreat(); });
  el.restartBtn.addEventListener('click', () => { Sound.play('click'); restart(); });
  el.tutStartBtn.addEventListener('click', () => { Sound.play('click'); closeTutorial(); });
  el.helpBtn.addEventListener('click', () => { Sound.play('click'); showTutorial(); });
  el.soundBtn.addEventListener('click', () => {
    Sound.setEnabled(!Sound.isEnabled());
    updateSoundBtn();
    if (Sound.isEnabled()) Sound.play('click');
  });

  // Inventar: Ausrüsten/Verkaufen per Button (Event-Delegation)
  el.invList.addEventListener('click', (e) => {
    const btn = e.target.closest('.inv-btn');
    if (!btn || btn.disabled) return;
    const idx = Number(btn.dataset.idx);
    if (btn.dataset.act === 'equip') equipFromInventory(idx);
    else sellFromInventory(idx);
  });

  // Tastatur: Pfeiltasten = Swipes, Enter/Leertaste = Neustart im Game Over
  document.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (tutorialOpen()) { // Overlay hat Vorrang: schließen, Rest blockieren
      if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); closeTutorial(); }
      return;
    }
    if (galleryOpen()) {
      if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); closeGallery(); }
      return;
    }
    const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
    if (map[e.key]) { e.preventDefault(); keySwipe(map[e.key]); }
    else if ((e.key === 'Enter' || e.key === ' ') && state.mode === 'GAME_OVER') restart();
  });
}

/** Löst eine Karte GENAU EINMAL auf — Schutz vor Doppel-Auswertung
    bei gemischter Maus-/Tastatur-Eingabe. */
function commitSwipe(card, dir) {
  if (card._resolved || inputLocked) return;
  card._resolved = true;
  inputLocked = true;
  clearPreview();
  flyOut(dir).then(() => card.onResolve(dir));
}

/** Löst einen Swipe per Tastatur aus — mit denselben Regeln wie per Maus. */
/** Erlaubte Swipe-Richtungen der aktuellen Karte (Kampf: alle vier, Reliktwahl: drei). */
function allowedDirs(card = state.currentCard) {
  if (state.mode === 'COMBAT') return ['left', 'right', 'up', 'down'];
  return (card && card.dirs) || ['left', 'right'];
}
const vertAllowed = () => allowedDirs().some(d => d === 'up' || d === 'down');

function keySwipe(dir) {
  if (inputLocked || drag.active || state.mode === 'GAME_OVER' || !state.currentCard) return;
  if (!allowedDirs().includes(dir)) return;
  const card = state.currentCard;
  if (card.canSwipe) {
    const chk = card.canSwipe(dir);
    if (chk !== true) { toast(chk); return; }
  }
  const ov = { left: el.ovLeft, right: el.ovRight, up: el.ovUp, down: el.ovDown }[dir];
  ov.style.opacity = 1;
  drag.dx = dir === 'left' ? -80 : dir === 'right' ? 80 : 0;
  drag.dy = dir === 'up' ? -80 : dir === 'down' ? 80 : 0;
  commitSwipe(card, dir);
}

function applyDrag() {
  drag.raf = 0;
  if (!drag.active) return;
  const dy = drag.dy * (vertAllowed() ? 0.9 : 0.3);
  const rot = clamp(drag.dx * 0.05, -14, 14);
  el.swipeCard.style.transform = `translate(${drag.dx}px, ${dy}px) rotate(${rot}deg)`;
  updateOverlays();
}

function candidateDir() {
  const w = el.swipeCard.offsetWidth, h = el.swipeCard.offsetHeight;
  if (vertAllowed() && Math.abs(drag.dy) > Math.abs(drag.dx)) {
    return { dir: drag.dy < 0 ? 'up' : 'down', ratio: Math.abs(drag.dy) / (h * CONFIG.swipeY) };
  }
  return { dir: drag.dx < 0 ? 'left' : 'right', ratio: Math.abs(drag.dx) / (w * CONFIG.swipeX) };
}

function updateOverlays() {
  const { dir, ratio } = candidateDir();
  const o = clamp(ratio, 0, 1);
  el.ovLeft.style.opacity = dir === 'left' ? o : 0;
  el.ovRight.style.opacity = dir === 'right' ? o : 0;
  el.ovUp.style.opacity = dir === 'up' ? o : 0;
  el.ovDown.style.opacity = dir === 'down' ? o : 0;

  // Story-Vorschau: betroffene Ressourcen pulsieren
  const card = state.currentCard;
  RES_KEYS.forEach(k => $(`res-${k}`).classList.remove('preview'));
  if (card && card.preview && ratio > 0.3 && (dir === 'left' || dir === 'right')) {
    (card.preview[dir] || []).forEach(k => $(`res-${k}`).classList.add('preview'));
  }
}

function clearPreview() {
  RES_KEYS.forEach(k => $(`res-${k}`).classList.remove('preview'));
  [el.ovLeft, el.ovRight, el.ovUp, el.ovDown].forEach(o => o.style.opacity = 0);
}

function finishDrag(e) {
  if (!drag.active) return;
  drag.active = false;
  if (drag.raf) { cancelAnimationFrame(drag.raf); drag.raf = 0; }
  if (inputLocked) { springBack(); return; } // Auflösung läuft bereits (z. B. per Tastatur)

  const { dir, ratio } = candidateDir();
  const passed = ratio >= 1;
  const validDir = passed && allowedDirs().includes(dir);

  if (!validDir) { springBack(); return; }

  const card = state.currentCard;
  if (card.canSwipe) {
    const chk = card.canSwipe(dir);
    if (chk !== true) { toast(chk); springBack(); return; }
  }

  commitSwipe(card, dir);
}

function springBack() {
  el.swipeCard.classList.remove('dragging');
  el.swipeCard.style.transform = 'translate(0,0)';
  clearPreview();
}

function flyOut(dir) {
  const card = el.swipeCard;
  Sound.play('swipe');
  card.classList.remove('dragging');
  card.classList.add('flying');
  const W = window.innerWidth, H = window.innerHeight;
  let tx = drag.dx, ty = drag.dy, rot = 0;
  if (dir === 'left') { tx = -W * 0.75; ty = drag.dy * 1.4; rot = -26; }
  if (dir === 'right') { tx = W * 0.75; ty = drag.dy * 1.4; rot = 26; }
  if (dir === 'up') { ty = -H * 0.9; tx = drag.dx * 1.4; rot = drag.dx * 0.02; }
  if (dir === 'down') { ty = H * 0.9; tx = drag.dx * 1.4; rot = drag.dx * 0.02; }
  card.style.transform = `translate(${tx}px, ${ty}px) rotate(${rot}deg)`;
  return wait(CONFIG.flyMs);
}

/* ============================================================
   INIT
   ============================================================ */
function init() {
  bindDom();
  setupInput();
  Sound.load();
  updateSoundBtn();
  loadMeta();
  setupDynastyInput();
  initState();
  if (loadSave()) {
    renderRuler();
    // Laufender Run wird fortgesetzt (ohne Tutorial-Overlay)
    toast('⚜️ Herrschaft fortgesetzt', 2600);
  } else {
    if (meta.gen > 1) applyHeirStart();   // Erbe nach Reload ohne Auswahl: zuletzt gewähltes Relikt
    renderContext();
    renderLeft();
    renderRuler();
    dealCard(makeStoryCard(drawStoryDef(firstCardId())));
    if (meta.gen === 1) showTutorial();   // Ein-Seiten-Erklärung über der ersten Karte
  }
}

function updateSoundBtn() {
  const on = Sound.isEnabled();
  el.soundBtn.textContent = on ? '🔊' : '🔇';
  el.soundBtn.title = on ? 'Ton aus' : 'Ton an';
}

document.addEventListener('DOMContentLoaded', init);

/* Dev-Hook (nur zum Testen/Debuggen, kein Spiel-Code) */
window.__kk = {
  get state() { return state; },
  enterDungeon,
  fight: (id, opts = {}) => startCombat(makeEnemyInstance(id, opts), opts),
  gold: (n) => { state.player.gold += n; renderLeft(); },
  hp: (n) => { state.res.hp = clamp(n, 0, 100); renderResources(); },
  die: (key) => gameOver(DEATHS[key]),
  win: () => { if (state.combat) { state.combat.enemy.hp = 0; victory(); } },
  next: () => dungeonContinue(),
  res: (k, v) => { state.res[k] = clamp(v, 0, 100); renderResources(); },
  day: (n) => { state.day = n; renderContext(); },
  draw: (id) => dealCard(makeStoryCard(drawStoryDef(id))),
  pool: () => storyPool().map(c => c.id),
  deck: STORY_DECK, endings: ENDINGS, npcs: NPCS,
  flag: (f, on = true) => { if (on) state.flags[f] = true; else delete state.flags[f]; },
  favor: (npc, v) => { (state.memory[npc] = state.memory[npc] || { favor: 0, last: '', day: 0 }).favor = v; },
  equip: (id) => {
    const item = WEAPONS.find(w => w.id === id) || ARMORS.find(a => a.id === id) || TRINKETS.find(t => t.id === id);
    if (item) { state.player[WEAPONS.includes(item) ? 'weapon' : ARMORS.includes(item) ? 'armor' : 'trinket'] = item; renderLeft(); }
  },
  save: () => persist(),
  relic: (id) => { if (relicById(id) && !hasRelic(id)) state.player.relics.push(id); renderLeft(); },
  relicChoice: () => { state.relicPending++; dungeonContinue(); },
  mod: (id) => { if (state.dungeon) addMod(id); },
  event: (i) => dealCard(makeRoomCard('event', { eventIdx: i })),
  room: (type) => dealCard(makeRoomCard(type)),
  reload: () => { initState(); return loadSave(); },
  raw: () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; } },
  clearSave, hasSave,
  get meta() { return meta; },
  resetMeta: () => { meta = freshMeta(); meta.ruler = makeRuler(); saveMeta(); renderRuler(); },
  gallery: () => showGallery(),
  prep: (id) => startPrep(id),
  quest: (id) => { acceptQuest(id); renderContext(); },
  sound: (on) => { Sound.setEnabled(on); updateSoundBtn(); },
};

})();
