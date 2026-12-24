import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const root=process.env.HALO_FIXTURE_ROOT||process.cwd(),origin='https://halo-encounters-fixture.invalid',out=process.env.SCREENSHOT_DIR;
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf'};
if(out)await mkdir(out,{recursive:true});
const modes=[['desktop-classic',1600,1000,false,'en'],['desktop-v2',1280,800,true,'en'],['mobile-classic',390,844,false,'en'],['mobile-v2',390,844,true,'en'],['landscape-v2',844,390,true,'en'],['ru-mobile',390,844,true,'ru'],['de-landscape',844,390,true,'de'],['ja-mobile',390,844,true,'ja'],...['es','pt-BR','fr','it','tr','vi','zh','zh-Hant'].map(l=>['locale-'+l,1280,800,false,l])];
try{for(const [mode,w,h,v2,lang] of modes.filter(m=>!process.env.CASE||m[0]===process.env.CASE)){
 const c=await browser.newContext({viewport:{width:w,height:h},hasTouch:mode.includes('landscape'),serviceWorkers:'block'});
 await c.addInitScript(({lang,v2})=>{if(window===window.top){localStorage.setItem('ps.lang',lang);if(v2)localStorage.setItem('pt.uiV2','1');}},{lang,v2});
 const missing=[],errors=[],external=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin){external.push(u.origin);return r.abort();}
 if(u.pathname==='/api/config'||u.pathname==='/api/save')return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({googleLogin:false,signedIn:false,save:null,rev:0})});
 if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});
 const file=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
 if(/\.(mp3|ogg|wav|mid|midi)$/i.test(file)||file==='js/data/music.js'||file==='js/core/audio.js')return r.fulfill({status:404,body:''});
 try{return r.fulfill({status:200,contentType:mime[extname(file)]||'application/octet-stream',body:await readFile(resolve(root,file))});}catch{missing.push(file);return r.fulfill({status:404,body:''});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);await p.waitForFunction(()=>window.haloReady&&G.Game,{},{timeout:60000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');await p.click('#btn-guest');await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');

 await p.locator('[data-go=play]').first().click();
 if(v2&&await p.locator('.v2-play-dialog').isVisible()){await p.locator('.v2-play-option').first().click();await p.locator('#scr-dex').waitFor({state:'visible'});await p.locator('#dex-pick,.v2-confirm-partner').first().click();}
 await p.click('#regions-play');await p.waitForFunction(()=>G.Game.state==='playing');
 await p.evaluate(()=>{
   window.__guard=setInterval(()=>{const p=G.Game.player;if(p&&!p.dead)p.hp=p.maxHp;},25);
   window.__draw=[];const orig=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...rest){
     const m=this.getTransform(), metrics=this.measureText(text),v=this.canvas.getBoundingClientRect();
     if(v.width>200&&v.height>200&&this.canvas.width&&this.canvas.height){
       const ww=metrics.width, left=this.textAlign==='center'?x-ww/2:this.textAlign==='right'||this.textAlign==='end'?x-ww:x;
       const tx=m.a*left+m.c*y+m.e,ty=m.b*x+m.d*y+m.f;
       window.__draw.push({text:String(text),left:tx*v.width/this.canvas.width+v.left,right:(tx+ww*m.a)*v.width/this.canvas.width+v.left,y:ty*v.height/this.canvas.height+v.top,font:this.font});
       if(window.__draw.length>7000)window.__draw.splice(0,3500);
     }
     return orig.call(this,text,x,y,...rest)
   };
   // Spawn the native rescue through its scheduler hook, relocate only visual fixture to an off-screen position.
   G.Spawner.say('',0,true);
   for(let i=0;i<8&&!G.Events.lostRef;i++)G.Events.debugStart('lost');
   const l=G.Events.lostRef,p=G.Game.player;l.x=p.x+2200;l.y=p.y-1000;l.tx=p.x-2200;l.ty=p.y+500;l.grant=false;
 });
 await p.waitForTimeout(350);
 assert.equal(await p.evaluate(()=>G.Spawner.banner()?.text||''),await p.evaluate(()=>G.L('halo.rescue.incoming',G.L('halo.support.lostName'))));
 const copy=await p.evaluate(()=>['incoming','follow','failed','timeout','saved'].map(k=>G.L('halo.rescue.'+k,G.L('halo.support.lostName'))));
 assert.ok(copy.every(v=>v&&!v.includes('{0}')&&!v.includes('halo.rescue.')));
 if(out)await p.screenshot({path:resolve(out,'encounter-native-'+mode+'.png')});
 await p.evaluate(()=>{
   G.Spawner.say('',0,true);
   G.Spawner.say('TRANSMISSION '+('ALPHA BRAVO CHARLIE DELTA ECHO FOXTROT GOLF HOTEL INDIA JULIET KILO LIMA '),4,true);
   G.Spawner.say('SECOND TRANSMISSION',4,true);
   window.__draw=[];
 });
 await p.waitForTimeout(450);
 const result=await p.evaluate(()=>{
   const rows=window.__draw.filter(r=>/TRANSMISSION|ALPHA|BRAVO|CHARLIE|DELTA|ECHO|FOXTROT|GOLF|HOTEL|INDIA|JULIET|KILO|LIMA/.test(r.text));
   return {rows:rows.slice(-12),banner:G.Spawner.banner(),lost:G.Events.lostAt,pinned:G.HudMap.PIN.has('lost'),map:G.HudMap.targets().filter(t=>t.kind==='lost').map(t=>[t.x,t.y]),viewport:[innerWidth,innerHeight]};
 });
 assert.ok(result.rows.length,JSON.stringify(result));
 assert.ok(result.rows.every(r=>r.left>=-1&&r.right<=w+1&&r.y>=0&&r.y<=h),JSON.stringify(result));
 assert.ok(result.banner.text.startsWith('TRANSMISSION'));assert.equal(result.pinned,true);assert.deepEqual(result.map,[[result.lost.x,result.lost.y]]);
 if(w<500)assert.ok(new Set(result.rows.map(r=>r.y)).size>1);
 if(out)await p.screenshot({path:resolve(out,'encounter-notice-'+mode+'.png')});
 assert.ok(await p.evaluate(()=>window.__draw.some(r=>r.text.includes(G.L('halo.support.lostName').split(' ')[0]))));
 await p.evaluate(()=>G.Spawner.tickBanner(5));assert.equal(await p.evaluate(()=>G.Spawner.banner()?.text),'SECOND TRANSMISSION');
 const followed=await p.evaluate(()=>{
   const l=G.Events.lostRef,p=G.Game.player;l.x=p.x;l.y=p.y;G.Events.update(.001,[p],G.Game.st.time);
   return {state:l.state,goal:[l.tx,l.ty],target:[G.Events.lostAt.x,G.Events.lostAt.y],map:G.HudMap.targets().filter(t=>t.kind==='lost').map(t=>[t.x,t.y]),label:G.HudMap.nameOf('lost'),expected:G.L('events.marker')};
 });
 assert.equal(followed.state,'follow');assert.deepEqual(followed.goal,followed.target);assert.deepEqual(followed.map,[followed.goal]);assert.equal(followed.label,followed.expected);
 if(out)await p.screenshot({path:resolve(out,'encounter-extraction-'+mode+'.png')});
 const expired=await p.evaluate(()=>{const l=G.Events.lostRef;l.t=120.1;G.Events.update(.001,[G.Game.player],G.Game.st.time);return [G.Events.lostAt,G.HudMap.targets().some(t=>t.kind==='lost')];});
 assert.deepEqual(expired,[null,false]);
 // New event identity must not inherit a previous map tracking ticket.
 const retired=await p.evaluate(()=>{for(let i=0;i<8&&!G.Events.lostRef;i++)G.Events.debugStart('lost');const l=G.Events.lostRef;if(!l)return false;G.HudMap.toggle({kind:'lost',ref:l});l.t=121;G.Events.update(.001,[G.Game.player],G.Game.st.time);return !G.HudMap.tracked.some(t=>t.kind==='lost');});
 assert.ok(retired);
 const completed=await p.evaluate(()=>{for(let i=0;i<8&&!G.Events.lostRef;i++)G.Events.debugStart('lost');const l=G.Events.lostRef,pl=G.Game.player;if(!l)return false;l.grant=false;l.x=pl.x;l.y=pl.y;l.tx=pl.x;l.ty=pl.y;G.Events.update(.001,[pl],G.Game.st.time);G.Events.update(.001,[pl],G.Game.st.time);return !G.Events.lostAt&&!G.HudMap.targets().some(t=>t.kind==='lost');});
 assert.ok(completed);
 const persistent=await p.evaluate(()=>{G.Spawner.say('RECONNECTING',999,true);const a=G.Spawner.banner()?.text;G.Spawner.say('',0,true);return[a,G.Spawner.banner()]});assert.deepEqual(persistent,['RECONNECTING',null]);
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);assert.deepEqual(external,[]);
 console.log('PASS',mode,lang,JSON.stringify(result),JSON.stringify(followed));await c.close();
}}finally{await browser.close();}
