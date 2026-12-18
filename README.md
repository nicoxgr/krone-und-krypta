# Krone & Krypta

Browser-Spiel: Swipe-Karten wie bei Reigns als Eingaberahmen, dahinter ein Dungeon-Crawler mit
eigenem Kampfsystem. Läuft ohne Build, ohne Framework, ohne Bild-Assets. Alles ist Emoji und CSS.

Live: https://nicoxgr.github.io/krone-und-krypta/

## Starten

Über den lokalen Server, Config `krone-und-krypta` in `.claude/launch.json` dieses Repos:

```bash
python3 -m http.server 8321 --directory .
```

**Nicht über `file://` testen.** Der Browser-Pane lädt dort CSS und JavaScript nicht nach, das Spiel
sieht dann kaputt aus, obwohl es das nicht ist.

Steuerung per Maus-Swipe oder Pfeiltasten. Der Knopf ❔ öffnet ein One-Pager-Tutorial.

## Aufbau

Genau drei Dateien, bewusst so gehalten:

| Datei | Inhalt |
|---|---|
| `index.html` | Gerüst und Overlays |
| `style.css` | Layout, Themes je Dungeon, Animationen |
| `script.js` | Spiellogik, Daten und Balancing in einer Datei |

Innerhalb von `script.js` liegen die Daten oben als Konstanten: `CONFIG` (Balancing), Waffen,
Rüstungen, Talismane, Tränke, `DUNGEONS`, Gegner mit ihren Angriffsmustern und das Story-Deck.

## Spielinhalt

Zwei Modi wechseln sich ab. Im **Story-Modus** entscheidet man per Links- oder Rechts-Swipe über
Karten, die auf Heer, Glaube, Schatzkammer und Leben wirken. Karten können Folgekarten auslösen,
zeitversetzt und über Flags verkettet. Ab Tag 3 erscheinen Portale in die Dungeons.

Entscheidungen haben Folgen: Gesetzte Flags schalten Karten frei, sperren andere oder ändern ihren
Text (`req`, `textIf`, `alt` im Story-Deck). Wiederkehrende Figuren haben ein **Gedächtnis**
(`npc` + `mood` je Seite): Ihre Gunst steht im Panel „Hof", und die Karte zeigt, woran sie sich
erinnern. Manche Wahl ist erst mit genug Gunst oder Vorgeschichte möglich (🔒). Mehrere Stränge
münden in eines von **neun Enden** (`ENDINGS`), gesammelt in `localStorage` unter `kk-endings`.
Gezogene Deck-Karten haben eine Abklingzeit (`CONFIG.storyCooldown`), dieselbe Figur kommt
frühestens nach `CONFIG.npcCooldown` Tagen wieder.

Im **Dungeon-Modus** geht es durch drei Stufen, die aufeinander aufbauen: Katakomben der
Vergessenen (5 Ebenen), Die Rostgießerei (7 Ebenen) und Der Neon-Hort (9 Ebenen), jeweils mit
eigenem Boss. Der Kampf nutzt alle vier Swipe-Richtungen für Blocken, Angreifen, Spezialfähigkeit
und Trank, dazu Fokus, Combos, Statuseffekte und Bossphasen. Fackeln begrenzen die Raumwechsel.
Das Inventar hat sechs Plätze, Beute rüstet direkt an und das Alte rutscht nach.

Die **Dynastie** überdauert den Tod: Nach jedem Sturz besteigt ein Erbe den Thron (eigener Name,
Ordnungszahl, Beiname des Vorgängers). Jeder Tod bringt ⚜️ Ruhm und füllt die Sammlung der neun
Todesarten. Jede neue Todesart schaltet eine Figur frei, die nur Erben begegnet, Generation 3 und 5
weitere. Meilensteine schalten Startrelikte (`START_RELICS`) frei (eines pro Herrschaft wählbar). Ein getragenes
Ausrüstungsstück kann gegen Ruhm als Erbstück weitergegeben werden. Übersicht über 📜 Ahnengalerie.
Gespeichert unter `kk-dynasty`, getrennt vom Run-Save.

Jede Expedition beginnt mit einer **Omen-Wahl** (zwei zufällige Run-Modifikatoren, einer wird angenommen).
Pro Dungeon gibt es neun Ereignisse (Glücksspiele, Abkürzungen, Kämpfe, Relikte), jeder Raumtyp hat
mehrere Texte, allgemein und je Dungeon. Nach Bossen und oft nach Elite-Siegen gibt es eine
**Reliktwahl aus drei** (dritte Option per Swipe nach oben); Relikte bleiben bis zum Tod.
Talismane bilden mit passenden Waffentypen **Synergien** (`SYNERGIES`, Waffen-`tags`).
Nach dem Chromdrachen öffnet sich der **Endlose Abgrund**: alle fünf Ebenen ein skalierter Boss,
danach Aufsteigen oder tiefer hinab mit einem weiteren Omen. Der Tiefenrekord liegt in
`localStorage` unter `kk-abyss-best` und überlebt den Tod.

Ton läuft über Web-Audio-Synthese, nur Effekte, kein Hintergrundpad. Der Mute-Zustand liegt in
`localStorage` unter `kk-sound`, der Spielstand unter `kk-save`.

## Entwickeln

Balancing ändert man ausschließlich über `CONFIG` und die Datenkonstanten, nicht verstreut im Code.

Zum Testen gibt es den Debug-Hook `window.__kk` mit `.state`, `.enterDungeon(id)`, `.next()`,
`.fight(id, opts)`, `.win()`, `.die(key)`, `.gold(n)`, `.hp(n)`, `.meta`, `.resetMeta()` und `.gallery()`.
Für die Story: `.draw(id)`, `.pool()`, `.flag(name, on)`, `.favor(npc, n)` sowie `.deck`, `.endings`
und `.npcs` zum Prüfen. Für Reich und Dungeon: `.prep(id)` und `.quest(id)`. Für die Dungeon-Varianz:
`.relic(id)`, `.relicChoice()`, `.mod(id)`, `.event(i)` und `.room(type)`. Schnellpfad zum ersten Boss:

```js
__kk.enterDungeon('katakomben'); __kk.state.dungeon.level = 3; __kk.next();
```

Der vollständige Prüfablauf inklusive Viewport, Cache-Trick und Kern-Loop steht in
`.claude/skills/verify/SKILL.md`. Nach Änderungen einmal durchlaufen, die Konsole muss leer bleiben.

Neue Systeme entstehen als Feature-Branch und werden nach `main` gemerged.

## Deployen

GitHub Pages baut aus `main`, Root, ohne Workflow. Nach dem Push baut Pages nicht immer von selbst
neu. Dann anstoßen mit:

```bash
gh api --method POST repos/nicoxgr/krone-und-krypta/pages/builds
```

Im Browser danach mit Cmd+Shift+R neu laden, sonst hängt der alte Stand im Cache.
