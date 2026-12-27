# Quirk

Mobile web app (PWA) that keeps score for the tile game Qwirkle: tally marks
and total per player, a sound and the spoken name when the next player is up.
Static files on GitHub Pages at <https://quirk.patrick-banholzer.de/>, all data
on the device. Rules, screens, decisions and milestones are in `docs/plan.md`
(German, approved 2026-12-27).

## Ground rules

- Talk to the user in German. The UI is German and English, all of its texts are
  in `app/js/texts.js`, always in both. Code, comments and commit messages are
  English.
- Asked for by the user: pill-shaped buttons, bright colours like the tiles,
  tally marks plus total, late players can join during round 1.
- No backend, no third-party requests, no tracking, no framework, no build step.
- **This repo is public.** No home network details, no private data, no photos
  of the printed rules, no Qwirkle logo.
- Pushing `main` runs the tests and deploys `app/`. Nothing outside `app/` is
  served.
- Saved games are bound to the address, so the domain must not change.

## Commands

    npm ci
    npm test                             # unit and browser tests, system Chrome
    python3 -m http.server -d app 8080   # local preview
    npm run qr                           # redraw app/qr.svg and both PDF cards
    npm run shots                        # retake the README's screenshots

## Learned the hard way

- **Voices on iOS:** Safari offers only the preinstalled voices, some twice under
  one name. The "super-compact" one sounds dull; only `voiceURI` tells.
- **The list of voices on iOS** is empty at first and for a while after every
  change; "voiceschanged" says when it is there. `speech.js` keeps the last good
  list. Seen on 2026-12-27: the choice of voices vanished after a tap on a voice.
- **Sound on iOS:** the user heard the motif only in the first round. A kept audio
  context can go silent there while it still says "running", so `sound.js` makes
  a new one per sound. Settings → *Ton-Protokoll* shows the state and clock of
  the old and the new context; ask for it if sound fails again. The user confirmed
  on 2026-12-27 that this fixed it.
- **Haptics on iOS:** no `navigator.vibrate`. A switch (`<input type="checkbox"
  switch>`) ticks when a finger taps it or its label, not on a click by script
  (since iOS 26.5). So an invisible one covers each points key (`pointKey` in
  `js/app.js`). No test can feel that; only the phone tells.
- **Blur at the top on iOS:** the strip `#edge` keeps it away, see `app.css`. Keep
  it fixed, opaque and full width, put nothing fixed over the top centre, and
  never add `apple-mobile-web-app-status-bar-style`. Only the installed app on a
  phone shows whether the blur is gone.
- **Install hint:** floats on the start page only, never over a game, and comes
  back two weeks after being closed. iOS cannot install from a page, so it shows
  the way there. In Safari 27 that is three lines, Share, "Mehr anzeigen", Home
  Screen (seen on the user's phone); older versions get a general text. Chrome on
  Android gets a button (`js/install.js`).
- **Updates:** the page switches to a new version only while no game is running
  (`js/offline.js`). While Playwright is attached, Chrome never lets the new
  service worker take over, so the test checks what the page asks for. In an
  ordinary Chrome the switch takes about a second.
- **A new file in `app/` must be listed in `sw.js`.** A test checks that.
- **Close test servers with `t.after`,** or a failing test keeps Node running.
