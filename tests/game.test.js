'use strict';

// Run with: node tests/game.test.js
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const FOLDER_URL = pathToFileURL(path.join(__dirname, '..')).href + '/';
const GAME_URL = FOLDER_URL + 'index.html';
const HUB_URL = 'https://creation-studios.github.io/';
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const COMPUTER = { viewport: { width: 1920, height: 1080 } };
const RESULT_WORDS = /heads|tails|right|wrong/i;

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

// Opens the game in a fresh browser context, runs the test, and fails on any page error.
// results: the sides to land on, in order. Leave out for real randomness.
// fast: shortens the spin through --flip-time.
function play(name, { results, fast, ...options }, run) {
  test(name, async () => {
    const context = await browser.newContext(options);
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (entry) => { if (entry.type() === 'error') errors.push(entry.text()); });
      if (results) {
        await page.addInitScript((sides) => {
          window.randomCalls = 0;
          crypto.getRandomValues = (array) => {
            array[0] = sides[window.randomCalls++ % sides.length] === 'tails' ? 1 : 0;
            return array;
          };
        }, results);
      }
      await page.goto(GAME_URL);
      if (fast) await setFlipTime(page, '50ms');
      await run(page, context);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });
}

const setFlipTime = (page, time) => page.evaluate(
  (value) => document.querySelector('.game').style.setProperty('--flip-time', value), time);

const button = (page, name) => page.getByRole('button', { name, exact: true });
const landed = (page) => page.waitForSelector('.game[data-state="result"]', { timeout: 3000 });

// Everything the player can see, read in one go. "face" is the coin picture actually on top.
const look = (page) => page.evaluate(() => {
  const main = document.querySelector('.game');
  const box = document.querySelector('.coin').getBoundingClientRect();
  const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
  const pressed = [...document.querySelectorAll('.choice[aria-pressed="true"]')];
  return {
    state: main.dataset.state,
    side: main.dataset.side,
    face: /face-(heads|tails)/.exec(top.className)?.[1],
    message: document.querySelector('.message').textContent,
    picks: pressed.map((choice) => choice.dataset.pick),
    flipDisabled: document.querySelector('.flip').disabled,
    // The Games button has no text, only a screen reader name.
    focus: document.activeElement.ariaLabel ?? document.activeElement.textContent.trim().split(/\s/)[0],
  };
});

function expectedMessage(pick, side) {
  return `${side === 'heads' ? 'Heads.' : 'Tails.'} ${pick === side ? 'You guessed right!' : 'You guessed wrong.'}`;
}

function assertOpening(seen) {
  assert.equal(seen.state, 'ready');
  assert.equal(seen.side, 'heads');
  assert.equal(seen.face, 'heads');
  assert.equal(seen.message, 'Pick a side.');
  assert.deepEqual(seen.picks, []);
  assert.equal(seen.flipDisabled, true);
}

function assertLanded(seen, pick, side) {
  assert.equal(seen.state, 'result');
  assert.equal(seen.side, side);
  assert.equal(seen.face, side);
  assert.equal(seen.message, expectedMessage(pick, side));
  assert.deepEqual(seen.picks, [pick]);
}

// ---- Picking ----

play('opening: heads showing, "pick a side", nothing picked, Flip unusable', {}, async (page) => {
  assertOpening(await look(page));
  await button(page, 'Flip').click({ force: true });
  await page.waitForTimeout(100);
  assertOpening(await look(page));
});

play('picking marks one side and makes Flip usable', {}, async (page) => {
  await button(page, 'Heads').click();
  let seen = await look(page);
  assert.deepEqual(seen.picks, ['heads']);
  assert.equal(seen.flipDisabled, false);
  assert.doesNotMatch(seen.message, RESULT_WORDS);
  await button(page, 'Tails').click();
  seen = await look(page);
  assert.deepEqual(seen.picks, ['tails']);
});

// ---- Flipping and the result ----

for (const pick of ['heads', 'tails']) {
  for (const side of ['heads', 'tails']) {
    play(`pick ${pick}, land ${side}: coin and words are correct`, { results: [side], fast: true }, async (page) => {
      await button(page, pick === 'heads' ? 'Heads' : 'Tails').click();
      await button(page, 'Flip').click();
      await landed(page);
      assertLanded(await look(page), pick, side);
      assert.equal(await page.evaluate(() => window.randomCalls), 1);
    });
  }
}

play('the result shows within 1.5 seconds, after a visible spin', { results: ['tails'] }, async (page) => {
  await button(page, 'Heads').click();
  const { duration, angles } = await page.evaluate(() => new Promise((resolve) => {
    const main = document.querySelector('.game');
    const inner = document.querySelector('.coin-inner');
    const seen = new Set();
    const start = performance.now();
    document.querySelector('.flip').click();
    (function sample() {
      if (main.dataset.state === 'result') {
        resolve({ duration: performance.now() - start, angles: seen.size });
        return;
      }
      seen.add(getComputedStyle(inner).transform);
      requestAnimationFrame(sample);
    })();
  }));
  assert.ok(duration <= 1500, `took ${duration} ms`);
  assert.ok(duration >= 500, `took only ${duration} ms`);
  assert.ok(angles > 5, `coin showed only ${angles} positions`);
});

play('the spin length comes from --flip-time, or one second without it', {}, async (page) => {
  const read = async (value) => {
    await setFlipTime(page, value);
    return page.evaluate(() => flipTime());
  };
  assert.equal(await read('0.7s'), 700);
  assert.equal(await read('.7s'), 700);
  assert.equal(await read('800ms'), 800);
  assert.equal(await read('nonsense'), 1000);
  assert.equal(await read('initial'), 1000); // the same as never set
});

// ---- Flipping again ----

play('20 random flips in a row: coin, words and pick always agree', { fast: true }, async (page) => {
  for (let i = 0; i < 20; i++) {
    const pick = i % 3 ? 'heads' : 'tails';
    await button(page, pick === 'heads' ? 'Heads' : 'Tails').click();
    await button(page, 'Flip').click();
    await landed(page);
    const seen = await look(page);
    assertLanded(seen, pick, seen.side);
  }
});

play('the pick stays selected, so Flip alone flips again', { results: ['heads', 'tails'], fast: true }, async (page) => {
  await button(page, 'Heads').click();
  await button(page, 'Flip').click();
  await landed(page);
  assertLanded(await look(page), 'heads', 'heads');
  await button(page, 'Flip').click();
  await landed(page);
  assertLanded(await look(page), 'heads', 'tails');
});

play('switching sides after a result clears it and leaves the coin alone', { results: ['tails', 'tails'], fast: true }, async (page) => {
  await button(page, 'Heads').click();
  await button(page, 'Flip').click();
  await landed(page);
  await button(page, 'Tails').click();
  const seen = await look(page);
  assert.equal(seen.state, 'ready');
  assert.equal(seen.face, 'tails');
  assert.doesNotMatch(seen.message, RESULT_WORDS);
  await button(page, 'Flip').click();
  await landed(page);
  assertLanded(await look(page), 'tails', 'tails');
});

// ---- During the spin ----

play('during a spin: no message, and extra presses change nothing', { results: ['heads', 'tails'] }, async (page) => {
  await button(page, 'Heads').click();
  await button(page, 'Flip').click();
  await landed(page);
  // One synchronous burst, so all of it falls inside the second spin.
  const during = await page.evaluate(() => {
    const flipButton = document.querySelector('.flip');
    flipButton.click();
    for (let i = 0; i < 10; i++) flipButton.click();
    for (const choice of document.querySelectorAll('.choice')) choice.click();
    return {
      state: document.querySelector('.game').dataset.state,
      message: document.querySelector('.message').textContent,
    };
  });
  assert.deepEqual(during, { state: 'flipping', message: '' });
  await landed(page);
  assertLanded(await look(page), 'heads', 'tails');
  await page.waitForTimeout(1300); // longer than a spin: nothing was saved up
  assertLanded(await look(page), 'heads', 'tails');
  assert.equal(await page.evaluate(() => window.randomCalls), 2);
});

play('refreshing during a spin returns to the opening screen', { results: ['tails'] }, async (page) => {
  await button(page, 'Tails').click();
  await button(page, 'Flip').click();
  assert.equal((await look(page)).state, 'flipping');
  await page.reload();
  assertOpening(await look(page));
  await page.waitForTimeout(1300);
  assertOpening(await look(page));
});

play('a flip finishes while another tab is in front', { results: ['tails'] }, async (page, context) => {
  await button(page, 'Tails').click();
  await button(page, 'Flip').click();
  const other = await context.newPage();
  await other.bringToFront();
  await other.waitForTimeout(1500);
  await page.bringToFront();
  assertLanded(await look(page), 'tails', 'tails');
});

play('a flip finishes even if the animation never runs', { results: ['tails'] }, async (page) => {
  await page.addStyleTag({ content: '* { transition: none !important; animation: none !important; }' });
  await button(page, 'Tails').click();
  await button(page, 'Flip').click();
  await landed(page);
  assertLanded(await look(page), 'tails', 'tails');
});

// ---- Reduced motion ----

play('reduced motion: no spin, and a repeated result still clears first', { results: ['tails'], reducedMotion: 'reduce' }, async (page) => {
  await button(page, 'Tails').click();
  await button(page, 'Flip').click();
  await landed(page);
  assertLanded(await look(page), 'tails', 'tails');
  const { emptyFor, angles } = await page.evaluate(() => new Promise((resolve) => {
    const main = document.querySelector('.game');
    const inner = document.querySelector('.coin-inner');
    const text = document.querySelector('.message');
    const seen = new Set();
    const start = performance.now();
    document.querySelector('.flip').click();
    (function sample() {
      seen.add(getComputedStyle(inner).transform);
      if (text.textContent) {
        resolve({ emptyFor: performance.now() - start, angles: seen.size, state: main.dataset.state });
        return;
      }
      requestAnimationFrame(sample);
    })();
  }));
  assert.ok(emptyFor >= 250 && emptyFor <= 1500, `message was empty for ${emptyFor} ms`);
  assert.equal(angles, 1, 'the coin moved');
  assertLanded(await look(page), 'tails', 'tails');
});

// ---- Touch and keyboard (every other test uses the mouse) ----

play('a full round by touch on a phone', { ...PHONE, results: ['heads'] }, async (page) => {
  await button(page, 'Tails').tap();
  await button(page, 'Flip').tap();
  await landed(page);
  assertLanded(await look(page), 'tails', 'heads');
});

play('two rounds by keyboard: focus stays on Flip', { results: ['heads', 'tails'] }, async (page) => {
  await page.keyboard.press('Tab');
  assert.equal((await look(page)).focus, 'Back to games');
  await page.keyboard.press('Tab');
  assert.equal((await look(page)).focus, 'Heads');
  await page.keyboard.press('Tab');
  assert.equal((await look(page)).focus, 'Tails');
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  assert.equal((await look(page)).focus, 'Flip');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter'); // ignored: the coin is spinning
  assert.equal((await look(page)).focus, 'Flip');
  await landed(page);
  assertLanded(await look(page), 'tails', 'heads');
  assert.equal((await look(page)).focus, 'Flip');
  await page.keyboard.press('Space');
  assert.equal((await look(page)).state, 'flipping');
  await landed(page);
  assertLanded(await look(page), 'tails', 'tails');
});

for (const key of ['Enter', 'Space']) {
  play(`holding down ${key} on Flip flips once, and a new press flips again`, { results: ['heads', 'tails'], fast: true }, async (page) => {
    const flips = () => page.evaluate(() => window.randomCalls);
    await button(page, 'Heads').click();
    await button(page, 'Flip').focus();
    // Calling down again without up sends a repeat, as a held key does. This lasts several spins.
    for (let i = 0; i < 20; i++) {
      await page.keyboard.down(key);
      await page.waitForTimeout(30);
    }
    await page.keyboard.up(key);
    await landed(page);
    assert.equal(await flips(), 1);
    assertLanded(await look(page), 'heads', 'heads');
    await page.keyboard.press(key);
    await landed(page);
    assert.equal(await flips(), 2);
    assertLanded(await look(page), 'heads', 'tails');
  });
}

// ---- Fairness ----

play('10,000 flips through the real buttons are fair, whatever the pick or last result', {}, async (page) => {
  const flips = await page.evaluate(() => {
    window.setTimeout = (callback) => callback(); // land at once
    const main = document.querySelector('.game');
    const [headsButton, tailsButton] = document.querySelectorAll('.choice');
    const log = [];
    for (let i = 0; i < 10000; i++) {
      const pick = i % 4 < 2 ? 'heads' : 'tails';
      (pick === 'heads' ? headsButton : tailsButton).click();
      document.querySelector('.flip').click();
      log.push({ pick, side: main.dataset.side });
    }
    return log;
  });
  const headsCount = (list) => list.filter((flip) => flip.side === 'heads').length;
  const total = headsCount(flips);
  assert.equal(flips.length, 10000);
  assert.ok(total >= 4800 && total <= 5200, `heads landed ${total} times`);

  const groups = {
    'picked heads': flips.filter((flip) => flip.pick === 'heads'),
    'picked tails': flips.filter((flip) => flip.pick === 'tails'),
    'after heads': flips.filter((flip, i) => i && flips[i - 1].side === 'heads'),
    'after tails': flips.filter((flip, i) => i && flips[i - 1].side === 'tails'),
  };
  for (const [name, group] of Object.entries(groups)) {
    const share = headsCount(group) / group.length;
    assert.ok(share > 0.465 && share < 0.535, `${name}: heads share was ${share}`);
  }
});

play('the function that chooses the side takes no input', {}, async (page) => {
  assert.equal(await page.evaluate(() => flipCoin.length), 0);
});

// ---- Screens ----

for (const [width, height] of [[320, 568], [390, 844], [667, 375], [1920, 1080], [2560, 1080]]) {
  play(`${width}x${height}: everything fits, nothing overlaps`, { viewport: { width, height }, results: ['tails'], fast: true }, async (page) => {
    const check = async (moment) => {
      const { boxes, scrolls } = await page.evaluate(() => ({
        scrolls: document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth,
        boxes: ['.games-button', '.title', '.message', '.coin', '[data-pick=heads]', '[data-pick=tails]', '.flip'].map((selector) => {
          const { left, top, right, bottom } = document.querySelector(selector).getBoundingClientRect();
          return { selector, left, top, right, bottom };
        }),
      }));
      assert.equal(scrolls, false, `${moment}: the page scrolls`);
      for (const [i, a] of boxes.entries()) {
        assert.ok(a.left >= 0 && a.top >= 0 && a.right <= width && a.bottom <= height, `${moment}: ${a.selector} is cut off`);
        for (const b of boxes.slice(i + 1)) {
          const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
          assert.ok(apart, `${moment}: ${a.selector} overlaps ${b.selector}`);
        }
        const [w, h] = [a.right - a.left, a.bottom - a.top];
        if (a.selector === '.coin') assert.ok(Math.abs(w - h) < 1, `${moment}: the coin is stretched`);
        if (/pick|flip|games/.test(a.selector)) assert.ok(w >= 44 && h >= 44, `${moment}: ${a.selector} is ${w}x${h}`);
      }
    };
    await check('opening');
    await button(page, 'Heads').click();
    await check('picked');
    await button(page, 'Flip').click();
    await landed(page);
    await check('result');
  });
}

// ---- Back to games ----

// Does the press, then checks it opened the games page once, in the same tab, with no question.
// The games page is answered here, so the test needs no internet.
async function assertLeaves(page, context, press) {
  await context.route(HUB_URL, (route) => route.fulfill({ contentType: 'text/html', body: '<title>Games</title>' }));
  const outside = [];
  context.on('request', (request) => {
    if (!request.url().startsWith(FOLDER_URL)) outside.push(request.url());
  });
  const questions = [];
  page.on('dialog', (dialog) => { questions.push(dialog.message()); dialog.accept(); });
  await press();
  await page.waitForURL(HUB_URL, { timeout: 3000 });
  assert.equal(await page.title(), 'Games');
  assert.equal(context.pages().length, 1, 'a new tab opened');
  assert.deepEqual(questions, []);
  assert.deepEqual(outside, [HUB_URL]);
}

const reach = {
  opening: async () => {},
  'after a pick': async (page) => { await button(page, 'Heads').click(); },
  'during a spin': async (page) => {
    await setFlipTime(page, '60s'); // still spinning however slow the test is
    await button(page, 'Heads').click();
    await button(page, 'Flip').click();
    assert.equal((await look(page)).state, 'flipping');
  },
  'after a result': async (page) => {
    await setFlipTime(page, '50ms');
    await button(page, 'Heads').click();
    await button(page, 'Flip').click();
    await landed(page);
  },
};
const pressWith = {
  mouse: (page) => button(page, 'Back to games').click(),
  touch: (page) => button(page, 'Back to games').tap(),
  Enter: async (page) => { await button(page, 'Back to games').focus(); await page.keyboard.press('Enter'); },
  Space: async (page) => { await button(page, 'Back to games').focus(); await page.keyboard.press('Space'); },
};
for (const [moment, getThere] of Object.entries(reach)) {
  for (const [way, press] of Object.entries(pressWith)) {
    play(`Back to games, ${moment}, by ${way}: opens the games page`, way === 'touch' ? PHONE : {}, async (page, context) => {
      await getThere(page);
      await assertLeaves(page, context, () => press(page));
    });
  }
}

const SIDEWAYS = { viewport: { width: 667, height: 375 } };

// Holds a spin still at a share of the way through, from 0 to 1.
const holdSpin = (page, share) => page.evaluate((at) => {
  const moves = document.getAnimations();
  for (const move of moves) {
    move.pause();
    move.currentTime = at * move.effect.getComputedTiming().duration;
  }
  return moves.length;
}, share);

for (const side of ['heads', 'tails']) {
  play(`667x375, spinning to ${side}: the drawn coin never touches Back to games`, { ...SIDEWAYS, results: [side] }, async (page) => {
    await setFlipTime(page, '60s');
    await button(page, 'Heads').click();
    const clip = await button(page, 'Back to games').boundingBox();
    // With the button hidden, its patch of screen holds only paper, unless the coin is drawn there.
    await page.addStyleTag({ content: '.games-button { visibility: hidden; }' });
    const paper = await page.screenshot({ clip });
    await button(page, 'Flip').click();
    for (let percent = 0; percent <= 100; percent++) {
      assert.equal(await holdSpin(page, percent / 100), 2, 'expected the toss and the turn');
      assert.ok(paper.equals(await page.screenshot({ clip })), `the coin is drawn there ${percent}% through`);
    }
    // The same comparison does notice a coin that is there: face on, and moved up to the button.
    await page.addStyleTag({ content: '.coin { left: -60px; top: -60px; }' });
    await holdSpin(page, 0);
    assert.ok(!paper.equals(await page.screenshot({ clip })), 'this test cannot see the coin');
  });
}

play('667x375, mid-spin: a press where the coin\'s square reaches over Back to games still opens the games page', SIDEWAYS, async (page, context) => {
  await setFlipTime(page, '60s');
  await button(page, 'Heads').click();
  await button(page, 'Flip').click();
  await holdSpin(page, 0.4); // the top of the toss
  const games = await button(page, 'Back to games').boundingBox();
  const coin = await page.locator('.coin').boundingBox();
  const [right, bottom] = [games.x + games.width, games.y + games.height];
  assert.ok(coin.x < right && coin.y < bottom, 'the coin no longer reaches the button, so this test proves nothing');
  await assertLeaves(page, context, () => page.mouse.click(coin.x + 1, (coin.y + bottom) / 2));
});

// ---- Simple and free ----

play('the only controls are Back to games, Heads, Tails and Flip', COMPUTER, async (page) => {
  const controls = await page.locator('button, a, input, select, textarea, audio, video, [tabindex]').evaluateAll(
    (list) => list.map((element) => element.ariaLabel ?? element.textContent.trim().split(/\s/)[0]));
  assert.deepEqual(controls, ['Back to games', 'Heads', 'Tails', 'Flip']);
});

play('a round loads only files from the game folder', { fast: true }, async (page) => {
  const requests = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.reload();
  await button(page, 'Heads').click();
  await button(page, 'Flip').click();
  await landed(page);
  assert.ok(requests.length >= 5, `saw only ${requests.length} requests`);
  assert.deepEqual(requests.filter((url) => !url.startsWith(FOLDER_URL)), []);
});
