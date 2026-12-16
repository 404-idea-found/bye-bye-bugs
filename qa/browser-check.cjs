// Start npm run dev first. Playwright can be installed separately.
const {chromium} = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: (process.env.CHROME_ARGS || '').split(' ').filter(Boolean)
  });
  try {
    const page = await browser.newPage({viewport: {width: 1200, height: 800}, hasTouch: true});
    await page.addInitScript(() => {
      let seed = 311;
      Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
      window.cameraRequests = 0;
      navigator.mediaDevices.getUserMedia = async () => { window.cameraRequests++; throw new DOMException('Permission denied for QA', 'NotAllowedError'); };
      navigator.mediaDevices.enumerateDevices = async () => [];
    });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:4173');
    await page.click('#coverStart');
    await page.click('#guestPlay');
    await page.waitForSelector('#guideTitle:visible');
    await page.click('#startCamera');
    await page.waitForSelector('#retryCamera:visible');
    assert.equal(await page.evaluate(() => window.cameraRequests), 1);
    assert.equal(await page.isVisible('#play'), false);
    assert.equal(await page.locator('.pop-toy').count(), 0);
    await page.click('#mouseInstead');
    assert.equal(await page.evaluate(() => window.cameraRequests), 1);
    const targets = page.locator('.pop-toy');
    const score = async () => Number((await page.locator('#score').innerText()).replaceAll(',', ''));
    assert.equal(await targets.count(), 7);
    assert.equal(await page.locator('[data-bug=roach]').count(), 4);
    assert.equal(await page.locator('[data-bug=mosquito]').count(), 3);
    await page.locator('[data-bug=roach]').first().tap({force: true});
    assert.equal(await score(), 100);
    await page.locator('[data-bug=mosquito]').first().click({force: true});
    assert.equal(await score(), 250);
    await page.click('#pause');
    const frozen = await page.locator('#countdown').innerText();
    await page.waitForTimeout(1100);
    assert.equal(await page.locator('#countdown').innerText(), frozen);
    await page.click('#resume');
    await page.click('#cam');
    await page.waitForFunction(() => document.querySelector('#notice').textContent.includes('Camera unavailable'));
    await page.locator('[data-bug=roach]').first().click({force: true});
    assert.equal(await score(), 350);
    await page.click('#back');
    await page.click('#coverStart');
    await page.click('#startGame');
    assert.equal(await score(), 0);
    await page.click('#settings');
    await page.locator('[data-key=reduced]').check();
    await page.click('#close');
    await page.reload();
    assert.ok(await page.locator('body').evaluate(body => body.classList.contains('reduced')));
    assert.deepEqual(errors, []);
    console.log('Passed mixed bug scoring, touch, mouse, timer pause, restart, preference persistence and camera-denial fallback.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
