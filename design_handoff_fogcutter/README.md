# Handoff: Fogcutter — a decision prosthetic for foggy brains

## Overview
Fogcutter is a mobile app for people with Cognitive Disengagement Syndrome (CDS — mental fog, slowed processing, initiation failure). It does not help the user decide; it makes sure deciding already happened. The core loop: decide tomorrow **tonight** (clear window) → **morning** executes on a self-starting timer → **stall breaker** resolves mid-day freezes → **triage** collapses everything else into one sorting question that feeds tonight.

The design rests on four researched rules:
- **R1 — Three options, never more** (Hick's law; CDS-slowed processing pays per alternative)
- **R2 — Pre-decide in clear windows** (decision fatigue; fog-hours execute, never deliberate)
- **R3 — The timer starts, not you** (Buridan; symmetry must be broken externally)
- **R4 — One sorting question** (Larrey's triage: "what dies without care today?")

## About the Design Files
The files in this bundle are **design references created in HTML** — interactive prototypes showing intended look and behavior, NOT production code to copy directly. The task is to **recreate these designs in the target codebase's environment** (SwiftUI / Kotlin / React Native / Flutter — whichever the team uses) with its established patterns. If no codebase exists yet, this is a personal-productivity mobile app: native iOS (SwiftUI) or React Native + Expo are sensible defaults given the reliance on local notifications and timers.

## Fidelity
**High-fidelity.** Colors, typography, spacing, copy, and interactions in `Fogcutter Prototype.dc.html` are final design intent. Recreate pixel-perfectly. (`Too Many Factors.dc.html` is the exploration canvas — background reference only.)

## Screens / Views

### 1. First Run — Capture
- **Purpose:** Empty the user's head in ≤60 seconds. No dates, no priorities.
- **Layout:** Dark (#14110C) full screen. Header label, Anton headline "EMPTY YOUR HEAD. / WE'LL SORT IT LATER.", mono explainer, input row (text field + ADD button, 48px min height), captured list (rows with orange diamond bullet), bottom CTA.
- **Behavior:** Enter key or ADD appends item; items land in the Triage inbox. CTA is disabled-gray (`linear-gradient(180deg,#8A8172,#6E6659)`) until ≥1 item, then orange, label switches "ADD ONE THING TO START" → "DONE — SET UP TONIGHT" → navigates to Tonight.

### 2. Tonight (R2)
- **Purpose:** The clear-headed evening self plans tomorrow, then locks it.
- **Layout:** Orange mono eyebrow "CLEAR WINDOW · 21:40", Anton title, sorting-question card (question in Archivo 600 14px; answer chip = light cream gradient card with orange diamond), three slot rows (MORNING / MIDDAY / EVENING), swaps counter, LOCK TOMORROW CTA + fine print "LOCKS AT MIDNIGHT. FOG-YOU CANNOT REOPEN IT."
- **Behavior:** Tapping a slot cycles its task from a 3-item pool and decrements a shared swap budget (2). At 0 swaps, taps flash "NO SWAPS LEFT — THAT'S THE FEATURE". Lock: button turns gray "LOCKED · SEE YOU AT 07:00", auto-navigates to Morning after 1.2 s. Locked slots flash "LOCKED. FOG-YOU CANNOT REOPEN IT."

### 3. Morning (hero screen) — five states
- **No-lock fallback** (locked == false): "NOTHING WAS LOCKED LAST NIGHT." + two options only: primary "RUN YESTERDAY'S PLAN" (locks and starts the countdown) and outline "30-SECOND LOCK" (jumps to Tonight with toast "30 SECONDS. PICK, DON'T PONDER."). Fine print: "EITHER WAY, THE COUNTDOWN STARTS. NO THIRD OPTION."
- **Countdown (auto-ignition):** giant orange Anton timer (84px, from 0:47), task in Anton 34px, mono caption "The timer opens the form for you at zero. / You don't have to start. You have to stop it." Primary CTA "GO NOW INSTEAD". Below: hold-to-cancel bar — press-and-hold 3 s, orange fill shows progress, releasing resets. Cancels are counted and displayed.
- **Running (ignited):** pulsing eyebrow "IGNITED · JUST THE FIRST TWO MINUTES", task title, **micro-step card** (One-Step pattern): shows exactly one step ("STEP 1 OF 3 · ONLY THIS EXISTS" + step text + NEXT button). Progress bar 0→2:00; at 2:00 the task **counts as done automatically**. CTA "MARK IT SENT".
- **Cancelled:** dimmed "CANCELLED. / COUNTED." + weekly cancel tally + outline "RE-ARM THE TIMER". No shame language.
- **Done:** orange diamond, "ONE OF THREE.", "NOTHING ELSE UNTIL MIDDAY. / GO LIVE YOUR LIFE."

### 4. Stall Breaker (R3)
- **Purpose:** Resolve a mid-day freeze between exactly two options.
- **Layout:** Conic-gradient ring timer (150px, orange arc drains with time) counting from 2:00, two option cards, coin-flip row at bottom.
- **Behavior:** Tap an option to make it the leader (orange border + tint + LEADING badge). At 0:00 the leader wins → decision screen: "THE CLOCK DECIDED" + winner in Anton + "A MEDIOCRE DECISION, MADE. / BEATS A PERFECT ONE, PENDING." + CTA "GO DO IT". Coin: tap spins (rotateY 0.5s loop, ~1.4 s), randomly sets leader, then shows the flinch prompt: "DISAPPOINTED? PICK THE OTHER — THAT WAS THE ANSWER." No new options can be added mid-stall.

### 5. Triage (R4)
- **Purpose:** Sort the inbox with one question: "WHAT DIES WITHOUT CARE TODAY?"
- **Layout:** Unsorted rows each with three actions (TODAY orange / WAIT outline / DIE dashed), then DIES TODAY (max 3, cream cards), CAN WAIT (dim rows), LET DIE graveyard counter ("34 things let die so far." / "NOTHING HAPPENED.").
- **Behavior:** TODAY caps at 3 → toast "MAX 3 — SOMETHING MUST WAIT". DIE removes the item and increments the graveyard (append-only) → toast "LET DIE. NOTHING WILL HAPPEN. THAT'S THE POINT." Tapping a sorted item returns it to unsorted. Empty inbox state: "INBOX EMPTY. / NOTHING TO SORT. GO OUTSIDE."

### Navigation & Chrome
Bottom bar, four mono tabs (TONIGHT / MORNING / STALL / TRIAGE), active = orange text + 2px orange top border, inactive = 40% ink. Toasts appear above the nav (orange gradient card, 2.2 s).
Two floating chips top-right (mono 9px, 1px hairline border, 6px radius): **? MANUAL** opens the manual page (chip becomes ✕ CLOSE), **INVERT** toggles the theme. Screen eyebrow labels reserve 150px right padding so long labels wrap instead of colliding with the chips.

### 6. Manual (how-to page)
Opened via the ? chip from anywhere; returns to the previous screen. Content: eyebrow "THE MANUAL · 90 SECONDS", Anton title "HOW TO CUT FOG.", five numbered hairline cards (01 TONIGHT, 02 MORNING, 03 STALL, 04 TRIAGE, 05 WHY — orange Anton number + Archivo 600 heading + mono body), an inverse card "WHAT THIS APP REFUSES TO DO — NO SNOOZE. NO FOURTH OPTION. NO REOPENING A LOCKED PLAN. NO GUILT STREAKS.", and a GOT IT CTA.

### Reasons ("WHY") — meaning attached to tasks
- **Tonight:** a single-line input inside the sorting-question card ("Why it matters — one line for fog-you…", dashed underline style, transparent bg).
- **Morning countdown:** if set, the reason renders as a quote block — 2px orange left border, “…” in Archivo, attribution "— YOU, LAST NIGHT, CLEAR-HEADED" in mono caps.
- **Triage:** tap a task name to open an inline reason input (Enter or SET saves). Items show "WHY: …" in orange mono when set, or "NO REASON YET · TAP TO NAME ONE" when not. Header hint: "CAN'T NAME A REASON TO KEEP IT? THAT'S THE ANSWER. LET IT DIE." Reasons persist through status changes.

### Theming (light/dark)
All colors resolve through CSS custom properties with dark fallbacks; the light theme is a single class override. Tokens: `--fc-bg` (#14110C / #F5F1E6), `--fc-ink` (#F2EDE2 / #1B1710), `--fc-hi` (inset highlight), `--fc-chip-bg/-ink/-line` (the accent card INVERTS: cream-on-dark ↔ dark-on-cream). All ink opacities are derived via `color-mix(in srgb, var(--fc-ink) N%, transparent)` — implement as an opacity scale on the ink token, not hardcoded rgba. Orange accent, gradients, and on-orange text (#14110C) are constant across themes. Preference persists (localStorage key `fogcutter-theme`); the device status bar follows the theme.

## Notifications (the real product surface)
The 07:20 push IS the trigger; the screen is secondary. Exact copy:

| Trigger | Title | Body |
|---|---|---|
| Morning, daily at wake time (default 07:20) | `0:47` | `Send the visa application. The timer is already running.` (title is the live countdown if the platform supports updating; else `FOGCUTTER`) |
| Evening lock reminder, 21:30 | `Clear window.` | `Lock tomorrow. 60 seconds, three slots.` |
| No-lock morning (no plan found at wake) | `Nothing was locked.` | `Run yesterday's plan? One tap.` (action button: RUN IT) |
| Drift check-in (see Research inputs) | `Still with me?` | `Tap if you're stalled. The clock will decide.` → deep-links to Stall Breaker |

Rules: max 1 morning + 1 evening push per day; drift check-ins only during user-defined work windows, max 3/day; every notification deep-links to its screen; no streak-guilt copy anywhere.

## Interactions & Behavior (summary)
- **Motion language (deliberately mechanical — no springs, no bounce):** every screen enters with an 8px rise + fade, 240ms ease-out (`fcRise`); countdown digits re-tick each second (3px rise + fade-from-25%, 350ms, keyed remount); run progress bar glides between ticks (`transition: width .95s linear`); hold-to-cancel fill tracks at 100ms; stall leader cards ease border-color 180ms; toasts and inline editors use the same rise at 180–200ms. Honor `prefers-reduced-motion` by disabling all of these plus the coin spin and IGNITED glow.
- All timers tick at 1 s. Countdown auto-ignites at 0 (configurable off). Run phase auto-completes at 2:00.
- Hold-to-cancel: pointer-down starts a 100 ms interval; 30 ticks (3 s) → cancelled. Pointer-up/leave resets fill to 0.
- Buttons: gradient face, 1px darker border, inset top highlight; active state = translateY(1px) + reduced shadow. Hover (where applicable) = brighter border.
- Coin spin pauses the stall clock while spinning.
- Reduced motion: replace countdown pulse, coin spin, and IGNITED glow with static states.

## State Management
- `screen`: firstrun | tonight | morning | stall | triage | manual (manual stores `prevScreen` to return to)
- `theme`: dark | light (persisted); `why`: string (day's headline reason); per-item `reason` strings; `editingId`/`reasonDraft` for inline reason editing
- Tonight: `slotIdx[3]`, `swapsLeft` (resets daily), `locked` (resets at day boundary)
- Morning: `mPhase` (countdown | running | cancelled | done), `countdown`, `runSecs`, `cancels` (weekly reset)
- Stall: `stallSecs`, `leader`, `stallDecided`, coin spinning flag
- Triage: `items[{id,name,status}]` (unsorted | today | wait), `graveyard` counter (append-only, persisted forever)
- Persistence: local-first (the app must work offline at 07:20). Day boundary = user's local 00:00; DST handled by scheduling against local wall-clock time.

## Anti-features (acceptance criteria — these ARE the product)
1. No snooze on the morning timer. Cancel exists, is honest, and is counted.
2. No adding options mid-stall. Two options entered the room; one leaves.
3. No reopening a locked plan. Swaps are finite (2/day) and shared.
4. Never more than 3 options visible for any decision, anywhere.
5. No streaks that punish a missed day. The graveyard celebrates NOT doing things.
6. Exactly one orange element per screen state = the next action.

## Design Tokens
- **Colors:** bg `#14110C`; ink `#F2EDE2`; accent `#FF4F00`; accent gradient `linear-gradient(180deg,#FF7A33 0%,#F04E00 50%,#DD4000 100%)`; accent border `#B93600`; disabled gradient `#8A8172→#6E6659`; cream card `linear-gradient(180deg,#FBF7EC,#EAE3D2)` with ink text `#14110C`; hairlines `rgba(242,237,226,.22–.3)`.
- **Type:** Anton (display/statements — 84/40/34/30/26/20px, all-caps); IBM Plex Mono (system voice — 8.5–12px, letter-spacing .1–.2em for labels, 1.6–1.8 line-height for captions); Archivo (content text — 13–15px, 400/600). No italics, no serifs in-app.
- **Radius:** 9px cards/buttons, 10px primary CTAs, 5–6px badges. Never fully square, never pill.
- **Elevation:** `inset 0 1px 0 rgba(255,255,255,.35)` top highlight on filled buttons (`,.08` on dark cards) + `0 2–3px 4–6px rgba(0,0,0,.4–.5)` drop.
- **Hit targets:** ≥44px. Spacing rhythm: 6/8/10/12/14/16/22/26px.

## Research inputs (from a parallel ideation session)
- **One-Step** → incorporated: the micro-step card in the Running state (one step visible, tap NEXT).
- **Momentum ramp** → validates the 2-minute ignition; keep 2:00-counts-as-done.
- **Drift Catch** → adopted as the *trigger* for the Stall Breaker (drift check-in notification), and as a v2 log of when fog hits hardest.
- **Fog journal / Arousal dial** → roadmap v2: the 4b "fog gauge" concept (task resizes to CLEAR/HAZY/SOUP cuts) as an optional morning step; 2-tap alertness logging.
- **Body-double sessions / Slow Replay / Catch-up cards** → out of scope for v1.

## Accessibility
- Verify `#14110C` text on the orange gradient (passes for large Anton text; check small mono labels — bump to `#0D0A07` if needed).
- Hold-to-cancel needs a VoiceOver alternative (double-tap-and-hold or an accessible cancel action).
- Timers must announce via accessibility live regions sparingly (once at 10 s remaining, not every tick).
- Support Dynamic Type for Archivo content text; Anton display may cap at +2 steps.

## Assets
No image assets. Fonts via Google Fonts: Anton, Archivo, IBM Plex Mono. The orange diamond bullet is a 10×10px rotated (45°) square, not an icon font.

## Files
- `Fogcutter Prototype.dc.html` — the interactive hi-fi prototype (all screens/states above; source of truth)
- `ios-frame.jsx` — device bezel used by the prototype (presentation only; not part of the app)
- `support.js` — prototype runtime (presentation only)
- `Too Many Factors.dc.html` — research/exploration canvas: the literature posters, the CDS synthesis (2a), concept sheet (3a), and rejected directions (turns 3–5). Background reference for design rationale.
