import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
const out=resolve(process.env.SCREENSHOT_DIR||'../hardlight-evidence'),root=process.cwd(),origin='https://halo-blade-fixture.invalid';
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf'};
const rows=[];
try{for(const [viewport,touch] of [[{width:1280,height:800},false],[{width:1024,height:473},true]]){
 let before;
 for(const baseline of [true,false]){
 const c=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:1,serviceWorkers:'block'});
 await c.addInitScript(()=>{localStorage.setItem('pt.uiV2','1');});
 const issues=[];await c.route('**/*',async r=>{
 const u=new URL(r.request().url());if(u.origin!==origin){issues.push(u.origin);return r.abort();}
 if(u.pathname==='/api/config'||u.pathname==='/api/save')return r.fulfill({status:200,contentType:'application/json',body:'{"googleLogin":false,"signedIn":false,"save":null,"rev":0}'});
 if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});
 const f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
 if(/\.(mp3|ogg|wav|mid|midi)$/i.test(f)||f==='js/data/music.js')return r.fulfill({status:404,body:''});
 try{return r.fulfill({status:200,contentType:mime[extname(f)]||'application/octet-stream',body:baseline&&f==='js/entities/halo-attack-art.js'?execFileSync('git',['show','4458cbd3:'+f]):await readFile(resolve(root,f))});}catch{issues.push(f);return r.fulfill({status:404,body:''});}
 });
 const p=await c.newPage();p.on('pageerror',e=>issues.push(e.message));
 await p.goto(origin);await p.waitForFunction(()=>window.haloReady&&G.Game,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 await p.click('#btn-guest');await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});
 if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 await p.evaluate(()=>{G.Flow.play();});await p.locator('#scr-regions').waitFor({state:'visible'});await p.click('#regions-play');await p.waitForFunction(()=>G.Game.state==='playing');
 if(touch){await p.touchscreen.tap(70,viewport.height-96);await p.waitForFunction(()=>G.Touch.active);}
 const report=await p.evaluate(async({baseline})=>{
 if(!await G.HaloAttackArt.ready)throw Error('attack art missing');
 const pl=G.Game.player;pl.moves.length=0;G.Projectiles.clear();G.EnemyMgr.clear();
 const m=G.Moves.instance('psycho-cut');m.t=0;pl.aim=0;
 const cv=document.createElement('canvas');cv.width=900;cv.height=288;cv.id='blade-test';
 cv.style.cssText='position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:min(900px,96vw);height:auto;z-index:2147483647;image-rendering:pixelated;border:2px solid #b19c69';
 document.body.append(cv);const ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle='#18252b';ctx.fillRect(0,0,900,288);
 ctx.fillStyle='#dbe0cf';ctx.font='bold 18px sans-serif';ctx.fillText(baseline?'BEFORE  /  generic hardlight orb':'AFTER  /  actual arsenal blade, continuous spin',18,27);
 const icon=new Image();icon.src=G.Icons.url('move:psycho-cut');await icon.decode();ctx.drawImage(icon,25,55,80,80);ctx.font='14px sans-serif';ctx.fillText('Selection icon',15,156);
 const positions=[],draws=[],angles=[];const ownDraw=ctx.drawImage.bind(ctx),ownRotate=ctx.rotate.bind(ctx);
 ctx.drawImage=(img,...args)=>{draws.push(img.currentSrc||img.src);ownDraw(img,...args)};ctx.rotate=a=>{angles.push(a);ownRotate(a)};
 // Awaiting icon decode yields to the live frame loop; clear any unrelated
 // auto-cast projectiles before the synchronous two-blade sample.
 G.Projectiles.clear();
 if(!G.Combat.castManual(pl,m))throw Error('native cast failed');
 const list=G.Projectiles.all().filter(p=>p.mid==='psycho-cut');if(list.length!==2)throw Error('native projectile count '+list.length);
 const samples=[.13,.27,.46,.65,.83,1.05];let elapsed=0;
 for(const [i,target] of samples.entries()){
  while(elapsed+1e-8<target){const dt=Math.min(1/120,target-elapsed);G.Projectiles.update(dt,pl,[]);elapsed+=dt;}
  const shots=G.Projectiles.all().filter(p=>p.mid==='psycho-cut');if(shots.length!==2)throw Error('native projectile disappeared early');
  positions.push(shots.map(q=>({x:+(q.x-pl.x).toFixed(4),y:+(q.y-pl.y).toFixed(4),back:!!q.back,t:+q.t.toFixed(4),dmg:q.dmg/pl.atk,r:q.r,life:q.life,boom:q.boom,bsp:q.bsp,pierce:q.pierce})));
  const xx=125+i*128;ctx.fillStyle='#33444a';ctx.fillRect(xx,47,122,199);ctx.fillStyle='#dbe0cf';ctx.fillText(target.toFixed(2)+' s',xx+9,65);
  ctx.fillText(shots[0].back?'RETURNING':'OUTBOUND',xx+7,230);
  // Native renderer draws full projectile pair; recenter just the first one in the contact sheet.
  ctx.save();ctx.beginPath();ctx.rect(xx,74,122,137);ctx.clip();ctx.translate(xx+61-shots[0].x,144-shots[0].y+G.LIFT);G.Projectiles.draw(ctx);ctx.restore();
 }
 const v=G.VFX.forMove(m);const result={positions,draws,angles,shape:v.proj,spin:G.VFX.spins(v.proj),dir:G.VFX.isDir(v.proj),icon:icon.src};
 while(elapsed<4&&G.Projectiles.all().some(q=>q.mid==='psycho-cut')){G.Projectiles.update(1/120,pl,[]);elapsed+=1/120}
 result.returned=!G.Projectiles.all().some(q=>q.mid==='psycho-cut');return result;
 },{baseline});
 assert.ok(report.returned);assert.ok(report.positions[0].every(q=>!q.back));assert.ok(report.positions.at(-1).every(q=>q.back));
 if(baseline){before=report;assert.equal(report.shape,'halo-attack-hardlight');assert.equal(report.spin,false);}
 else{assert.deepEqual(report.positions,before.positions);assert.equal(report.shape,'halo-attack-hardlight-blade');assert.equal(report.spin,true);assert.equal(report.dir,false);assert.ok(report.draws.every(u=>u===report.icon));assert.ok(report.draws.length>=6);assert.ok(report.angles.some(a=>Math.abs(a/(Math.PI/8)-Math.round(a/(Math.PI/8)))>.1));}
 await p.locator('#blade-test').screenshot({path:resolve(out,(touch?'mobile':'desktop')+'-'+(baseline?'before':'after')+'.png')});
 await p.evaluate(()=>{document.getElementById('blade-test').remove();const pl=G.Game.player,m=G.Moves.instance('psycho-cut');m.t=0;pl.aim=0;G.Projectiles.clear();G.Combat.castManual(pl,m);});
 await p.waitForFunction(()=>G.Projectiles.all().some(q=>q.mid==='psycho-cut'&&q.t>.12&&!q.back));
 await p.screenshot({path:resolve(out,(touch?'mobile':'desktop')+'-'+(baseline?'before':'after')+'-native.png')});
 assert.deepEqual(issues,[]);rows.push({viewport,touch,baseline,...report});await c.close();
 }}
 await writeFile(resolve(out,'report.json'),JSON.stringify(rows,null,2));console.log('PASS native cast, identical trajectory and payload, exact selection art, continuous spinning, return cleanup, desktop and mobile');
}finally{await browser.close();}
