/* Native requisition beam regression: actual guest and synthetic-account pulls, deterministic fixture RNG scoped to rarity rolls. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn,execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve,join } from 'node:path';
import { randomBytes,createHash } from 'node:crypto';
import http from 'node:http'; import https from 'node:https'; import net from 'node:net';
import { openStore } from '../server/halo-store.mjs';
import { seal,googleIdentity } from '../server/halo-google.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const temp=mkdtempSync(join(tmpdir(),'halo-coop-browser-')),out=resolve(process.env.SCREENSHOT_DIR||join(temp,'shots'));mkdirSync(out,{recursive:true});
const pause=ms=>new Promise(r=>setTimeout(r,ms)),listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port)));
const reserve=net.createServer(),port=await listen(reserve);await new Promise(r=>reserve.close(r));
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-keyout',join(temp,'key.pem'),'-out',join(temp,'cert.pem')],{stdio:'ignore'});
const proxy=https.createServer({key:readFileSync(join(temp,'key.pem')),cert:readFileSync(join(temp,'cert.pem'))},(req,res)=>{
 const dest=http.request({hostname:'127.0.0.1',port,method:req.method,path:req.url,headers:req.headers},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});
 dest.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});req.pipe(dest);
});
const tunnels=new Set(),relayTunnels=new Map();
proxy.on('upgrade',(req,socket,head)=>{const peer=new URL(req.url,'https://fixture.invalid').searchParams.get('uid');const dst=net.connect(port,'127.0.0.1',()=>{dst.write(req.method+' '+req.url+' HTTP/'+req.httpVersion+'\r\n'+req.rawHeaders.reduce((a,v,i)=>a+(i%2? v+'\r\n':v+': '),'')+'\r\n');if(head.length)dst.write(head);socket.pipe(dst).pipe(socket);});
 if(peer)relayTunnels.set(peer,socket);
 for(const s of [dst,socket]){tunnels.add(s);s.on('close',()=>{tunnels.delete(s);if(relayTunnels.get(peer)===socket)relayTunnels.delete(peer);dst.destroy();socket.destroy()});s.on('error',()=>{dst.destroy();socket.destroy()})}
});
const httpsPort=await listen(proxy),origin='https://127.0.0.1:'+httpsPort,dbPath=join(temp,'test.sqlite');
const idSecret='fixture-id-key-'.repeat(4),sessionSecret='fixture-session-key-'.repeat(4);
const env={...process.env,HOST:'127.0.0.1',PORT:String(port),STATIC_ROOT:process.cwd(),SQLITE_PATH:dbPath,PUBLIC_ORIGIN:origin,GOOGLE_LOGIN:'true',GOOGLE_CLIENT_ID:'fixture-client',GOOGLE_CLIENT_SECRET:'fixture-client-only',GOOGLE_ID_SECRET:idSecret,SESSION_SECRET:sessionSecret,HALO_COOP_ENABLED:'true',HALO_COOP_BUILD:'halo-0.3.8-alpha-coop-1'};
const users=[];const st=openStore(dbPath);
try{for(const sub of ['native-host-fixture','native-guest-fixture','third-fixture']){
 const account=await googleIdentity(sub,idSecret),sid=randomBytes(32).toString('hex'),now=Date.now(),e=now+3600_000;
 st.createSession(createHash('sha256').update(sid).digest('hex'),account,e,now);
 users.push({account,cookie:await seal(sessionSecret,'session',{a:account,sid,e})});
}}finally{st.close()}
const proc=spawn(process.execPath,['server/halo-server.mjs'],{env,stdio:['ignore','pipe','pipe']});proc.stdout.on('data',d=>process.stdout.write(d));proc.stderr.on('data',d=>process.stderr.write(d));
let browser;const seen=[],errors=[],failed=[];
async function pageFor(user,viewport,url=origin){
 const ctx=await browser.newContext({viewport,ignoreHTTPSErrors:true,serviceWorkers:'allow',...(viewport.height<viewport.width&&viewport.width<1000?{isMobile:true,hasTouch:true,deviceScaleFactor:1}:{})});
 if(user)await ctx.addCookies([{name:'__Host-halo_session',value:user.cookie,url:origin,httpOnly:true,secure:true,sameSite:'Lax'}]);
 const p=await ctx.newPage();p.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});p.on('response',async r=>{const u=new URL(r.url());if(u.pathname.startsWith('/api/coop/')){let err;try{err=(await r.json()).error}catch{};console.log('COOP HTTP',u.pathname.replace(/[a-f0-9]{32}/g,'<room>'),r.status(),err||'')}});p.on('request',r=>{const u=new URL(r.url());if(!['blob:','data:'].includes(u.protocol)&&u.origin!==origin)failed.push(u.origin)});p.on('websocket',ws=>seen.push(ws.url().replace(/\?.*/,'')));
 await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest');
 if(await p.locator('#first-begin').isVisible()){await p.click('#first-begin');const i=await p.evaluate(()=>Math.max(0,G.DB.save.firstPartner.ids.findIndex(d=>G.Moves.BY_ID[G.STARTER_BY[d]?.start]?.kind==='projectile')));for(let tap=0;tap<3;tap++)await p.locator('.first-egg').nth(i).click();await p.click('#first-confirm');}
 await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 await p.waitForTimeout(150);return {ctx,p};
}
try{
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:'+port+'/healthz')).ok)break;}catch{}await pause(100);}
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});

 const cases=[['desktop-guest',{width:1280,height:800},null,3],['mobile-account',{width:844,height:390},users[0],4],['compact-guest',{width:568,height:320},null,5]];
 for(const [label,viewport,user,singleTier] of cases.filter(c=>!process.env.CASE||c[0]===process.env.CASE)){
  const {ctx,p}=await pageFor(user,viewport);await p.evaluate(async()=>{
   G.DB.save.tickets={t1:25,t10:2};G.DB.save.pity[1]=0;G.DB.commit(true);if(G.HaloAccount.signedIn)await G.HaloAccount.flush();
   const original=G.Gacha.pull;window.pulls=[];window.rarities=[1,2,3,4,5,1,2,3,4,5];
   const snapshot=s=>JSON.parse(JSON.stringify({owned:s.owned,shiny:s.shiny,tickets:s.tickets,coins:s.coins,pity:s.pity,fresh:s.fresh,target:s.target}));
   window.reqSnapshot=()=>snapshot(G.DB.save);
   G.Gacha.pull=function(save,n,gen,use){
    const before=snapshot(save),random=Math.random,values=[0,.20,.60,.80,.95,.995];let i=0,result;
    // Only synthetic randomness while executing the real native pull. Costs,
    // pools, pity/copies, persistence and renderer are not replaced.
    try{Math.random=()=>new Error().stack.includes('rollRarity') ? values[window.rarities[i++]] : .50;result=original.apply(this,arguments);}finally{Math.random=random;}
    window.pulls.push({n,gen,use,before,result,after:snapshot(save)});return result;
   };
  });
  const sample=async(bucket,count,expected)=>{
   await p.waitForFunction(count=>[...document.querySelectorAll('#pull-results .req-result-art > canvas')].length===count&&[...document.querySelectorAll('#pull-results .req-result-art > canvas')].every(c=>!!c.dataset.fitFoot),count,{timeout:20000});
   const checks=await p.evaluate(()=>{
    const rows=[];for(const card of document.querySelectorAll('#pull-results .pcard:not(.wait)')){
     const stage=card.querySelector('.req-result-art'),sprite=stage.querySelector(':scope > canvas'),box=stage.querySelector('.pbeam'),cv=box?.querySelector('canvas');
     const tier=+card.className.match(/\br([1-5])\b/)[1],s=stage.getBoundingClientRect(),sp=sprite.getBoundingClientRect();
     const rect=cv?.getBoundingClientRect(),bg=box?.getBoundingClientRect(),d=G.VFX_SHEETS['beam'+tier];
     let xmin=sprite.width,xmax=0,ymin=sprite.height,ymax=0;
     const pix=sprite.getContext('2d').getImageData(0,0,sprite.width,sprite.height).data;
     for(let y=0;y<sprite.height;y++)for(let x=0;x<sprite.width;x++)if(pix[(y*sprite.width+x)*4+3]>64){xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y)}
     const center=s.x+s.width/2,ink=sp.x+(xmin+xmax+1)/2*sp.width/sprite.width;
     let painted=false;if(cv){const px=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;painted=px.some((a,i)=>i%4===3&&a>32)}
     rows.push({tier,stage:s.toJSON(),card:card.getBoundingClientRect().toJSON(),ink,center,rendered:xmax>=xmin&&ymax>=ymin,
       beam:cv?{origin:rect.x+d.ox/cv.width*rect.width,foot:rect.y+d.oy/cv.height*rect.height,bottom:rect.y+168/cv.height*rect.height,left:rect.left,right:rect.right,clip:getComputedStyle(box).overflow,box:bg.toJSON(),painted}:null});
    }return rows;
   });
   assert.equal(checks.length,count);assert.deepEqual(checks.map(r=>r.tier),expected);
   for(const r of checks){
    assert.equal(!!r.beam,r.tier>=3);assert.ok(r.rendered);
    assert.ok(Math.abs(r.center-(r.card.x+r.card.width/2))<=1.1,'stage not card-centered');
    assert.ok(Math.abs(r.ink-r.center)<=8,'portrait visible ink is not centered: '+JSON.stringify(r));
    if(r.beam){
     assert.ok(r.beam.painted);
     assert.ok(Math.abs(r.beam.origin-r.center)<=1.1,'beam stale/offset '+JSON.stringify(r));
     assert.ok(r.beam.bottom<=r.stage.bottom+1.1,'beam foot clipped below stage '+JSON.stringify(r));
     assert.equal(r.beam.clip,'hidden');
     assert.ok(r.beam.left>=r.stage.left-1.1&&r.beam.right<=r.stage.right+1.1,"ring clipped horizontally");
    }
   }return checks;
  };
  await p.click('[data-go=gacha]');await p.click('#pull-10');await p.locator('#pull-fx').waitFor({state:'visible'});
  const committedTen=await p.evaluate(()=>window.reqSnapshot());
  await p.locator('#pull-close').waitFor({state:'visible',timeout:60000});
  await p.locator('#pull-results').scrollIntoViewIfNeeded();
  const expected=await p.evaluate(()=>window.pulls[0].result.map(r=>r.rarity));
  assert.deepEqual([...new Set(expected)].sort(),[1,2,3,4,5]);
  assert.equal(await p.evaluate(()=>window.pulls[0].before.tickets.t1-window.pulls[0].after.tickets.t1),10);
  const audits=[];
  for(const [i,view] of [viewport,{width:viewport.width===1280?844:1280,height:viewport.width===1280?390:800},{width:568,height:320},viewport].entries()){
   await p.setViewportSize(view);await p.locator('#pull-results').scrollIntoViewIfNeeded();await p.waitForTimeout(850);
   for(let phase=0;phase<3;phase++){audits.push(await sample(label+i,10,expected));await p.waitForTimeout(310)}
   await p.screenshot({path:join(out,label+'-ten-layout-'+i+'.png')});
  }
  assert.deepEqual(await p.evaluate(()=>window.reqSnapshot()),committedTen);
  await p.click('#pull-close');await p.evaluate(t=>window.rarities=[t],singleTier);
  await p.click('#pull-1');await p.locator('#pull-skip').waitFor({state:'visible'});await p.click('#pull-skip');await p.locator('#pull-close').waitFor({state:'visible'});
  await p.locator('#pull-close').scrollIntoViewIfNeeded();await p.waitForTimeout(900);
  assert.equal(await p.evaluate(()=>window.pulls[1].result[0].rarity),singleTier);
  const committedSingle=await p.evaluate(()=>window.reqSnapshot());
  for(let phase=0;phase<3;phase++){audits.push(await sample(label+'-single',1,[singleTier]));await p.waitForTimeout(300)}
  await p.screenshot({path:join(out,label+'-single.png')});
  await p.click('#pull-close');if(user)await p.evaluate(()=>G.HaloAccount.flush());
  assert.deepEqual(await p.evaluate(()=>window.reqSnapshot()),committedSingle);
  await p.reload();await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest');await p.locator('#scr-menu').waitFor({state:'visible'});
  const loaded=await p.evaluate(()=>JSON.parse(JSON.stringify({owned:G.DB.save.owned,shiny:G.DB.save.shiny,tickets:G.DB.save.tickets,coins:G.DB.save.coins,pity:G.DB.save.pity,fresh:G.DB.save.fresh,target:G.DB.save.target})));
  assert.deepEqual(loaded,committedSingle);assert.equal(await p.locator('#pull-fx').isVisible(),false);
  console.log('PASS actual beam geometry',label,'rarities',expected,'single',singleTier,'frames',audits.length,'stable reflow, animation, foot clipping, committed save reload');
  await ctx.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
}finally{if(browser)await browser.close();for(const s of tunnels)s.destroy();await new Promise(r=>proxy.close(r));proc.kill('SIGTERM');await Promise.race([new Promise(r=>proc.once('exit',r)),pause(3000)]);rmSync(temp,{recursive:true,force:true});}
