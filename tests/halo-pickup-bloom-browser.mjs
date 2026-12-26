import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=process.cwd(), origin='https://halo-pickup-fixture.invalid',out=process.env.SCREENSHOT_DIR||'../halo-pickup-evidence';
const ref='6670689e895d05cba43f8db1b8bde074978ed723', changed=new Set(['js/entities/pickup.js','js/data/halo-dynamic-theme.js','js/ext/src/scene.mjs']);
const previous=new Map([...changed].map(f=>[f,execFileSync('git',['show',ref+':'+f])]));
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf'};
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
const results=[];
async function setup(base,viewport,touch){
 const c=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:1,serviceWorkers:'block'});
 const issues=[];
 await c.addInitScript(()=>localStorage.setItem('pt.uiV2','1'));
 await c.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!==origin){issues.push(u.origin);return r.abort();}
  if(u.pathname==='/api/config'||u.pathname==='/api/save')return r.fulfill({status:200,contentType:'application/json',body:'{"googleLogin":false,"signedIn":false,"save":null,"rev":0}'});
  if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});
  const f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
  if(/\.(mp3|ogg|wav|mid|midi)$/i.test(f)||f==='js/data/music.js')return r.fulfill({status:404,body:''});
  try{return r.fulfill({status:200,contentType:mime[extname(f)]||'application/octet-stream',body:base&&previous.has(f)?previous.get(f):await readFile(resolve(root,f))});}catch{issues.push(f);return r.fulfill({status:404,body:''});}
 });
 const p=await c.newPage();p.on('pageerror',e=>issues.push(e.message));
 await p.goto(origin);await p.waitForFunction(()=>window.haloReady&&G.Game,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible()) await p.locator('#tap-start').click();
 await p.click('#btn-guest');await p.click('#first-begin');
 for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();
 await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});
 if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 await p.evaluate(()=>G.Flow.play());await p.locator('#scr-regions').waitFor({state:'visible'});await p.click('#regions-play');await p.waitForFunction(()=>G.Game.state==='playing');
 if(touch){await p.touchscreen.tap(115,299);await p.waitForFunction(()=>G.Touch.active);}
 await p.evaluate(async()=>{await G.HaloSupportArt.ready;G.Game.debugSpeed(0);});
 return {c,p,issues};
}
async function scene(p){
 return p.evaluate(()=>{
  const pl=G.Game.player,Gp=G.Pickups;
  G.World.reset(1777,'kanto');pl.x=0;pl.y=0;
  G.Combat.clearFields();G.EnemyMgr.clear();G.Projectiles.clear();G.Hazards.clear();G.FX.clear?.();Gp.clear();G.Weather.reset();
  for(const m of pl.moves)m.t=999;
  G.Camera.x=pl.x;G.Camera.y=pl.y;G.Spawner.say('',0,true);
  const names=['xp','xpBig','coin','heal','magnet','bomb','ticket','ticket10','egg','item'];
  const positions=[[-180,-93],[-90,-93],[0,-93],[90,-93],[180,-93],[-180,78],[-90,78],[0,78],[90,78],[180,78]];
  for(const [i,[dx,dy]] of positions.entries()){
   let x=dx,y=dy;outer:for(let d=0;d<45;d+=6)for(let a=0;a<8;a++){const xx=x+Math.cos(a*Math.PI/4)*d,yy=y+Math.sin(a*Math.PI/4)*d;if(G.World.isFree(xx,yy,8,true)){x=xx;y=yy;break outer;}}
   Gp.drop(names[i],x,y,names[i]==='egg'?'rare':names[i]==='xpBig'?25:names[i]==='xp'?5:1);
  }
  for(const [x,y] of [[-153,-15],[-128,-2],[-105,10],[91,-20],[115,-8],[140,5],[155,32],[174,-28]])Gp.drop('xp',x,y,5);
  Gp.all().forEach((q,i)=>{q.t=.7+i*.21;q.vx=q.vy=0});
  // Native plasma orbit projectiles, without any change to the attack renderer.
  const orbit=G.Moves.instance('fire-spin',1),r=orbit.radius;
  for(let i=0;i<3;i++){
    const oa=i*2*Math.PI/3+.40;
    G.Projectiles.spawnOrb({owner:pl,mid:orbit.id,x:pl.x+Math.cos(oa)*r,y:pl.y+Math.sin(oa)*r*.7,r:orbit.size,vis:G.VFX.forMove(orbit),oa,orad:r,ospeed:orbit.speed});
  }
  return {count:Gp.count,kinds:Gp.all().map(q=>q.kind),positions:Gp.all().map(q=>[q.x,q.y,q.value]),scale:G.Camera.scale};
 });
}
try{
 for(const [viewport,touch] of [[{width:1280,height:800},false],[{width:844,height:390},true]]){
 const name=touch?'mobile':'desktop';
 const reports=[];
 for(const base of [true,false]){
  const {p,c,issues}=await setup(base,viewport,touch);
  const fixture=await scene(p);assert.equal(fixture.count,18);
  await p.waitForTimeout(1000);
  // Native settings/weather; same camera and fixed actual pickup identities.
  for(const light of ['sun','fog']){
   await p.evaluate(light=>{const s=G.Weather.captureSolo();G.Weather.restoreSolo({...s,cur:{kind:light,t:10,dur:60}});},light);
   await p.waitForTimeout(150);
   await p.screenshot({path:resolve(out,name+'-'+(base?'base':'p2')+'-'+light+'.png')});
  }
  // Verify original drop/update/collect callbacks, replica IDs, cap and values.
  const parity=await p.evaluate(()=>{
   const P=G.Pickups, pl=G.Game.player;
   const before=JSON.stringify(G.DB.save), shape=['drop','dropXp','update','addRemote','removeId','pullAll','settle','captureSolo','restoreSolo','duelCheckpoint'].map(k=>[k,String(P[k])]);
   const input=P.captureSolo();P.clear();
   const values={xp:3,xpBig:21,heal:0,magnet:0,bomb:0,coin:4,ticket:1,ticket10:1,item:2,egg:'rare'};
   let n=10001;
   for(const [kind,value] of Object.entries(values))P.addRemote(n++,kind,pl.x,pl.y,value);
   const want=P.all().map(q=>[q.id,q.kind,q.value]);const got=[];
   P.update(.01,pl,(q,who)=>{if(who!==pl)throw Error('collector changed');got.push([q.id,q.kind,q.value]);});
   if(P.count!==0||JSON.stringify(got.reverse())!==JSON.stringify(want))throw Error('Pickup collection parity');
   // Native host MAX/merge effect preserved, no changes to value or identity.
   const seed=()=>{let v=123;return()=>((v=v*1664525+1013904223>>>0)/4294967296);};
   const old=Math.random;Math.random=seed();
   try{for(let i=0;i<430;i++)P.drop('xp',400+i%12,400+(i/12|0),2);}finally{Math.random=old;}
   const cap={count:P.count,value:P.all().reduce((n,q)=>n+q.value,0)};
   if(cap.count!==420||cap.value!==860)throw Error('XP cap merge changed');
   P.restoreSolo(input);
   if(before!==JSON.stringify(G.DB.save))throw Error('visual fixture altered save');
   return {shape,values:want,cap};
  });
  // Exact pickup drawing path. Inject native wall boundary pixel inspection, not a fabricated glow.
  let visual=null;
  if(!base)visual=await p.evaluate(()=>{
   const world=G.World,ts=world.TS,pl=G.Game.player, P=G.Pickups;
   const canvas=document.createElement('canvas');canvas.width=canvas.height=96;const ctx=canvas.getContext('2d',{willReadFrequently:true});
   let boundary;
   outer:for(let y=-15;y<15;y++)for(let x=-15;x<15;x++){
    if(world.isWall((x+.5)*ts,(y+.5)*ts))continue;
    if(world.isWall((x+1.5)*ts,(y+.5)*ts)){boundary={x,y};break outer;}
   }
   if(!boundary)throw Error('No actual wall boundary found');
   const x=boundary.x*ts+ts-3,y=boundary.y*ts+ts/2,cut=48;
   ctx.save();ctx.translate(cut-x-3,48-y);
   G.PickupGlow.draw(ctx,'xp',x-5,y-6,10,12,x,y,null,null);
   ctx.restore();
   const im=ctx.getImageData(0,0,96,96).data;
   let wall=0,floor=0;
   for(let a=0;a<96;a++)for(let b=0;b<96;b++){const col=im[(a*96+b)*4+3];if(col&&b>=cut&&a>=32&&a<64)wall++;else if(col&&b<cut)floor++;}
   if(!floor||wall)throw Error('Wall bloom leaked '+JSON.stringify({floor,wall}));
   const before=P.captureSolo();P.clear();ctx.clearRect(0,0,96,96);P.draw(ctx);
   if(ctx.getImageData(0,0,96,96).data.some(Boolean))throw Error('Glow retained after clearing');
   P.restoreSolo(before);
   // Directly measure cached glow colors against light and dark ground. Every actual ordinary kind plus vault.
   const stamps=[];
   for(const kind of Object.keys(G.PickupGlow.colors)){
    ctx.clearRect(0,0,96,96);ctx.fillStyle='#e1dcd4';ctx.fillRect(0,0,96,96);
    const oldWall=world.isWall;world.isWall=()=>false;
    try{G.PickupGlow.draw(ctx,kind,43,42,10,12,48,48,null,null);}finally{world.isWall=oldWall;}
    const sample=Array.from(ctx.getImageData(48,36,1,1).data);
    if(sample[0]===225&&sample[1]===220&&sample[2]===212)throw Error('No glow '+kind);
    stamps.push([kind,sample]);
   }
   return {floor,wall,stamps,cleared:true};
  });
  // Dense production-limit draw benchmark. Warm all masks before timing.
  const density=await p.evaluate(()=>{
    const pl=G.Game.player,P=G.Pickups;G.Weather.reset();P.clear();
    const coords=[];
    for(let i=0;i<420;i++){
      const x=-300+(i%24)*26+(i%3)*3,y=-185+Math.floor(i/24)*21+(i%4)*2;
      P.drop(i%17===0?'xpBig':'xp',x,y,i%17===0?21:3);coords.push([x,y]);
    }
    P.all().forEach((q,i)=>{q.t=.3+i*.11;q.vx=q.vy=0;});
    const cv=document.createElement('canvas');cv.width=1280;cv.height=800;const ctx=cv.getContext('2d');
    ctx.translate(640-pl.x,400-pl.y);
    for(let k=0;k<10;k++)P.draw(ctx);
    const warmCounts={gradient:0,pixels:0},grad=CanvasRenderingContext2D.prototype.createRadialGradient,pix=CanvasRenderingContext2D.prototype.getImageData;
    CanvasRenderingContext2D.prototype.createRadialGradient=function(...args){warmCounts.gradient++;return grad.apply(this,args);};
    CanvasRenderingContext2D.prototype.getImageData=function(...args){warmCounts.pixels++;return pix.apply(this,args);};
    const durations=[];
    try{for(let k=0;k<50;k++){const t=performance.now();ctx.clearRect(-640,-400,1280,800);P.draw(ctx);durations.push(performance.now()-t);}}finally{CanvasRenderingContext2D.prototype.createRadialGradient=grad;CanvasRenderingContext2D.prototype.getImageData=pix;}
    const sort=durations.slice().sort((a,b)=>a-b);
    return {count:P.count,median:sort[25],p95:sort[47],warmCounts,total:durations.reduce((a,b)=>a+b,0)};
  });
  assert.equal(density.count,420);
  if(!base){assert.deepEqual(density.warmCounts,{gradient:0,pixels:0});await p.screenshot({path:resolve(out,name+'-p2-dense.png')});}
  // Actual run collection path, not merely direct callback: XP, credit and biofoam.
  const before=await p.evaluate(()=>{
    const pl=G.Game.player,P=G.Pickups;
    P.clear();G.Projectiles.clear();G.Hazards.clear();G.EnemyMgr.clear();G.FX.clear();
    pl.hp=pl.maxHp*.45;pl.invuln=90;pl.frozen=true;
    for (const m of pl.moves)m.t=999;
    const old={xp:pl.xp,coins:pl.coins,hp:pl.hp,level:pl.level,maxHp:pl.maxHp};
    P.drop('xp',pl.x,pl.y,1);P.drop('coin',pl.x,pl.y,3);P.drop('heal',pl.x,pl.y,0);
    G.Game.debugSpeed(1);
    return old;
  });
  await p.waitForFunction(()=>G.Pickups.count===0&&G.Game.state==='playing',{},{timeout:5000});
  const after=await p.evaluate(()=>{G.Game.debugSpeed(0);const pl=G.Game.player;return {xp:pl.xp,coins:pl.coins,hp:pl.hp,level:pl.level};});
  assert.ok(after.coins>before.coins&&after.xp>before.xp&&after.hp>before.hp,'Native collection must grant XP+credits+healing');
  // Verify actual extraction reward scene's wrapped prop renderer with a local synthetic read-only provider.
  let extraction=null;
  if(!base&&!touch)extraction=await p.evaluate(async()=>{
   const {createScene}=await import('/js/ext/src/scene.mjs'), w=G.World,oldDraw=w.drawProp,oldVisible=w.visibleProps,pl=G.Game.player;
   const run={status:()=>({runId:1,phase:'idle'}),readSnapshot:()=>({phase:'idle'}),readWorldState:()=>({phase:'idle'}),readResult:()=>null};
   const asset=await createScene({G,run,readGeometry:()=>({objects:[]}),readPickups:()=>[{id:'fixture-vault',x:pl.x+40,y:pl.y+40}],readBalloonContext:()=>({}),fetch:window.fetch.bind(window),Image,document});
   try{
    const prop=w.visibleProps(G.Camera).find(q=>q.__serverPickup==='fixture-vault');
    if(!prop)throw Error('Server reward native prop missing');
    const cv=document.createElement('canvas');cv.width=cv.height=180;const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.translate(90-prop.x,125-prop.y);
    w.drawProp(ctx,prop,0);await new Promise(r=>setTimeout(r,500));
    ctx.clearRect(prop.x-90,prop.y-125,180,180);w.drawProp(ctx,prop,0);
    // Bloom extends above/around original 36x36 gold-framed vault marker.
    const im=ctx.getImageData(60,50,60,7).data;let lit=0;
    for(let i=0;i<im.length;i+=4)if(im[i+3]&&im[i]>80&&im[i+1]>50)lit++;
    if(!lit)throw Error('Extraction vault bloom not visible');
    return {lit,kind:prop.type};
   }finally{asset.dispose();if(w.drawProp!==oldDraw||w.visibleProps!==oldVisible)throw Error('Extraction renderer leaked after dispose');}
  });
  assert.deepEqual(issues,[],'Unexpected page or asset error');
  reports.push({base,fixture,parity,density,visual,collection:{before,after},extraction});await c.close();
 }
 assert.deepEqual(reports[1].fixture.positions,reports[0].fixture.positions);
 // Generated remote IDs are deterministic; exact public mechanics function bodies identical.
 assert.deepEqual(reports[1].parity,reports[0].parity);
 const result={viewport,touch,reports};results.push(result);
 console.log('PASS',name,JSON.stringify({base:reports[0].density,p2:reports[1].density,visual:reports[1].visual,collection:reports[1].collection,extraction:reports[1].extraction}));
 }
 await writeFile(resolve(out,'pickup-bloom-audit.json'),JSON.stringify(results,null,2));
}finally{await browser.close()}
