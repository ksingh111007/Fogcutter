'use strict';

/* ================== content (from the design prototype) ================== */
const POOLS = {
  morning: ['Send the visa application', 'Fill page one of the visa form', 'Email the visa lawyer'],
  midday: ['Call the pharmacy', 'Order the refill online', 'Text mom: pharmacy pickup'],
  evening: ['20 minutes: tidy the desk', '20 minutes: clear the inbox', '20 minutes: pack the gym bag']
};
const WHENS = ['MORNING', 'MIDDAY', 'EVENING'];
const KEYS = ['morning', 'midday', 'evening'];
const STEPS = ['Open the folder. That’s all.', 'Attach the PDF and the passport scan.', 'Hit send. Done.'];
const OPTS = ['Email the landlord now', 'Draft it, send tomorrow'];
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const CD_START = 47;      // morning countdown seconds
const ST_START = 120;     // stall clock seconds
const RUN_TOTAL = 120;    // at 2:00 the task counts as done
const HOLD_TOTAL = 30;    // 30 ticks x 100ms = 3s hold-to-cancel
const COIN_NOTE = 'WHILE IT SPINS, NOTICE THE FLINCH. THAT’S YOUR ANSWER.';

/* ================== state ================== */
const SAVE_KEY = 'fogcutter-state';

function dkey(d) { return d.toDateString(); }
function wkey(d) {
  const t = new Date(d); t.setHours(0, 0, 0, 0);
  t.setDate(t.getDate() - t.getDay()); // week starts Sunday
  return t.toDateString();
}

function defaults() {
  return {
    screen: 'firstrun', prevScreen: 'morning', firstRunDone: false,
    why: '', editingId: null,
    slotIdx: [0, 0, 0], swapsLeft: 2, locked: false, lockDay: null,
    mPhase: 'countdown', countdown: CD_START, runSecs: 0, stepIdx: 0,
    cancels: 0, weekKey: wkey(new Date()),
    stallSecs: ST_START, stallDecided: false, leader: 0,
    items: [], nextId: 100, graveyard: 0,
    dayKey: dkey(new Date())
  };
}

let state = load();
let holdIv = null, coinSpinning = false, coinNote = COIN_NOTE, noticeTo = null, lockTo = null, coinTo = null;
let resetArmed = false, resetTo = null, manualOpen = null;

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaults();
    const s = Object.assign(defaults(), JSON.parse(raw));
    if (!s.firstRunDone) s.screen = 'firstrun';
    else if (s.screen === 'firstrun' || s.screen === 'manual') s.screen = 'morning';
    return s;
  } catch (e) { return defaults(); }
}
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
}

/* Day boundary = local midnight; swaps and the lock reset, cancels reset weekly. */
function rollover() {
  const today = dkey(new Date());
  if (state.dayKey !== today) {
    const yesterday = dkey(new Date(Date.now() - 864e5));
    state.swapsLeft = 2;
    state.locked = state.locked && (state.lockDay === today || state.lockDay === yesterday);
    if (!state.locked) state.lockDay = null;
    state.mPhase = 'countdown'; state.countdown = CD_START; state.runSecs = 0; state.stepIdx = 0;
    state.dayKey = today;
    save();
    renderScreen();
  }
  const wk = wkey(new Date());
  if (state.weekKey !== wk) { state.cancels = 0; state.weekKey = wk; save(); }
}

/* ================== helpers ================== */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmt(secs) { const m = Math.floor(secs / 60), ss = secs % 60; return m + ':' + (ss < 10 ? '0' : '') + ss; }
function nowHM() { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function nowDayHM() { return DAYS[new Date().getDay()] + ' ' + nowHM(); }
const morningTask = () => POOLS.morning[state.slotIdx[0]];

function flash(msg) {
  clearTimeout(noticeTo);
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  noticeTo = setTimeout(() => { t.hidden = true; }, 2200);
}

/* ================== screen templates ================== */
function firstrunHTML() {
  const captured = state.items.filter((it) => it.status === 'unsorted');
  const has = captured.length > 0;
  return `<div class="scr" style="gap:14px;padding:12px 26px 16px">
    <div class="eyebrow hot">FIRST RUN &middot; 60 SECONDS, TOPS</div>
    <div class="display">EMPTY YOUR HEAD.<br>WE’LL SORT IT LATER.</div>
    <div class="mono-cap" style="font-size:12.5px;line-height:1.7;color:var(--ink55)">One line each. No order, no due dates,<br>no priorities — triage handles that.</div>
    <div style="display:flex;gap:8px">
      <input id="draft" class="input" type="text" placeholder="One thing circling your head…" autocomplete="off">
      <div class="btn addbtn" data-act="add">ADD</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:6px">
      ${captured.map((it) => `<div class="caprow"><div class="diamond sm"></div><div>${esc(it.name)}</div></div>`).join('')}
    </div>
    <div style="margin-top:auto;display:flex;flex-direction:column;gap:10px">
      <div class="btn btn-cta ${has ? '' : 'off'}" data-act="continue">${has ? 'DONE — SET UP TONIGHT' : 'ADD ONE THING TO START'}</div>
      <div class="fineprint">EVERYTHING LANDS IN TRIAGE. NOTHING NEEDS A DUE DATE.</div>
    </div>
  </div>`;
}

function tonightHTML() {
  const s = state;
  return `<div class="scr" style="gap:16px;padding:12px 24px 16px">
    <div class="eyebrow hot">CLEAR WINDOW &middot; ${nowHM()}</div>
    <div class="display">TOMORROW,<br>DECIDED TONIGHT.</div>
    <div class="gradcard" style="padding:14px;display:flex;flex-direction:column;gap:8px">
      <div style="font:500 10.5px/1 var(--mono);letter-spacing:.16em;color:var(--ink55)">THE SORTING QUESTION</div>
      <div style="font:600 15.5px/1.4 var(--body)">What dies without care tomorrow?</div>
      <div class="cream" style="display:flex;align-items:center;gap:10px;padding:11px 13px;min-height:44px">
        <div class="diamond"></div>
        <div style="font:600 15.5px/1.3 var(--body)">${esc(morningTask())}</div>
      </div>
      <input id="why" class="underline-input" type="text" value="${esc(s.why)}" placeholder="Why it matters — one line for fog-you…" autocomplete="off">
    </div>
    <div style="display:flex;flex-direction:column;gap:10px">
      ${KEYS.map((k, i) => `<div class="gradcard slotrow" data-act="slot" data-i="${i}">
        <div class="slot-when">${WHENS[i]}</div>
        <div class="slot-task">${esc(POOLS[k][s.slotIdx[i]])}</div>
        <div class="slot-swap">SWAP</div>
      </div>`).join('')}
      <div class="slot-swap" style="text-align:right">${s.locked ? 'LOCKED' : 'SWAPS LEFT: ' + s.swapsLeft}</div>
    </div>
    <div style="margin-top:auto;display:flex;flex-direction:column;gap:10px">
      <div class="btn btn-cta ${s.locked ? 'off' : ''}" data-act="lock">${s.locked ? 'LOCKED · SEE YOU AT 07:00' : 'LOCK TOMORROW'}</div>
      <div class="fineprint">LOCKS AT MIDNIGHT. FOG-YOU CANNOT REOPEN IT.</div>
    </div>
  </div>`;
}

function morningHTML() {
  const s = state;
  const head = `<div class="eyebrow dim">${nowDayHM()}</div>`;
  if (!s.locked) {
    return `<div class="scr" style="padding:12px 26px 16px">${head}
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:22px">
        <div style="font:500 11.5px/1 var(--mono);letter-spacing:.2em;color:var(--accent)">FOG WITHOUT A PLAN</div>
        <div class="display d34">NOTHING WAS<br>LOCKED<br>LAST NIGHT.</div>
        <div class="mono-cap">No blame. But fog-hours<br>don’t get to improvise.</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px">
        <div class="btn btn-cta" style="min-height:62px;font-size:21px" data-act="runYesterday">RUN YESTERDAY’S PLAN</div>
        <div class="btn btn-ghost" data-act="lockNow">30-SECOND LOCK</div>
        <div class="fineprint">EITHER WAY, THE COUNTDOWN STARTS. NO THIRD OPTION.</div>
      </div>
    </div>`;
  }
  if (s.mPhase === 'countdown') {
    const quote = s.why.trim() ? `<div class="quote">
        <div style="font:400 14.5px/1.6 var(--body);color:var(--ink85)">“${esc(s.why)}”</div>
        <div style="font:500 10px/1 var(--mono);letter-spacing:.14em;color:var(--ink45)">— YOU, LAST NIGHT, CLEAR-HEADED</div>
      </div>` : '';
    return `<div class="scr" style="padding:12px 26px 16px">${head}
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:24px">
        <div class="cdnum" id="cd">${fmt(s.countdown)}</div>
        <div class="display d34">${esc(morningTask())}</div>
        <div class="mono-cap">The timer opens the form for you at zero.<br>You don’t have to start. You have to stop it.</div>
        ${quote}
      </div>
      <div style="display:flex;flex-direction:column;gap:12px">
        <div class="btn btn-cta" style="min-height:62px;font-size:22px" data-act="goNow">GO NOW INSTEAD</div>
        <div class="holdbar" id="holdbar" aria-label="Hold 3 seconds to cancel">
          <div id="holdfill"></div>
          <div class="holdlabel">HOLD 3s TO CANCEL &middot; CANCELS ARE COUNTED (${s.cancels})</div>
        </div>
      </div>
    </div>`;
  }
  if (s.mPhase === 'running') {
    return `<div class="scr" style="padding:12px 26px 16px">${head}
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:24px">
        <div class="glow" style="font:500 11.5px/1 var(--mono);letter-spacing:.2em;color:var(--accent)">IGNITED &middot; JUST THE FIRST TWO MINUTES</div>
        <div class="display d34">${esc(morningTask())}</div>
        <div class="stepcard">
          <div style="flex:1">
            <div style="font:500 10px/1 var(--mono);letter-spacing:.16em;color:var(--accent-soft);margin-bottom:6px">STEP ${s.stepIdx + 1} OF ${STEPS.length} &middot; ONLY THIS EXISTS</div>
            <div style="font:600 16.5px/1.3 var(--body)">${esc(STEPS[s.stepIdx])}</div>
          </div>
          <div class="microbtn" data-act="nextStep">NEXT</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px">
          <div class="runtrack"><div id="runfill" style="width:${Math.round(s.runSecs / RUN_TOTAL * 100)}%"></div></div>
          <div style="display:flex;justify-content:space-between;font:500 11px/1 var(--mono);color:var(--ink50)"><span id="runlabel">${fmt(s.runSecs)} / 2:00</span><span>AT 2:00 THIS COUNTS AS DONE</span></div>
        </div>
        <div class="mono-cap" style="color:var(--ink55)">Momentum does the rest. It always does.</div>
      </div>
      <div class="btn btn-cta" style="min-height:62px;font-size:22px" data-act="markDone">MARK IT SENT</div>
    </div>`;
  }
  if (s.mPhase === 'cancelled') {
    return `<div class="scr" style="padding:12px 26px 16px">${head}
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:22px">
        <div class="display d34" style="color:var(--ink50)">CANCELLED.<br>COUNTED.</div>
        <div class="mono-cap">No shame. The ledger just keeps score:<br>${s.cancels} CANCEL(S) THIS WEEK.</div>
      </div>
      <div class="btn btn-ghost" style="min-height:58px;font-size:20px" data-act="restart">RE-ARM THE TIMER</div>
    </div>`;
  }
  // done
  return `<div class="scr" style="padding:12px 26px 16px">${head}
    <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:24px">
      <div class="diamond lg"></div>
      <div class="display d40">ONE OF THREE.</div>
      <div class="mono-cap">NOTHING ELSE UNTIL MIDDAY.<br>GO LIVE YOUR LIFE.</div>
      <div class="mono-cap" style="color:var(--ink55)">${esc(morningTask())} is somebody else’s problem now.</div>
    </div>
    <div class="btn btn-quiet" data-act="restart">REPLAY THE MORNING</div>
  </div>`;
}

function stallHTML() {
  const s = state;
  if (s.stallDecided) {
    return `<div class="scr" style="gap:14px;padding:12px 24px 16px">
      <div class="eyebrow dim">STALL DETECTED &middot; CLOCK RUNNING</div>
      <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:22px">
        <div style="font:500 11.5px/1 var(--mono);letter-spacing:.2em;color:var(--accent)">THE CLOCK DECIDED</div>
        <div class="display d36">${esc(OPTS[s.leader])}</div>
        <div class="mono-cap">A MEDIOCRE DECISION, MADE.<br>BEATS A PERFECT ONE, PENDING.</div>
      </div>
      <div class="btn btn-cta" data-act="stallReset">GO DO IT</div>
    </div>`;
  }
  const pct = Math.round(s.stallSecs / ST_START * 100);
  return `<div class="scr" style="gap:14px;padding:12px 24px 16px">
    <div class="eyebrow dim">STALL DETECTED &middot; CLOCK RUNNING</div>
    <div style="display:flex;justify-content:center;padding:4px 0">
      <div class="ring" id="ring" style="background:conic-gradient(var(--accent) 0 ${pct}%,var(--ink15) ${pct}% 100%)">
        <div class="ring-in">
          <div style="font:400 40px/1 var(--display)" id="stallnum">${fmt(s.stallSecs)}</div>
          <div style="font:500 9px/1 var(--mono);letter-spacing:.16em;color:var(--ink50)">UNTIL IT’S DECIDED</div>
        </div>
      </div>
    </div>
    <div style="display:flex;flex-direction:column;gap:10px">
      ${OPTS.map((o, i) => `<div class="opt ${s.leader === i ? 'lead' : ''}" data-act="leader" data-i="${i}">
        <div class="opt-text">${esc(o)}</div>
        <div class="lead-badge">LEADING</div>
      </div>`).join('')}
    </div>
    <div class="fineprint" style="line-height:1.6;color:var(--ink45)">TAP TO CHANGE THE LEADER. AT ZERO, THE LEADER WINS.<br>NO NEW OPTIONS CAN BE ADDED.</div>
    <div style="margin-top:auto;display:flex;align-items:center;gap:14px;border-top:1px dashed var(--ink25);padding-top:14px">
      <div class="coin ${coinSpinning ? 'spin' : ''}" data-act="flip"><div style="font:400 20px/1 var(--display);color:#14110C">?</div></div>
      <div style="flex:1">
        <div style="font:600 14.5px/1.3 var(--body)">Dead even? Tap the coin.</div>
        <div style="font:400 11px/1.5 var(--mono);color:var(--ink50)">${esc(coinNote)}</div>
      </div>
    </div>
  </div>`;
}

function triageHTML() {
  const s = state;
  const unsorted = s.items.filter((it) => it.status === 'unsorted');
  const today = s.items.filter((it) => it.status === 'today');
  const wait = s.items.filter((it) => it.status === 'wait');
  const empty = unsorted.length === 0 ? `<div style="border:1px dashed var(--ink30);border-radius:9px;padding:22px 16px;text-align:center;display:flex;flex-direction:column;gap:8px">
      <div style="font:400 20px/1.1 var(--display);color:var(--ink70)">INBOX EMPTY.</div>
      <div style="font:400 11.5px/1.6 var(--mono);color:var(--ink45)">NOTHING TO SORT. GO OUTSIDE.</div>
    </div>` : '';
  return `<div class="scr" style="gap:14px;padding:12px 24px 16px">
    <div class="eyebrow dim">TRIAGE &middot; ${unsorted.length} UNSORTED</div>
    <div class="display d26">WHAT DIES WITHOUT<br>CARE TODAY?</div>
    <div class="fineprint" style="text-align:left;line-height:1.6;color:var(--ink45)">TAP A TASK TO NAME ITS REASON. CAN’T NAME ONE?<br>THAT’S THE ANSWER. LET IT DIE.</div>
    ${empty}
    <div style="display:flex;flex-direction:column;gap:8px">
      ${unsorted.map((it) => `<div class="gradcard trow">
        <div style="display:flex;align-items:center;gap:8px">
          <div data-act="edit" data-id="${it.id}" style="cursor:pointer;flex:1;display:flex;flex-direction:column;gap:4px">
            <div style="font:400 15px/1.3 var(--body)">${esc(it.name)}</div>
            ${it.reason
              ? `<div style="font:500 10.5px/1.4 var(--mono);letter-spacing:.06em;color:var(--accent-soft)">WHY: ${esc(it.reason.toUpperCase())}</div>`
              : `<div style="font:400 10px/1.4 var(--mono);letter-spacing:.06em;color:var(--ink38)">NO REASON YET &middot; TAP TO NAME ONE</div>`}
          </div>
          <div class="tbtn today" data-act="today" data-id="${it.id}">TODAY</div>
          <div class="tbtn wait" data-act="wait" data-id="${it.id}">WAIT</div>
          <div class="tbtn die" data-act="die" data-id="${it.id}">DIE</div>
        </div>
        ${s.editingId === it.id ? `<div class="reason-edit">
          <input id="reason" class="underline-input" type="text" value="${esc(it.reason || '')}" placeholder="Why keep this alive?" autocomplete="off">
          <div class="microbtn" style="display:flex;align-items:center;min-height:40px;padding:0 12px" data-act="saveReason" data-id="${it.id}">SET</div>
        </div>` : ''}
      </div>`).join('')}
    </div>
    <div style="display:flex;flex-direction:column;gap:6px">
      <div class="sorthead" style="color:var(--accent)">DIES TODAY &middot; MAX 3</div>
      ${today.map((it) => `<div class="cream" data-act="unsort" data-id="${it.id}" style="cursor:pointer;padding:11px 13px;font:600 15px/1.3 var(--body);min-height:44px;display:flex;align-items:center">${esc(it.name)}</div>`).join('')}
    </div>
    <div style="display:flex;flex-direction:column;gap:6px">
      <div class="sorthead" style="color:var(--ink50)">CAN WAIT</div>
      ${wait.map((it) => `<div class="waitrow" data-act="unsort" data-id="${it.id}">${esc(it.name)}</div>`).join('')}
    </div>
    <div class="grave">
      <div style="font:400 12.5px/1.3 var(--mono);color:var(--ink55)">${s.graveyard} things let die so far.</div>
      <div style="font:500 10px/1 var(--mono);letter-spacing:.1em;color:var(--ink40)">NOTHING HAPPENED.</div>
    </div>
  </div>`;
}

const MANUAL_CARDS = [
  ['TONIGHT', 'Pick tomorrow’s three tasks while your head is clear. Two swaps, then it locks — and stays locked.'],
  ['MORNING', 'A countdown starts your first task for you. Just don’t stop it. Two minutes in, it counts as done.'],
  ['STALL', 'Torn between two options? The clock crowns whichever is leading at zero. Still stuck? Flip the coin.'],
  ['TRIAGE', 'One question sorts everything: what dies without care today? Keep three at most. Let the rest go.'],
  ['WHY', 'Add one line to any task about why it matters — written by clear-you, for fog-you.']
];

function manualHTML() {
  const card = (pair, i) => {
    const open = manualOpen === i;
    return `<div class="haircard mancard" data-act="mancard" data-i="${i}" style="cursor:pointer;flex-direction:column;gap:0">
    <div style="display:flex;align-items:center;gap:12px">
      <div class="mannum">0${i + 1}</div>
      <div style="font:600 14px/1.3 var(--body);flex:1">${pair[0]}</div>
      <div style="font:400 16px/1 var(--mono);color:var(--ink40)">${open ? '−' : '+'}</div>
    </div>
    ${open ? `<div class="manbody">${pair[1]}</div>` : ''}
  </div>`;
  };
  return `<div class="scr" style="gap:12px;padding:12px 26px 16px">
    <div class="eyebrow hot">THE MANUAL &middot; 90 SECONDS</div>
    <div class="display">HOW TO CUT FOG.</div>
    ${MANUAL_CARDS.map(card).join('')}
    <div class="cream" style="padding:13px 15px;display:flex;flex-direction:column;gap:6px;box-shadow:none">
      <div style="font:600 10.5px/1 var(--mono);letter-spacing:.16em;color:var(--accent)">WHAT THIS APP REFUSES TO DO</div>
      <div style="font:400 11.5px/1.7 var(--mono)">NO SNOOZE. NO FOURTH OPTION. NO REOPENING A LOCKED PLAN. NO GUILT STREAKS.</div>
    </div>
    <div style="margin-top:auto;display:flex;flex-direction:column;gap:10px">
      <div class="btn resetbtn ${resetArmed ? 'armed' : ''}" data-act="reset">${resetArmed ? 'SURE? TAP AGAIN — EVERYTHING GOES' : 'RESET · WIPE ALL DATA'}</div>
      <div class="btn btn-cta" style="min-height:54px;font-size:19px" data-act="manual">GOT IT</div>
    </div>
  </div>`;
}

/* ================== render ================== */
function renderScreen() {
  const map = { firstrun: firstrunHTML, tonight: tonightHTML, morning: morningHTML, stall: stallHTML, triage: triageHTML, manual: manualHTML };
  $('screen').innerHTML = (map[state.screen] || morningHTML)();
  $('chip-manual').textContent = state.screen === 'manual' ? '✕' : '?';
  renderNav();
  bind();
}

function renderNav() {
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.to === state.screen));
}

function bind() {
  const draft = $('draft');
  if (draft) draft.addEventListener('keydown', (e) => { if (e.key === 'Enter') addTask(); });
  const why = $('why');
  if (why) why.addEventListener('input', () => { state.why = why.value; save(); });
  const reason = $('reason');
  if (reason) {
    reason.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveReason(); });
    reason.focus();
  }
  const hb = $('holdbar');
  if (hb) {
    hb.addEventListener('pointerdown', holdStart);
    hb.addEventListener('pointerup', holdEnd);
    hb.addEventListener('pointerleave', holdEnd);
    hb.addEventListener('pointercancel', holdEnd);
  }
}

/* ================== actions ================== */
function addTask() {
  const draft = $('draft');
  const t = (draft && draft.value.trim()) || '';
  if (!t) return;
  state.items.push({ id: state.nextId++, name: t, status: 'unsorted', reason: '' });
  save();
  renderScreen();
  const d = $('draft');
  if (d) d.focus();
}

function saveReason() {
  const id = state.editingId;
  if (id === null) return;
  const input = $('reason');
  const val = input ? input.value.trim() : '';
  state.items = state.items.map((it) => it.id === id ? Object.assign({}, it, { reason: val }) : it);
  state.editingId = null;
  save();
  renderScreen();
}

function setItem(id, status) {
  if (status === 'today') {
    const n = state.items.filter((it) => it.status === 'today').length;
    if (n >= 3) { flash('MAX 3 — SOMETHING MUST WAIT'); return; }
  }
  if (status === 'die') {
    state.items = state.items.filter((it) => it.id !== id);
    state.graveyard++;
    save(); renderScreen();
    flash('LET DIE. NOTHING WILL HAPPEN. THAT’S THE POINT.');
    return;
  }
  state.items = state.items.map((it) => it.id === id ? Object.assign({}, it, { status }) : it);
  save(); renderScreen();
}

function go(scr) {
  if (state.screen === 'firstrun' && scr !== 'firstrun') state.firstRunDone = true;
  state.screen = scr;
  save();
  renderScreen();
}

const ACTS = {
  nav(d) { go(d.to); },
  invert() {
    const light = document.documentElement.classList.toggle('fc-light');
    try { localStorage.setItem('fogcutter-theme', light ? 'light' : 'dark'); } catch (e) {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = light ? '#F5F1E6' : '#14110C';
  },
  manual() {
    resetArmed = false;
    manualOpen = null;
    if (state.screen === 'manual') { state.screen = state.prevScreen || 'morning'; }
    else { state.prevScreen = state.screen; state.screen = 'manual'; }
    save(); renderScreen();
  },
  mancard(d) {
    const i = +d.i;
    manualOpen = manualOpen === i ? null : i;
    renderScreen();
  },
  reset() {
    if (!resetArmed) {
      resetArmed = true;
      renderScreen();
      clearTimeout(resetTo);
      resetTo = setTimeout(() => { resetArmed = false; if (state.screen === 'manual') renderScreen(); }, 3000);
      return;
    }
    clearTimeout(resetTo);
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    location.reload();
  },
  add() { addTask(); },
  continue() {
    const captured = state.items.filter((it) => it.status === 'unsorted');
    if (captured.length === 0) { flash('ADD AT LEAST ONE THING'); return; }
    state.firstRunDone = true;
    go('tonight');
  },
  slot(d) {
    const i = +d.i;
    if (state.locked) { flash('LOCKED. FOG-YOU CANNOT REOPEN IT.'); return; }
    if (state.swapsLeft <= 0) { flash('NO SWAPS LEFT — THAT’S THE FEATURE'); return; }
    state.slotIdx[i] = (state.slotIdx[i] + 1) % POOLS[KEYS[i]].length;
    state.swapsLeft--;
    save(); renderScreen();
  },
  lock() {
    if (state.locked) return;
    state.locked = true;
    state.lockDay = dkey(new Date());
    state.mPhase = 'countdown'; state.countdown = CD_START; state.runSecs = 0; state.stepIdx = 0;
    save(); renderScreen();
    clearTimeout(lockTo);
    lockTo = setTimeout(() => { state.screen = 'morning'; save(); renderScreen(); }, 1200);
  },
  runYesterday() {
    state.locked = true;
    state.lockDay = dkey(new Date());
    state.mPhase = 'countdown'; state.countdown = CD_START; state.runSecs = 0; state.stepIdx = 0;
    save(); renderScreen();
  },
  lockNow() { go('tonight'); flash('30 SECONDS. PICK, DON’T PONDER.'); },
  goNow() { state.mPhase = 'running'; state.runSecs = 0; state.stepIdx = 0; save(); renderScreen(); },
  nextStep() { state.stepIdx = (state.stepIdx + 1) % STEPS.length; save(); renderScreen(); },
  markDone() { state.mPhase = 'done'; save(); renderScreen(); },
  restart() { state.mPhase = 'countdown'; state.countdown = CD_START; state.runSecs = 0; state.stepIdx = 0; save(); renderScreen(); },
  leader(d) { state.leader = +d.i; save(); renderScreen(); },
  flip() {
    if (coinSpinning || state.stallDecided) return;
    coinSpinning = true;
    coinNote = 'SPINNING… WHICH SIDE ARE YOU ROOTING FOR?';
    renderScreen();
    clearTimeout(coinTo);
    coinTo = setTimeout(() => {
      const w = Math.random() < 0.5 ? 0 : 1;
      coinSpinning = false;
      state.leader = w;
      coinNote = 'IT SAYS “' + OPTS[w].toUpperCase() + '”. DISAPPOINTED? PICK THE OTHER — THAT WAS THE ANSWER.';
      save(); renderScreen();
    }, 1400);
  },
  stallReset() {
    state.stallSecs = ST_START; state.stallDecided = false;
    coinNote = COIN_NOTE;
    save(); renderScreen();
  },
  edit(d) {
    const id = +d.id;
    state.editingId = state.editingId === id ? null : id;
    renderScreen();
  },
  saveReason() { saveReason(); },
  today(d) { setItem(+d.id, 'today'); },
  wait(d) { setItem(+d.id, 'wait'); },
  die(d) { setItem(+d.id, 'die'); },
  unsort(d) { setItem(+d.id, 'unsorted'); }
};

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const fn = ACTS[t.dataset.act];
  if (fn) fn(t.dataset);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const t = e.target.closest && e.target.closest('.chip, .tab');
  if (!t || !t.dataset.act) return;
  e.preventDefault();
  const fn = ACTS[t.dataset.act];
  if (fn) fn(t.dataset);
});

/* ================== hold-to-cancel (3s, 100ms ticks) ================== */
let holdTicks = 0;
function holdStart(e) {
  e.preventDefault();
  clearInterval(holdIv);
  holdTicks = 0;
  holdIv = setInterval(() => {
    holdTicks++;
    if (holdTicks >= HOLD_TOTAL) {
      clearInterval(holdIv);
      holdTicks = 0;
      state.mPhase = 'cancelled';
      state.cancels++;
      save(); renderScreen();
    } else {
      const f = $('holdfill');
      if (f) f.style.width = Math.min(100, Math.round(holdTicks / HOLD_TOTAL * 100)) + '%';
    }
  }, 100);
}
function holdEnd() {
  clearInterval(holdIv);
  holdTicks = 0;
  const f = $('holdfill');
  if (f) f.style.width = '0%';
}

/* ================== 1s tick ================== */
function tick() {
  rollover();
  if (coinSpinning) return; // the coin pauses the stall clock
  const s = state;
  if (s.screen === 'morning' && s.locked) {
    if (s.mPhase === 'countdown') {
      if (s.countdown <= 1) {
        s.countdown = 0; s.mPhase = 'running'; s.runSecs = 0; s.stepIdx = 0;
        holdEnd();
        save(); renderScreen();
      } else {
        s.countdown--;
        save();
        const cd = $('cd');
        if (cd) cd.outerHTML = `<div class="cdnum" id="cd">${fmt(s.countdown)}</div>`; // keyed remount re-runs fcTick
      }
    } else if (s.mPhase === 'running') {
      s.runSecs++;
      if (s.runSecs >= RUN_TOTAL) { s.runSecs = RUN_TOTAL; s.mPhase = 'done'; save(); renderScreen(); }
      else {
        save();
        const f = $('runfill'), l = $('runlabel');
        if (f) f.style.width = Math.round(s.runSecs / RUN_TOTAL * 100) + '%';
        if (l) l.textContent = fmt(s.runSecs) + ' / 2:00';
      }
    }
  }
  if (s.screen === 'stall' && !s.stallDecided) {
    if (s.stallSecs <= 1) { s.stallSecs = 0; s.stallDecided = true; save(); renderScreen(); }
    else {
      s.stallSecs--;
      save();
      const pct = Math.round(s.stallSecs / ST_START * 100);
      const r = $('ring'), n = $('stallnum');
      if (r) r.style.background = `conic-gradient(var(--accent) 0 ${pct}%,var(--ink15) ${pct}% 100%)`;
      if (n) n.textContent = fmt(s.stallSecs);
    }
  }
}
setInterval(tick, 1000);

/* ================== boot ================== */
rollover();
// deep links (notifications link straight to their screen): #tonight #morning #stall #triage #manual
const hash = location.hash.replace('#', '');
if (['tonight', 'morning', 'stall', 'triage', 'manual'].includes(hash)) state.screen = hash;
renderScreen();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
