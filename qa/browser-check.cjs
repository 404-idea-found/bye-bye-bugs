// Run against the local preview with Playwright installed separately.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
 try{
  const page=await browser.newPage({viewport:{width:1200,height:800},hasTouch:true});
  await page.addInitScript(()=>{let seed=311;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:4173');
  await page.click('#collection');await page.click('.theme-card[data-theme=cute]');await page.selectOption('#modeName','rush');
  const targets=page.locator('.pop-toy');
  const info=()=>targets.evaluateAll(els=>els.map(el=>{const {x,y,width,height}=el.getBoundingClientRect();return {x:x+width/2,y:y+height/2,r:width/2}}));
  const score=async()=>Number((await page.locator('#stats').innerText()).match(/(\d+) pts/)[1]);
  let items=await info();assert.equal(items.length,4);
  const tap=items.find(p=>p.y>180);
  await page.touchscreen.tap(tap.x,tap.y);assert.equal(await score(),100);
  await page.click('#pause');const frozen=await page.locator('#stats').innerText();await page.waitForTimeout(1100);assert.equal(await page.locator('#stats').innerText(),frozen);await page.click('#resume');
  items=await info();
  await page.mouse.move(items[0].x,items[0].y);
  await page.mouse.move(items[1].x,items[1].y,{steps:2});
  assert.equal(await score(),100);
  await page.click('#back');await page.click('#collection');await page.click('.theme-card[data-theme=cute]');await page.selectOption('#modeName','rush');assert.equal(await score(),0);
  await page.click('#settings');await page.locator('[data-key=reduced]').check();await page.click('#close');await page.reload();assert.ok(await page.locator('body').evaluate(b=>b.classList.contains('reduced')));
  await page.click('#collection');await page.click('.theme-card[data-theme=cute]');await page.click('#cam');await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Camera unavailable'));assert.equal(await targets.count(),3);
  assert.deepEqual(errors,[]);console.log('Passed touch pop, timer pause, hover without scoring, restart, preference persistence and camera refusal.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
