import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const root=process.cwd(),origin='https://halo-comms-fixture.invalid',out=resolve(process.env.SCREENSHOT_DIR||'../hud-tactical-comms-evidence');
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf'};
await mkdir(out,{recursive:true});
const localeValues={};
const I18n={lang:'en',register:(language,values)=>Object.assign(localeValues[language]||=( {} ),values)};
runInNewContext(await readFile(resolve(root,'js/data/halo-locales.js'),'utf8'),{G:{I18n,L:k=>k}});
for(const language of ['en','es','pt-BR','fr','de','it','tr','vi','ru','zh','zh-Hant','ja']){
 const vals=localeValues[language];assert.ok(vals['halo.hud.comms']&&vals['halo.hud.commsShort']);
 // Subsequent upstream locale registration must not overwrite the authored Halo headers.
 const expected=vals['halo.hud.comms'];I18n.register(language,{'halo.hud.comms':'legacy'});
 assert.equal(vals['halo.hud.comms'],expected);
}
console.log('PASS tactical communications header contract in all 12 locales');
const reports=[];
const cases=[['desktop',1440,900,false,'en'],['mobile-landscape',1024,473,true,'en'],['compact-landscape',568,320,true,'de'],['portrait',390,844,false,'ru'],['narrow-portrait',320,568,false,'ja']];
function intersects(a,b,pad=0){return a.x<b.x+b.w+pad&&a.x+a.w+pad>b.x&&a.y<b.y+b.h+pad&&a.y+a.h+pad>b.y;}
async function getState(p){
 return p.evaluate(()=>{
  const l=G.HUD.layout(),safe=G.Touch.safeArea(),pl=G.Game.player,cam=G.Camera;
  const boss=l.boss&&{x:l.boss.x,y:l.boss.y,w:l.boss.right-l.boss.x,h:l.boss.bottom-l.boss.y};
  const map=G.HudMap.rect&&{x:G.HudMap.rect.x,y:G.HudMap.rect.y,w:G.HudMap.rect.size,h:G.HudMap.rect.size};
  const dash=G.HUD.dashShape(innerWidth,innerHeight,G.Touch.active),slot=G.HUD.slotRow(innerWidth,innerHeight,pl,G.Touch.active);
  return {width:innerWidth,height:innerHeight,notices:l.notices,lane:l.noticeLane,boss,map,
    ko:G.KoMegaUI.rect,clock:l.clock,partner:l.panel,status:l.status,effects:l.effects.map(e=>e.rect),
    dash:{x:dash.x-dash.r,y:dash.y-dash.r,w:dash.r*2,h:dash.r*2+20},slot,
    pause:G.Touch.active?{x:innerWidth-60-Math.min(44,safe.right),y:4+Math.min(20,safe.top),w:56,h:56}:null,
    player:{x:(pl.x-cam.left())*cam.scale-25,y:(pl.y-cam.top())*cam.scale-25,w:50,h:50},
    touch:G.Touch.active,banner:G.Spawner.banner(),rift:!!G.Rift.rift,arena:G.Rift.inArena,
    header:G.L('halo.hud.comms'),short:G.L('halo.hud.commsShort')};
 });
}
async function check(p,name,{boss=false,rift=false,expect=null,overflow=false}={}){
 await p.waitForTimeout(220);
 const s=await getState(p);
 assert.equal(s.notices.length,1,name+' missing comms '+JSON.stringify(s));
 assert.ok(s.lane,name+' no lane');
 assert.equal(!!s.boss,boss,name+' boss strip');
 if(rift)assert.ok(s.rift||s.arena,name+' native rift not active');
 const n=s.notices[0];
 assert.ok(n.x>=0&&n.y>=0&&n.x+n.w<=s.width+1&&n.y+n.h<=s.height+1,name+' out of viewport');
 assert.ok(n.x>s.width*.5,name+' not right-side '+JSON.stringify(n));
 assert.ok(n.x+n.w<=s.width,name+' edge');
 for(const [k,r] of Object.entries({boss:s.boss,map:s.map,ko:s.ko,clock:s.clock,partner:s.partner,status:s.status,dash:s.dash,slot:s.slot,pause:s.pause,player:s.player}))if(r&&Number.isFinite(r.w))assert.ok(!intersects(n,r),name+' overlap '+k+' '+JSON.stringify({n,r}));
 for(const r of s.effects)assert.ok(!intersects(n,r),name+' status effect overlap');
 if(expect)assert.ok(n.text.includes(expect),name+' wrong notice '+JSON.stringify(n));
 assert.ok(n.rows.length>0&&n.allRows.length>=n.rows.length);
 if(overflow)assert.ok(n.pages>1,name+' no pagination for overflow');
 assert.ok(s.header&&!s.header.startsWith('halo.')&&s.short&&!s.short.startsWith('halo.'));
 await p.screenshot({path:resolve(out,name+'.png')});
 reports.push({name,...s});
 return s;
}
try{for(const [mode,w,h,touch,lang] of cases.filter(c=>!process.env.CASE||c[0]===process.env.CASE)){
 const c=await browser.newContext({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,deviceScaleFactor:1,serviceWorkers:'block'});
 await c.addInitScript(({lang})=>{localStorage.setItem('ps.lang',lang);localStorage.setItem('pt.uiV2','1');},{lang});
 const errors=[],missing=[],external=[];await c.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!==origin){external.push(u.origin);return r.abort();}
   if(u.pathname==='/api/config'||u.pathname==='/api/save')return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({googleLogin:false,signedIn:false,save:null,rev:0})});
   if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});
   const f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
   if(/\.(mp3|ogg|wav|mid|midi)$/i.test(f)||f==='js/data/music.js')return r.fulfill({status:404,body:''});
   try{return r.fulfill({status:200,contentType:mime[extname(f)]||'application/octet-stream',body:await readFile(resolve(root,f))});}catch{missing.push(f);return r.fulfill({status:404,body:''});}
 });
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin);await p.waitForFunction(()=>window.haloReady&&G.Game,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 await p.click('#btn-guest');await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});
 if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 await p.evaluate(()=>{G.Settings.set('quality','low');G.Settings.autoLiteReturn();G.Flow.play();});await p.locator('#scr-regions').waitFor({state:'visible'});await p.click('#regions-play');await p.waitForFunction(()=>G.Game.state==='playing');
 if(touch){await p.touchscreen.tap(70,h-96);await p.waitForFunction(()=>G.Touch.active);}
 await p.evaluate(()=>{
   const p=G.Game.player;p.frozen=true;p.hp=p.maxHp*.8;
   window.__guard=setInterval(()=>{const pl=G.Game.player;if(pl){pl.hp=pl.maxHp*.8;pl.invuln=0;}},30);
   G.EnemyMgr.clear();G.Projectiles.clear();G.FX.clear();G.Combat.clearFields();
   for(const [i,[x,y]] of [[95,35],[-105,-48],[-160,80],[30,-113]].entries()){
     const d=G.Enemies.pickCrowd(),e=new G.Enemy({...d,hp:5000,spd:0,dmg:0,behavior:'chase'},p.x+x,p.y+y,{hp:1,spd:1,dmg:1});e.hp=e.maxHp*.8;G.EnemyMgr.add(e);
   }
   for(const id of ['water-gun','bubble','whirlpool'])if(!p.moves.some(m=>m.id===id)&&p.moves.length<4)p.addMove(id);
   G.EnemyMgr.rebuildGrid();
   // Native boss actor/role renderer with a deterministic approved fixture.
   // Choose the real role, not a relabeled arbitrary scheduled boss.
   window.__spawnHudBoss=(role,dx,dy)=>{
     const behavior=role==='enforcer-sentinel'?'ranged':'chase';
     const mon=G.DEX.find(m=>G.HaloVisuals.enemyVisualRole(m.dex,behavior,true)==='boss:'+role);
     if(!mon)throw Error('Missing native boss role '+role);
     const d=G.Enemies.resumeDef(mon.dex,0),pl=G.Game.player;
     const e=new G.Enemy({...d,behavior,hp:3000,spd:0,dmg:0},pl.x+dx,pl.y+dy,{hp:1,spd:1,dmg:1},true);
     e.hp=e.maxHp*.65;G.EnemyMgr.add(e);G.EnemyMgr.rebuildGrid();
     if(e.visualRole!=='boss:'+role)throw Error('Wrong boss role '+e.visualRole);
     return e;
   };
   // Native FIFO and durations, tested atomically without changing rules.
   G.Spawner.say('',0,true);G.Spawner.say('FIRST TRANSMISSION',3,true);G.Spawner.say('SECOND TRANSMISSION',2,true);
   window.__fifo=[G.Spawner.banner()];G.Spawner.tickBanner(3.1);window.__fifo.push(G.Spawner.banner());G.Spawner.tickBanner(2.1);window.__fifo.push(G.Spawner.banner());
   G.Spawner.say('Biofoam Reserve ×1',999,true);
 });
 assert.deepEqual(await p.evaluate(()=>window.__fifo),[{text:'FIRST TRANSMISSION',t:3},{text:'SECOND TRANSMISSION',t:2},null]);
 const ordinary=await check(p,mode+'-field',{expect:'Biofoam Reserve ×1'});
 const long=await p.evaluate(()=>{const t=G.L('halo.rescue.incoming',G.L('halo.support.lostName'));return Array(35).fill(t).join(' · ');});
 await p.evaluate(t=>{G.Spawner.say('',0,true);G.Spawner.say(t,999,true);},long);
 const overflow=await check(p,mode+'-long',{expect:long,overflow:true});
 assert.deepEqual({x:ordinary.lane.x,y:ordinary.lane.y,w:ordinary.lane.w},{x:overflow.lane.x,y:overflow.lane.y,w:overflow.lane.w},mode+' lane moved with message length');
 await p.waitForFunction(({page,text})=>{const n=G.HUD.layout().notices[0];return n?.text===text&&n.page!==page;},{page:overflow.notices[0].page,text:long},{timeout:7000});
 const later=await getState(p);
 assert.notEqual(later.notices[0].page,overflow.notices[0].page,mode+' overflow not cycling');
 assert.equal(later.banner.text,long);
 await p.evaluate(()=>{
   const b=window.__spawnHudBoss('enforcer-sentinel',140,-30);
   if(b.name!=='Enforcer Sentinel')throw Error('Wrong native boss name '+b.name);
   G.Spawner.say('',0,true);G.Spawner.say('Enforcer Sentinel enraged',999,true);
 });
 await check(p,mode+'-boss',{boss:true,expect:'Enforcer Sentinel enraged'});
 await p.evaluate(()=>{G.Rift.debugOpen();if(G.Rift.rift){const pl=G.Game.player;G.Rift.rift.x=pl.x-400;G.Rift.rift.y=pl.y-250;}});
 const both=await check(p,mode+'-rift-boss',{boss:true,rift:true,expect:'Enforcer Sentinel enraged'});
 assert.ok(both.notices[0].text.includes(await p.evaluate(()=>G.L('ui.985237ee1f'))));
 // A real native scheduled Elite family encounter uses the very same fixed
 // boss strip. Ordinary non-boss crowd health bars stay their native form.
 await p.evaluate(()=>{
   G.Rift.reset();G.EnemyMgr.clear();const e=window.__spawnHudBoss('elite-zealot',-110,30);
   if(e.name!=='Elite Zealot')throw Error('Wrong native elite name '+e.name);
   G.Spawner.say('',0,true);G.Spawner.say('Elite Zealot incoming',999,true);
 });
 await check(p,mode+'-elite',{boss:true,expect:'Elite Zealot incoming'});
 if(mode==='desktop'){
  await p.evaluate(()=>{G.Rift.reset();G.EnemyMgr.clear();G.Rift.debugArena('water');});
  await p.locator('#rift-intro-enter').waitFor({state:'visible',timeout:15000});
  await p.locator('#rift-intro-enter').click();
  await p.waitForFunction(()=>G.Rift.inArena&&G.Game.state==='playing'&&G.EnemyMgr.all().some(e=>e.boss),{},{timeout:20000});
  await p.evaluate(()=>{G.Spawner.say('',0,true);G.Spawner.say('Field cache secured',999,true);});
  const arena=await check(p,mode+'-rift-arena',{boss:true,rift:true,expect:'Field cache secured'});
  assert.ok(arena.arena);
 }
 if(mode==='compact-landscape'){
  await p.setViewportSize({width:320,height:568});await p.waitForTimeout(350);
  if(await p.locator('#rotate').isVisible()){
   await p.screenshot({path:resolve(out,mode+'-native-rotation-gate.png')});
   // Native touch mode intentionally asks for landscape. Do not defeat it.
  }else await check(p,mode+'-rotation',{boss:true,expect:'Elite Zealot incoming'});
  await p.setViewportSize({width:w,height:h});await p.waitForTimeout(350);
  assert.equal(await p.locator('#rotate').isVisible(),false);
  await check(p,mode+'-rotated-back',{boss:true,expect:'Elite Zealot incoming'});
 }
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);assert.deepEqual(external,[]);
 console.log('PASS',mode,lang,reports.filter(r=>r.name.startsWith(mode)).map(r=>[r.name,r.lane.kind,r.notices[0].pages]));
 await c.close();
}}finally{await browser.close();}
await writeFile(resolve(out,'tactical-comms-audit.json'),JSON.stringify(reports,null,2));
