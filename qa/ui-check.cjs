const {chromium} = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
(async () => {
  await fs.mkdir('qa/ui-reference', {recursive: true});
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: (process.env.CHROME_ARGS || '').split(' ').filter(Boolean)
  });
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 720}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:4173/');
    await page.locator('.cover img').evaluate(img => img.decode());
    const shot = name => page.screenshot({path: 'qa/ui-reference/' + name + '.png'});
    await shot('home');
    await page.click('#coverStart');
    await page.click('#guestPlay');
    await shot('guide');
    await page.clock.install();
    await page.click('#startGame');
    await shot('rush');
    await page.locator('[data-bug=roach]').first().focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#score').innerText(), '100');
    await page.clock.fastForward(61000);
    await page.waitForSelector('.results-board');
    await shot('results');
    await page.click('#again');
    assert.equal(await page.locator('#score').innerText(), '0');
    await page.click('#back');
    await page.setViewportSize({width: 390, height: 844});
    await shot('mobile-home');
    await page.click('#coverStart');
    await shot('mobile-guide');
    await page.click('#startGame');
    await shot('mobile-rush');
    assert.equal(await page.locator('.pop-toy').count(), 6);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(errors, []);
    console.log('Passed cover, guide, timed challenge, results, replay and mobile navigation.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
