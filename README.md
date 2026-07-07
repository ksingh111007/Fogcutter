# Fogcutter

A decision prosthetic for foggy brains — a PWA recreated from the design handoff in
`design_handoff_fogcutter/` (see its README for the full design rationale).

It does not help you decide; it makes sure deciding already happened:
**Tonight** locks tomorrow (3 slots, 2 swaps) → **Morning** starts itself on a countdown
(the first two minutes count as done) → **Stall** breaks mid-day freezes with a clock and
a coin → **Triage** sorts everything with one question: *what dies without care today?*

## Run it

Any static file server works; a service worker needs `localhost` or HTTPS:

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

Installable as a PWA (Add to Home Screen); works fully offline after the first load.
State (inbox, plan, graveyard, theme) persists in `localStorage`.

## Structure

- `index.html` — app shell (chrome chips, screen container, toast, nav)
- `css/app.css` — design tokens (dark/light via `--fc-*` custom properties) + components
- `js/app.js` — all screens, timers, and state; no framework, no build step
- `sw.js` — offline cache (app shell + Google Fonts)
- `manifest.webmanifest`, `icons/` — install metadata

## Known gaps vs. the handoff (v1 scope)

- The Tonight slot pools, morning micro-steps, and the two Stall options are the demo
  content from the prototype — the handoff defines no UI for entering them.
- Push notifications (the 07:20 trigger) are out of scope for a plain PWA v1; timers only
  run while the app is open, as in the prototype.
