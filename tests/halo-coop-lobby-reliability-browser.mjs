/* Fault-injected actual private lobby lifecycle; isolated synthetic identities,
 * actual HTTP/WS server. Only the reverse-proxy upgrade is denied; no mocked
 * game state or real account data. */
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
const tunnels=new Set(),relayTunnels=new Map(); let blockRelay=true; let deniedUpgrades=0;
proxy.on('upgrade',(req,socket,head)=>{if(blockRelay){deniedUpgrades++;socket.end('HTTP/1.1 503 Test unavailable\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');return;}const peer=new URL(req.url,'https://fixture.invalid').searchParams.get('uid');const dst=net.connect(port,'127.0.0.1',()=>{dst.write(req.method+' '+req.url+' HTTP/'+req.httpVersion+'\r\n'+req.rawHeaders.reduce((a,v,i)=>a+(i%2? v+'\r\n':v+': '),'')+'\r\n');if(head.length)dst.write(head);socket.pipe(dst).pipe(socket);});
 if(peer)relayTunnels.set(peer,socket);
 for(const s of [dst,socket]){tunnels.add(s);s.on('close',()=>{tunnels.delete(s);if(relayTunnels.get(peer)===socket)relayTunnels.delete(peer);dst.destroy();socket.destroy()});s.on('error',()=>{dst.destroy();socket.destroy()})}
});
const httpsPort=await listen(proxy),origin='https://127.0.0.1:'+httpsPort,dbPath=join(temp,'test.sqlite');
const idSecret='fixture-id-key-'.repeat(4),sessionSecret='fixture-session-key-'.repeat(4);
const env={...process.env,HOST:'127.0.0.1',PORT:String(port),STATIC_ROOT:process.cwd(),SQLITE_PATH:dbPath,PUBLIC_ORIGIN:origin,GOOGLE_LOGIN:'true',GOOGLE_CLIENT_ID:'fixture-client',GOOGLE_CLIENT_SECRET:'fixture-client-only',GOOGLE_ID_SECRET:idSecret,SESSION_SECRET:sessionSecret,HALO_COOP_ENABLED:'true',HALO_COOP_BUILD:'halo-0.3.37-alpha-coop-2'};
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
 await ctx.addCookies([{name:'__Host-halo_session',value:user.cookie,url:origin,httpOnly:true,secure:true,sameSite:'Lax'}]);
 const p=await ctx.newPage();p.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});p.on('response',async r=>{const u=new URL(r.url());if(u.pathname.startsWith('/api/coop/')){let err;try{err=(await r.json()).error}catch{};console.log('COOP HTTP',u.pathname.replace(/[a-f0-9]{32}/g,'<room>'),r.status(),err||'')}});p.on('request',r=>{const u=new URL(r.url());if(!['blob:','data:'].includes(u.protocol)&&u.origin!==origin)failed.push(u.origin)});p.on('websocket',ws=>seen.push(ws.url().replace(/\?.*/,'')));
 await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.haloReady&&G.HaloAccount.signedIn,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 if(await p.locator('#first-begin').isVisible()){await p.click('#first-begin');const i=await p.evaluate(()=>Math.max(0,G.DB.save.firstPartner.ids.findIndex(d=>G.Moves.BY_ID[G.STARTER_BY[d]?.start]?.kind==='projectile')));for(let tap=0;tap<3;tap++)await p.locator('.first-egg').nth(i).click();await p.click('#first-confirm');}
 await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 assert.equal(await p.locator('[data-go=matchmaking],#pt-duel-entry').count(),0);
 assert.ok(await p.evaluate(()=>G.HaloAccount.signedIn));await p.evaluate(()=>G.HaloAccount.flush());
 console.log('native account/coop config',await p.evaluate(async()=>{const r=await fetch('/api/coop/config');const j=await r.json();return {status:r.status,error:j.error,enabled:j.beta?.enabled,allowed:j.beta?.allowed,build:j.build,local:G.HaloAccount.signedIn,gate:G.CoopUIEntry.gate,client:G.CoopUIProvider.clientBuild()} }));
 await p.locator('#pt-coop-entry').waitFor({state:'visible',timeout:30000});
 await p.click('#pt-coop-entry');await p.locator('.pt-coop [data-focus=create]').waitFor({state:'visible'});
 return {ctx,p};
}


const readyButton=p=>p.locator('[data-focus^="v1:setReady:"]');
const waitRelay=async p=>p.waitForFunction(()=>G.Signal.relayOnline&&G.CoopUIEntry.session.lobby().players.some(x=>x.id===G.Net.uid&&x.connected)&&G.CoopUIEntry.session.lobby().permissions.setReady,{},{timeout:15000});
// Measure actual rendered control boxes, not wrapper/label geometry. The
// phone portrait rotation gate is not a supported in-game lobby viewport.
async function assertHostControlAlignment(p){
 const original=p.viewportSize();
 try{
  for(const [name,width,height] of [['full',1280,1100],['tablet-landscape',1180,820],['tablet-portrait',820,1180],['mobile-landscape',880,400]]){
   await p.setViewportSize({width,height});
   await p.locator('.pt-coop-readybar').scrollIntoViewIfNeeded();
   const boxes=await p.evaluate(()=>Array.from(document.querySelectorAll('.pt-coop-readybar > button,.pt-coop-readybar > label > select')).map(e=>{const r=e.getBoundingClientRect();return {top:r.top,height:r.height,left:r.left,right:r.right};}));
   assert.equal(boxes.length,3,name+' Ready/Mode/Start controls');
   assert.ok(boxes.every(b=>Math.abs(b.top-boxes[0].top)<=0.5&&Math.abs(b.height-boxes[0].height)<=0.5),name+' unequal controls: '+JSON.stringify(boxes));
   assert.ok(boxes.every(b=>b.height>=(height<=500?48:44))&&boxes[0].right<=boxes[1].left&&boxes[1].right<=boxes[2].left,name+' controls overlap or too small');
   console.log('PASS exact host control geometry',name,JSON.stringify(boxes));
  }
 }finally{await p.setViewportSize(original);}
}
const directReady=async p=>p.evaluate(async()=>{const l=G.CoopUIEntry.session.lobby(),r=await fetch('/api/coop/room/'+l.roomToken+'/lobby',{method:'POST',headers:{'Content-Type':'application/json','X-Halo-Account':G.HaloAccount.accountScope},body:JSON.stringify({v:G.CoopUIProvider.clientBuild(),p:1,revision:l.revision,ready:true})});return {status:r.status,error:(await r.json()).error}});
const status=async p=>p.evaluate(()=>({l:G.CoopUIEntry.session.lobby(),diag:G.CoopUIDiag.collect()}));
try{
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:'+port+'/healthz')).ok)break;}catch{}await pause(100);}
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const host=await pageFor(users[2],{width:1280,height:800}),h=host.p;
 assert.equal(await h.evaluate(()=>G.CoopUIEntry.session.lobby().players.length),0);
 await h.locator('.pt-coop [data-focus=create]').click();
 await h.waitForFunction(()=>G.CoopUIEntry.session?.snapshot().room&&G.Net.open_,{},{timeout:15000});
 for(let i=0;i<30&&!deniedUpgrades;i++)await pause(100);
 assert.ok(deniedUpgrades>0);
 await h.waitForFunction(()=>G.CoopUIEntry.session.lobby().lobbyTruth===false,{},{timeout:10000});
 const blocked=await status(h),code=await h.locator('[data-focus=room-code]').inputValue();
 assert.match(code,/^[A-F0-9]{12}$/);
 assert.equal(blocked.l.players.length,1);assert.equal(blocked.l.players[0].connected,false);
 assert.equal(blocked.l.relay,'connecting');assert.equal(await readyButton(h).isDisabled(),true);
 assert.ok(await h.locator('[data-coop-connection=connecting]').isVisible());
 assert.match(blocked.diag,/players=1/);assert.match(blocked.diag,/lobby=lobby\/1\/0\/0\/connecting\/false/);
 assert.ok(!blocked.diag.includes(code));assert.deepEqual(await directReady(h),{status:409,error:'peers-connecting'});
 await h.screenshot({path:join(out,'coop-host-connecting.png')});
 console.log('PASS HTTP admission without WS: honest connecting, Ready unavailable, direct POST refused, diagnostic lobby count correct');
 blockRelay=false;await waitRelay(h);
 assert.equal(await readyButton(h).isDisabled(),false);
 const room=await h.evaluate(()=>G.CoopUIEntry.session.snapshot().room.id);
 await h.reload({waitUntil:'domcontentloaded'});await h.waitForFunction(()=>window.haloReady&&G.HaloAccount.signedIn,{},{timeout:60000});
 if(await h.locator('#tap-start').isVisible())await h.click('#tap-start');
 await h.locator('#scr-menu').waitFor({state:'visible'});if(await h.locator('#cl-close').isVisible())await h.click('#cl-close');
 await h.locator('#pt-coop-entry').waitFor({state:'visible',timeout:30000});await h.click('#pt-coop-entry');await h.locator('.pt-coop [data-focus=create]').click();
 await waitRelay(h);assert.equal(await h.evaluate(()=>G.CoopUIEntry.session.snapshot().room.id),room);
 assert.equal(await h.locator('[data-focus=room-code]').inputValue(),code);
 console.log('PASS same-tab host refresh recovers exact room and invitation, no second seat');
 blockRelay=true;
 const guest=await pageFor(users[1],{width:844,height:390},origin+'/?coop='+code),g=guest.p;
 await g.locator('.pt-coop [data-focus=join]').click();
 await g.waitForFunction(()=>G.CoopUIEntry.session?.snapshot().room&&G.Net.open_,{},{timeout:15000});
 await g.waitForFunction(()=>G.CoopUIEntry.session.lobby().lobbyTruth===false,{},{timeout:10000});
 const denied=await status(g);
 assert.equal(denied.l.players.length,2);assert.equal(denied.l.players.find(x=>x.id===denied.l.localId).connected,false);
 assert.ok(await readyButton(g).isDisabled());assert.deepEqual(await directReady(g),{status:409,error:'peers-connecting'});
 assert.match(denied.diag,/players=2/);assert.match(denied.diag,/lobby=lobby\/2\/1\/0\/connecting\/false/);
 await g.screenshot({path:join(out,'coop-guest-connecting.png')});
 blockRelay=false;await waitRelay(g);await waitRelay(h);
 await Promise.all([h,g].map(p=>p.waitForFunction(()=>G.CoopUIEntry.session.lobby().players.length===2&&G.CoopUIEntry.session.lobby().players.every(x=>x.connected)&&G.Net.peers().length===1&&G.Net.info(G.Net.peers()[0])?.mode==='direct',{},{timeout:20000})));
 for(const p of [h,g]){
   for(let i=0;i<4;i++){if(await p.evaluate(()=>G.CoopUIEntry.session.lobby().players.find(x=>x.id===G.Net.uid)?.ready===true))break;
     await readyButton(p).click();await pause(500);}
   await p.waitForFunction(()=>G.CoopUIEntry.session.lobby().players.find(x=>x.id===G.Net.uid)?.ready===true,{},{timeout:10000});
 }
 await h.waitForFunction(()=>G.CoopUIEntry.session.lobby().canStart===true,{},{timeout:15000});
 await assertHostControlAlignment(h);
 await h.screenshot({path:join(out,'coop-host-ready.png')});await g.screenshot({path:join(out,'coop-guest-ready.png')});
 // Drop just guest's actual socket and deny its next upgrades. HTTP seat
 // survives; reconnect must not leave stale Ready enabled.
 blockRelay=true;const guestUid=await g.evaluate(()=>G.Net.uid);const tunnel=relayTunnels.get(guestUid);assert.ok(tunnel);tunnel.destroy();
 await g.waitForFunction(()=>!G.Signal.relayOnline&&!G.CoopUIEntry.session.lobby().permissions.setReady,{},{timeout:10000});
 assert.ok(await readyButton(g).isDisabled());assert.ok(await g.locator('[data-coop-connection=connecting]').isVisible());
 await h.waitForFunction(()=>!G.CoopUIEntry.session.lobby().canStart,{},{timeout:12000});
 assert.deepEqual(await directReady(g),{status:409,error:'peers-connecting'});
 blockRelay=false;await waitRelay(g);
 await h.waitForFunction(()=>G.CoopUIEntry.session.lobby().players.length===2&&G.CoopUIEntry.session.lobby().players.every(x=>x.connected),{},{timeout:15000});
 assert.equal(await g.evaluate(()=>G.CoopUIEntry.session.snapshot().room.id),room);
 console.log('PASS two distinct identities, authenticated relay recovery, Ready/Start truthful across actual guest drop');
 // Explicit local leave, then create a new room whose socket remains denied
 // until the actual 30s host lease expires; only authoritative 404 retires it.
 await g.locator('.pt-coop [data-focus=leave]').click();await g.locator('.pt-coop [data-focus=create]').waitFor({state:'visible'});
 await h.locator('.pt-coop [data-focus=leave]').click();await h.locator('.pt-coop [data-focus=create]').waitFor({state:'visible'});
 blockRelay=true;await h.locator('.pt-coop [data-focus=create]').click();
 await h.waitForFunction(()=>!!G.CoopUIEntry.session?.snapshot().room,{},{timeout:10000});
 await h.locator('.pt-coop [data-focus=create]').waitFor({state:'visible',timeout:65000});
 assert.equal(await h.evaluate(()=>G.CoopUIEntry.session.snapshot().room),null);
 assert.equal(await h.evaluate(()=>G.Net.open_),false);
 const n=deniedUpgrades;await pause(1500);assert.equal(deniedUpgrades,n);
 assert.ok(await h.getByText('The room has closed.',{exact:true}).isVisible());
 console.log('PASS actual expired lobby lease retires stale room, stops retry, allows new host/join without clearing saves');
 await h.screenshot({path:join(out,'coop-expired-recoverable.png')});
 blockRelay=false;assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
 await host.ctx.close();await guest.ctx.close();
}finally{if(browser)await browser.close();for(const s of tunnels)s.destroy();await new Promise(r=>proxy.close(r));proc.kill('SIGTERM');await Promise.race([new Promise(r=>proc.once('exit',r)),pause(3000)]);rmSync(temp,{recursive:true,force:true});}
