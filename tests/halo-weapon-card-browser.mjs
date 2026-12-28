import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const origin='https://halo-card-copy.invalid',mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'},errors=[];
const shots=process.env.SCREENSHOT_DIR;if(shots)await mkdir(shots,{recursive:true});
const ctx=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block',reducedMotion:'reduce'});
await ctx.addInitScript(()=>{if(window===window.top)localStorage.setItem('ps.lang','en')});await ctx.route('**/*',async r=>{const u=new URL(r.request().url()),p=u.pathname;if(u.origin!==origin)return r.abort();if(p==='/api/config'||p==='/api/save')return r.fulfill({contentType:'application/json',body:JSON.stringify({googleLogin:false,signedIn:false,save:null,rev:0})});if(p.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});try{return r.fulfill({status:200,contentType:mime[extname(p==='/'?'index.html':p)]||'application/octet-stream',body:await readFile(resolve(p==='/'?'index.html':decodeURIComponent(p).slice(1)))});}catch{return r.fulfill({status:404,body:''});}});
const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
try {
 await page.goto(origin);await page.waitForFunction(()=>window.haloReady&&G.Game,{},{timeout:40000});if(await page.locator('#tap-start').isVisible())await page.click('#tap-start');
 await page.click('#btn-guest');await page.click('#first-begin');for(let i=0;i<6;i++)await page.locator('.first-egg').first().click();await page.click('#first-confirm');await page.locator('#scr-menu').waitFor({state:'visible'});if(await page.locator('#cl-close').isVisible())await page.click('#cl-close');
 await page.evaluate(()=>G.AtlasUI.open());
 await page.locator('#atlas-search').fill('Skewer');await page.locator('#atlas-card-knock-off').click();
 const desc=await page.locator('#atlas-desc').innerText();
 assert.match(desc,/heavy straight spike toward the lowest-health visible hostile within 200 world units/);assert.match(desc,/×2 damage.*×1.5.*A kill permits the spike to continue in the same direction/);assert.doesNotMatch(desc,/No projectile is fired/);
 const facts=await page.locator('#atlas-params').innerText();assert.match(facts,/Maximum execution-chain hits/);assert.match(facts,/Projectile lifetime/);assert.match(facts,/Speed/);
 if(shots)await page.screenshot({path:shots+'/atlas-skewer.png'});
 await page.click('#atlas-version');const refit=await page.locator('#atlas-desc').innerText();
 assert.equal((refit.match(/extra XP pickup/g)||[]).length,1);assert.match(refit,/1 extra XP pickup/);
 if(shots)await page.screenshot({path:shots+'/atlas-skewer-refit.png'});
 await page.evaluate(()=>{G.AtlasUI.close();G.MenuUI.open()});await page.locator('[data-go=play]').click();await page.click('#regions-play');await page.waitForFunction(()=>G.Game.state==='playing',{},{timeout:15000});
 // Synthetic local card fixture: give the ordinary player the weapon and
 // use the real LevelUp candidate builder / native rendering, no persisted user data.
 const cards=await page.evaluate(()=>{
   const p=G.Game.player;p.addMove('knock-off');
   const list=G.LevelUp.restoreOffers(p,['up:knock-off','stat:heal','stat:crit']);
   G.RunUI.showLevelUp(2,list,()=>{});return list.map(c=>({title:c.title,desc:c.desc,key:c.key}));
 });
 assert.equal(cards[1].title,'Emergency Biofoam');assert.match(cards[1].desc,/45% of maximum HP/);
 assert.equal(cards[0].desc,'+20% base damage');assert.match(cards[2].desc,/Skewer · Refit/);
 const text=await page.locator('#cards').innerText();assert.match(text,/Emergency Biofoam/);assert.ok(!/Sitrus Berry|Knock Off|Pickpocket/i.test(text));
 if(shots){await page.waitForTimeout(350);await page.screenshot({path:shots+'/native-levelup.png'});}
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({desc,refit,facts,cards,text,errors,note:'synthetic local card offer fixture; real Atlas and native level-up DOM, no remote data'},null,2));
}finally{await browser.close();}
