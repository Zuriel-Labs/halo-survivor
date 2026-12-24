import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=process.cwd(),origin='https://halo-status-test.invalid',out=resolve(process.env.SCREENSHOT_DIR||'../evidence');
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
   }catch{if(file.includes('assets/halo/status/'))missing.push(file);return route.fulfill({status:404,body:''});}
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
  const receipts=[];
  for(const mobile of [false,true]){
    const {p,ctx,errors,missing,external}=await setup(true,mobile);
    await p.evaluate(()=>{G.Game.debugSpeed(0);G.EnemyMgr.clear();G.Projectiles.clear();});
    const activated=await p.evaluate(()=>{
      const pl=G.Game.player,world=G.World;
      world.reset(173,'kanto');world.setBiome(G.Tiles.REGION_BIOMES.kanto,true);
      let altar=null;
      outer:for(let y=-3000;y<3000;y+=128)for(let x=-3000;x<3000;x+=128){
        const o=world.specialsNear(x,y,100).find(o=>o.type==='altar'&&o.kind===1);
        if(o){altar=o;break outer;}
      }
      if(!altar)throw Error('No actual speed activation source found');
      pl.x=altar.x-altar.r-pl.r-5;pl.y=altar.y;altar.used=false;G.Camera.x=pl.x;G.Camera.y=pl.y;
      const say=G.Spawner.say,notices=[];G.Spawner.say=(...args)=>notices.push(args);
      try{G.Interact.update(0,pl);}finally{G.Spawner.say=say;}
      return {activated:altar.used,power:pl.power.def.id,t:pl.power.t,notices,stat:pl.spd};
    });
    assert.equal(activated.activated,true);assert.equal(activated.power,'spd');assert.equal(activated.t,25);assert.deepEqual(activated.notices,[]);
    await p.waitForFunction(()=>G.HUD.layout().effects.some(e=>e.id==='speed'));
    await p.waitForTimeout(300);
    await p.screenshot({path:resolve(out,(mobile?'mobile':'desktop')+'-speed.png')});
    await p.evaluate(()=>{
       const pl=G.Game.player;
       pl.addBuff('atk',.15,11,5);pl.addBuff('atk',.15,11,5);
       pl.addBuff('spd',.15,15,5);pl.addBuff('def',.12,18,5);pl.addBuff('regen',.1,21,5);
       pl.applySlow(7);
    });
    await p.waitForFunction(()=>G.HUD.layout().effects.length===6);
    const all=await p.evaluate(()=>{
      const E=G.HUD.layout().effects;
      return {effects:E.map(e=>({source:e.source,id:e.id,stacks:e.stacks,rect:e.rect,t:e.t})),
        accessible:document.querySelector('#halo-active-effects').innerText||document.querySelector('#halo-active-effects').textContent,
        viewport:[innerWidth,innerHeight]};
    });
    assert.equal(all.effects.length,6);
    assert.equal(all.effects.find(e=>e.source==='atk').stacks,2);
    for(const {rect:r} of all.effects)assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=all.viewport[0]&&r.y+r.h<=all.viewport[1]);
    for(let i=0;i<all.effects.length;i++)for(let j=i+1;j<all.effects.length;j++){
      const a=all.effects[i].rect,b=all.effects[j].rect;
      assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'Effect chips overlap');
    }
    assert.ok(all.accessible.includes('Movement speed boost')&&all.accessible.includes('Movement slowed')&&all.accessible.includes('Stacks: 2'));
    await p.screenshot({path:resolve(out,(mobile?'mobile':'desktop')+'-all-active.png')});
    await p.evaluate(()=>{
      const pl=G.Game.player,def=G.Enemies.pickCrowd();
      G.EnemyMgr.add(new G.Enemy(def,pl.x+100,pl.y+70,{hp:1,spd:1,dmg:1},true));
    });
    await p.waitForFunction(()=>G.HUD.layout().boss?.bar);
    const fit=await p.evaluate(()=>{
      const l=G.HUD.layout(),b=l.boss;
      return l.effects.every(({rect:r})=>r.x+r.w<=b.x||r.x>=b.right||r.y+r.h<=b.y||r.y>=b.bottom);
    });
    assert.equal(fit,true,'Boss HUD overlaps active effects');
    // Combined candidate: a real announcement must not overlap status chips, radar or boss HUD.
    await p.evaluate(()=>{G.Spawner.say('',0,true);G.Spawner.say('Tactical report: objective active. Confirm the rescue route before the timer runs out.',4,true);});
    await p.waitForFunction(()=>G.HUD.layout().notices?.length===1);
    const noticeFit=await p.evaluate(()=>{
      const l=G.HUD.layout(),n=l.notices[0],b=l.boss,m=G.HudMap.rect;
      const clear=r=>!r||n.x+n.w<=r.x||n.x>=r.x+r.w||n.y+n.h<=r.y||n.y>=r.y+r.h;
      return {n,effects:l.effects.every(({rect})=>clear(rect)),boss:clear({x:b.x,y:b.y,w:b.right-b.x,h:b.bottom-b.y}),radar:clear(m&&{x:m.x,y:m.y,w:m.size,h:m.size}),bounded:n.x>=0&&n.x+n.w<=innerWidth&&n.y>=0&&n.y+n.h<=innerHeight};
    });
    assert.ok(noticeFit.effects&&noticeFit.boss&&noticeFit.radar&&noticeFit.bounded,JSON.stringify(noticeFit));
    await p.screenshot({path:resolve(out,(mobile?'mobile':'desktop')+'-boss-status-notice.png')});
    await p.evaluate(()=>G.Spawner.say('',0,true));
    await p.screenshot({path:resolve(out,(mobile?'mobile':'desktop')+'-boss-active.png')});
    await p.evaluate(()=>G.EnemyMgr.clear());
    // Other native timed altar powers have distinct status symbols, no mechanics altered.
    const alt=await p.evaluate(()=>{
      const pl=G.Game.player;const ids=[];
      for(const power of G.Interact.POWERS){pl.addPower(power,25);ids.push(pl.power.def.id);}
      return ids;
    });
    assert.deepEqual(alt,['dmg','spd','mag','cd']);
    await p.waitForFunction(()=>G.HUD.layout().effects.some(e=>e.source==='power'&&e.id==='cooldown'));
    await p.evaluate(()=>G.Game.debugSpeed(1));
    await p.waitForFunction(()=>G.Game.player.power.t<24,{},{timeout:12000});
    await p.evaluate(()=>{G.Game.debugSpeed(0);G.Game.player.power.t=.01;G.Game.player.slowT=.01;for(const e of Object.values(G.Game.player.buffs))e.t=.01;G.Game.debugSpeed(1);});
    await p.waitForFunction(()=>G.HUD.layout().effects.length===0&&document.querySelector('#halo-active-effects').hidden,{},{timeout:12000});
    assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);assert.deepEqual(external,[]);
    receipts.push({mobile,activated,all,expired:true,errors:0});await ctx.close();
  }
  console.log(JSON.stringify({result:'PASS',receipts},null,2));
}finally{await b.close();}
