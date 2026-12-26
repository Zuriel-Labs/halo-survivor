import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=process.cwd(), origin='https://halo-pickup-fixture.invalid',out=process.env.SCREENSHOT_DIR||'/tmp/halo-pickup-warning';
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf'};
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
async function setup(viewport,touch){
 const c=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:1,serviceWorkers:'block'});
 const issues=[];
 await c.addInitScript(()=>localStorage.setItem('pt.uiV2','1'));
 await c.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!==origin){issues.push(u.origin);return r.abort();}
  if(u.pathname==='/api/config'||u.pathname==='/api/save')return r.fulfill({status:200,contentType:'application/json',body:'{"googleLogin":false,"signedIn":false,"save":null,"rev":0}'});
  if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});
  const f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
  if(/\.(mp3|ogg|wav|mid|midi)$/i.test(f)||f==='js/data/music.js')return r.fulfill({status:404,body:''});
  try{return r.fulfill({status:200,contentType:mime[extname(f)]||'application/octet-stream',body:await readFile(resolve(root,f))});}catch{issues.push(f);return r.fulfill({status:404,body:''});}
 });
 const p=await c.newPage();p.on('pageerror',e=>issues.push(e.message));
 await p.goto(origin);await p.waitForFunction(()=>window.haloReady&&G.Game,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible()) await p.locator('#tap-start').click();
 if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest'); if(await p.locator('#first-begin').isVisible())await p.click('#first-begin');
 for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();
 await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});
 if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 await p.evaluate(()=>G.Flow.play());await p.locator('#scr-regions').waitFor({state:'visible'});await p.click('#regions-play');await p.waitForFunction(()=>G.Game.state==='playing');
 if(touch){await p.touchscreen.tap(115,299);await p.waitForFunction(()=>G.Touch.active);}
 await p.evaluate(async()=>{await G.HaloSupportArt.ready;G.Game.debugSpeed(0);});
 return {c,p,issues};
}

try {
 const {p,c,issues}=await setup({width:1280,height:800},false);
 const output=[];
 for(const q of ['high','low']){
 const result=await p.evaluate(async q=>{
  const pl=G.Game.player,P=G.Pickups;G.World.reset(1777,'kanto');
  G.Combat.clearFields();G.EnemyMgr.clear();G.Projectiles.clear();G.Hazards.clear();G.FX.clear?.();P.clear();G.Weather.reset();G.Settings.set('quality',q);
  await G.HaloSupportArt.ready;
  const cam=G.Camera;
  let center=null;outer:for(let y=-200;y<=200;y+=16)for(let x=-200;x<=200;x+=16){
    let ok=true;for(let i=0;i<32;i++){const a=i*Math.PI/16;if(!G.World.isFree(x+120*Math.cos(a),y+90*Math.sin(a),8,true)){ok=false;break;}}
    if(ok){center={x,y};break outer;}
  }
  if(!center)center={x:0,y:0};
  cam.x=center.x;cam.y=center.y;pl.x=center.x;pl.y=center.y+160;
  // Native slam warning created by the real boss attack method, not a hand-painted circle.
  const d=G.Enemies.pickCrowd(),e=new G.Enemy({...d,hp:5000,spd:0,dmg:1},center.x,center.y,{hp:1,spd:1,dmg:1},true);e.bossInit();e.bossStart('slam',pl);
  G.EnemyMgr.add(e);const hz=G.Hazards.all[0];hz.t=hz.delay*.5;
  const cv=document.createElement('canvas');cv.width=640;cv.height=500;const ctx=cv.getContext('2d',{willReadFrequently:true});
  function pixels(warn,pick){ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#ded9cf';ctx.fillRect(0,0,640,500);ctx.translate(320-center.x,250-center.y);if(warn)G.Hazards.draw(ctx,pick?'fill':'all');if(pick)P.draw(ctx);if(warn&&pick)G.Hazards.draw(ctx,'edge');return ctx.getImageData(0,0,640,500).data;}
  function distance(a,b,j){return Math.hypot(a[j]-b[j],a[j+1]-b[j+1],a[j+2]-b[j+2]);}
  // Isolated native XP and credit icons, with actual sprite and aura in same quality.
  P.drop('xp',center.x-70,center.y+50,1);P.drop('coin',center.x+70,center.y+50,3);P.all().forEach(o=>{o.t=.8;o.vx=o.vy=0});
  const empty=pixels(false,false),one=pixels(false,true),contrast=[];
  for(const xc of [250,390]){let changed=0,max=0;for(let y=270;y<320;y++)for(let x=xc-18;x<xc+18;x++){const j=(y*640+x)*4,d=distance(empty,one,j);if(d>15)changed++;max=Math.max(max,d)}contrast.push({changed,max});}
  P.clear();
  // Dense ring with actual pickups overlapping the warning edge. Preserve exact sprite geometry.
  for(let i=0;i<220;i++){
    const a=(i%72)*Math.PI/36,r=hz.r+(i%3-1)*16,xx=center.x+Math.cos(a)*r,yy=center.y+Math.sin(a)*r*.75+8;
    P.drop(i%9===0?'coin':i%13===0?'xpBig':'xp',xx,yy,1);
  }
  P.all().forEach((o,i)=>{o.t=.7+i*.2;o.vx=o.vy=0});
  const bare=pixels(true,false),combined=pixels(true,true),loot=pixels(false,true);
  let ringPixels=0,after=0,occluded=0,mean=0;
  for(let y=0;y<500;y++)for(let x=0;x<640;x++){const r=Math.hypot(x-320,(y-250)/.75);if(Math.abs(r-hz.r)>2.5)continue;const j=(y*640+x)*4,a=distance(empty,bare,j),b=distance(loot,combined,j);if(a>35){ringPixels++;if(b>25)after++;mean+=b/a;if(b<10)occluded++;}}
  const result={q,fx:G.Settings.fx,contrast,ringPixels,after,occluded,mean:mean/ringPixels,hazard:hz.kind,radius:hz.r,count:P.count,ratio:after/ringPixels};
  // Actual scene bright terrain via native run camera, with real boss/telegraph and loot.
  G.Weather.restoreSolo({...G.Weather.captureSolo(),cur:{kind:'sun',t:10,dur:60}});
  return result;
 },q);
 await p.waitForTimeout(250);await p.screenshot({path:resolve(out,'warning-'+q+'-desktop.png')});
 assert.equal(result.fx,q==='low'?0:2);assert.ok(result.contrast.every(c=>c.changed>30&&c.max>80),'lone XP and coin contrast floor');
 assert.ok(result.ratio>.55,'Warning edge lost among pickups: '+JSON.stringify(result)); output.push(result);console.log('QUALITY CHECK',JSON.stringify(result));
 }
 assert.deepEqual(issues,[]);
 await writeFile(resolve(out,'warning-overlap.json'),JSON.stringify(output,null,2));
 await c.close();
}finally{await browser.close()}
