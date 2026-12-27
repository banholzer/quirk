<img src="app/icons/icon.svg" alt="" width="72" align="left">

# Quirk

**Keeps score for the tile game Qwirkle, on your phone.**

Der Punktezähler fürs Handy: antippen, wer wie viele Punkte legt, den Rest macht Quirk.

[![Tests and deploy](https://github.com/banholzer/quirk/actions/workflows/deploy.yml/badge.svg)](https://github.com/banholzer/quirk/actions/workflows/deploy.yml)

### ▶ [quirk.patrick-banholzer.de](https://quirk.patrick-banholzer.de/)

Open it in the browser and play, or install it from there to the home screen.
It speaks English and German: it starts in the language of the phone, and the
settings can change it.

| Who plays? | Tap the points | We have a winner |
|:---:|:---:|:---:|
| <img src="docs/screenshots/names.png" alt="Start page with four names, each with a colour and a shape, and a grip to change the order" width="250"> | <img src="docs/screenshots/counting.png" alt="A running game: tally marks and totals of four players, below them large keys for 2, 3, 4, 5 and Qwirkle 12 points" width="250"> | <img src="docs/screenshots/result.png" alt="The result: Ben wins with 28 points, with confetti" width="250"> |

## What it does

- **Tally marks and totals** for 2 to 6 players, each with a colour and a shape
  of their own, like the tiles.
- **Calls the next player:** a short motif for each player, then the name, spoken
  by the phone's own voice. Sound only, or silence, is one tap away.
- **Keys you can feel:** every points key knocks and ticks.
- **Forgiving:** undo step by step, or correct any older turn.
- **Late arrivals** can still join during the first round and catch up.
- **Changed seats?** Drag the names into the new order before the next game.
- **Works offline** and keeps the screen on while you play.
- **Private:** no account, no server, no tracking. All data stays on the device.
- **For the game box:** a [card with the QR code](app/quirk-qr-en.pdf) to print and
  put next to the rules.

## How a game works

1. **Enter the names** in seating order, then tap whoever starts: the player with
   the most matching tiles. The rule books break a tie differently: the oldest
   starts in English, the youngest in German.
2. **Tap once for each row** you scored. Quirk adds them up:

   | Your row has | You get |
   |---|---|
   | 2, 3, 4 or 5 tiles | one point per tile |
   | all 6 tiles, a Qwirkle | 12 points |

   Your tile completes a row of 4 and a row of 2 at once? Tap `4`, then `2`. If you
   swapped tiles instead, tap `0 points`.
3. **Tap `Done`.** The panel takes the colour of the next player, so everybody at
   the table can see whose turn it is, and the phone calls the name.
4. **Tap `End game and count final points`** when somebody has played the last
   tile. That player gets 6 extra points, and Quirk shows the ranking.
   `Rematch` starts again with the same players.

## Under the hood

Plain HTML, CSS and JavaScript modules: no framework, no dependencies in the app,
no build step. What is in `app/` is what gets served.

- **Only players and turns are stored,** in the browser's `localStorage`. Totals,
  rounds and whose turn it is are computed from them, which makes undo and
  corrections simple ([`game.js`](app/js/game.js)).
- **Next is whoever has had the fewest turns,** in table order. That is why a late
  player catches up without a special rule.
- **Sounds are synthesised** with Web Audio, the names are spoken with the Web
  Speech API. So there are no audio files ([`sound.js`](app/js/sound.js),
  [`speech.js`](app/js/speech.js)).
- **iPhones do not vibrate for web pages,** but their switches tick when tapped.
  An invisible one lies over each points key.
- **Every text** is in one file, once in each language ([`texts.js`](app/js/texts.js)).
- **A service worker** keeps a copy for offline use and changes to a new version
  only when no game is running ([`offline.js`](app/js/offline.js)).

The rules, decisions and findings along the way are in
[docs/plan.md](docs/plan.md) (German).

## Development

    npm ci
    npm test                             # unit and browser tests, needs Google Chrome
    python3 -m http.server -d app 8080   # then open http://localhost:8080
    npm run shots                        # retake the screenshots above

Pushing to `main` runs the tests and deploys to GitHub Pages.

## License

[MIT](LICENSE). Quirk is an unofficial fan project and has nothing to do with the
makers of Qwirkle. Qwirkle is a trademark of its owner.
