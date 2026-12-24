// Real isolated browser for the original-screen journey. OAuth responses are synthetic;
// time acceleration and health protection are only used in this test, never app code.
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
const root=process.cwd(),origin='https://halo-source-layout.invalid',mimes={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
const scopes={a:'a'.repeat(64),b:'b'.repeat(64)},saves={a:null,b:null},revs={a:0,b:0};let account=null;
const screenshots=process.env.SCREENSHOT_DIR;if(screenshots)await mkdir(screenshots,{recursive:true});
const upstream=process.env.UPSTREAM_REF,changed=upstream?new Set(execFileSync('git',['diff','--name-only',upstream],{encoding:'utf8'}).trim().split('\n')):null;
let pageErrors=[],canonical=null;
async function context(viewport,baseline=false){
 const c=await browser.newContext({viewport,serviceWorkers:'block'});
 await c.addInitScript(()=>{let rng=173;Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};});
 await c.route('**/*',async r=>{
  const u=new URL(r.request().url()),p=u.pathname;if(u.origin!==origin)return r.abort();
  const out=(body,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(p==='/api/config')return out({googleLogin:!baseline});
  if(p==='/api/save'){
   if(!account||baseline)return out({signedIn:false,save:null,rev:0});
   if(r.request().method()==='PUT'){const data=r.request().postDataJSON();if(r.request().headers()['x-halo-account']!==scopes[account])return out({error:'account-changed'},409);if(data.rev!==revs[account])return out({error:'conflict'},409);saves[account]=data.save;return out({rev:++revs[account]});}
   return out({signedIn:true,scope:scopes[account],save:saves[account],rev:revs[account]});
  }
  if(p==='/api/auth/logout'){if(account&&r.request().headers()['x-halo-account']!==scopes[account])return out({error:'account-changed'},409);account=null;return out({ok:true});}
  const f=p==='/'?'index.html':decodeURIComponent(p).slice(1);
  // Baseline also stays silent: avoid loading or playing original procedural scores.
  if(baseline&&f==='js/data/music.js')return r.fulfill({status:200,contentType:'text/javascript',body:'G.MUSIC={};G.BIOME_MUSIC=["field","field","field"];'});
  if(baseline&&f==='js/core/audio.js')return r.fulfill({status:200,contentType:'text/javascript',body:await readFile(resolve(root,'js/data/halo-audio.js'))});
  try{
   const data=baseline&&changed?.has(f)?execFileSync('git',['show',upstream+':'+f],{maxBuffer:32*1024*1024}):await readFile(resolve(root,f));
   return r.fulfill({status:200,contentType:mimes[extname(f)]||'application/octet-stream',body:data});
  }catch{return r.fulfill({status:404,body:''});}
 });
 const page=await c.newPage();page.on('pageerror',e=>pageErrors.push(e.message));
 return {c,page};
}
async function snap(page,name){if(screenshots){await page.waitForTimeout(250);await page.screenshot({path:resolve(screenshots,name+'.png')});}}
async function login(page,baseline=false){
 await page.goto(origin);await page.waitForFunction(()=>typeof G==='object'&&G.Game&&document.getElementById('boot').classList.contains('hidden'),{},{timeout:40000});
 if(!baseline)await page.waitForFunction(()=>window.haloReady,{},{timeout:30000});
 if(await page.locator('#tap-start').isVisible())await page.click('#tap-start');
 await page.waitForTimeout(250);
}
async function choose(page,index=0,baseline=false){
 await page.locator('#first-begin').click();
 const cards=page.locator('.first-egg');assert.equal(await cards.count(),6);
 for(let i=0;i<6;i++)await cards.nth(index).click();
 await page.click('#first-confirm');await page.locator('#scr-menu').waitFor({state:'visible'});
 await page.waitForTimeout(500);if(await page.locator('#cl-close').isVisible())await page.click('#cl-close');
}
async function enter(page,index=0,baseline=false){
 await login(page,baseline);await page.locator('#btn-guest').click();await choose(page,index,baseline);
}
const audit=page=>page.evaluate(async()=>{
 const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)))),x=>x.toString(16).padStart(2,'0')).join('');
 const dex=G.DEX.map(({name,...rest})=>rest),moves=G.Moves.ALL.map(({name,desc,ups,...rest})=>({...rest,ups:ups?.map(({t,...rule})=>rule)}));
 return {dex:dex.length,ids:Object.keys(G.DEX_BY).length,moves:moves.length,
  sprites:Object.keys(G.SPRITE_META).length,forms:Object.keys(G.SPRITE_FORMS||{}).length,
  regions:G.Regions.ALL.length,proto:G.PROTO,regionGates:G.REGIONS,
  dexHash:await digest(dex),moveHash:await digest(moves),spriteHash:await digest(G.SPRITE_META),
  formHash:await digest(G.SPRITE_FORMS||{}),
  regionsHash:await digest(G.Regions.ALL.map(({name,floor,dirt,...rest})=>rest)),
  starterHash:await digest(G.STARTERS),firstHash:await digest(G.FIRST_PARTNER),
  spawnerHash:await digest(G.Enemies.BOSS_SLOTS),
  itemHash:await digest(G.Items.LIST.map(({name,...rest})=>rest)),
  upgradeHash:await digest(G.Upgrades.LIST.map(({name,unit,...rest})=>rest)),
  signatureHash:await digest(G.MEGA_SIGNATURE_PARTS||[]),
  mapObj:await digest(G.MapObj.update.toString()),hudEco:await digest(G.HudEco.price.toString()),
  events:await digest(G.Events.update.toString()),ping:await digest(G.Ping.send.toString())};
});
const geometry=page=>page.evaluate(()=>{
 const box=s=>{const el=document.querySelector(s),r=el.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)];};
 return {nativeScreens:['#scr-login','#scr-test','#scr-menu','#scr-regions','#scr-levelup','#scr-pause','#scr-over'].map(s=>!!document.querySelector(s)),
  hub:['#menu-partner','#scr-menu .menu-left','#scr-menu .menu-right','#scr-menu .mg-play','#scr-menu .mg-pkmn','#scr-menu .mg-other'].filter(s=>document.querySelector(s)).map(s=>[s,box(s)]),
  groups:[...document.querySelectorAll('#scr-menu .menu-group')].map(e=>[e.className,e.querySelectorAll('.menu-item').length]), mode:G.UI_V2_ENABLED};
});
async function playToBoss(page){
 await page.locator('[data-go=play]').click();await page.locator('#scr-regions').waitFor({state:'visible'});await snap(page,'candidate-region-desktop');
 assert.equal(await page.locator('#regions-grid .region-card').count(),9);assert.equal(await page.locator('#regions-grid .region-card:not([disabled])').count(),2);
 await page.click('#regions-play');await page.waitForFunction(()=>G.Game.state==='playing',{},{timeout:15000});
 assert.equal(await page.evaluate(()=>G.Enemies.BOSSES[0].at),180);assert.equal(await page.evaluate(()=>G.Game.player.dex),await page.evaluate(()=>G.DB.save.partner));assert.equal(await page.evaluate(()=>G.DEX.length),canonical?.dex||966);
 const start=await page.evaluate(()=>({x:G.Game.player.x,t:G.Game.st.time}));await page.keyboard.down('d');await page.waitForTimeout(850);await page.keyboard.up('d');
 assert.notEqual(await page.evaluate(()=>G.Game.player.x),start.x);assert.ok(await page.evaluate(()=>G.Game.st.time)>start.t);await page.waitForFunction(()=>G.Game.player.moves[0].castN>0,{},{timeout:12000});
 // Real simulation from zero: only time acceleration and periodic test health protection.
 // No debugTime, boss spawn hooks, boss schedule edits, or bypass of the choice UI.
 await page.evaluate(()=>{
  window.__haloBossDrops=[];const dropXp=G.Pickups.dropXp;
  G.Pickups.dropXp=function(x,y,value,boss,...rest){if(boss)window.__haloBossDrops.push({value});return dropXp.call(this,x,y,value,boss,...rest);};
  const player=G.Game.player, nativeHurt=player.hurt; player.hurt=function(...args){this.hp=this.maxHp;return nativeHurt.apply(this,args);};
  window.__haloHealthGuard=setInterval(()=>{if(G.Game.state==='playing'&&G.Game.player)G.Game.player.hp=G.Game.player.maxHp;},16);G.Game.debugSpeed(6);
 });let firstChoice=false,bossSeen=false,bossClose=false,bossTime=null,bossName=null,deadline=Date.now()+180000;
 while(Date.now()<deadline){
  const s=await page.evaluate(()=>({state:G.Game.state,t:G.Game.st.time,hp:G.Game.player.hp,boss:G.EnemyMgr.all().find(e=>e.boss&&!e.dead)?.name||null,bosses:G.Game.player.bosses}));
  if(s.state==='levelup'){
   if(!firstChoice){firstChoice=true;await snap(page,'candidate-levelup');}
   await page.locator('#cards .card').first().click();continue;
  }
  if(s.state==='choice'){const cards=page.locator('#scr-pick .card:visible,#scr-bond .card:visible');if(await cards.count())await cards.first().click();else{const controls=page.locator('#scr-pick button:visible:not([disabled]),#scr-bond button:visible:not([disabled])');if(await controls.count())await controls.first().click();else await page.waitForTimeout(100);}continue;}
  if(s.state==='over')throw Error('Unexpected death before boss test: '+JSON.stringify(s));
  await page.evaluate(()=>{const p=G.Game.player;p.hp=p.maxHp;});
  if(s.boss&&!bossSeen){bossSeen=true;bossTime=s.t;bossName=s.boss;await snap(page,'candidate-first-boss');}
  if(s.boss&&!bossClose&&await page.evaluate(()=>{const p=G.Game.player,e=G.EnemyMgr.all().find(e=>e.boss&&!e.dead);return !!(e&&p&&Math.hypot(e.x-p.x,e.y-p.y)<240&&e.visualReady); })){bossClose=true;await snap(page,'candidate-first-boss-close');}
  if(bossSeen&&s.bosses>0)break;
  if(s.t<165){
   const key=['d','s','a','w'][Math.floor(s.t/12)%4];await page.keyboard.down(key);await page.waitForTimeout(250);await page.keyboard.up(key);
  }else{const move=await page.evaluate(()=>{const p=G.Game.player,e=G.EnemyMgr.all().find(e=>e.boss&&!e.dead);if(!e||Math.hypot(e.x-p.x,e.y-p.y)<90)return null;return Math.abs(e.x-p.x)>Math.abs(e.y-p.y)?(e.x>p.x?'d':'a'):(e.y>p.y?'s':'w');});if(move){await page.keyboard.down(move);await page.waitForTimeout(180);await page.keyboard.up(move);}else await page.waitForTimeout(150);}
 }
 assert.ok(firstChoice,'No genuine earned level-up observed');assert.ok(bossSeen,'Scheduled first boss not seen');assert.ok(bossTime>=180,'Boss appeared before scheduler threshold');
 let bosses=await page.evaluate(()=>G.Game.player.bosses);
 // Require ordinary automatic combat to defeat the scheduled boss; no damage injection.
 assert.ok(bosses>0,'Boss defeat did not increment original counter');assert.ok(await page.evaluate(()=>window.__haloBossDrops.length>0),'Original boss XP drop not observed');
 console.log('boss scheduler + defeat:',{bossName,bossTime,bosses,level:await page.evaluate(()=>G.Game.player.level),firstChoice});
 await page.evaluate(()=>G.Game.debugSpeed(1));
 // Native pause and original quit/results screen after the boss.
 for(let i=0;i<20;i++){
  const state=await page.evaluate(()=>({state:G.Game.state,open:[...document.querySelectorAll('.scr:not(.hidden)')].map(x=>x.id)}));console.log('post-boss modal',state);
  if(state.state==='playing')break;
  if(state.state==='over')throw Error('Run ended before manual pause: '+JSON.stringify(state));
  const cards=page.locator('#scr-levelup .card:visible,#scr-item .card:visible,#scr-pick .card:visible,#scr-bond .card:visible');
  if(await cards.count())await cards.first().click();
  else {const buttons=page.locator('#scr-pick button:visible:not([disabled]),#scr-bond button:visible:not([disabled])');if(await buttons.count())await buttons.first().click();}
  await page.waitForTimeout(150);
 }
 assert.equal(await page.evaluate(()=>G.Game.state),'playing');
 for(let i=0;i<20;i++){const st=await page.evaluate(()=>G.Game.state);if(st==='paused')break;if(st==='playing')await page.evaluate(()=>G.Game.togglePause());else {const cards=page.locator('#scr-levelup .card:visible,#scr-item .card:visible,#scr-pick .card:visible,#scr-bond .card:visible');if(await cards.count())await cards.first().click();}await page.waitForTimeout(100);}await page.locator('#scr-pause').waitFor({state:'visible'});await page.evaluate(()=>clearInterval(window.__haloHealthGuard));await snap(page,'candidate-pause');
 await page.click('#btn-quit');await page.locator('#scr-over').waitFor({state:'visible'});await snap(page,'candidate-results');
 await page.click('#btn-over-menu');await page.locator('#scr-menu').waitFor({state:'visible'});
}
try{
 if(process.env.HALO_PARITY_ONLY){
  assert.ok(upstream,'UPSTREAM_REF required');const b=await context({width:1280,height:800},true);await login(b.page,true);const ref=await audit(b.page);await b.c.close();
  const c=await context({width:1280,height:800});await login(c.page);const got=await audit(c.page);await c.c.close();assert.deepEqual(got,ref);assert.deepEqual(pageErrors,[]);console.log('PASS exact non-presentation mechanics parity',JSON.stringify(got));process.exitCode=0;
 }else {
 for(const v of [{width:1280,height:800},{width:844,height:390}]){
  const view=v.width===1280?'desktop':'mobile';
  if(upstream){
    const {c,page}=await context(v,true);await login(page,true);await page.locator('#scr-login').waitFor({state:'visible'});const reference=await audit(page);if(!canonical){canonical=reference;console.log('upstream catalog + mechanics',JSON.stringify(canonical));}else assert.deepEqual(reference,canonical);await snap(page,'upstream-login-'+view);await page.click('#btn-guest');await choose(page,0,true);await snap(page,'upstream-menu-'+view);console.log('upstream geometry',view,JSON.stringify(await geometry(page)));await page.locator('[data-go=play]').click();await page.locator('#scr-regions').waitFor({state:'visible'});await snap(page,'upstream-region-'+view);await c.close();
  }
  const {c,page}=await context(v);await login(page);await page.locator('#scr-login').waitFor({state:'visible'});const actual=await audit(page);if(canonical)assert.deepEqual(actual,canonical);console.log('candidate audit matched',view,{dex:actual.dex,moves:actual.moves,sprites:actual.sprites,forms:actual.forms,regions:actual.regions});await snap(page,'candidate-login-'+view);
  assert.ok(await page.locator('#btn-gsi').isVisible());await page.click('#btn-guest');await page.locator('#first-begin').click();const cards=page.locator('.first-egg');assert.equal(await cards.count(),6);const chosen=await page.evaluate(()=>{const ids=G.DB.save.firstPartner.ids;const idx=ids.findIndex(d=>G.Moves.BY_ID[G.STARTER_BY[d]?.start]?.kind==='projectile');return idx<0?0:idx;});assert.equal(await page.evaluate(()=>new Set(G.DB.save.firstPartner.ids.map(d=>G.HaloVisuals.skin(d))).size),4);for(let i=0;i<6;i++)await cards.nth(chosen).click();await snap(page,'candidate-armor-'+view);await page.click('#first-confirm');await page.locator('#scr-menu').waitFor({state:'visible'});await page.waitForTimeout(500);if(await page.locator('#cl-close').isVisible())await page.click('#cl-close');
  await snap(page,'candidate-menu-'+view);console.log('candidate geometry',view,JSON.stringify(await geometry(page)));
  assert.ok(await page.evaluate(()=>G.FirstPartner.valid(G.DB.save.firstPartner)));assert.ok(await page.evaluate(()=>G.DB.save.firstPartner.ids.includes(G.DB.save.partner)));assert.equal(await page.evaluate(()=>G.UI_V2_ENABLED),false);assert.equal(await page.evaluate(()=>G.Audio.audioAvailable),false);
  if(view==='desktop'){await page.click('#btn-sound');await page.locator('#sound-panel').waitFor({state:'visible'});await page.click('#btn-sound');await playToBoss(page);}else{await page.locator('[data-go=play]').click();await page.locator('#scr-regions').waitFor({state:'visible'});await snap(page,'candidate-region-'+view);}
  await c.close();
 }
 // Account A and B remain separate, with native Google-entry/toolbar flows.
 const {c,page}=await context({width:1280,height:800});
 account='a';await login(page);await choose(page,2);await page.evaluate(()=>{G.DB.save.stats.runs=4;G.DB.commit(true);});await page.waitForFunction(()=>document.getElementById('login-mode').textContent.includes('progress synced'));const aPartner=saves.a.partner;assert.equal(saves.a.stats.runs,4);
 await page.click('#btn-logout');await page.waitForFunction(()=>window.haloReady&&document.getElementById('login-mode').textContent.includes('Local progress'));await page.locator('#scr-login').waitFor({state:'visible'});
 account='b';await login(page);await choose(page,3);await page.evaluate(()=>{G.DB.save.stats.runs=9;G.DB.commit(true);});await page.waitForFunction(()=>document.getElementById('login-mode').textContent.includes('progress synced'));assert.equal(saves.b.stats.runs,9);
 account='a';await login(page);await page.locator('#scr-menu').waitFor({state:'visible'});assert.equal(await page.evaluate(()=>G.DB.save.partner),aPartner);assert.equal(await page.evaluate(()=>G.DB.save.stats.runs),4);assert.equal(saves.b.stats.runs,9);await c.close();
 account=null;const modern=await context({width:1280,height:800});
 await modern.c.addInitScript(()=>localStorage.setItem('pt.uiV2','1'));await login(modern.page);await modern.page.click('#btn-guest');await choose(modern.page,0);
 assert.equal(await modern.page.evaluate(()=>G.UI_V2_ENABLED),true);await snap(modern.page,'candidate-native-v2');await modern.c.close();
 assert.deepEqual(pageErrors,[]);console.log('PASS: full original catalog/metadata/mechanics, native layout, account separation, normal boss, earned level-up, pause/results.');
}}finally{await browser.close();}
