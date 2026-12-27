# Quirk

A score keeper for the tile game Qwirkle, as a web app for the phone:
<https://quirk.patrick-banholzer.de/>

It shows tally marks and the total per player, and calls the next player by
name. The interface is German. All data stays on the device.

**Status:** under construction. The plan is in [docs/plan.md](docs/plan.md)
(German).

## Development

No framework and no build step. Everything that is served is in `app/`.

    npm ci
    npm test                             # needs Google Chrome
    python3 -m http.server -d app 8080

Pushing to `main` runs the tests and deploys to GitHub Pages.

## License

[MIT](LICENSE). Unofficial fan project, not affiliated with the makers of
Qwirkle. Qwirkle is a trademark of its owner.
