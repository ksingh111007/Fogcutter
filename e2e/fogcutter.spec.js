const { test, expect } = require('@playwright/test');

/**
 * Seeds localStorage before the app boots. Runs inside the page so Date
 * respects any fake clock installed via page.clock.
 */
async function seed(page, extra) {
  await page.addInitScript((extra) => {
    const weekKey = (() => {
      const t = new Date();
      t.setHours(0, 0, 0, 0);
      t.setDate(t.getDate() - t.getDay());
      return t.toDateString();
    })();
    const base = {
      firstRunDone: true,
      dayKey: new Date().toDateString(),
      lockDay: new Date().toDateString(),
      weekKey
    };
    localStorage.setItem('fogcutter-state', JSON.stringify(Object.assign(base, extra)));
  }, extra);
}

const ITEMS = ['Compare phone plans', 'Pick a birthday gift', 'Reply to the school form', 'Renew the passport photos', 'RSVP to the wedding']
  .map((name, i) => ({ id: i + 1, name, status: 'unsorted', reason: '' }));

test('first run: capture gates the CTA and hands off to Tonight', async ({ page }) => {
  await page.goto('/');
  const cta = page.locator('[data-act="continue"]');
  await expect(cta).toHaveClass(/off/);
  await expect(cta).toContainText('ADD ONE THING TO START');

  await page.fill('#draft', 'Renew the passport');
  await page.press('#draft', 'Enter');
  await expect(page.locator('.caprow')).toHaveCount(1);
  await expect(page.locator('.caprow')).toContainText('Renew the passport');
  await expect(cta).not.toHaveClass(/off/);
  await expect(cta).toContainText('DONE — SET UP TONIGHT');

  await cta.click();
  await expect(page.locator('.display')).toContainText('TOMORROW,');
});

test('tonight: slots cycle, two swaps total, then refusal', async ({ page }) => {
  await seed(page, { screen: 'tonight', swapsLeft: 2 });
  await page.goto('/');
  const slot0 = page.locator('[data-act="slot"]').first();

  await expect(slot0).toContainText('Send the visa application');
  await slot0.click();
  await expect(slot0).toContainText('Fill page one of the visa form');
  await expect(page.getByText('SWAPS LEFT: 1')).toBeVisible();

  await slot0.click();
  await expect(slot0).toContainText('Email the visa lawyer');
  await expect(page.getByText('SWAPS LEFT: 0')).toBeVisible();

  await slot0.click(); // third swap must be refused
  await expect(page.locator('#toast')).toContainText('NO SWAPS LEFT');
  await expect(slot0).toContainText('Email the visa lawyer');
});

test('lock → auto-nav → countdown → auto-ignition → auto-done at 2:00', async ({ page }) => {
  await page.clock.install();
  await seed(page, { screen: 'tonight' });
  await page.goto('/');

  const lock = page.locator('[data-act="lock"]');
  await lock.click();
  await expect(lock).toContainText('LOCKED');
  await expect(lock).toHaveClass(/off/);

  await page.clock.runFor(1300); // 1.2s auto-navigate to Morning
  await expect(page.locator('#cd')).toHaveText('0:47');

  await page.clock.runFor(2000);
  await expect(page.locator('#cd')).toHaveText('0:45');

  await page.clock.runFor(46000); // countdown hits zero → ignition
  await expect(page.getByText('IGNITED')).toBeVisible();
  await expect(page.getByText('STEP 1 OF 3')).toBeVisible();

  await page.locator('[data-act="nextStep"]').click();
  await expect(page.getByText('STEP 2 OF 3')).toBeVisible();

  await page.clock.runFor(120000); // 2:00 counts as done
  await expect(page.getByText('ONE OF THREE.')).toBeVisible();
});

test('morning: hold 3s cancels, is counted, and can re-arm', async ({ page }) => {
  await page.clock.install();
  await seed(page, { screen: 'morning', locked: true, mPhase: 'countdown', countdown: 47 });
  await page.goto('/');

  const bar = page.locator('#holdbar');
  await expect(bar).toContainText('CANCELS ARE COUNTED (0)');
  const bb = await bar.boundingBox();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.mouse.down();
  await page.clock.runFor(3500);
  await page.mouse.up();

  await expect(page.getByText('CANCELLED.')).toBeVisible();
  await expect(page.getByText('1 CANCEL(S) THIS WEEK')).toBeVisible();

  await page.locator('[data-act="restart"]').click();
  await expect(page.locator('#cd')).toHaveText('0:47');
  await expect(page.locator('#holdbar')).toContainText('CANCELS ARE COUNTED (1)');
});

test('morning: releasing the hold early resets the cancel fill', async ({ page }) => {
  await page.clock.install();
  await seed(page, { screen: 'morning', locked: true, mPhase: 'countdown', countdown: 47 });
  await page.goto('/');

  const bar = page.locator('#holdbar');
  const bb = await bar.boundingBox();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.mouse.down();
  await page.clock.runFor(1500); // half-hold
  await page.mouse.up();
  await page.clock.runFor(3000); // long past 3s total — must NOT cancel
  await expect(page.locator('#cd')).toBeVisible();
  await expect(page.locator('#holdfill')).toHaveCSS('width', '0px');
});

test('morning: GO NOW skips the countdown; MARK IT SENT finishes', async ({ page }) => {
  await seed(page, { screen: 'morning', locked: true, mPhase: 'countdown', countdown: 47 });
  await page.goto('/');
  await page.locator('[data-act="goNow"]').click();
  await expect(page.getByText('IGNITED')).toBeVisible();
  await page.locator('[data-act="markDone"]').click();
  await expect(page.getByText('ONE OF THREE.')).toBeVisible();
});

test('stall: leader taps, the clock decides at zero', async ({ page }) => {
  await page.clock.install();
  await page.goto('/#stall');

  await expect(page.locator('#stallnum')).toHaveText('2:00');
  const opts = page.locator('.opt');
  await expect(opts.first()).toHaveClass(/lead/); // option A leads by default

  await opts.nth(1).click();
  await expect(opts.nth(1)).toHaveClass(/lead/);
  await expect(opts.first()).not.toHaveClass(/lead/);

  await page.clock.runFor(121000);
  await expect(page.getByText('THE CLOCK DECIDED')).toBeVisible();
  await expect(page.locator('.display')).toContainText('Draft it, send tomorrow');

  await page.locator('[data-act="stallReset"]').click();
  await expect(page.locator('#stallnum')).toHaveText('2:00');
});

test('stall: the coin picks a leader and shows the flinch prompt', async ({ page }) => {
  await page.goto('/#stall');
  await page.locator('[data-act="flip"]').click();
  await expect(page.getByText('SPINNING…')).toBeVisible();
  await expect(page.getByText(/IT SAYS/)).toBeVisible({ timeout: 3000 });
  await expect(page.getByText('DISAPPOINTED? PICK THE OTHER')).toBeVisible();
  await expect(page.locator('.opt.lead')).toHaveCount(1);
});

test('triage: TODAY caps at 3, DIE feeds the graveyard, tap returns to unsorted', async ({ page }) => {
  await seed(page, { screen: 'triage', items: ITEMS, nextId: 100 });
  await page.goto('/');
  await expect(page.getByText('5 UNSORTED')).toBeVisible();

  for (let i = 0; i < 3; i++) await page.locator('[data-act="today"]').first().click();
  await expect(page.locator('.cream[data-act="unsort"]')).toHaveCount(3);

  await page.locator('[data-act="today"]').first().click(); // 4th must be refused
  await expect(page.locator('#toast')).toContainText('MAX 3');
  await expect(page.locator('.cream[data-act="unsort"]')).toHaveCount(3);

  await page.locator('[data-act="die"]').first().click();
  await expect(page.locator('#toast')).toContainText('LET DIE');
  await expect(page.getByText('1 things let die so far.')).toBeVisible();

  await page.locator('[data-act="wait"]').first().click();
  await expect(page.locator('.waitrow')).toHaveCount(1);
  await expect(page.getByText('0 UNSORTED')).toBeVisible();

  await page.locator('.cream[data-act="unsort"]').first().click(); // sorted items return
  await expect(page.getByText('1 UNSORTED')).toBeVisible();
});

test('triage: inline reason editor saves and displays WHY', async ({ page }) => {
  await seed(page, { screen: 'triage', items: ITEMS.slice(0, 1), nextId: 100 });
  await page.goto('/');
  await page.locator('[data-act="edit"]').first().click();
  await page.fill('#reason', 'the plan renews friday');
  await page.press('#reason', 'Enter');
  await expect(page.getByText('WHY: THE PLAN RENEWS FRIDAY')).toBeVisible();
});

test('theme: INVERT flips to light and persists across reload', async ({ page }) => {
  await seed(page, { screen: 'morning' });
  await page.goto('/');
  await page.locator('[data-act="invert"]').click();
  await expect(page.locator('html')).toHaveClass(/fc-light/);

  await page.reload();
  await expect(page.locator('html')).toHaveClass(/fc-light/);
  expect(await page.evaluate(() => localStorage.getItem('fogcutter-theme'))).toBe('light');
});

test('manual: opens from the chip, returns to the previous screen', async ({ page }) => {
  await seed(page, { screen: 'stall' });
  await page.goto('/');
  await page.locator('#chip-manual').click();
  await expect(page.getByText('HOW TO CUT FOG.')).toBeVisible();
  await expect(page.locator('#chip-manual')).toHaveText('✕');
  await page.locator('.btn-cta[data-act="manual"]').click();
  await expect(page.locator('#stallnum')).toBeVisible(); // back on stall
});

test('manual: cards expand one at a time and fit without scrolling', async ({ page }) => {
  await seed(page, { screen: 'morning' });
  await page.goto('/');
  await page.locator('#chip-manual').click();

  await expect(page.locator('.manbody')).toHaveCount(0); // all collapsed
  const cards = page.locator('[data-act="mancard"]');
  await cards.nth(1).click();
  await expect(page.locator('.manbody')).toHaveCount(1);
  await expect(page.locator('.manbody')).toContainText('A countdown starts your first task');

  await cards.nth(3).click(); // accordion: opening another closes the first
  await expect(page.locator('.manbody')).toHaveCount(1);
  await expect(page.locator('.manbody')).toContainText('what dies without care today');

  await cards.nth(3).click(); // tap again collapses
  await expect(page.locator('.manbody')).toHaveCount(0);

  // collapsed manual must fit the viewport: GOT IT visible without scrolling
  const gotIt = page.locator('.btn-cta[data-act="manual"]');
  await expect(gotIt).toBeInViewport();
  expect(await page.evaluate(() => {
    const scr = document.querySelector('.scr');
    return scr.scrollHeight <= scr.clientHeight + 1;
  })).toBe(true);
});

test('reset: two-tap wipe in the manual returns to first run', async ({ page }) => {
  // build real state through the UI (not via seed, which re-applies on reload)
  await page.goto('/');
  await page.fill('#draft', 'Something to wipe');
  await page.press('#draft', 'Enter');
  await page.locator('[data-act="continue"]').click();
  await expect(page.locator('.display')).toContainText('TOMORROW,');

  await page.locator('#chip-manual').click();
  const reset = page.locator('[data-act="reset"]');
  await expect(reset).toContainText('RESET · WIPE ALL DATA');
  await reset.click(); // first tap arms
  await expect(reset).toContainText('SURE? TAP AGAIN');
  await reset.click(); // second tap wipes and reloads

  await expect(page.getByText('EMPTY YOUR HEAD.')).toBeVisible();
  await expect(page.locator('.caprow')).toHaveCount(0);
  await expect(page.locator('[data-act="continue"]')).toHaveClass(/off/);
  expect(await page.evaluate(() => localStorage.getItem('fogcutter-state'))).toBeNull();
});

test('day boundary: swaps replenish after local midnight', async ({ page }) => {
  const beforeMidnight = new Date();
  beforeMidnight.setHours(23, 59, 30, 0);
  await page.clock.install({ time: beforeMidnight });
  await seed(page, { screen: 'tonight', swapsLeft: 0, locked: false });
  await page.goto('/');
  await expect(page.getByText('SWAPS LEFT: 0')).toBeVisible();

  await page.clock.runFor(60000); // cross midnight
  await expect(page.getByText('SWAPS LEFT: 2')).toBeVisible();
});

test('service worker: the app loads offline', async ({ page, context }) => {
  await page.goto('/');
  await page.waitForFunction(() => navigator.serviceWorker && !!navigator.serviceWorker.controller);
  await page.reload(); // second load runs through the SW and fills the runtime cache

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.nav')).toBeVisible();
  await expect(page.locator('#screen')).not.toBeEmpty();
  await context.setOffline(false);
});
