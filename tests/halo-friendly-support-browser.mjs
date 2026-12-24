import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const origin='https://halo-friendly-test.invalid',root=process.cwd(),out=process.env.SCREENSHOT_DIR||'../halo-support-evidence',errors=[],missing=[];
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.webp':'image/webp','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf'};
async function boot(viewport){
 const c=await b.newContext({viewport,serviceWorkers:'block'});
 await c.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
   if(u.pathname==='/api/config')return r.fulfill({status:200,contentType:'application/json',body:'{"googleLogin":false}'});
   if(u.pathname.startsWith('/api/'))return r.fulfill({status:404,body:''});
   const file=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
   if(/\.(mp3|ogg|wav|mid|midi)$/i.test(file)||file==='js/data/music.js')return r.fulfill({status:404,body:''});
   try{return r.fulfill({status:200,contentType:mime[extname(file)]||'application/octet-stream',body:await readFile(resolve(root,file))});}catch{missing.push(file);return r.fulfill({status:404,body:''})}
 });
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 await p.click('#btn-guest');await p.click('#first-begin');for(let i=0;i<6;i++)await p.locator('.first-egg').first().click();
 await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 await p.click('[data-go=play]');await p.locator('#scr-regions').waitFor({state:'visible'});await p.click('#regions-play');await p.waitForFunction(()=>G.Game.state==='playing');
 assert.equal(await p.evaluate(()=>G.HaloSupportArt.ready),true);
 return {c,p};
}
async function screenshot(p,name){await p.waitForTimeout(450);await p.screenshot({path:resolve(out,name+'.png')});}
async function populate(p){
 const expected={snorlax:'quartermaster',meowth:'odst',ditto:'arbiter',hypno:'intel-officer'};
 await p.evaluate(()=>{
  const pl=G.Game.player;for(const o of G.MapObj.list)o.used=true;
  window.__haloFriends={};for(const [kind,x,y] of [['snorlax',0,-110],['meowth',-160,0],['ditto',160,0],['hypno',0,120]])window.__haloFriends[kind]=G.MapObj.debugPlace(kind,x,y);
  G.Pickups.drop('coin',pl.x+80,pl.y-60,5);G.Pickups.dropXp(pl.x-80,pl.y-60,12);G.Pickups.dropXp(pl.x-100,pl.y+85,30);
  window.__guard=setInterval(()=>{if(G.Game.player&&!G.Game.player.dead)G.Game.player.hp=G.Game.player.maxHp},25);
 });
 await p.waitForFunction(()=>Object.values(window.__haloFriends).every(o=>G.Sprites.sheet(o.anim.dex,'Idle',false,false,o.anim.visualRole)?.ready));
 const t=await p.evaluate(()=>{
   const o=Object.entries(window.__haloFriends).map(([kind,n])=>{const rec=G.Sprites.sheet(n.anim.dex,'Idle',false,false,n.anim.visualRole);
    return {kind,role:n.anim.visualRole,src:rec.src,r:rec.visual.r,name:G.HudMap.nameOf(kind),icon:!!G.HudMap.icon(kind,20)}});
   return {o,incoming:G.L('text.ba5447a536'),legend:['shiny','thief','goldrock','ambush','altar','hard','lost'].map(k=>G.HudMap.nameOf(k)),salvage:G.ItemIcons.object('goldrock')?.src,coin:G.HaloSupportArt.pickup('coin').src,xp:G.HaloSupportArt.pickup('xp').src,price:G.Balls.price(G.Game.player),region:G.World.biomeName()};
 });
 for(const d of t.o){assert.equal(d.role,'npc:'+d.kind);assert.match(d.src,new RegExp('npc-'+expected[d.kind]+'/Idle.png'));assert.equal(d.r,8);assert.equal(d.icon,true);assert.doesNotMatch(d.name,/Snorlax|Meowth|Ditto|Hypno/i);}
 assert.equal(t.incoming,' incoming!');assert.deepEqual(t.legend,['Rare service variant','Credit raider','Credit salvage','Ambush cache','Reinforcement beacon','Challenge terminal','Stranded ODST']);assert.match(t.salvage,/support\/credit-cache\.png/);assert.match(t.coin,/support\/credits\.png/);assert.match(t.xp,/support\/intel\.png/);assert.equal(t.price,30);assert.equal(t.region,'Forerunner Outpost');console.log('Native actor, minimap, pickup asset resolution:',t);
}
async function interact(p,kind,luck=false){
 await p.evaluate(({kind,luck})=>{
  const pl=G.Game.player,n=window.__haloFriends[kind];n.x=pl.x+10;n.y=pl.y;n.used=false;n.gone=0;
  const pick=G.U.pick;if(luck)G.U.pick=arr=>Array.isArray(arr)?arr.find(x=>x?.stats?.luck===15)||pick(arr):pick(arr);
  try{G.MapObj.update(0,pl,G.Game.st.time);G.MapObj.pressE();}finally{G.U.pick=pick;}
 },{kind,luck});
 await p.locator('#scr-pick').waitFor({state:'visible'});
}
try{
 for(const viewport of [{width:1280,height:800},{width:844,height:390}]){
  const {p,c}=await boot(viewport),name=viewport.width===1280?'desktop':'mobile';
  await populate(p);await screenshot(p,name+'-friendly-actors');
  await interact(p,'snorlax',true);
  const copy=await p.locator('#scr-pick').innerText();assert.match(copy,/UNSC Quartermaster/);assert.match(copy,/Tactical Intelligence/);assert.match(copy,/\+15 luck for this run/i);assert.match(copy,/60 run credits/i);
  const images=await p.locator('#pick-cards img').evaluateAll(imgs=>imgs.map(x=>x.getAttribute('src')));
  assert.ok(images.some(x=>x.includes('/support/intel.png')));assert.ok(images.some(x=>x.includes('/support/credit-cache.png')));assert.doesNotMatch(copy,/Snorlax|Pokémon|Pokeball/i);
  await screenshot(p,name+'-luck-credit-choice');
  const before=await p.evaluate(()=>({coins:G.Game.player.coins,luck:G.Game.player.S.luck}));
  await p.locator('#pick-cards .card').nth(name==='desktop'?0:1).click();await p.waitForFunction(()=>G.Game.state==='playing');
  const after=await p.evaluate(()=>({coins:G.Game.player.coins,luck:G.Game.player.S.luck,buffs:G.Game.player.buffSrc}));
  if(name==='desktop'){assert.equal(after.luck-before.luck,15);assert.equal(after.coins,before.coins);assert.ok(Object.values(after.buffs).some(x=>x.luck===15));}
  else{assert.equal(after.coins-before.coins,60);assert.equal(after.luck,before.luck);}
  console.log(name,'native reward selection exact',before,after);
  if(name==='desktop'){
   await interact(p,'meowth');assert.equal(await p.locator('#pick-title').innerText(),'ODST Field Merchant');assert.match(await p.locator('#pick-foot').innerText(),/run credits/);await p.locator('#pick-foot button').last().click();await p.waitForFunction(()=>G.Game.state==='playing');
   await interact(p,'ditto');assert.equal(await p.locator('#pick-title').innerText(),'Arbiter Replicator');await p.locator('#pick-foot button').last().click();await p.waitForFunction(()=>G.Game.state==='playing');
   await p.evaluate(()=>{const pl=G.Game.player;pl.coins=100;pl.moves.push(G.Moves.instance('water-gun'));});
   await interact(p,'hypno');assert.equal(await p.locator('#pick-title').innerText(),'UNSC Armory Advisor');await p.locator('#pick-foot button').last().click();await p.waitForFunction(()=>G.Game.state==='playing');
   assert.equal(await p.evaluate(()=>G.Game.player.coins),100);
   const escort=await p.evaluate(()=>{for(let i=0;i<8&&!G.Events.lostAt;i++)G.Events.debugStart('lost');const l=G.Events.captureSolo().lost;if(!l)return null;return {name:l.name,role:l.anim.visualRole,walk:G.HaloVisuals.source(l.dex,'Walk',l.anim.visualRole),icon:!!G.HudMap.icon('lost',20)}});
   assert.ok(escort);assert.equal(escort.name,'Stranded ODST');assert.equal(escort.role,'npc:lost');assert.match(escort.walk,/npc-odst\/Walk\.png/);assert.equal(escort.icon,true);
   await p.waitForFunction(()=>{const l=G.Events.captureSolo().lost;return l&&G.Sprites.sheet(l.dex,'Walk',false,false,'npc:lost')?.ready;});
   const walk=await p.evaluate(()=>{const l=G.Events.captureSolo().lost,rec=G.Sprites.sheet(l.dex,'Walk',false,false,'npc:lost'),ctx=rec.visual.img.getContext('2d');let a=ctx.getImageData(0,0,32,32).data,b=ctx.getImageData(32,0,32,32).data;return {frames:rec.visual.n,rows:rec.visual.r,difference:a.reduce((n,v,i)=>n+(v!==b[i]),0)};});
   assert.equal(walk.frames,2);assert.equal(walk.rows,8);assert.ok(walk.difference>0);console.log('Distinct original native ODST escort walking frames:',walk);
   console.log('Merchant, replicator, armory refit/no-spend and original rescue event checked:',escort);
  }
  await c.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);console.log('PASS desktop+mobile native friendly actors, minimap/art, original reward amounts and interaction choices.');
}finally{await b.close();}
