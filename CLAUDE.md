# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Fogcutter — a PWA "decision prosthetic" for people with cognitive fog. Vanilla HTML/CSS/JS, **no build step, no framework**. The design source of truth is `design_handoff_fogcutter/` (its README specifies every screen, token, and behavior; `Fogcutter Prototype.dc.html` is the hi-fi reference). Deployed at https://fogcutter.vercel.app via pushes to `main`.

## Commands

```sh
npm run serve                                        # local server on :4173 (python3 http.server)
npm test                                             # Playwright E2E (spawns the server itself)
npx playwright test -g "stall"                       # single test by title substring
BASE_URL=https://fogcutter.vercel.app npx playwright test   # run suite against production
```

Test gotcha: the app runs everything off a 1-second `setInterval`. Use `page.clock.runFor()` to advance time in tests — `clock.fastForward()` fires repeating timers at most once and countdowns silently stall.

## Architecture

- `js/app.js` — the entire app. One `state` object persisted to localStorage (`fogcutter-state`); screens are template-literal functions (`tonightHTML()` etc.) rendered by `renderScreen()` into `#screen`; all clicks route through one delegated listener dispatching to the `ACTS` map via `data-act` attributes.
- **Render model:** structural changes do a full-screen `innerHTML` re-render; the 1s `tick()` instead does surgical DOM updates (countdown digits, progress bar width, stall ring) so entry animations don't replay and focused inputs don't lose focus. Inputs are uncontrolled — values are read on action, and `input` events write state without re-rendering. Preserve this split when adding features.
- **Time:** `rollover()` resets swaps/lock at local midnight and the cancel tally weekly (`dayKey`/`weekKey` in state). Timers only tick while their screen is visible (matches the prototype). Hash deep-links (`#stall` etc.) select the boot screen.
- `css/app.css` — all design tokens as `--fc-*` custom properties; light theme is the single `fc-light` class on `<html>`. Dim text always derives from the ink token via the `--inkNN` `color-mix` scale — never hardcoded rgba.
- `sw.js` — cache-first app shell + Google Fonts. **Bump the `CACHE` version string whenever shipping asset changes**, or installed clients keep serving the old files.

## Design constraints (acceptance criteria, not suggestions)

The handoff's anti-features ARE the product — don't "improve" them away: no snooze, no fourth option anywhere (max 3 choices), no reopening a locked plan, no guilt streaks, cancels are counted not shamed. Exactly one orange element per screen state (the next action). Motion is deliberately mechanical: no springs or bounce, and `prefers-reduced-motion` disables all of it. Type is Anton (display, all-caps) / IBM Plex Mono (system voice) / Archivo (content); radius 9–10px, never square, never pill; hit targets ≥44px.

## Known v1 gaps (intentional, see README)

Slot pools, morning micro-steps, and the two stall options are demo content from the prototype — the handoff defines no entry UI for them. Push notifications (the 07:20 trigger) are out of scope.
