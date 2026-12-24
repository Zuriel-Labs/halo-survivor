import {createRequire} from 'node:module';import {readFile} from 'node:fs/promises';import {resolve,extname} from 'node:path';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});const c=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});const origin='https://halo-enemy-pilot.invalid',mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};const errors=[];
await c.route('**/*',async r=>{const u=new URL(r.request().url()),p=u.pathname;if(u.origin!==origin)return r.abort();if(p==='/api/config')return r.fulfill({contentType:'application/json',body:JSON.stringify({googleLogin:false})});if(p==='/api/save')return r.fulfill({contentType:'application/json',body:JSON.stringify({signedIn:false,save:null,rev:0})});const f=p==='/'?'index.html':decodeURIComponent(p).slice(1);try{return r.fulfill({status:200,contentType:mime[extname(f)]||'application/octet-stream',body:await readFile(resolve(f))});}catch{return r.fulfill({status:404,body:''})}});
const page=await c.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(origin);await page.waitForFunction(()=>window.haloReady&&G.Sprites&&G.HaloVisuals?.enemyArt,{},{timeout:40000});
const proof=await page.evaluate(async()=>{
 const registry=G.HaloVisuals.enemyArt, result=[], roles=['chase','charger','runner','ranged','fan','beamer','zoner','jumper','tank','healer','shielder','summoner','bomber'],counts={},mapping=[];
 for(const d of G.DEX){for(const role of roles){for(const boss of [false,true]){const id=G.HaloVisuals.enemyFamily(d.dex,role,boss);const copy=G.HaloVisuals.enemyFamily(d.dex,role,boss);if(id!==copy||(!registry[id]&&id!=='scout'))throw Error('invalid deterministic visual alias');counts[id]=(counts[id]||0)+1;mapping.push(id)}}}
 for(const [family,asset] of Object.entries(registry)){
  const scope=G.Sprites.createScope({critical:true});
  for(const anim of G.Sprites.ANIMS){
   const record=scope.sheet(4,anim,false,'enemy:'+family);if(!record)throw Error('No record '+family+'/'+anim);
   const deadline=performance.now()+15000;while(!record.ready&&!record.failed&&performance.now()<deadline)await new Promise(r=>setTimeout(r,25));
   if(!record.ready||record.failed||!record.visual)throw Error('Asset failed '+record.src);
   const m=G.Sprites.animMeta(4,anim),v=record.visual;if(v.w!==80||v.h!==80||v.r!==8||v.ax!==40||v.ay!==64||v.target!==asset.height)throw Error('Bad geometry '+family+' '+anim);
   for(let dir=0;dir<8;dir++){const f=G.Sprites.displayFrame(record,m,dir,0);if(f.row!==dir||f.sy!==80*dir||f.ax!==40||f.ay!==64)throw Error('Bad row '+family+' '+anim+' '+dir)}
   const ctx=v.img.getContext('2d',{willReadFrequently:true});for(let dir=0;dir<8;dir++)for(let j=0;j<v.n;j++){const px=ctx.getImageData(j*80,dir*80,80,80).data;let l=80,t=80,r=0,b=0;for(let y=0;y<80;y++)for(let x=0;x<80;x++)if(px[(y*80+x)*4+3]){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);b=Math.max(b,y+1);}if(r<=l||b<=t||l===0||t===0||r===80||b>=80)throw Error('clipped/empty '+family+'/'+anim+' '+dir+'/'+j);}
   result.push({family,anim,columns:v.n,rows:v.r});
  }scope.close();
 }
 return {families:Object.keys(registry).length,assets:result.length,rows:result.reduce((s,x)=>s+x.rows,0),cells:result.reduce((s,x)=>s+x.columns*x.rows,0),counts,mappingCount:mapping.length,originalSpecies:G.DEX.length,regions:G.Regions.ALL.length,firstBossAt:G.Enemies.BOSS_SLOTS[0].at};
});console.log(JSON.stringify(proof));assert.equal(proof.originalSpecies,966);assert.equal(proof.regions,9);assert.equal(proof.firstBossAt,180);assert.equal(proof.assets,proof.families*7);assert.deepEqual(errors,[]);await browser.close();

