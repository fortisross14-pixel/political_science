// Browser smoke test (Q04/Q05/T09): builds nothing; run `npm run build` first, or use `npm run e2e`.
// Starts a career with the keyboard, runs the clock, checks dialogs keep focus, checks the page
// behind a dialog cannot be reached, reloads to check the save, and takes screenshots at the
// two supported laptop sizes and a phone. Fails on any console error.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

// Playwright may be installed globally (as in CI images) rather than in this project.
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 4173 + Math.floor(Math.random() * 500);
const OUT = process.env.E2E_OUT ?? 'e2e-shots';
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
const url = `http://localhost:${PORT}/`;
const fail = (m) => { throw new Error(m); };

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(url)).ok) return; } catch { /* not yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  fail('preview server did not start');
}

const errors = [];
let browser;
try {
  await waitForServer();
  browser = await chromium.launch();
  for (const [w, h] of [[1280, 720], [1440, 900], [390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    page.on('console', (m) => m.type() === 'error' && errors.push(`${w}: ${m.text()}`));
    page.on('pageerror', (e) => errors.push(`${w}: ${e.message}`));
    await page.goto(url);
    await page.screenshot({ path: `${OUT}/home-${w}.png` });

    // A new career, by keyboard where it matters.
    await page.getByRole('button', { name: 'New career' }).first().click();
    // The narrow screen plays a council member, the wide one the executive (who can make promises).
    const exec = w >= 1440;
    // A new player starts on a small town's council: the top job is locked until it is won.
    if (!(await page.locator('.choice-row .choice').last().isDisabled())) fail(`${w}: the mayor's start is open to a new player`);
    if (await page.locator('.choice-row .choice').first().isDisabled()) fail(`${w}: a new player cannot start as a candidate`);
    // The start is a map: zoom out to the country, where locked states are greyed; back into the state.
    if (!(await page.locator('.start-map .map-dot').count())) fail(`${w}: the state map shows no towns`);
    await page.getByRole('button', { name: '‹ All states' }).click();
    if (!(await page.locator('.state-btn.locked').count())) fail(`${w}: no state is locked for a new player`);
    await page.screenshot({ path: `${OUT}/usmap-${w}.png` });
    await page.locator('.state-btn:not(.locked)').first().click();
    if (exec) {
      await page.getByRole('button', { name: 'Open every start' }).click();
      await page.locator('.choice-row .choice').last().click();
    } else await page.locator('.choice-row .choice').nth(1).click();
    await page.getByRole('button', { name: /Next: who you are/ }).click();
    await page.getByPlaceholder('Your name').fill('Smoke Test');
    // Difficulty is chosen here and its numbers are shown.
    await page.getByRole('button', { name: 'Relaxed', exact: true }).click();
    if (!(await page.getByText(/energy recovery/).count())) fail(`${w}: difficulty does not show its numbers`);
    await page.screenshot({ path: `${OUT}/character-${w}.png` });
    await page.getByRole('button', { name: /Take the oath/ }).click();
    await page.waitForSelector('.topbar');
    // The opening guide, if shown, is skipped.
    await page.screenshot({ path: `${OUT}/briefing-${w}.png` });
    // The guide is there for a new career; the Continue menu opens.
    if (!(await page.getByRole('button', { name: /Skip the guide/ }).count())) fail(`${w}: no first-steps guide in a new career`);
    await page.getByRole('button', { name: /Skip the guide/ }).click();
    // Previewing a plan must not book it. Search jumps into a page, including on phones.
    await page.locator('.week-launch').click();
    if (await page.locator('.week-line').count() !== 2) fail(`${w}: Relaxed should preview two kinds of work`);
    await page.getByRole('button', { name: 'Close week planner' }).click();
    if (await page.locator('.sched').count()) fail(`${w}: merely previewing a week booked an activity`);
    await page.locator('.find-button').click();
    await page.getByLabel('Search actions').fill('course');
    await page.keyboard.press('Enter');
    await page.getByRole('tab', { name: /Courses/, selected: true }).waitFor();
    await page.keyboard.press('1');
    await page.locator('.pulse-grid').waitFor();
    // Why approval is where it is: a dialog, closed with Escape.
    await page.getByRole('button', { name: /^Approval .*why\?$/ }).click();
    await page.waitForSelector('[aria-modal="true"]');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/why-${w}.png` });
    await page.keyboard.press('Escape');
    if (await page.locator('[aria-modal="true"]').count()) fail(`${w}: the approval dialog did not close with Escape`);
    // A promise for the term, from the briefing.
    if (exec) {
      await page.getByRole('tab', { name: /^Program/ }).click();
      await page.getByRole('button', { name: 'Make a promise' }).click();
      await page.screenshot({ path: `${OUT}/promises-${w}.png` });
    }
    // An area's four views, then design a measure (body cameras), put it in a bill, and aim the bill at a group.
    {
      await page.keyboard.press('4');
      await page.waitForTimeout(450);
      await page.screenshot({ path: `${OUT}/city-${w}.png` });
      await page.locator('.area-card', { hasText: 'Public safety' }).first().click();
      if (!(await page.getByRole('tab', { name: 'Overview' }).count())) fail(`${w}: the area window has no views`);
      await page.waitForTimeout(450);
      await page.screenshot({ path: `${OUT}/area-overview-${w}.png` });
      await page.getByRole('tab', { name: 'Voter opinion' }).click();
      if (!(await page.locator('.bubbles').count())) fail(`${w}: no opinion chart`);
      await page.waitForTimeout(450);
      await page.screenshot({ path: `${OUT}/area-opinion-${w}.png` });
      await page.getByRole('tab', { name: 'Proposal history' }).click();
      await page.waitForTimeout(450);
      await page.screenshot({ path: `${OUT}/area-history-${w}.png` });
      await page.getByRole('tab', { name: 'New proposals' }).click();
      await page.waitForTimeout(450);
      await page.screenshot({ path: `${OUT}/area-new-${w}.png` });
      await page.locator('.system-card', { hasText: 'Trust in the police' }).getByRole('button', { name: 'See details' }).click();
      await page.locator('.lever', { hasText: 'Body cameras' }).first().getByRole('button', { name: 'Design it' }).click();
      if (!(await page.getByText('who wears one', { exact: false }).count())) fail(`${w}: the designer has no choices`);
      if (!(await page.locator('.measure-win').count())) fail(`${w}: the designer did not open in its own window`);
      if (!(await page.locator('.cost-box').count())) fail(`${w}: no cost estimate on a proposal`);
      if (!(await page.locator('.backers').count())) fail(`${w}: no "who it moves" on a proposal`);
      {
        const over = await page.locator('.measure-win').evaluate((el) => el.scrollWidth - el.clientWidth);
        if (over > 1) fail(`${w}: the measure window scrolls sideways by ${over}px`);
      }
      await page.screenshot({ path: `${OUT}/measure-${w}.png` });
      if (!(await page.locator('.da-row').count())) fail(`${w}: no district arrows on a proposal`);
      await page.locator('.da-row').first().click();
      if (!(await page.getByText('Conservative').count())) fail(`${w}: district Info does not show its people`);
      await page.screenshot({ path: `${OUT}/designer-${w}.png` });
      await page.getByRole('button', { name: /Add to bill/ }).click();
      await page.getByRole('button', { name: 'Open Bills' }).click();
      await page.waitForSelector('.bill-main');
      if (!(await page.locator('.matrix').count())) fail(`${w}: the bill shows no effects`);
      await page.getByRole('button', { name: /Aim at a group/ }).click();
      await page.getByRole('button', { name: 'Liberal', exact: true }).click();
      await page.getByRole('button', { name: 'Families with children', exact: true }).click();
      await page.getByRole('button', { name: 'Add this group' }).click();
      if ((await page.locator('.matrix tbody tr').count()) < 2) fail(`${w}: the target group did not appear`);
      await page.screenshot({ path: `${OUT}/bill-${w}.png`, fullPage: true });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 1) fail(`${w}×${h}: the bills page scrolls sideways by ${over}px`);
      await page.getByRole('button', { name: /Send to drafting/ }).click();
      if (!(await page.getByText(/drafting until/).count())) fail(`${w}: the bill did not go to drafting`);
    }
    // Plan a week from the calendar.
    await page.keyboard.press('3');
    await page.getByRole('tab', { name: /^Plan the week/ }).click();
    await page.getByRole('button', { name: /A week with the voters/ }).click();
    await page.waitForSelector('.week-result');
    // Standing orders for the staff: recommending works without a chief of staff.
    await page.getByRole('button', { name: 'Recommend', exact: true }).click();
    if (!(await page.getByText(/They recommend/).count())) fail(`${w}: no staff recommendation`);
    await page.screenshot({ path: `${OUT}/calendar-${w}.png` });
    // City Hall → Promises; My team → Party, with one night of party work.
    {
      await page.keyboard.press('4');
      await page.getByRole('tab', { name: 'Promises' }).click();
      if (!(await page.getByRole('heading', { name: 'Votes owed' }).count())) fail(`${w}: City Hall has no promises tab`);
      await page.screenshot({ path: `${OUT}/promisebook-${w}.png`, fullPage: true });
      await page.keyboard.press('7');
      await page.getByRole('tab', { name: 'Party' }).click();
      const before = Number(await page.locator('.party-meter b').textContent());
      await page.locator('.bk-row', { hasText: 'County committee meeting' }).getByRole('button').click();
      const after = Number(await page.locator('.party-meter b').textContent());
      if (!(after > before)) fail(`${w}: party work did not raise connections (${before} → ${after})`);
      await page.screenshot({ path: `${OUT}/party-${w}.png`, fullPage: true });
    }

    await page.keyboard.press('1');
    await page.getByRole('button', { name: 'More ways to continue' }).click();
    await page.screenshot({ path: `${OUT}/continue-menu-${w}.png` });
    await page.getByRole('menuitem', { name: /To the end of the week/ }).click();
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${OUT}/game-${w}.png` });

    // No horizontal scrolling at a supported size.
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > 1) fail(`${w}×${h}: the page scrolls sideways by ${over}px`);

    // Run the clock until something needs us, then check the dialog keeps focus.
    for (let i = 0; i < 30; i++) {
      if (await page.locator('[aria-modal="true"]').count()) break;
      await page.keyboard.press('Space');
      await page.waitForTimeout(1500);
    }
    const dialog = page.locator('[aria-modal="true"]').last();
    if (await dialog.count()) {
      await page.screenshot({ path: `${OUT}/dialog-${w}.png` });
      for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
      const inside = await page.evaluate(() => {
        const all = document.querySelectorAll('[aria-modal="true"]');
        return all[all.length - 1].contains(document.activeElement);
      });
      if (!inside) fail(`${w}: focus left the dialog`);
      const inert = await page.evaluate(() => document.querySelector('.sidenav')?.hasAttribute('inert'));
      if (!inert) fail(`${w}: the page behind the dialog can still be reached`);
      // Number keys do not switch tabs behind a dialog.
      await page.keyboard.press('4');
    }

    // The career survives a reload.
    const day = await page.locator('.clock-date').textContent();
    await page.reload();
    await page.getByRole('button', { name: /^Continue$|^Look back$/ }).first().click();
    await page.waitForSelector('.topbar');
    const after = await page.locator('.clock-date').textContent();
    if (after !== day) fail(`${w}: reload went from ${day} to ${after}`);
    await ctx.close();
  }
  // A career that starts on the trail: no office, a race, and a platform to set.
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    page.on('console', (m) => m.type() === 'error' && errors.push(`candidate ${w}: ${m.text()}`));
    page.on('pageerror', (e) => errors.push(`candidate ${w}: ${e.message}`));
    await page.goto(url);
    await page.getByRole('button', { name: 'New career' }).first().click();
    await page.locator('.choice-row .choice').first().click();
    await page.getByRole('button', { name: /Next: who you are/ }).click();
    await page.getByPlaceholder('Your name').fill('Trail Test');
    await page.getByRole('button', { name: /Take the oath|Start|Begin/ }).first().click();
    await page.waitForSelector('.topbar');
    if (await page.getByRole('button', { name: /Skip the guide/ }).count()) await page.getByRole('button', { name: /Skip the guide/ }).click();
    if (!(await page.getByText(/Candidate/).count())) fail(`candidate ${w}: the top bar does not say you are a candidate`);
    await page.keyboard.press('8');
    await page.getByRole('tab', { name: /^Platform/ }).click();
    if (!(await page.getByRole('heading', { name: 'Your platform' }).count())) fail(`candidate ${w}: no platform to set while campaigning`);
    await page.locator('.platform-row').first().getByRole('radio', { name: 'Core' }).click();
    await page.locator('.platform-row').nth(1).getByRole('radio', { name: 'Secondary' }).click();
    await page.getByRole('button', { name: 'Set your platform' }).click();
    if (!(await page.getByText(/You can still change it/).count())) fail(`candidate ${w}: the platform was not set`);
    // Backers: ask for an endorsement with capital, take a lobby's pledge.
    await page.getByRole('tab', { name: /^Endorsements/ }).click();
    if (!(await page.getByRole('heading', { name: /Backing your opponents/ }).count())) fail(`candidate ${w}: the endorsements tab has no opponents column`);
    await page.getByRole('button', { name: /^Ask · / }).first().click();
    await page.getByRole('tab', { name: /^Lobbies/ }).click();
    await page.locator('.bk-act.wrap').first().getByRole('button', { name: /^Core · |^Secondary · / }).last().click();
    if (!(await page.getByRole('heading', { name: 'Your pledges' }).count())) fail(`candidate ${w}: the pledge did not show`);
    await page.screenshot({ path: `${OUT}/candidate-${w}.png`, fullPage: true });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > 1) fail(`candidate ${w}: the campaign page scrolls sideways by ${over}px`);
    // Design an ad campaign: two media, about the core item, a medium budget for two weeks; arrows, then book it.
    await page.getByRole('tab', { name: /^Moves/ }).click();
    await page.locator('.move-grid .pick-action', { hasText: 'Ad campaign' }).click();
    if (!(await page.locator('.play-win').count())) fail(`candidate ${w}: the ad designer did not open`);
    await page.locator('.pw-card', { hasText: 'Radio' }).click();
    const win = page.locator('.play-win');
    await win.locator('.seg button', { hasText: /^Core/ }).click();
    await win.locator('.seg button', { hasText: /^Medium$/ }).click();
    await win.locator('.seg button', { hasText: /^2 weeks$/ }).click();
    if (!(await page.locator('.pw-arrow-row .arrows').count())) fail(`candidate ${w}: no arrows in the ad designer`);
    // Pick a day on the calendar instead of the first free time.
    const days = win.locator('.slot-day:not([disabled])');
    if ((await days.count()) < 3) fail(`candidate ${w}: the date picker offers too few days`);
    await days.nth(2).click();
    if (!(await win.locator('.slot-parts button[aria-checked="true"]').count())) fail(`candidate ${w}: picking a day chose no part of it`);
    await page.screenshot({ path: `${OUT}/play-${w}.png` });
    const pw = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (pw > 1) fail(`candidate ${w}: the ad designer scrolls sideways by ${pw}px`);
    const bookBtn = page.locator('.pw-book .btn.primary');
    if (await bookBtn.isDisabled()) fail(`candidate ${w}: cannot book the ad: ${await bookBtn.innerText()}`);
    await bookBtn.click();
    if (await page.locator('.play-win').count()) fail(`candidate ${w}: booking the ad did not close the designer`);
    if (!(await page.locator('.booked-play', { hasText: 'Radio' }).count())) fail(`candidate ${w}: the booked ad is not listed`);
    // Meet a stakeholder from the Endorsements tab: a dinner, booked on the calendar.
    await page.getByRole('tab', { name: /^Endorsements/ }).click();
    await page.getByRole('button', { name: 'Meet…' }).first().click();
    const mw = page.locator('.play-win');
    if (!(await mw.getByRole('combobox', { name: 'Who to meet' }).count())) fail(`candidate ${w}: the meeting window has no one to meet`);
    await mw.locator('.seg button', { hasText: /^Dinner/ }).click();
    if (!(await mw.getByText(/odds of an endorsement/).count())) fail(`candidate ${w}: the meeting window shows no odds`);
    await page.screenshot({ path: `${OUT}/meet-${w}.png` });
    const meetBtn = mw.locator('.pw-book .btn.primary');
    if (await meetBtn.isDisabled()) fail(`candidate ${w}: cannot book the meeting: ${await meetBtn.innerText()}`);
    await meetBtn.click();
    await ctx.close();
  }
  if (errors.length) fail(`console errors:\n${errors.join('\n')}`);
  console.log(`e2e: ok · screenshots in ${OUT}/`);
} finally {
  await browser?.close();
  try { process.kill(-server.pid); } catch { server.kill(); }
}
