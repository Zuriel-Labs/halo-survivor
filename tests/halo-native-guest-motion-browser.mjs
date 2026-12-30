/* Native guest motion and bounded state-pressure qualification using two real isolated authenticated contexts,
 * actual Node HTTP/WS server with a test-only localhost TLS reverse proxy,
 * normal user entry points, no simulated client game state or production accounts. */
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
const release=readFileSync(resolve('js/data/halo-release.js'),'utf8').match(/G\.PUBLIC_VERSION='([^']+)'/)[1];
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
try{for(const sub of ['native-host-fixture','native-guest-fixture','third-fixture','native-host-fixture','native-guest-fixture']){
 const account=await googleIdentity(sub,idSecret),sid=randomBytes(32).toString('hex'),now=Date.now(),e=now+3600_000;
 st.createSession(createHash('sha256').update(sid).digest('hex'),account,e,now);
 users.push({account,cookie:await seal(sessionSecret,'session',{a:account,sid,e})});
}}finally{st.close()}
const proc=spawn(process.execPath,['server/halo-server.mjs'],{env,stdio:['ignore','pipe','pipe']});proc.stdout.on('data',d=>process.stdout.write(d));proc.stderr.on('data',d=>process.stderr.write(d));
let browser;const seen=[],errors=[],failed=[];
async function pageFor(user,viewport,url=origin){
 const ctx=await browser.newContext({viewport,ignoreHTTPSErrors:true,serviceWorkers:'allow',...(viewport.height<viewport.width&&viewport.width<1000?{isMobile:true,hasTouch:true,deviceScaleFactor:1}:{})});
 await ctx.addCookies([{name:'__Host-halo_session',value:user.cookie,url:origin,httpOnly:true,secure:true,sameSite:'Lax'}]);
 const p=await ctx.newPage();p.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});p.on('response',async r=>{const u=new URL(r.url());if(u.pathname.startsWith('/api/coop/')){let err;try{err=(await r.json()).error}catch{};console.log('COOP HTTP',u.pathname.replace(/[a-f0-9]{32}/g,'<room>'),r.status(),err||'')}});p.on('request',r=>{const u=new URL(r.url());if(!['blob:','data:'].includes(u.protocol)&&u.origin!==origin)failed.push(u.origin)});p.on('websocket',ws=>seen.push(ws.url().replace(/\?.*/,'')));
 await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.haloReady&&G.HaloAccount.signedIn,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 if(await p.locator('#first-begin').isVisible()){await p.click('#first-begin');const i=await p.evaluate(()=>Math.max(0,G.DB.save.firstPartner.ids.findIndex(d=>G.Moves.BY_ID[G.STARTER_BY[d]?.start]?.kind==='projectile')));for(let tap=0;tap<3;tap++)await p.locator('.first-egg').nth(i).click();await p.click('#first-confirm');}
 await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 assert.equal(await p.locator('[data-go=matchmaking],#pt-duel-entry').count(),0);
 assert.ok(await p.evaluate(()=>G.HaloAccount.signedIn));await p.evaluate(()=>G.HaloAccount.flush());
 console.log('native account/coop config',await p.evaluate(async()=>{const r=await fetch('/api/coop/config');const j=await r.json();return {status:r.status,error:j.error,enabled:j.beta?.enabled,allowed:j.beta?.allowed,build:j.build,local:G.HaloAccount.signedIn,gate:G.CoopUIEntry.gate,client:G.CoopUIProvider.clientBuild()} }));
 if(user===users[0]){
   const legacy=await p.evaluate(async()=>{const s=G.DB.save;s.speciesUpg={[s.partner]:{hp:3}};delete s.armorUpg;s.coins=1000;s.lab={hp:2};G.DB.commit(true);await G.HaloAccount.flush();return JSON.stringify(s.speciesUpg);});
   await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.haloReady&&G.HaloAccount.signedIn,{},{timeout:60000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
   assert.equal(await p.evaluate(()=>G.DB.save.armorUpg.hp),3);
   await p.locator('[data-go=species-upgrades]').click();await p.locator('#spu-grid [data-buy=hp]').click();await p.waitForFunction(()=>G.DB.save.armorUpg.hp===4);
   await p.evaluate(()=>G.HaloAccount.flush());const saved=await getOwn(p);assert.equal(saved.save.armorUpg.hp,4);assert.equal(saved.save.coins,1000-await p.evaluate(()=>G.SpeciesUpgrades.cost("hp",3)));assert.equal(JSON.stringify(saved.save.speciesUpg),legacy);
   await p.locator('#spu-back').click();await p.locator('#scr-menu').waitFor({state:'visible'});
 }
 await p.locator('#pt-coop-entry').waitFor({state:'visible',timeout:30000});
 await p.click('#pt-coop-entry');await p.locator('.pt-coop [data-focus=create]').waitFor({state:'visible'});
 return {ctx,p};
}
const getOwn=async p=>p.evaluate(async()=>{const r=await fetch('/api/save');const b=await r.json();return {scope:b.scope,rev:b.rev,save:b.save};});
const waitRoom=async p=>{try{await p.waitForFunction(()=>G.Net.open_&&G.Signal.online&&G.CoopUIEntry.session?.snapshot().room,{},{timeout:25000})}catch(e){console.log('room diagnostic',await p.evaluate(()=>({open:G.Net.open_,online:G.Signal.online,room:!!G.CoopUIEntry.session?.snapshot().room,err:G.CoopUIEntry.session?.errors(),config:G.COOP_CONFIG?.relaySocket,body:document.querySelector('.pt-coop')?.innerText.slice(0,800)})));throw e}};
try{
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:'+port+'/healthz')).ok)break;}catch{}await pause(100);}
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 // Fresh signed-out context: no Google account or real user information involved.
 const signedOut=await browser.newContext({viewport:{width:1280,height:800},ignoreHTTPSErrors:true});
 const o=await signedOut.newPage(); await o.goto(origin,{waitUntil:'domcontentloaded'});
 await o.waitForFunction(()=>window.haloReady,{},{timeout:60000});
 await o.evaluate(()=>G.CoopUIEntry.refresh(true));
 const signedOutDiag=await o.evaluate(()=>G.CoopUIDiag.collect());
 assert.match(signedOutDiag,/signedIn=false/);assert.match(signedOutDiag,/role=none/);assert.match(signedOutDiag,/http.config=401\/signed-out\//);
 assert.ok(signedOutDiag.includes('release='+release+'\n'));assert.match(signedOutDiag,/protocolBuild=halo-0\.3\.8-alpha-coop-1/);
 await signedOut.close();
 const host=await pageFor(users[0],{width:1280,height:800}),h=host.p;
 await host.ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin});
 const preRoom=await h.evaluate(()=>G.CoopUIDiag.collect());
 assert.match(preRoom,/signedIn=true/);assert.match(preRoom,/role=none/);assert.match(preRoom,/gate=allowed\/match/);
 assert.match(preRoom,/http.config=200\/ok\//);
 // Closed-vocabulary and no-room-ID privacy check even with hostile fixture strings.
 const malicious=await h.evaluate(()=>G.CoopUIDiag.coopDiagText({release:'https://private.example',room:'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',http:{config:{status:'private-token',code:'https://private.example',at:'secret'}},actions:{create:{outcome:'private',code:'secret-token',at:'private-name'}},start:{step:'private-name',code:'private@example.com',status:'secret'}},[{uid:'private-name',mode:'private-token'}],'secret-token',Date.now()));
 assert.doesNotMatch(malicious,/private|secret|aaaaaaaa|https:/);
 // Actual invalid join to same-origin synthetic server only, then native lobby clipboard button.
 const denied=await h.evaluate(()=>G.CoopUIEntry.session.joinRoom('FFFFFFFFFFFF'));assert.equal(denied.ok,false);
 const failure=await h.evaluate(()=>G.CoopUIDiag.collect());
 assert.match(failure,/http.join=(404|403)\/(no-room|not-found|invitation-required)\//);assert.match(failure,/action.join=rejected\//);
 assert.doesNotMatch(failure,/FFFFFFFFFFFF|room=[a-f0-9]{32}|https?:/);
 await h.locator('[data-focus="v1:copyDiagnostics:"]').click();
 const copied=await h.evaluate(()=>navigator.clipboard.readText());
 assert.ok(copied.includes('release='+release+'\n'));assert.match(copied,/http.join=(404|403)\//);
 console.log('PASS clipboard signed-out vs signed-in pre-room, controlled HTTP refusal, no invitation/identifiers or raw strings');
 await h.evaluate(async()=>{G.DB.save.eggs={slots:[{tier:'common',kills:0},null,null],waiting:[],ready:[],hatched:[]};G.Eggs.ensure(G.DB.save);G.DB.commit(true);await G.HaloAccount.flush()});const initialH=await getOwn(h);assert.ok(initialH.save);
 await h.click('.pt-coop [data-focus=create]');await waitRoom(h);
 const code=await h.locator('[data-focus=room-code]').inputValue();assert.match(code,/^[A-F0-9]{12}$/);
 const hostDiag=await h.evaluate(()=>G.CoopUIDiag.collect());
 assert.match(hostDiag,/role=host/);assert.match(hostDiag,/http.create=201\/ok\//);assert.match(hostDiag,/action.create=ok\//);
 assert.ok(!hostDiag.includes(code));assert.doesNotMatch(hostDiag,/room=[a-f0-9]{32}/);
 await h.locator('.pt-coop [data-focus=copy]').click();assert.equal(await h.evaluate(()=>navigator.clipboard.readText()),code);
 await h.locator('.pt-coop [data-focus=share]').click();
 const invite=await h.evaluate(()=>navigator.clipboard.readText());assert.equal(new URL(invite).origin,origin);assert.equal(new URL(invite).searchParams.get('coop'),code);
 // A second browser with a separately issued session for the host's Google
 // identity must get a useful explanation before it can open a second socket.
 async function duplicateAccount(user){
   const d=await pageFor(user,{width:844,height:390},invite),p=d.p;
   assert.ok(await p.getByText('Each co-op player needs a different Google account.').isVisible());
   assert.equal(await p.locator('.pt-coop [data-focus=code]').inputValue(),code);
   await p.click('.pt-coop [data-focus=join]');
   await p.getByText('This Google account is already in this room.',{exact:false}).waitFor({state:'visible'});
   const report=await p.evaluate(()=>G.CoopUIDiag.collect());
   assert.match(report,/role=none/);assert.match(report,/http.join=409\/distinct-account-required\//);assert.match(report,/action.join=rejected\/distinct-account-required\//);
   assert.equal(await p.evaluate(()=>!!G.CoopUIEntry.session.snapshot().room||G.Net.open_),false);
   await d.ctx.close();
 }
 await duplicateAccount(users[3]);
 assert.equal(await h.evaluate(()=>G.CoopUIEntry.session.lobby().players.length),1);assert.ok(await h.evaluate(()=>G.Signal.online));
 // Normal host page refresh: no storage clearing and no second account seat.
 const hostRoomBefore=await h.evaluate(()=>G.CoopUIEntry.session.snapshot().room.id);
 await h.reload({waitUntil:'domcontentloaded'});await h.waitForFunction(()=>window.haloReady&&G.HaloAccount.signedIn,{},{timeout:60000});
 if(await h.locator('#tap-start').isVisible())await h.click('#tap-start');
 await h.locator('#scr-menu').waitFor({state:'visible'});if(await h.locator('#cl-close').isVisible())await h.click('#cl-close');
 await h.locator('#pt-coop-entry').waitFor({state:'visible',timeout:30000});await h.click('#pt-coop-entry');
 await h.locator('.pt-coop [data-focus=create]').waitFor({state:'visible'});await h.click('.pt-coop [data-focus=create]');
 await waitRoom(h);assert.equal(await h.evaluate(()=>G.CoopUIEntry.session.snapshot().room.id),hostRoomBefore);assert.equal(await h.evaluate(()=>G.CoopUIEntry.session.lobby().players.length),1);
 console.log('PASS actual host browser refresh/create recovery retains one seat and original room');
 const guest=await pageFor(users[1],{width:844,height:390},invite),g=guest.p;await g.evaluate(async()=>{G.DB.save.eggs={slots:[{tier:'common',kills:0},null,null],waiting:[],ready:[],hatched:[]};G.Eggs.ensure(G.DB.save);G.DB.commit(true);await G.HaloAccount.flush()});const initialG=await getOwn(g);
 assert.notEqual(initialH.scope,initialG.scope);assert.ok(initialG.save);
 assert.equal(await g.locator('.pt-coop [data-focus=code]').inputValue(),code);
 await g.click('.pt-coop [data-focus=join]');await waitRoom(g);
 await Promise.all([h,g].map(p=>p.waitForFunction(()=>{const net=G.Net.peers();return net.length===1&&G.Net.info(net[0])?.mode==='direct'&&!!G.Net.generation(net[0]);},{},{timeout:30000})));
 assert.equal(await h.evaluate(()=>G.Net.isHost),true);assert.equal(await g.evaluate(()=>G.Net.isHost),false);
 await duplicateAccount(users[4]);
 assert.equal(await h.evaluate(()=>G.CoopUIEntry.session.lobby().players.length),2);assert.equal(await g.evaluate(()=>G.Net.peers().length),1);
 assert.ok(await h.evaluate(()=>G.Signal.online));assert.ok(await g.evaluate(()=>G.Signal.online));
 console.log('PASS second isolated session for host and connected guest both refused with localized distinct-account guidance; original sockets intact');

 const joinDiag=await g.evaluate(()=>G.CoopUIDiag.collect());assert.match(joinDiag,/role=guest/);assert.match(joinDiag,/signedIn=true/);assert.match(joinDiag,/http.join=200\/ok\//);assert.match(joinDiag,/action.join=ok\//);assert.ok(!joinDiag.includes(code));
 assert.equal(await g.locator('[data-focus^="v1:startRun:"]').count(),0);
 const room=await h.evaluate(()=>G.CoopUIEntry.session.snapshot().room.id);
 console.log('PASS actual native copy/share invitation, prefilled code, create/join/authenticated socket/peer hello',room.slice(0,4)+'…');
 // Native ready buttons are enabled only on authoritative lobby snapshots.
 for(const p of [h,g]){
   for(let i=0;i<4;i++){const ownReady=await p.evaluate(()=>G.CoopUIEntry.session.lobby().players.find(x=>x.id===G.Net.uid)?.ready===true);if(ownReady)break;await p.locator('[data-focus^="v1:setReady:"]').click();await p.waitForTimeout(1000);}
   await p.waitForFunction(()=>G.CoopUIEntry.session.lobby().players.find(x=>x.id===G.Net.uid)?.ready===true,{},{timeout:10000});}
 await h.waitForFunction(()=>G.CoopUIEntry.session.lobby().canStart===true,{},{timeout:15000});
 await h.screenshot({path:join(out,'coop-host-lobby.png')});await g.screenshot({path:join(out,'coop-mobile-lobby.png')});
 await h.locator('[data-focus^="v1:startRun:"]').click();
 await Promise.all([h,g].map(p=>p.waitForFunction(()=>G.Game.state==='playing'&&G.Coop.active&&!!G.Coop.boardRunId,{},{timeout:30000})));
 const runDiag=await h.evaluate(()=>G.CoopUIDiag.collect());
 assert.match(runDiag,/http.ready=200\/ok\//);assert.match(runDiag,/http.start-prepare=200\/ok\//);assert.match(runDiag,/http.start-commit=200\/ok\//);assert.match(runDiag,/action.start=ok\//);
 console.log('PASS successful create/join/ready/prepare/commit diagnostic stages, no room code or IDs');
 const first=await Promise.all([h,g].map(p=>p.evaluate(()=>({id:G.Coop.boardRunId,time:G.Game.st.time,x:G.Game.player.x,y:G.Game.player.y,net:G.Net.info(G.Net.peers()[0]),uid:G.Net.uid}))));
 assert.equal(first[0].id,first[1].id);assert.notEqual(first[0].uid,first[1].uid);
 assert.equal(await h.evaluate(()=>G.Game.player.mods.species.hp),32);assert.equal(await h.evaluate(()=>G.Game.player.mods.lab.hp),16);assert.equal(await g.evaluate(()=>G.Game.player.mods.species.hp),0);assert.equal(await g.evaluate(()=>G.Game.player.mods.lab.hp),0);

 // Observe actual drawn frames and actual applied host-state messages; no game-state injection.
 const beginProfile=async(p,remote)=>p.evaluate(({remote})=>{
  const draw=G.World.drawGround, samples=[];let prev=null,seq=null,seqAt=null;const gaps=[];
  G.World.drawGround=function(...args){
   const now=performance.now(),pl=G.Game.player,m=remote?G.Coop.puppets()[0]:pl,pose=m&&(G.Coop.renderPose(m)||m),d=G.Coop.diag(),cur=d.lastAppliedState?.sq;
   if(Number.isFinite(cur)&&cur!==seq){if(seqAt!==null)gaps.push(now-seqAt);seq=cur;seqAt=now;}
   if(pose){const point={x:pose.x,y:pose.y};if(prev)samples.push({dt:now-prev.at,dx:Math.hypot(point.x-prev.x,point.y-prev.y),local:Math.hypot(pl.x-prev.lx,pl.y-prev.ly)});prev={...point,lx:pl.x,ly:pl.y,at:now};}
   return draw.apply(this,args);
  };
  window.__motionProfile={samples,gaps,startStats:{sent:G.Net.stats.sent,bytes:G.Net.stats.bytesSent,skipped:G.Net.stats.skipped},end(){G.World.drawGround=draw;}};
 },{remote});
 const finishProfile=async p=>p.evaluate(()=>{
  const z=window.__motionProfile;z.end();const values=z.samples,quant=(a,p)=>{let x=a.slice().sort((a,b)=>a-b);return x[Math.floor((x.length-1)*p)]??null};
  const d=G.Coop.diag(),n=G.Net.info(G.Net.peers()[0]);
  return {sent:G.Net.stats.sent-z.startStats.sent,bytesSent:G.Net.stats.bytesSent-z.startStats.bytes,skipped:G.Net.stats.skipped-z.startStats.skipped,frames:values.length,drawP50:quant(values.map(x=>x.dt),.5),drawP95:quant(values.map(x=>x.dt),.95),drawP99:quant(values.map(x=>x.dt),.99),deltaP10:quant(values.map(x=>x.dx),.1),deltaP50:quant(values.map(x=>x.dx),.5),deltaP90:quant(values.map(x=>x.dx),.9),moveDistance:values.reduce((a,x)=>a+x.dx,0),nearStationaryPct:100*values.filter(x=>x.dx<.1).length/values.length,localDistance:values.reduce((a,x)=>a+x.local,0),stateSamples:z.gaps.length,stateGapP50:quant(z.gaps,.5),stateGapP95:quant(z.gaps,.95),mode:n?.mode,transport:n?.transport,rtt:n?.rtt,buf:n?.buf,stateBuf:n?.stateBuf,protocolErrors:d.protocolErrors,resyncs:d.resyncs,appliedStateAgeMS:d.appliedStateAgeMS,settings:{battery:G.Settings.get('battery'),fpsLimit:G.Settings.get('fpsLimit'),quality:G.Settings.get('quality')},time:G.Game.st.time};
 });
 const runMeasure=async(label,key='d')=>{
  await h.keyboard.down(key);await pause(350);
  await Promise.all([beginProfile(h,false),beginProfile(g,true)]);
  await pause(3600);
  const result=await Promise.all([finishProfile(h),finishProfile(g)]);
  await h.keyboard.up(key);
  console.log('MOTION_PROFILE',label,JSON.stringify(result));
  const [hostStats,guestStats]=result;
  assert.equal(guestStats.transport,'websocket');
  assert.ok(guestStats.stateSamples>=18&&guestStats.stateGapP50<220,'native state cadence too slow');
  assert.ok(hostStats.moveDistance>100&&guestStats.moveDistance>100,'actual movement must be observed');
  assert.ok(guestStats.deltaP90/Math.max(.05,guestStats.deltaP10)<3,'guest rendered motion too uneven');
  assert.equal(hostStats.protocolErrors,0);assert.equal(guestStats.protocolErrors,0);
  assert.equal(hostStats.resyncs,0);assert.equal(guestStats.resyncs,0);
  assert.ok(hostStats.bytesSent<128*1024&&guestStats.bytesSent<128*1024,'unexpected traffic growth in the measured basic run');

 };
 await runMeasure('native-local-baseline');
 // Actual same-origin virtual transport, controlled delay only on synthetic
 // host state and both ping/pong packets. Ordered facts are unchanged.
 for(const p of [h,g])await p.evaluate(()=>{
  const relay=G.Signal.relay;window.__profileOriginalRelay=relay;window.__profilePingDelay=95;window.__profileHighState=false;let count=0;
  G.Signal.relay=function(to,channel,data){
   let m;try{m=JSON.parse(data)}catch{return relay.apply(this,arguments);}
   if(channel==='state'&&m.k==='f')window.__lastProfileState=m;
   if((channel==='state'&&m.k==='f')||(channel==='ctl'&&['~p','~q'].includes(m.k))){
    const delay=channel==='state'? (window.__profileHighState?210:[45,95,165,80,110][count++%5]):window.__profilePingDelay;
    setTimeout(()=>relay.call(G.Signal,to,channel,data),delay);return true;
   }
   return relay.apply(this,arguments);
  };
 });
 await pause(2000);await runMeasure('native-synthetic-190ms-rtt-state-jitter','a');
 // Higher synthetic latency must retreat to the prior four-Hz cadence;
 // actual ping/pong observations drive the production rate decision.
 for(const p of [h,g])await p.evaluate(()=>{window.__profilePingDelay=330;window.__profileHighState=true;});
 await Promise.all([h,g].map(p=>p.waitForFunction(()=>G.Net.info(G.Net.peers()[0])?.rtt>500,{},{timeout:18000})));
 await beginProfile(g,true);await pause(1900);const high=await finishProfile(g);
 assert.ok(high.rtt>500&&high.stateSamples>=3&&high.stateGapP50>=180,'high latency must retain slow state cadence');
 assert.equal(high.protocolErrors,0);
 console.log('PASS native high RTT falls back to slow state cadence',JSON.stringify(high));
 // Stop fixture delay and verify local-only diagnostics contain no identifiers.
 for(const p of [h,g])await p.evaluate(()=>{G.Signal.relay=window.__profileOriginalRelay;});
 await pause(250);
 const diagnostics=await g.evaluate(()=>({text:G.CoopUIDiag.collect(),uid:G.Net.uid,peer:G.Net.peers()[0]}));
 assert.match(diagnostics.text,/transport:websocket/);
 assert.match(diagnostics.text,/draw=fps:\d+/);
 assert.match(diagnostics.text,/stateCadence=samples:\d+,p50MS:\d+,p95MS:\d+/);
 assert.ok(!diagnostics.text.includes(diagnostics.uid)&&!diagnostics.text.includes(diagnostics.peer));
 const before=await g.evaluate(()=>G.Coop.diag().lastAppliedState?.sq);
 // Exact genuine state frame replay only on disposable fixture. A burst of
 // duplicate frames cannot overwrite newer accepted state; pressure reserve
 // must reject excess and the normal reliable channel must remain connected.
 const pressure=await h.evaluate(()=>{
  const peer=G.Net.peers()[0],frame=window.__lastProfileState;
  if(!frame||frame.k!=='f')throw Error('No actual host state frame observed');
  const skipped=G.Net.stats.skipped;let sent=0;
  for(let i=0;i<100;i++)if(G.Net.send(peer,frame,true))sent++;
  const ping=G.Signal.relay(peer,'ctl',JSON.stringify({k:'~p',a:Date.now()}));
  return {sent,skipped:G.Net.stats.skipped-skipped,ping};
 });
 assert.ok(pressure.sent<=40&&pressure.skipped>=60&&pressure.ping,'bounded state pressure must reserve reliable control');
 await g.waitForFunction(old=>G.Coop.active&&G.Coop.diag().lastAppliedState?.sq>old&&G.Net.info(G.Net.peers()[0])?.mode==='direct',before,{timeout:10000});
 assert.equal(await g.evaluate(()=>G.Coop.diag().protocolErrors),0);
 assert.equal(await h.evaluate(()=>G.Coop.active),true);
 console.log('PASS native state pressure bounded and connection resumed actual state',JSON.stringify(pressure));
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
 console.log('PROFILE_COMPLETE');
 await host.ctx.close();await guest.ctx.close();
}finally{if(browser)await browser.close();for(const s of tunnels)s.destroy();await new Promise(r=>proxy.close(r));proc.kill('SIGTERM');await Promise.race([new Promise(r=>proc.once('exit',r)),pause(3000)]);rmSync(temp,{recursive:true,force:true});}
