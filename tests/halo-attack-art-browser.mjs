import {createRequire} from 'node:module';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const {chromium}=createRequire(import.meta.url)('playwright');
const ref='a5070baf89429a46b630efa872e2f1cabccb42bc',root=process.cwd(),origin='https://halo-attack-test.invalid',out=process.env.SCREENSHOT_DIR||'../halo-attack-evidence';
await mkdir(out,{recursive:true});
const changed=new Set(execFileSync('git',['diff','--name-only',ref],{encoding:'utf8'}).trim().split('\n'));
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const errors=[],missing=[],external=[];
async function setup(baseline=false,revision=ref){
 const c=await b.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});
 await c.route('**/*',async route=>{
   const u=new URL(route.request().url());if(u.origin!==origin){external.push(u.origin);return route.abort();}
   if(u.pathname==='/api/config')return route.fulfill({status:200,contentType:'application/json',body:'{"googleLogin":false}'});
   if(u.pathname.startsWith('/api/'))return route.fulfill({status:404,body:''});
   const file=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
   const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.webp':'image/webp','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.ttf':'font/ttf'};
   try{const body=baseline&&changed.has(file)?execFileSync('git',['show',revision+':'+file],{maxBuffer:32*1024*1024}):await readFile(resolve(root,file));return route.fulfill({status:200,contentType:mime[extname(file)]||'application/octet-stream',body});}catch{missing.push(file);return route.fulfill({status:404,body:''})}
 });
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');return {c,p};
}
const audit=p=>p.evaluate(async()=>{
 const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),b=>b.toString(16).padStart(2,'0')).join('');
 const clean=m=>JSON.parse(JSON.stringify(m,(k,v)=>['name','desc','baseName','evoName','needName'].includes(k)||(k==='t'&&typeof v==='string')?undefined:v));
 return { moves:G.Moves.ALL.map(clean),typeMatrix:G.U.TYPE_MATRIX||G.U.TYPES, flags:G.PROTO, dex:G.DEX.map(({name,...v})=>v),base:G.SPRITE_META,
  biteRects: Array.from({length:120},(_,i)=>Recipe310.biteRects({chain:[{x:60,y:8,tb:.12}],bodyH:30,jawS:3},0,i/60)),
  kind:[...new Set(G.Moves.ALL.map(m=>m.kind))].sort(),
  engine:await hash([G.Combat.tick,G.Combat.castManual,G.Combat.updateFields,G.Projectiles.spawn,G.Enemy.prototype.shoot,G.Enemy.prototype.special,G.Moves12Combat.cast,G.Moves12Combat.update].map(f=>String(f).replace('            f.visualAim = a; // visual only: point the placed turret toward the actual shot\n','')
    .replace("          if (['grenade','rocket'].includes(f.vis?.haloFamily)) G.FX.explosion(f.x,f.y,4,f.r,0.3,4,10,150);\n          else { G.FX.ring(f.x, f.y, 4, f.r, f.col, 0.3, 4); G.FX.burst(f.x, f.y - 6, f.col, 10, 150); }","          G.FX.ring(f.x, f.y, 4, f.r, f.col, 0.3, 4);\n          G.FX.burst(f.x, f.y - 6, f.col, 10, 150);")
    .replace("          if (['grenade','rocket'].includes(f.vis?.haloFamily)) G.FX.explosion(f.x,f.y,4,f.r,0.35,4,12,170);\n          else { G.FX.ring(f.x, f.y, 4, f.r, f.col, 0.35, 4); G.FX.burst(f.x, f.y - 6, f.col, 12, 170); }","          G.FX.ring(f.x, f.y, 4, f.r, f.col, 0.35, 4);\n          G.FX.burst(f.x, f.y - 6, f.col, 12, 170);"))),
  levels: G.Moves.ALL.map(m=>{let x=G.Moves.instance(m.id);const out=[clean(x)];for(let i=0;i<4;i++){G.Moves.levelUp(x);out.push(clean(x));}G.Moves.evolve(x);out.push(clean(x));return out;})};
});
try{
 const base=await setup(true);const before=await audit(base.p);await base.c.close();
 const {c,p}=await setup();const after=await audit(p);
 // Terrain collision was separately approved and tested: compare engine functions with
 // the exact verified terrain integration while preserving historical data baselines.
 const terrain=await setup(true,'d5adb408dd359976a819ebf1941144d31ce0a8ed');before.engine=(await audit(terrain.p)).engine;await terrain.c.close();
 // Approved 0.3 balance adjustment is a single explicit data field on the sticky grenade.
 // Compare all other data and levels exactly; the mechanic suite checks the actual damage.
 let factors=0;
 const stripApproved=(value,owner)=>{if(!value||typeof value!=="object")return;const id=value.id||owner;
   if(Object.hasOwn(value,"haloSplashPierceFactor")){assert.equal(id,"mud-shot");assert.equal(value.haloSplashPierceFactor,0.4);delete value.haloSplashPierceFactor;factors++;}
   for(const child of Object.values(value))stripApproved(child,id);
 };
 stripApproved(after.moves,null);stripApproved(after.levels,null);
 assert.ok(factors>=1,"approved grenade balance factor missing");

 for(const key of Object.keys(before)){const digest=v=>createHash('sha256').update(JSON.stringify(v)??'undefined').digest('hex');assert.equal(digest(after[key]),digest(before[key]),'Non-presentation field differs: '+key);}
 assert.equal(after.moves.length,114);assert.ok(after.biteRects.some(r=>r.length>0),'nonempty original bite mask must be exercised');console.log('All unchanged combat functions and every move-level record matched except approved grenade splash scaling; kinds:',after.kind.join(', '));
 assert.equal(await p.evaluate(()=>G.HaloAttackArt.ready),true);
 const mapping=await p.evaluate(()=>{
  const A=G.HaloAttackArt, rows=G.Moves.ALL.map(m=>({id:m.id,name:m.name,kind:m.kind,family:A.family(m),projectile:G.VFX.forMove(m).proj}));
  return {loaded:A.loaded(),families:A.families,rows,hostile:Object.entries(G.U.TYPE_COLOR).map(([type])=>({type,v:G.VFX.forType(type)})),pack:Object.keys(A.pack),signatures:Object.keys(A.signatureTypes)};
 });
 const arsenal=await p.evaluate(()=>({count:Object.keys(G.HaloDynamic.arsenalFaction).length,
   needler:[G.Moves.BY_ID.bubble.name,G.Moves.BY_ID.bubble.desc],
   grenade:[G.Moves.BY_ID['mud-shot'].name,G.Moves.BY_ID['mud-shot'].desc],
   sword:G.Moves.BY_ID['vine-whip'].name,
   unique:new Set(G.Moves.ALL.map(m=>m.name)).size}));
 assert.equal(arsenal.count,114);assert.equal(arsenal.unique,114);assert.equal(arsenal.needler[0],'Needler');
 assert.match(arsenal.needler[1],/0\.44 s.*40%.*60%/);assert.equal(arsenal.grenade[0],'Plasma Grenade');assert.match(arsenal.grenade[1],/0\.68 s/);
 assert.equal(arsenal.sword,'Plasma Sword');
 assert.equal(mapping.loaded.length,19);assert.equal(mapping.pack.length,14);assert.equal(mapping.rows.length,114);
 for(const m of mapping.rows)assert.ok(mapping.loaded.includes(m.family)&&m.projectile==='halo-attack-'+m.family);
 for(const t of mapping.hostile)assert.ok(mapping.loaded.includes(t.v.haloFamily));
 for(const [id,f] of [['water-gun','tracer'],['ember','plasma'],['bubble','needler'],['vine-whip','sword'],['hyper-beam','laser'],['rock-throw','rocket'],['spikes','grenade'],['ice-beam','cryo'],['mud-shot','plasma-grenade'],['razor-leaf','hardlight'],['psycho-cut','hardlight-blade'],['seed-bomb','rocket'],['air-slash','rocket'],['flash-cannon','tracer']]){
   assert.equal(mapping.rows.find(m=>m.id===id).family,f,id);
 }
 console.log('Art routing:',mapping.rows.length,'moves;',mapping.hostile.length,'hostile palettes;',mapping.pack.length,'pack sprites;',mapping.signatures.length,'signature aliases');
 // Actual native login and starter flow, fixture only. Exercise rendering atop
 // the original game canvas while drawing explicit representative projectiles.
 await p.click('#btn-guest');await p.click('#first-begin');const cards=p.locator('.first-egg');for(let i=0;i<6;i++)await cards.first().click();await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});
 await p.locator('#scr-changelog').waitFor({state:'visible'});assert.match(await p.locator('#cl-body').innerText(),/0\.3\.1-alpha/);await p.click('#cl-close');
 await p.click('[data-go=play]');await p.locator('#scr-regions').waitFor({state:'visible'});await p.click('#regions-play');await p.waitForFunction(()=>G.Game.state==='playing');
 const hud=await p.evaluate(async()=>{
   const names=G.Regions.ALL.flatMap(r=>G.Tiles.REGION_LOOKS[r.id].map(i=>({actual:G.Tiles.BIOMES[i].name,expected:r.name})));
   if(names.some(n=>n.actual!==n.expected))throw Error('Region palette name not synchronized');
   const pl=G.Game.player;for(const o of G.MapObj.list)o.used=true;
   const npc=G.MapObj.debugPlace('snorlax',1000,0);
   const old=CanvasRenderingContext2D.prototype.fillText,drawn=[];
   CanvasRenderingContext2D.prototype.fillText=function(t,...args){drawn.push(String(t));return old.call(this,t,...args);};
   await new Promise(r=>setTimeout(r,300));CanvasRenderingContext2D.prototype.fillText=old;
   const arrow=G.MapObj.arrows(pl).find(x=>x.label===G.L('obj.snorlax'));
   if(!arrow)throw Error('Native quartermaster arrow missing');
   window.__haloHudNpc=npc;
   return {paletteCount:names.length,region:G.World.biomeName(),arrow:arrow.label,drawn:[...new Set(drawn)].filter(x=>/FORERUNNER|KANTO|Quartermaster|Snorlax/i.test(x))};
 });
 assert.equal(hud.paletteCount,27);assert.equal(hud.region,'Forerunner Outpost');assert.equal(hud.arrow,'UNSC Quartermaster');
 assert.ok(hud.drawn.some(t=>t==='FORERUNNER OUTPOST'));assert.ok(hud.drawn.some(t=>t==='UNSC Quartermaster'));assert.ok(!hud.drawn.some(t=>/KANTO|Snorlax/i.test(t)));
 await p.screenshot({path:resolve(out,'hud-corrected-region-quartermaster.png')});
 console.log('Native HUD canvas region and NPC label:',hud);
 const evidence=await p.evaluate(()=>{
  const cv=document.createElement('canvas');cv.id='halo-attack-render-test';cv.width=1140;cv.height=680;cv.style.cssText='position:fixed;inset:40px 70px;z-index:2147483647;border:1px solid #68818a';document.body.append(cv);
  const x=cv.getContext('2d'), A=G.HaloAttackArt, V=G.VFX; x.fillStyle='#26373b';x.fillRect(0,0,cv.width,cv.height);
  x.font='bold 20px sans-serif';x.fillStyle='#d2ffff';x.fillText('HALO  /  native attack renderer at game scale',24,34);
  const rows=G.Moves.ALL.filter(m=>['water-gun','ember','bubble','thunder-shock','rock-throw','ice-shard','sludge','energy-ball','vine-whip','body-slam','spikes','hyper-beam','discharge','mud-shot','seed-bomb','substitute'].includes(m.id));
  G.Projectiles.clear();
  for(let i=0;i<rows.length;i++){
    const m=rows[i],xx=30+i%4*282,yy=60+(i>>2)*140,v=V.forMove(m);x.fillStyle='#33484d';x.fillRect(xx,yy,264,124);x.fillStyle='#bde8ed';x.font='15px sans-serif';x.fillText(m.name,xx+10,yy+22);
    for(const a of [0,Math.PI/4,Math.PI/2,Math.PI]) V.draw(x,v.proj,v.pal,xx+132+Math.cos(a)*50,yy+66+Math.sin(a)*22,{angle:a,scale:1,frame:2});
    G.Projectiles.spawn({x:xx+132,y:yy+90+G.LIFT,vx:1,vy:0,r:6,life:100,t:.17,vis:v,friendly:i!==1});
  }
  G.Projectiles.draw(x);
  // Native beam, slash, ring and projectile sprite share the same image source.
  G.Projectiles.clear();return {n:rows.length,width:cv.width,height:cv.height};
 });
 assert.equal(evidence.n,16);await p.locator('#halo-attack-render-test').screenshot({path:resolve(out,'native-attack-gallery.png')});
 await p.evaluate(()=>document.getElementById('halo-attack-render-test').remove());
 // Decode actual authored packs, compare their entire frame schedule to the
 // unchanged source metadata and render native procedural scene methods.
 const cinematics=await p.evaluate(async()=>{
   const cv=document.createElement('canvas');cv.id='halo-signature-render-test';cv.width=1140;cv.height=630;cv.style.cssText='position:fixed;inset:40px 70px;z-index:2147483647';document.body.append(cv);const g=cv.getContext('2d');g.fillStyle='#25343b';g.fillRect(0,0,cv.width,cv.height);g.font='bold 18px sans-serif';g.fillStyle='#ddfafa';g.fillText('HALO  /  independent cinematic art, native clocks',18,26);
   function slot(i,label){const x=12+i%3*376,y=40+Math.floor(i/3)*290;g.fillStyle='#344952';g.fillRect(x,y,366,277);g.font='14px sans-serif';g.fillStyle='#e0f7fd';g.fillText(label,x+10,y+20);return{x:x+183,y:y+149};}
   const packs=[];
   for(const [i,id,f] of [[0,'248-v46',30],[1,'319-v1',36]]){
     const pos=slot(i,'Overcharge '+id.split('-')[0]+' • reskinned authored frame');
     const a='assets/halo/attacks/signatures/signature-'+id+'-frames',b='assets/mega-signatures/signature-'+id+'-frames';
     const [newIndex,oldIndex,bytes]=await Promise.all([fetch(a+'.json').then(r=>r.json()),fetch(b+'.json').then(r=>r.json()),fetch(a+'.bin').then(r=>r.arrayBuffer())]);
     const schedule=x=>Object.fromEntries(Object.entries(x).filter(([k])=>!['frames','binBytes','binSha256'].includes(k)));
     if(JSON.stringify(schedule(newIndex))!==JSON.stringify(schedule(oldIndex))||newIndex.frames.length!==oldIndex.frames.length)throw Error('Cinematic timebase changed '+id);
     if(bytes.byteLength!==newIndex.binBytes)throw Error('Cinematic pack incomplete');
     const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
     if(hash!==newIndex.binSha256)throw Error('Cinematic bytes do not match index');
     const [off,len]=newIndex.frames[f],im=await createImageBitmap(new Blob([bytes.slice(off,off+len)],{type:'image/png'}));
     g.imageSmoothingEnabled=false;g.drawImage(im,pos.x-im.width/2,pos.y-im.height/2);im.close();packs.push({id,frames:newIndex.frames.length,fps:newIndex.fps,hash});
   }
   for(const [i,label,recipe,t,cfg] of [
    [2,'Twin hardlight impact',Recipe303,.54,{centers:[[-65,10],[65,-10]],bodyH:30}],
    [3,'Resonance rings',Recipe334,.64,{N:5,R:80,bodyH:30,pr:12}],
    [4,'Phase containment',Recipe354,.57,{R:50,bodyH:30,claws:[{p0:[-48,10],p1:[-40,10],ox:0,i:0},{p0:[48,10],p1:[40,10],ox:0,i:1}]}],
    [5,'Purging arc chain',Recipe310,.32,{chain:[{x:55,y:0,tb:.23}],bodyH:30,jawS:3,off:['charge','rider','dash']}]]){
      const pos=slot(i,label);g.save();g.translate(pos.x,pos.y);g.imageSmoothingEnabled=false;recipe.drawFrame(g,t,cfg);g.restore();
   }
   return packs;
 });
 assert.equal(cinematics.length,2);await p.locator('#halo-signature-render-test').screenshot({path:resolve(out,'native-signature-gallery.png')});
 await p.evaluate(()=>document.getElementById('halo-signature-render-test').remove());
 console.log('Native independent cinematic renders, unchanged baked clocks, matching hashes and nonempty collision rectangles:',cinematics);
 // Use the real map-object interaction after the renderer fixtures.
 await p.evaluate(()=>{const pl=G.Game.player,npc=window.__haloHudNpc;npc.x=pl.x;npc.y=pl.y;G.MapObj.update(0,pl,G.Game.st.time);G.MapObj.pressE();});
 await p.locator('#scr-pick').waitFor({state:'visible'});const copy=await p.locator('#scr-pick').innerText();assert.match(copy,/UNSC Quartermaster/);assert.match(copy,/Choose one field requisition/);assert.doesNotMatch(copy,/Snorlax|Pokemon|Pokémon/i);assert.match(copy,/Field enhancement|Tactical Intelligence/);assert.match(copy,/Supply credits/);await p.waitForTimeout(450);
 await p.screenshot({path:resolve(out,'hud-quartermaster-choice.png')});
 console.log('Native Quartermaster choice copy and original reward cards visible');
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(missing,[]);
 console.log('PASS native rendering, catalog and all move mechanics, 18 generated sprite families, no missing assets/errors/external requests.');
 await c.close();
}finally{await b.close();}
