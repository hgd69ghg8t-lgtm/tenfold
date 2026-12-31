# Tenfold

A free, cosy card game of sets, runs and lucky wilds, made for phones. No ads, no lives, no timers, no purchases, no accounts. After the first visit it works offline, and it can be added to the home screen like an app.

Tenfold is an original game: its name, artwork, characters, sounds and levels were made for this project. It belongs to the long-standing rummy family of card games.

## What's in it

- **Journey**: 120 short levels across four illustrated worlds, with one to three stars each and a boss every fifth level. Losing costs nothing.
- **Classic**: a full match of ten stages (or a short five) against one to three computer players at three difficulty levels.
- **Mini games**: Block Pop and Merge Garden.

## How to play

1. **Draw** a card from the deck or the discard pile.
2. **Lay down** when your hand has what your goal asks for: sets (same number), runs (numbers in order) or cards of one colour.
3. **Add cards** to any group on the table once you have laid down.
4. **Discard** one card to finish your turn. Discard a Skip to make someone miss theirs.

The round ends when somebody runs out of cards. Everyone who laid down moves on to their next goal. Leftover cards cost points, and low scores are good. First to finish every goal wins. If nobody can possibly go out, the round is called.

Progress is saved in the browser, on that device only.

## Running it

It is a plain static site with no build step. Any web server works:

    python3 -m http.server 8080

Then open http://localhost:8080. For GitHub Pages, publish the `main` branch from the root folder.

## Working on it

| File | What it does |
| --- | --- |
| `js/engine.js` | Rules, scoring and turns. Classic stages are the `STAGES` list |
| `js/solver.js`, `js/ai.js` | Finding valid groups; computer players |
| `js/journey.js`, `js/map.js` | Level generation, stars and worlds; map screens |
| `js/table.js`, `js/ui.js` | Card table; home, menus and flow |
| `js/blockpop.js`, `js/mergegarden.js` | Mini games |
| `js/art.js` | All artwork, as inline SVG |
| `js/version.js` | The version number, shown on Home and in Settings |
| `sw.js` | Offline cache, named after the version |

**Shipping an update:** bump the number in `js/version.js` whenever any file changes. That is what tells phones to fetch the new files; without it they keep the old ones. The update appears the next time the game is opened after it has downloaded. New files must also be added to the list in `sw.js`.

Run the tests (Node, no dependencies) with `node tests/run.js`. Adding `?debug` to the address exposes `window.tenfold` for testing. `tools/make-icons.cjs` redraws the icons.
