/* Native private co-op test using two real isolated authenticated contexts,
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
import {DatabaseSync} from 'node:sqlite';
import { openStore } from '../server/halo-store.mjs';
import { seal,googleIdentity } from '../server/halo-google.mjs';
const release=readFileSync(resolve('js/data/halo-release.js'),'utf8').match(/G\.PUBLIC_VERSION='([^']+)'/)[1];
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const temp=mkdtempSync(join(tmpdir(),'halo-coop-browser-')),out=resolve(process.env.SCREENSHOT_DIR||join(temp,'shots'));mkdirSync(out,{recursive:true});
const pause=ms=>new Promise(r=>setTimeout(r,ms)),listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port)));
async function poll(page,predicate,arg,options={}){const deadline=Date.now()+(options.timeout||30000);let last;while(Date.now()<deadline){try{if(await page.evaluate(predicate,arg))return;}catch(e){last=e;}await pause(100);}throw Error('Native condition timeout: '+predicate.toString().slice(0,180)+(last?' ('+last.message+')':''));}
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
const env={...process.env,HOST:'127.0.0.1',PORT:String(port),STATIC_ROOT:process.cwd(),SQLITE_PATH:dbPath,PUBLIC_ORIGIN:origin,GOOGLE_LOGIN:'true',GOOGLE_CLIENT_ID:'fixture-client',GOOGLE_CLIENT_SECRET:'fixture-client-only',GOOGLE_ID_SECRET:idSecret,SESSION_SECRET:sessionSecret,HALO_COOP_ENABLED:'true',HALO_COOP_BUILD:'halo-0.3.37-alpha-coop-2'};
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
 await p.goto(url,{waitUntil:'domcontentloaded'});await poll(p,()=>window.haloReady&&G.HaloAccount.signedIn,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 if(await p.locator('#first-begin').isVisible()){await p.click('#first-begin');const i=await p.evaluate(()=>Math.max(0,G.DB.save.firstPartner.ids.findIndex(d=>G.Moves.BY_ID[G.STARTER_BY[d]?.start]?.kind==='projectile')));for(let tap=0;tap<3;tap++)await p.locator('.first-egg').nth(i).click();await p.click('#first-confirm');}
 await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 assert.equal(await p.locator('[data-go=matchmaking],#pt-duel-entry').count(),0);
 assert.ok(await p.evaluate(()=>G.HaloAccount.signedIn));await p.evaluate(()=>G.HaloAccount.flush());
 console.log('native account/coop config',await p.evaluate(async()=>{const r=await fetch('/api/coop/config');const j=await r.json();return {status:r.status,error:j.error,enabled:j.beta?.enabled,allowed:j.beta?.allowed,build:j.build,local:G.HaloAccount.signedIn,gate:G.CoopUIEntry.gate,client:G.CoopUIProvider.clientBuild()} }));
 if(user===users[0]){
   const before=await getOwn(p);assert.equal(before.save.armorUpg.hp,3);
   assert.equal(before.save.armoryMigration.refund,await p.evaluate(()=>G.ArmoryEconomy.spent('hp',2)));
   assert.deepEqual(before.save.lab,{});
   const legacy=JSON.stringify(before.save.speciesUpg);
   await p.reload({waitUntil:'domcontentloaded'});await poll(p,()=>window.haloReady&&G.HaloAccount.signedIn,{},{timeout:60000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
   assert.equal(await p.evaluate(()=>G.DB.save.armorUpg.hp),3);
   assert.equal((await getOwn(p)).save.coins,before.save.coins);
   await p.locator('[data-go=species-upgrades]').click();await p.locator('#spu-grid [data-buy=hp]').click();await poll(p,()=>G.DB.save.armorUpg.hp===4);
   await p.evaluate(()=>G.HaloAccount.flush());const saved=await getOwn(p);assert.equal(saved.save.armorUpg.hp,4);assert.equal(saved.save.coins,before.save.coins-await p.evaluate(()=>G.SpeciesUpgrades.cost("hp",3)));assert.equal(JSON.stringify(saved.save.speciesUpg),legacy);
   assert.deepEqual(saved.save.armoryMigration,before.save.armoryMigration);
   await p.locator('#spu-back').click();await p.locator('#scr-menu').waitFor({state:'visible'});
 }
 await p.locator('#pt-coop-entry').waitFor({state:'visible',timeout:30000});
 await p.click('#pt-coop-entry');await p.locator('.pt-coop [data-focus=create]').waitFor({state:'visible'});
 return {ctx,p};
}
const getOwn=async p=>p.evaluate(async()=>{const r=await fetch('/api/save');const b=await r.json();return {scope:b.scope,rev:b.rev,save:b.save};});
const waitRoom=async p=>{try{await poll(p,()=>G.Net.open_&&G.Signal.online&&G.CoopUIEntry.session?.snapshot().room,{},{timeout:25000})}catch(e){console.log('room diagnostic',await p.evaluate(()=>({open:G.Net.open_,online:G.Signal.online,room:!!G.CoopUIEntry.session?.snapshot().room,err:G.CoopUIEntry.session?.errors(),config:G.COOP_CONFIG?.relaySocket,body:document.querySelector('.pt-coop')?.innerText.slice(0,800)})));throw e}};
try{
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:'+port+'/healthz')).ok)break;}catch{}await pause(100);}
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 // Fresh signed-out context: no Google account or real user information involved.
 const signedOut=await browser.newContext({viewport:{width:1280,height:800},ignoreHTTPSErrors:true});
 const o=await signedOut.newPage(); await o.goto(origin,{waitUntil:'domcontentloaded'});
 await poll(o,()=>window.haloReady,{},{timeout:60000});
 await o.evaluate(()=>G.CoopUIEntry.refresh(true));
 const signedOutDiag=await o.evaluate(()=>G.CoopUIDiag.collect());
 assert.match(signedOutDiag,/signedIn=false/);assert.match(signedOutDiag,/role=none/);assert.match(signedOutDiag,/http.config=401\/signed-out\//);
 assert.ok(signedOutDiag.includes('release='+release+'\n'));assert.match(signedOutDiag,/protocolBuild=halo-0\.3\.37-alpha-coop-2/);
 // Create native synthetic guest starter, then seed the isolated prior-format
 // account row before its first authenticated access. No real Google data.
 if(await o.locator('#tap-start').isVisible())await o.click('#tap-start');
 if(await o.locator('#btn-guest').isVisible())await o.click('#btn-guest');
 if(await o.locator('#first-begin').isVisible()){await o.click('#first-begin');const i=await o.evaluate(()=>Math.max(0,G.DB.save.firstPartner.ids.findIndex(d=>G.Moves.BY_ID[G.STARTER_BY[d]?.start]?.kind==='projectile')));for(let tap=0;tap<3;tap++)await o.locator('.first-egg').nth(i).click();await o.click('#first-confirm');}
 await o.locator('#scr-menu').waitFor({state:'visible'});
 const prior=await o.evaluate(()=>{const s=JSON.parse(JSON.stringify(G.DB.save)),old=s.legacyStarter;
 s.owned={[old]:s.owned[s.partner]};s.shiny={};s.partner=old;s.starter=old;delete s.rosterMigration;delete s.legacyPartner;delete s.legacyStarter;
 s.speciesUpg={[old]:{hp:3}};s.armorUpg={hp:3};s.coins=1000;s.lab={hp:2};s.labV=1;delete s.armoryMigration;return s;});
 const raw=new DatabaseSync(dbPath);try{raw.prepare('INSERT INTO saves VALUES (?,?,?,?)').run(users[0].account,JSON.stringify(prior),7,Date.now());}finally{raw.close();}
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
   if(user===users[3]){assert.equal((await getOwn(p)).save.armorUpg.hp,4);assert.equal((await getOwn(p)).save.armoryMigration.refund,await p.evaluate(()=>G.ArmoryEconomy.spent('hp',2)));}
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
 await h.reload({waitUntil:'domcontentloaded'});await poll(h,()=>window.haloReady&&G.HaloAccount.signedIn,{},{timeout:60000});
 if(await h.locator('#tap-start').isVisible())await h.click('#tap-start');
 await h.locator('#scr-menu').waitFor({state:'visible'});if(await h.locator('#cl-close').isVisible())await h.click('#cl-close');
 await h.locator('#pt-coop-entry').waitFor({state:'visible',timeout:30000});await h.click('#pt-coop-entry');
 await h.locator('.pt-coop [data-focus=create]').waitFor({state:'visible'});await h.click('.pt-coop [data-focus=create]');
 await waitRoom(h);assert.equal(await h.evaluate(()=>G.CoopUIEntry.session.snapshot().room.id),hostRoomBefore);assert.equal(await h.evaluate(()=>G.CoopUIEntry.session.lobby().players.length),1);
 console.log('PASS actual host browser refresh/create recovery retains one seat and original room');
 const guest=await pageFor(users[1],{width:844,height:390},invite),g=guest.p;await g.evaluate(async()=>{G.DB.save.eggs={slots:[{tier:'common',kills:0},null,null],waiting:[],ready:[],hatched:[]};G.Eggs.ensure(G.DB.save);G.DB.commit(true);await G.HaloAccount.flush()});const initialG=await getOwn(g);
 assert.notEqual(initialH.scope,initialG.scope);assert.ok(initialG.save);assert.ok(initialH.save.partner>10000&&initialG.save.partner>10000);
 assert.equal(await g.locator('.pt-coop [data-focus=code]').inputValue(),code);
 await g.click('.pt-coop [data-focus=join]');await waitRoom(g);
 await Promise.all([h,g].map(p=>poll(p,()=>{const net=G.Net.peers();return net.length===1&&G.Net.info(net[0])?.mode==='direct'&&!!G.Net.generation(net[0]);},{},{timeout:30000})));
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
   await poll(p,()=>G.CoopUIEntry.session.lobby().players.find(x=>x.id===G.Net.uid)?.ready===true,{},{timeout:10000});}
 await poll(h,()=>G.CoopUIEntry.session.lobby().canStart===true,{},{timeout:15000});
 await h.screenshot({path:join(out,'coop-host-lobby.png')});await g.screenshot({path:join(out,'coop-mobile-lobby.png')});
 await h.locator('[data-focus^="v1:startRun:"]').click();
 await Promise.all([h,g].map(p=>poll(p,()=>G.Game.state==='playing'&&G.Coop.active&&!!G.Coop.boardRunId,{},{timeout:30000})));
 assert.equal(await h.evaluate(()=>G.Game.player.dex),initialH.save.partner);assert.equal(await g.evaluate(()=>G.Game.player.dex),initialG.save.partner);
 const runDiag=await h.evaluate(()=>G.CoopUIDiag.collect());
 assert.match(runDiag,/http.ready=200\/ok\//);assert.match(runDiag,/http.start-prepare=200\/ok\//);assert.match(runDiag,/http.start-commit=200\/ok\//);assert.match(runDiag,/action.start=ok\//);
 console.log('PASS successful create/join/ready/prepare/commit diagnostic stages, no room code or IDs');
 const first=await Promise.all([h,g].map(p=>p.evaluate(()=>({id:G.Coop.boardRunId,time:G.Game.st.time,x:G.Game.player.x,y:G.Game.player.y,net:G.Net.info(G.Net.peers()[0]),uid:G.Net.uid}))));
 assert.equal(first[0].id,first[1].id);assert.notEqual(first[0].uid,first[1].uid);
 assert.equal(await h.evaluate(()=>G.Game.player.mods.species.hp),32);assert.equal(await h.evaluate(()=>G.Game.player.mods.lab.hp),0);assert.equal(await g.evaluate(()=>G.Game.player.mods.species.hp),0);assert.equal(await g.evaluate(()=>G.Game.player.mods.lab.hp),0);
 // Move from actual keyboard and confirm remote player's replica tracks.
 await h.keyboard.down('d');await pause(1200);await h.keyboard.up('d');
 await poll(h,({x,y})=>Math.hypot(G.Game.player.x-x,G.Game.player.y-y)>20,first[0],{timeout:10000});
 const moved=await h.evaluate(()=>({x:G.Game.player.x,y:G.Game.player.y}));
 await poll(g,({uid,x,y})=>{const m=G.Coop.mate(uid)?.pl, n=m?.net||m;return n&&Math.hypot(n.x-x,n.y-y)<40;},{...moved,uid:first[0].uid},{timeout:15000});
 try{await Promise.all([h,g].map(p=>poll(p,()=>G.Game.st.time>4&&G.Game.player.moves[0].castN>0,{},{timeout:30000})));}catch(e){console.log('native cast diagnostic',await Promise.all([h,g].map(p=>p.evaluate(()=>({state:G.Game.state,time:G.Game.st.time,move:G.Game.player.moves[0].id,cast:G.Game.player.moves[0].castN,enemies:G.EnemyMgr.all().length,hp:G.Game.player.hp})))));throw e;}
 const gFrom=await g.evaluate(()=>({x:G.Game.player.x,y:G.Game.player.y}));
 const cdp=await guest.ctx.newCDPSession(g);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:90,y:225}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:130,y:225}]});
 await pause(800);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await poll(g,({x,y})=>Math.hypot(G.Game.player.x-x,G.Game.player.y-y)>20,gFrom,{timeout:10000});
 const gMoved=await g.evaluate(()=>({x:G.Game.player.x,y:G.Game.player.y}));await poll(h,({uid,x,y})=>{const m=G.Coop.mate(uid)?.pl,n=m?.net||m;return n&&Math.hypot(n.x-x,n.y-y)<40},{...gMoved,uid:first[1].uid},{timeout:12000});
 const enemyIds=await h.evaluate(()=>G.EnemyMgr.all().map(e=>e.id));assert.ok(enemyIds.length>0);
 await poll(g,ids=>G.EnemyMgr.all().some(e=>ids.includes(e.id)),enemyIds,{timeout:15000});
 await poll(h,()=>G.Game.player.kills>=1,{},{timeout:20000});const ko=await h.evaluate(()=>G.Game.player.kills);
 await poll(g,n=>G.Game.player.kills>=n,ko,{timeout:10000});

 const both=await Promise.all([h,g].map(p=>p.evaluate(()=>({id:G.Coop.boardRunId,time:G.Game.st.time,x:G.Game.player.x,y:G.Game.player.y,kills:G.Game.player.kills}))));
 assert.ok(Math.abs(both[0].time-both[1].time)<5);
 await h.screenshot({path:join(out,'coop-desktop-run.png')});await g.screenshot({path:join(out,'coop-mobile-run.png')});
 console.log('PASS native shared run + real time, enemy replica IDs/shared KOs, actual host keyboard and guest touch movement',both.map(x=>({time:x.time,x:x.x,y:x.y,kills:x.kills})));
 // Interrupt just the guest's actual HTTPS-to-Node WS tunnel; no synthetic
 // message injection. The native reconnect must establish a new generation.
 const guestLink=relayTunnels.get(first[1].uid);assert.ok(guestLink);
 const oldGen=await g.evaluate(()=>G.Net.generation(G.Net.peers()[0]).connGen);
 guestLink.destroy();
 await poll(g,old=>{const u=G.Net.peers()[0];return G.Coop.active&&G.Net.info(u)?.mode==='direct'&&G.Net.generation(u)?.connGen!==old&&!!G.Net.generation(u);},oldGen,{timeout:35000});
 await poll(h,()=>G.Coop.active&&G.Net.info(G.Net.peers()[0])?.mode==='direct',{},{timeout:15000});
 assert.equal(await g.evaluate(()=>G.Coop.boardRunId),first[0].id);assert.equal(await h.evaluate(()=>G.Coop.boardRunId),first[0].id);
 const newGen=await g.evaluate(()=>G.Net.generation(G.Net.peers()[0]).connGen);assert.notEqual(oldGen,newGen);console.log('PASS actual backend socket drop and reconnect with same run, fresh generation');

 // Quit the guest via existing menu and allow normal durable save commit.
 await g.keyboard.press('Escape');if(await g.locator('#btn-quit').isVisible())await g.click('#btn-quit');else await g.evaluate(()=>G.Game.quit());
 await poll(g,()=>!G.Coop.active,{},{timeout:15000});await g.evaluate(()=>G.HaloAccount.flush());
 const afterG=await getOwn(g),beforeHLeave=await getOwn(h);
 assert.equal(afterG.scope,initialG.scope);assert.equal(beforeHLeave.scope,initialH.scope);assert.equal(afterG.save.stats.runs,(initialG.save.stats.runs||0)+1);assert.ok(afterG.save.eggs.slots[0].kills>0);const gKeys=Object.keys(afterG.save.coopCredited||{}).filter(k=>k.startsWith('halo-private:'));assert.equal(gKeys.length,1);assert.ok(gKeys[0].endsWith(first[0].id));
 await h.evaluate(()=>G.Game.quit());await poll(h,()=>!G.Coop.active,{},{timeout:15000});await h.evaluate(()=>G.HaloAccount.flush());
 const afterH=await getOwn(h);assert.equal(afterH.scope,initialH.scope);assert.equal(afterH.save.stats.runs,(initialH.save.stats.runs||0)+1);assert.ok(afterH.save.eggs.slots[0].kills>0);const hKeys=Object.keys(afterH.save.coopCredited||{}).filter(k=>k.startsWith('halo-private:'));assert.equal(hKeys.length,1);assert.ok(hKeys[0].endsWith(first[0].id));assert.notEqual(hKeys[0],gKeys[0]);
 const afterAgain=await getOwn(g);assert.deepEqual(afterAgain,afterG);assert.equal(afterH.save.armorUpg.hp,4);assert.deepEqual(afterG.save.armorUpg,{});
 // Guest reload through the ordinary account restore path, not a cleared browser.
 await g.reload({waitUntil:'domcontentloaded'});await poll(g,()=>window.haloReady&&G.HaloAccount.signedIn,{},{timeout:60000});if(await g.locator('#tap-start').isVisible())await g.click('#tap-start');await g.locator('#scr-menu').waitFor({state:'visible'});const reloadG=await getOwn(g);assert.deepEqual(reloadG,afterG);console.log('PASS distinct account run markers and Cryo progress once',afterH.save.eggs.slots[0].kills,afterG.save.eggs.slots[0].kills);
 assert.ok(seen.length>=2);assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);console.log('PASS actual separate authenticated saves after guest/host exits, no cross-account changes');
 await host.ctx.close();await guest.ctx.close();
}finally{if(browser)await browser.close();for(const s of tunnels)s.destroy();await new Promise(r=>proxy.close(r));proc.kill('SIGTERM');await Promise.race([new Promise(r=>proc.once('exit',r)),pause(3000)]);rmSync(temp,{recursive:true,force:true});}
