import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const origin='https://halo-weather-test.invalid',mimes={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const expected={sun:{fire:1.5,water:.5},rain:{water:1.5,electric:1.2,fire:.5},sand:{rock:1.3,ground:1.3,steel:1.3},snow:{ice:1.5},fog:{ghost:1.3,fairy:1.3,psychic:1.3}};
const locales=(process.env.BASELINE||process.env.EVENTS_ONLY)?['en']:['en','es','pt-BR','fr','de','it','tr','vi','ru','zh','zh-Hant','ja'];
const errors=[];
try{
for(const locale of locales){
 const mobile=locale!=='en';
 const c=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
 await c.addInitScript(({locale,mobile})=>{localStorage.setItem('ps.lang',locale);if(mobile)localStorage.setItem('pt.uiV2','1');const ft=CanvasRenderingContext2D.prototype.fillText;window.drawn=[];CanvasRenderingContext2D.prototype.fillText=function(text,...args){if(window.observeWeather)window.drawn.push(String(text));return ft.call(this,text,...args)};},{locale,mobile});
 await c.route('**/*',async r=>{const u=new URL(r.request().url()),p=u.pathname;if(u.origin!==origin)return r.abort();if(p==='/api/config')return r.fulfill({json:{googleLogin:false}});if(p==='/api/save')return r.fulfill({json:{signedIn:false,save:null,rev:0}});if(p.startsWith('/api/'))return r.fulfill({status:503,json:{error:'fixture-offline'}});let f=p==='/'?'index.html':decodeURIComponent(p).slice(1);try{return r.fulfill({status:200,contentType:mimes[extname(f)]||'application/octet-stream',body:await readFile(resolve(f))});}catch{return r.fulfill({status:404,body:''});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin);await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 await p.click('#btn-guest');await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();
 await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 await p.locator('[data-go=play]').first().click();if(mobile){await p.locator('.v2-play-option').first().click();await p.locator('#dex-pick,.v2-confirm-partner').first().click();}await p.click('#regions-play');await p.waitForFunction(()=>G.Game.state==='playing');
 if(!process.env.EVENTS_ONLY)for(const [kind,mults] of Object.entries(expected)){
  const raw=await p.evaluate(kind=>{G.Weather.clear();G.Spawner.say('',0,true);G.Weather.onEvent(['wx',kind,60]);window.drawn=[];window.observeWeather=true;return {banner:G.Spawner.banner().text,name:G.Weather.KINDS[kind].name,mult:G.Weather.KINDS[kind].mult,labels:Object.keys(G.Weather.KINDS[kind].mult).map(t=>G.L('type.'+t)),hint:G.Weather.KINDS[kind].hint};},kind);
  assert.deepEqual(raw.mult,mults);
  await p.waitForTimeout(350);
  const drawing=await p.evaluate(()=>({drawn:[...new Set(window.drawn)],notice:G.HUD.layout().notices,weather:G.Weather.current?.kind,dim:G.Weather.vignette,w:innerWidth,h:innerHeight}));
  assert.equal(drawing.weather,kind);assert.ok(drawing.notice?.length);assert.ok(drawing.notice.every(r=>r.x>=0&&r.y>=0&&r.x+r.w<=drawing.w+1&&r.y+r.h<=drawing.h+1),JSON.stringify(drawing.notice));
  if(process.env.BASELINE){if(kind==='fog')assert.match(raw.banner,/Ghost, Fairy and Psychic/);}
  else {const notice=drawing.notice[0];assert.ok(notice.x>=drawing.w/2,locale+' tactical right lane');
   const full=notice.allRows.join(' ');
   for(const label of raw.labels){assert.ok(raw.banner.includes(label),locale+': '+raw.banner);assert.ok(full.includes(label),locale+' wrapped '+label+' '+full);}
   // Native reports may paginate in narrow lanes. Observe all actual drawn lines during the original event window.
   await p.waitForFunction(rows=>rows.every(line=>window.drawn.includes(line)),notice.allRows,{timeout:4500});
   if(locale==='en')assert.doesNotMatch(raw.banner,/\b(Ghost|Fairy|Psychic|Fire|Water|Electric|Rock|Ground|Steel|Ice)\b/);}
  if(kind==='fog')assert.ok(drawing.dim>0);
  if(process.env.SCREENSHOT_DIR&&kind==='fog'){await mkdir(process.env.SCREENSHOT_DIR,{recursive:true});await p.screenshot({path:process.env.SCREENSHOT_DIR+'/'+locale+'-fog.png'});}
  console.log(locale,kind,raw.banner);
 }
 if(process.env.EVENTS_ONLY){
  const labels=await p.evaluate(()=>Object.keys(G.Types.CHART).map(type=>({type,label:G.I18n.upper(G.L('type.'+type))})));
  for(const {type,label} of labels){
   await p.evaluate(type=>{G.Events.onNet(['ev','s','horde',type]);window.observeWeather=true;window.drawn=[];},type);
   await p.waitForTimeout(100);
   const drawn=await p.evaluate(()=>window.drawn);
   assert.ok(drawn.some(t=>t.includes('SWARM '+label)),type+' '+JSON.stringify(drawn.slice(-35)));
  }
  await p.evaluate(()=>{G.Events.onNet(['ev','e']);G.Spawner.say('',0,true);const original=Math.random;Math.random=()=>0;try{G.Rift.debugArena('ghost');}finally{Math.random=original;}});
  await p.locator("#rift-intro-enter").waitFor({state:"visible"});await p.waitForTimeout(1100);assert.ok(await p.evaluate(()=>G.Rift.arena.shiny));await p.click("#rift-intro-enter");
  await p.waitForFunction(()=>G.Rift.arena?.phase==='fight'&&G.EnemyMgr.all().some(e=>e.legend&&e.shiny),{},{timeout:20000});
  await p.waitForFunction(()=>G.Spawner.banner()?.text.includes(G.L('scToggle.shiny')),{},{timeout:20000});
  const notice=await p.evaluate(()=>G.Spawner.banner().text);assert.doesNotMatch(notice,/\bshiny\b/i);
  console.log('All 18 canonical swarm HUD labels; actual service variant rift commander:',notice);
 }
 assert.deepEqual(errors,[]);await c.close();
}
}finally{await browser.close()}
