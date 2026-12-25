import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
const root=process.cwd(),out=resolve(process.env.SCREENSHOT_DIR||'../pulse-evidence'),origin='https://halo-pulse-fixture.invalid';
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf','.svg':'image/svg+xml'};
const reports=[];
try{for(const [viewport,touch] of [[{width:1280,height:800},false],[{width:1024,height:473},true]]){
 const c=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
 await c.addInitScript(()=>localStorage.setItem('pt.uiV2','1'));const issues=[];
 await c.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!==origin){issues.push(u.origin);return r.abort();}
   if(u.pathname==='/api/config'||u.pathname==='/api/save')return r.fulfill({status:200,contentType:'application/json',body:'{"googleLogin":false,"signedIn":false,"save":null,"rev":0}'});
   if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});
   const f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
   if(/\.(mp3|ogg|wav|mid|midi)$/i.test(f)||f==='js/data/music.js')return r.fulfill({status:404,body:''});
   try{return r.fulfill({status:200,contentType:mime[extname(f)]||'application/octet-stream',body:await readFile(resolve(root,f))});}catch{issues.push(f);return r.fulfill({status:404,body:''});}
 });
 const p=await c.newPage();p.on('pageerror',e=>issues.push(e.message));await p.goto(origin);await p.waitForFunction(()=>window.haloReady&&G.Game,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');await p.click('#btn-guest');await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 await p.click('[data-go=atlas]');await p.locator('#scr-atlas').waitFor({state:'visible'});await p.locator('#atlas-search').fill('Pulse Carbine');await p.locator('[data-atlas-key="confusion"]').click();
 const icon=await p.locator('#atlas-name img').evaluate(async i=>{await i.decode();return {url:i.src,w:i.naturalWidth,h:i.naturalHeight};});
 assert.ok(icon.url.includes('pulse-purple-0312')&&icon.w===32&&icon.h===32);
 const facts=await p.locator('#atlas-params').innerText();assert.match(facts,/Burst damage/i);assert.match(facts,/Bolts per burst/i);assert.match(await p.locator('#atlas-desc').innerText(),/never track targets/);await p.screenshot({path:resolve(out,(touch?'mobile':'desktop')+'-atlas.png')});
 await p.evaluate(()=>{G.UI.hideAll();G.MenuUI.open();G.Flow.play();});await p.locator('#scr-regions').waitFor({state:'visible'});await p.click('#regions-play');await p.waitForFunction(()=>G.Game.state==='playing');
 if(touch){await p.touchscreen.tap(70,viewport.height-96);await p.waitForFunction(()=>G.Touch.active);}
 const report=await p.evaluate(async()=>{
   if(!await G.HaloAttackArt.ready)throw Error('missing attack art');
   const pl=G.Game.player;pl.moves.length=0;G.EnemyMgr.clear();
   const target={x:pl.x,y:pl.y+140,cy(){return this.y;},dead:false};
   const captures=[],eps=1e-6;
   for(const [lvl,evolved] of [[1,false],[2,false],[3,false],[4,false],[5,false],[5,true]]){
     G.Projectiles.clear();G.Combat.clearFields();const m=G.Moves.instance('confusion',lvl);if(evolved)G.Moves.evolve(m);
     const e=G.Stats.moveFor(pl,m),expected=G.Moves.pulseBurst(e);
     pl.aim=0;m.t=0;if(!G.Combat.castManual(pl,m))throw Error('cast failed');
     if(G.Projectiles.all().length!==1)throw Error('simultaneous rather than sequential spawn');
     const times=[0];let last=1;let t=0;
     for(let i=0;i<50;i++){
       const prev=G.Projectiles.all().map(q=>({q,vx:q.vx,vy:q.vy}));G.Projectiles.update(.01,pl,[target]);t+=.01;
       for(const v of prev){if(Math.abs(v.vx-v.q.vx)>eps||Math.abs(v.vy-v.q.vy)>eps)throw Error('tracking occurred');}
       G.Combat.updateFields(.01);
       const n=G.Projectiles.all().length;if(n>last){if(n!==last+1)throw Error('nonsequential shots');times.push(+t.toFixed(3));last=n;}
     }
     const shots=G.Projectiles.all();
     if(shots.length!==expected.shots||G.Combat.fieldCount!==0)throw Error('incorrect burst completion');
     if(Math.abs(shots.reduce((sum,q)=>sum+q.dmg,0)-expected.damage*pl.atk)>eps)throw Error('cast damage budget changed');
     if(shots.some(q=>q.homing||q.bounce||q.color!=='#53dfff'||q.vis.haloFamily!=='pulse-carbine'||Math.abs(Math.hypot(q.vx,q.vy)-G.Moves.BY_ID['water-gun'].speed)>eps||Math.abs(q.life*Math.hypot(q.vx,q.vy)-616)>eps))throw Error('speed/range/homing/color mismatch');
     if(Math.abs(shots.reduce((s,q)=>s+q.haloProcScale,0)-Math.min(expected.shots,e.count))>eps)throw Error('status proc budget changed');
     captures.push({lvl,evolved,count:shots.length,damage:expected.damage,oldCount:e.count,perShot:expected.perShot,cd:m.cd,intervals:times,range:shots[0].life*e.speed,homing:shots[0].homing,pierce:shots[0].pierce,procScale:shots[0].haloProcScale});
   }
   G.Projectiles.clear();G.Combat.clearFields();G.Combat.ghostCast(pl,'confusion',1,0,false);for(let i=0;i<30;i++)G.Combat.updateFields(.01);
   if(G.Projectiles.all().length!==5||G.Projectiles.all().some(p=>!p.ghost))throw Error('ghost burst leaked authority');
   G.Projectiles.clear();G.Combat.clearFields();G.Combat.ghostCast(pl,'confusion',1,0,false);G.Combat.clearFields(pl);G.Combat.updateFields(.5);if(G.Projectiles.all().length!==1)throw Error('cleared pending burst fired late');
   G.Projectiles.clear();G.Combat.clearFields();
   // Native swept collision and actual target HP, controlled empty terrain vs
   // solid cover at 60 world units. World methods replaced only in this fixture.
   const original={trace:G.World.traceSolid,clear:G.World.clearShot,props:G.World.propsInCircle,random:Math.random};
   let collision;
   try{
     G.World.clearShot=()=>true;G.World.propsInCircle=()=>[];Math.random=()=>.5;
     const d=G.Enemies.pickCrowd(),enemy=new G.Enemy({...d,hp:10000,spd:0,dmg:0,behavior:'chase'},pl.x+100,pl.y,{hp:1,spd:1,dmg:1});
     enemy.types=['normal'];enemy.shield=0;
     function fire(blocked){
       G.EnemyMgr.clear();G.EnemyMgr.add(enemy);G.EnemyMgr.rebuildGrid();
       enemy.hp=10000;enemy.dead=false;enemy.shield=0;
       const wallX=pl.x+60;
       G.World.traceSolid=blocked?(sx,sy,x,y)=>sx<wallX&&x>=wallX?{x:wallX,y:sy+(y-sy)*(wallX-sx)/(x-sx),t:(wallX-sx)/(x-sx),block:'wall'}:null:()=>null;
       G.Projectiles.clear();G.Combat.clearFields();const m=G.Moves.instance('confusion');pl.aim=0;m.t=0;G.Combat.castManual(pl,m);
       const expected=G.Moves.pulseBurst(G.Stats.moveFor(pl,m)).damage*pl.atk*G.Types.mult(m.type,enemy.types)*G.Weather.mult(m.type)*G.RunItems.superK(pl,G.Types.mult(m.type,enemy.types)*G.Weather.mult(m.type));
       for(let i=0;i<100;i++){G.Projectiles.update(.01,pl,[enemy]);G.Combat.resolve(.01,pl,i*.01);G.Combat.updateFields(.01);}
       return {hpLost:10000-enemy.hp,expected};
     }
     const open=fire(false),covered=fire(true);
     if(open.hpLost<=0||Math.abs(open.hpLost-open.expected)>5)throw Error('Actual burst damage mismatch '+JSON.stringify(open));
     if(covered.hpLost!==0)throw Error('Burst passed solid cover');
     collision={open,covered};
   }finally{G.World.traceSolid=original.trace;G.World.clearShot=original.clear;G.World.propsInCircle=original.props;Math.random=original.random;G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();}
   const needler=G.Moves.BY_ID.bubble;
   return {captures,collision,needler:{kind:needler.kind,visual:G.VFX.forMove(needler).haloFamily},atlas:G.Atlas.params(G.Atlas.entries().find(e=>e.key==='confusion'))};
 });
 assert.deepEqual(report.captures.map(r=>r.count),[5,6,6,6,7,8]);assert.equal(report.needler.visual,'needler');assert.equal(report.atlas.find(a=>a.key==='count').value,5);
 // Native mission, with actual local cast and game clock; no renderer overrides.
 await p.evaluate(()=>{const pl=G.Game.player;G.Projectiles.clear();G.Combat.clearFields();const m=G.Moves.instance('confusion');pl.moves=[m];pl.slots=[[m]];m.t=0;pl.aim=0;G.Combat.castManual(pl,m);m.t=99;});
 await p.waitForFunction(()=>G.Projectiles.all().filter(p=>p.mid==='confusion').length>=4);
 await p.screenshot({path:resolve(out,(touch?'mobile':'desktop')+'-native-burst.png')});
 assert.deepEqual(issues,[]);reports.push({viewport,touch,report});await c.close();
}await writeFile(resolve(out,'report.json'),JSON.stringify(reports,null,2));console.log('PASS native two-viewport cast, progression, preserved damage/range, straight shots, ghost cleanup, Atlas icon/stat and actual burst screenshots');
}finally{await browser.close();}

