import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=process.cwd(),origin='https://halo-terrain-test.invalid',out=resolve(process.env.SCREENSHOT_DIR||'../evidence');
await mkdir(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const type={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2'};
async function setup(candidate, mobile=false){
 const ctx=await b.newContext({viewport:mobile?{width:844,height:390}:{width:1280,height:800},
   isMobile:mobile,hasTouch:mobile,serviceWorkers:'allow'});
 const errors=[],missing=[],external=[];
 await ctx.addInitScript(()=>{try{if(top===window)localStorage.setItem('ps.lang','en');}catch{}});
 await ctx.route('**/*',async route=>{
   const u=new URL(route.request().url()),p=u.pathname;
   if(u.origin!==origin){external.push(u.origin);return route.abort();}
   if(p==='/sw.js')return route.fulfill({status:200,contentType:'text/javascript',body:''});
   if(p==='/api/config'||p==='/api/save')return route.fulfill({status:200,contentType:'application/json',body:'{"googleLogin":false,"signedIn":false,"save":null,"rev":0}'});
   if(p.startsWith('/api/'))return route.fulfill({status:503,body:'{}'});
   const file=p==='/'?'index.html':decodeURIComponent(p).slice(1);
   try{
    let data=await readFile(resolve(root,file));
    if(file==='index.html'){
      let html=data.toString().replace(/<script defer src="js\/entities\/halo-turret-art\.js[^"]*"><\/script>/,'');
      if(candidate)html=html.replace(/(<script defer src="js\/entities\/halo-attack-art\.js[^"]*"><\/script>)/,'$1\n<script defer src="js/entities/halo-turret-art.js?v=turrets-031"></script>');
      data=Buffer.from(html);
    }

    return route.fulfill({status:200,contentType:type[extname(file)]||'application/octet-stream',body:data});
   }catch{if(file.includes('assets/halo/turrets/'))missing.push(file);return route.fulfill({status:404,body:''});}
 });
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);
 await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 await p.click('#btn-guest');await p.click('#first-begin');
 const cards=p.locator('.first-egg');for(let i=0;i<6;i++)await cards.first().click();
 await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});
 if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 else {await p.waitForTimeout(500);if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');}
 await p.click('[data-go=play]');await p.locator('#scr-regions').waitFor({state:'visible'});await p.click('#regions-play');
 await p.waitForFunction(()=>G.Game.state==='playing',{},{timeout:20000});

 const catalog=await p.evaluate(()=>G.Moves.ALL.filter(m=>m.kind==='turret').map(m=>m.id).sort());
 assert.deepEqual(catalog,['substitute','will-o-wisp']);
 return {ctx,p,errors,missing,external};
}

try{
 const {ctx,p,errors,missing,external}=await setup(true);
 const result=await p.evaluate(()=>{
   G.Game.debugSpeed(0);
   const pl=G.Game.player,W=G.World,checks=[];
   const chk=(ok,msg)=>{if(!ok)throw Error(msg);};
   const clear=()=>{G.Projectiles.clear();G.EnemyMgr.clear();G.Combat.clearFields();G.Hazards.clear();};
   const regions=G.Regions.ALL.map(r=>r.id);
   for(const region of regions){
     clear();W.reset(742287,region);W.setBiome(G.Tiles.REGION_BIOMES[region],true);
     // Force deterministic procedural chunks; choose isolated indestructible props.
     for(let y=-700;y<=700;y+=32)for(let x=-700;x<=700;x+=32)W.kindAt(x,y);
     const props=[...W.captureSolo().data.values()].flatMap(c=>c.props);
     const prop=props.find(o=>o.solid&&!o.destructible&&[12,25,35,45].every(r=>!W.collide({x:o.x-r-o.r-8,y:o.y,r})&&!W.collide({x:o.x+r+o.r+8,y:o.y,r})));
     chk(prop,'No test prop '+region);
     // A large crossing sweeps the actual footprint, not its endpoint.
     for(const r of [12,25,45]){
       const start=prop.x-r-prop.r-8, finish=prop.x+r+prop.r+8;
       const e={x:start,y:prop.y,r};
       chk(W.moveCircle(e,finish-start,0),'No body collision '+region+' '+r);
       chk(e.x<=prop.x-prop.r-r+0.02,'Body crossed terrain '+region+' '+r);
       chk(!W.collide({x:e.x,y:e.y,r:r-.05}),'Body remains embedded');
       const t=W.traceSolid(start,prop.y,finish,prop.y,r);
       chk(t&&t.block===prop&&Math.abs(t.x-(prop.x-r-prop.r))<.001,'Swept trace wrong');
     }
     // Unobstructed motion is identical to direct movement and has no changed collision footprint.
     let free=null;
     outer:for(let y=-480;y<=480;y+=32)for(let x=-480;x<=480;x+=32)if(!W.traceSolid(x,y,x+72,y,12)){free={x,y};break outer;}
     chk(free,'No free line');const body={...free,r:12};W.moveCircle(body,72,0);chk(Math.abs(body.x-free.x-72)<1e-6,'Free movement altered');
     // Actual enemy/hostile projectile target on far side; swept collision should prevent damage.
     const def=G.Enemies.pickCrowd(),sx=prop.x-prop.r-48,ex=prop.x+prop.r+48,sy=prop.y;
     pl.x=sx;pl.y=sy;pl.invuln=0;
     const enemy=G.EnemyMgr.add(new G.Enemy(def,ex,sy,{hp:1,spd:1,dmg:1}));
     G.EnemyMgr.rebuildGrid();
     const hp=enemy.hp;
     G.Projectiles.spawn({x:ex,y:sy,px:sx,py:sy,vx:3000,vy:0,life:1, r:4,dmg:1,hits:new Set(),owner:pl,mid:'ember',mtype:'fire',pierce:99});
     G.Combat.resolve(0,pl,0);chk(enemy.hp===hp,'Friendly projectile passed cover '+region);chk(G.Projectiles.all().length===0,'Projectile persisted at cover');
     G.EnemyMgr.clear();pl.x=ex;pl.y=sy;pl.invuln=0;const playerHp=pl.hp;
     G.Projectiles.spawn({x:ex,y:sy,px:sx,py:sy,vx:3000,vy:0,r:4,dmg:1,friendly:false,life:1,mtype:'fire'});
     G.Combat.resolve(0,pl,0);chk(pl.hp===playerHp,'Hostile projectile passed cover '+region);
     G.EnemyMgr.clear();pl.x=sx;pl.y=sy;pl.aim=0;pl.invuln=0;
     const target=G.EnemyMgr.add(new G.Enemy(def,ex,sy,{hp:1,spd:1,dmg:1}));G.EnemyMgr.rebuildGrid();
     const beam=G.Moves.instance(G.Moves.ALL.find(m=>m.kind==='beam').id,1);beam.t=0;beam.radius=300;beam.dmg=1;
     const before=target.hp;G.Combat.castManual(pl,beam);chk(target.hp===before,'Native beam ignored cover '+region);
     G.EnemyMgr.clear();pl.x=ex;pl.y=sy;pl.invuln=0;const hazardHp=pl.hp;
     const hz=G.Hazards.add({kind:'beam',x:sx,y:sy,angle:0,len:300,w:10,delay:.1,dmg:5,type:'fire',color:'#fff'});
     G.Hazards.update(.2);chk(hz.len<ex-sx&&pl.hp===hazardHp,'Hostile beam crossed cover '+region);
     // Actual large/hovering enemy movement integrates knockback via swept native update.
     const actor=G.EnemyMgr.add(new G.Enemy(def,prop.x-prop.r-60,sy,{hp:1,spd:1,dmg:1},true));
     actor.flying=true;actor.r=35;actor.terrainR=35;actor.kx=1500;actor.ky=0;
     pl.x=ex+180;pl.y=sy;actor.update(.1,pl);
     chk(!W.collide({x:actor.x,y:actor.y,r:actor.r-.05})&&actor.x<prop.x,'Native boss/hover body crossed solid '+region+' '+JSON.stringify({x:actor.x,y:actor.y,px:prop.x,py:prop.y,r:actor.r}));
     // Native orbit doesn't emerge on the far side of solid terrain.
     G.Projectiles.clear();pl.x=sx;pl.y=sy;
     const orb=G.Projectiles.spawnOrb({owner:pl,x:sx,y:sy,r:6,oa:0,ospeed:0,orad:ex-sx});
     G.Projectiles.update(.01,pl,[]);chk(orb.x<prop.x,'Orbit visual crossed solid '+region);G.Projectiles.clear();
     // Wall tiles receive radius-aware sweep, including a center that never enters the tile.
     let wall=null;
     outer:for(let y=-600;y<=600;y+=32)for(let x=-600;x<=600;x+=32)if(W.isWall(x+16,y+16)&&!W.isWall(x-16,y+16)){wall={x,y};break outer;}
     if(wall){const t=W.traceSolid(wall.x-40,wall.y+16,wall.x+16,wall.y+16,4);chk(t,'No wall sweep '+region);}
     // A route exists around an isolated prop. Native path and movement must go around,
     // not teleport through its footprint or freeze forever.
     let routed=false;
     const rr=24;
     for(const obstacle of props.filter(o=>o.solid&&!o.destructible)){
       const left=obstacle.x-obstacle.r-rr-12,right=obstacle.x+obstacle.r+rr+12;
       const side=obstacle.y+obstacle.r+rr+12;
       if(W.traceSolid(left,obstacle.y,left,side,rr)||W.traceSolid(left,side,right,side,rr)||W.traceSolid(right,side,right,obstacle.y,rr))continue;
       clear();G.Path.clear();pl.x=right;pl.y=obstacle.y;
       const route=G.EnemyMgr.add(new G.Enemy({...def,behavior:'chase',spd:100},left,obstacle.y,{hp:1,spd:1,dmg:1}));
       route.terrainR=rr;route.hp=route.maxHp=10000;
       for(let step=0;step<240;step++){
          G.Path.update(.04,[pl]);route.update(.04,pl);
          chk(!W.collide({x:route.x,y:route.y,r:rr-.05}),'Path body embedded '+region);
          if(route.x>obstacle.x&&Math.hypot(route.x-pl.x,route.y-pl.y)<35){routed=true;break;}
       }
       break;
     }
     chk(routed,'Native path failed to navigate open detour '+region);
     checks.push({region,prop:prop.type,wall:!!wall,bodyRadii:3,friendlyBlocked:true,hostileBlocked:true,detour:routed});
   }
   return {checks};
 });
 console.log(JSON.stringify(result,null,2));assert.equal(result.checks.length,9);assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);assert.deepEqual(external,[]);
 await p.screenshot({path:resolve(out,'terrain-native-browser.png')});await ctx.close();
}finally{await b.close();}
