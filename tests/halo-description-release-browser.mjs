// Actual browser audit of native screens, not a service or account login test.
import {createRequire} from 'node:module';import {readFile,mkdir} from 'node:fs/promises';import {resolve,extname} from 'node:path';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
const root=process.cwd(),origin='https://halo-theme-audit.invalid',out=process.env.SCREENSHOT_DIR||'/tmp/halo-theme-audit';
await mkdir(out,{recursive:true});
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf'};
const errors=[],findings=[],coverage=[];
const rawKey=/\b(?:halo\.patch\.[a-z0-9.-]+|halo\.release\.[a-z0-9.-]+|(?:html|text|ui|attr)\.[0-9a-f]{8,})\b/i;
const franchise=/(?:pok[ée]mon|pok[ée]dex|pok[ée]ball|pok[ée]tide|shiny|gacha|mega evolution|mega forms|hatch(?:ed|ing)?\s+(?:a|an|your|the|[0-9]+)?\s*(?:egg|partner)|\b(?:Bulbasaur|Pikachu|Charmander|Charizard|Squirtle|Gengar|Eevee|Mewtwo)\b)/i;
const permitted=/PokéTide by Mnilax|Original PokéTide|original source|engine reference|SpriteCollab|Upstream engine/i;
async function fixture(viewport,locale='en',v2=false,init=null){
 const c=await browser.newContext({viewport,serviceWorkers:'block'});
 await c.addInitScript(({locale,v2,init})=>{localStorage.setItem('ps.lang',locale);if(v2)localStorage.setItem('pt.uiV2','1');if(init&&!localStorage.getItem(init.key))localStorage.setItem(init.key,init.value);},{locale,v2,init});
 await c.route('**/*',async r=>{const u=new URL(r.request().url()),p=u.pathname;if(u.origin!==origin)return r.abort();
 const json=(body,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 if(p==='/api/config')return json({googleLogin:true});if(p==='/api/save')return json({signedIn:false,save:null,rev:0});
 if(p.startsWith('/api/'))return json({ok:false,error:'instance-service-unavailable'},503);
 let f=p==='/'?'index.html':decodeURIComponent(p).slice(1);if(f.endsWith('/'))f+='index.html';
 try{return r.fulfill({status:200,contentType:types[extname(f)]||'application/octet-stream',body:await readFile(resolve(root,f))});}catch{return r.fulfill({status:404,body:''});}});
 const page=await c.newPage();page.on('pageerror',e=>errors.push({locale,message:e.message}));
 return {c,page};
}
async function snap(p,name){await p.waitForTimeout(240);await p.screenshot({path:resolve(out,name+'.png')});}
async function inspect(p,selector,label,{capture=true,strict=false}={}){
 const loc=p.locator(selector);await loc.waitFor({state:'visible',timeout:15000});
 const text=await loc.innerText();const lines=text.split('\n').map(x=>x.trim()).filter(Boolean);
 const attrs=await loc.evaluate(e=>[...e.querySelectorAll('[aria-label],[title],[alt]')].filter(el=>el.getClientRects().length&&!el.closest('.hidden')).flatMap(el=>['aria-label','title','alt'].map(k=>el.getAttribute(k)).filter(Boolean)));
 const leaks=[...new Set([...lines,...attrs].filter(line=>!permitted.test(line)&&(franchise.test(line)||rawKey.test(line))))];
 coverage.push({label,lines:lines.length,leaks:leaks.length});
 if(leaks.length){findings.push({label,leaks:leaks.slice(0,25)});console.log('LEAK',label,JSON.stringify(leaks.slice(0,8)));}
 if(capture)await snap(p,label);
 if(strict)assert.equal(leaks.length,0,label+' '+leaks.join(' | '));
 return text;
}
async function login(p){
 await p.goto(origin);await p.waitForFunction(()=>window.haloReady,{},{timeout:40000});
 if(await p.locator('#tap-start').isVisible()){await inspect(p,'#tap-start','title',{capture:false});await p.click('#tap-start');}
}
async function enterNew(p,locale,saveScreens=true){
 await login(p);await p.locator('#scr-login').waitFor({state:'visible'});
 if(saveScreens)await inspect(p,'#scr-login','login-'+locale);
 await p.click('#btn-guest');await p.locator('#first-begin').click();
 const cards=p.locator('.first-egg');assert.equal(await cards.count(),6);
 assert.ok((await cards.first().locator('img').getAttribute('src')).includes('cryo/pod-0'));
 if(saveScreens)await inspect(p,'#scr-test','cryo-closed-'+locale,{strict:true});
 const selected=await p.evaluate(()=>{const ids=G.DB.save.firstPartner.ids;let i=ids.findIndex(d=>G.Moves.BY_ID[G.STARTER_BY[d]?.start]?.kind==='projectile');return i<0?0:i;});
 const taps=await p.evaluate(()=>G.FIRST_PARTNER.taps);
 for(let i=1;i<=taps;i++){
  await cards.nth(selected).click();
  const src=await cards.nth(selected).locator('.halo-cryo-frame').getAttribute('src');assert.ok(src.endsWith(Math.round(4*i/taps)===2?'pod-2-silhouette.png':'pod-'+Math.round(4*i/taps)+'.png'));
  if(saveScreens&&i<=taps)await snap(p,'cryo-stage-'+i+'-'+locale);
 }
 assert.ok(await cards.nth(selected).locator('.halo-cryo-actor').isVisible());
 await cards.nth(selected).click();
 await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});await p.waitForTimeout(450);
 await p.locator('#scr-changelog').waitFor({state:'visible',timeout:8000});
 const notes=await inspect(p,'#scr-changelog','patch-notes-'+locale,{capture:saveScreens,strict:true});
 assert.equal(await p.locator('#cl-body .cl-entry').count(),29);
 assert.ok(notes.includes('0.3.25-alpha')&&notes.includes('0.3.24-alpha')&&notes.includes('0.3.23-alpha')&&notes.includes('0.3.22-alpha')&&notes.includes('0.3.21-alpha')&&notes.includes('0.3.20-alpha')&&notes.includes('0.3.19-alpha')&&notes.includes('0.3.18-alpha')&&notes.includes('0.3.17-alpha')&&notes.includes('0.3.16-alpha')&&notes.includes('0.3.15-alpha')&&notes.includes('0.3.14-alpha')&&notes.includes('0.3.13-alpha')&&notes.includes('0.3.12-alpha')&&notes.includes('0.3.11-alpha')&&notes.includes('0.3.10-alpha')&&notes.includes('0.3.9-alpha')&&notes.includes('0.3.8-alpha')&&notes.includes('0.3.7-alpha')&&notes.includes('0.3.6-alpha')&&notes.includes('0.3.5-alpha')&&notes.includes('0.3.4-alpha')&&notes.includes('0.3.3-alpha')&&notes.includes('0.3.2-alpha')&&notes.includes('0.3.1-alpha')&&notes.includes('0.3.0-alpha')&&notes.includes('0.2.1-alpha'));
 await p.click('#cl-close');await p.waitForTimeout(150);
 if(saveScreens)await inspect(p,'#scr-menu','native-menu-'+locale);
 await p.click('#btn-news');
 await p.locator('#scr-news').waitFor({state:'visible'});
 assert.equal(await p.locator('#news-list [data-news]').count(),29);
 const newsText=await inspect(p,'#scr-news','news-'+locale,{capture:saveScreens,strict:true});
 assert.ok(!rawKey.test(newsText));
 await p.click('#news-close');
}
async function reset(p){await p.evaluate(()=>{G.UI.hideAll();G.MenuUI.open();});await p.waitForTimeout(250);if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');}
async function clickScreen(p,go,screen,label){
 await reset(p);const tile=p.locator('[data-go="'+go+'"]').first();if(!(await tile.isVisible())){coverage.push({label,blocked:'native availability'});return;}
 await tile.click();await inspect(p,screen,label);
}
async function screenAudit(p,mode){
 if(mode==='native-v2'){await reset(p);await p.click('[data-shortcut=missions]');await inspect(p,'#scr-goals','missions-'+mode);}else await clickScreen(p,'goals','#scr-goals','missions-'+mode);
 if(!(await p.locator('#goals-tabs').isVisible())){await p.evaluate(()=>G.GoalsUI.open());await inspect(p,'#scr-goals','missions-direct-native-'+mode);}
 for(const tab of ['ach','profile']){
  await p.click('#goals-tabs [data-tab="'+tab+'"]');await inspect(p,'#scr-goals',tab+'-'+mode);
  if(tab==='ach'){
   const chips=p.locator('#goals-body .chip');for(let i=0;i<await chips.count();i++){await chips.nth(i).click();await inspect(p,'#scr-goals','achievement-category-'+i+'-'+mode,{capture:false});}
  }
 }
 await clickScreen(p,'dex','#scr-dex','armory-'+mode);
 await clickScreen(p,'upgrades','#scr-upgrades','lab-'+mode);
 await clickScreen(p,'eggs','#scr-eggs','recovery-'+mode);
 await clickScreen(p,'gacha','#scr-gacha','requisition-'+mode);
 await clickScreen(p,'atlas','#scr-atlas','atlas-'+mode);
 await reset(p);const pc=p.locator('[data-go=pc]');if(await pc.isVisible()){await pc.click();await inspect(p,'#scr-pc','storage-'+mode);}
 await reset(p);const mega=p.locator('[data-go=mega]');if(await mega.isVisible()){await mega.click();const panel=p.locator('.scr:not(.hidden)').last();await panel.waitFor({state:'visible'});await inspect(p,'#'+await panel.getAttribute('id'),'overcharge-'+mode);}
 await reset(p);await p.click(mode==='native-v2'?'[data-shortcut=settings]':'#btn-settings');for(const tab of ['sound','gfx','ctl','acc','about']){await p.click('#set-tabs [data-t="'+tab+'"]');await inspect(p,'#scr-settings','settings-'+tab+'-'+mode);}
 await p.click('#set-close');
 await reset(p);if(mode==='classic-desktop'||mode==='classic-mobile'){await p.click('[data-go=play]');await inspect(p,'#scr-regions','missions-map-'+mode);}
}
async function migrate(){
 const old={v:3,created:123456789,updated:123456790,partner:2001,starter:2001,owned:{2001:{at:123456789,from:'starter'}},stats:{runs:7,bestLevel:12,kills:87},haloArmor:'mkv'},raw=JSON.stringify(old);
 const {c,page}=await fixture({width:1280,height:800},'en',false,{key:'ps.save.halo-survivor-local',value:raw});
 await login(page);await page.locator('#scr-menu').waitFor({state:'visible',timeout:15000});
 const copy=await page.evaluate(()=>({old:localStorage.getItem('ps.save.halo-survivor-local'),current:JSON.parse(localStorage.getItem('ps.save.halo-pristine-local'))}));
 assert.equal(copy.old,raw);assert.equal(copy.current.partner,4);assert.equal(copy.current.stats.runs,7);assert.equal(copy.current.stats.bestLevel,12);console.log('PASS legacy save original raw copy retained and migrated counters');await c.close();
}
try{
 for(const locale of ['en','es','pt-BR','ru','fr','de','zh','zh-Hant','ja','tr','it','vi']){
  const f=await fixture({width:1280,height:800},locale);
  await f.c.addInitScript(()=>{ if(!localStorage.getItem('halo.release.fixture')) {localStorage.setItem('halo.changelog.seen','0.3.24-alpha'); localStorage.setItem('halo.release.fixture','1');}});
  await enterNew(f.page,locale,locale==='en');
  assert.equal(await f.page.evaluate(()=>G.PUBLIC_VERSION),'0.3.25-alpha');
  assert.equal(await f.page.evaluate(()=>localStorage.getItem('halo.changelog.seen')),'0.3.25-alpha');
  const conflict=await f.page.evaluate(()=>['halo.save.accountTabPending','halo.save.conflictChanged','halo.save.conflictStorage','halo.save.retryComparison','halo.save.accountChanged','halo.save.accountRetry','halo.save.lowerRanks','halo.release.0325.title','halo.release.0325.conflict'].map(k=>G.L(k)));assert.ok(conflict.every(v=>v&&!/^halo\./.test(v)),locale);
  const guidance=await f.page.evaluate(()=>[G.L('halo.input.run.pad','A','X','Y','Start'),G.L('halo.input.map.pad','Y','B'),G.L('halo.input.map.touch'),G.L('halo.input.cast.pad','LB / RB'),G.L('halo.input.cast.touch'),G.L('halo.input.choice.pad','A','B')]);
  assert.ok(guidance.every(s=>s&&!s.includes('halo.input.')&&!s.includes('{0}')),locale);
  assert.ok(['A','X','Y','Start'].every(s=>guidance[0].includes(s)),locale);

  assert.deepEqual(await f.page.evaluate(()=>G.HALO_CHANGELOG.map(x=>x.version)),['0.3.25-alpha','0.3.24-alpha','0.3.23-alpha','0.3.22-alpha','0.3.21-alpha','0.3.20-alpha','0.3.19-alpha','0.3.18-alpha','0.3.17-alpha','0.3.16-alpha','0.3.15-alpha','0.3.14-alpha','0.3.13-alpha','0.3.12-alpha','0.3.11-alpha','0.3.10-alpha','0.3.9-alpha','0.3.8-alpha','0.3.7-alpha','0.3.6-alpha','0.3.5-alpha','0.3.4-alpha','0.3.3-alpha','0.3.2-alpha','0.3.1-alpha','0.3.0-alpha','0.2.1-alpha','0.2.0-alpha','0.1-alpha']);
  await f.page.reload();await f.page.waitForFunction(()=>window.haloReady,{},{timeout:40000});if(await f.page.locator('#tap-start').isVisible())await f.page.click('#tap-start');
  if(await f.page.locator('#btn-guest').isVisible())await f.page.click('#btn-guest');
  await f.page.locator('#scr-menu').waitFor({state:'visible',timeout:15000});await f.page.waitForTimeout(1200);
  assert.equal(await f.page.locator('#scr-changelog').isVisible(),false,'duplicate popup '+locale);
  await f.c.close();console.log('PASS release and no repeated popup',locale);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
