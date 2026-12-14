const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
(async()=>{await fs.mkdir('qa/ui-reference',{recursive:true});const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
try{
 const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const url=process.env.GAME_URL||'http://127.0.0.1:4173/dist/'; await p.goto(url); const shot=name=>p.screenshot({path:'qa/ui-reference/'+name+'.png'});
 await p.waitForSelector('#collection');await shot('home');await p.click('#collection');await p.click('#meetSquishies');await p.waitForSelector('.toy-card');await shot('characters');
 assert.equal(await p.locator('.toy-card').count(),8);await p.locator('.toy-card').nth(4).click();await p.click('#rosterStart');
 assert.equal(await p.locator('.pop-toy').first().getAttribute('aria-label'),'Pop Fruit Friends');await shot('zen');
 await p.selectOption('#modeName','rush');await p.waitForSelector('.countdown');await shot('rush');
 await p.locator('.pop-toy').first().focus();await p.keyboard.press('Enter');assert.match(await p.locator('.points').innerText(),/100 pts/);await p.clock.install();await p.clock.fastForward(61000);await p.waitForSelector('.results-board');await shot('results');
 await p.click('#again');assert.ok(await p.locator('#play').isVisible());await p.click('#back');
 await p.setViewportSize({width:390,height:844});await shot('mobile-home');
 await p.click('#collection');await p.click('.theme-card[data-theme=cute]');await shot('mobile-zen');assert.deepEqual(errors,[]);console.log('Passed all five screens, saved character selection, live timer/results, replay and mobile navigation.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
