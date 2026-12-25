/* Real browser-native WebSocket transport contract fixture: the room server is
   simulated, not a signed-in production service. Both pages load the real
   unmodified native Net/Signal protocol modules, including generation/recovery. */
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const H='a'.repeat(64),J='b'.repeat(64),scope='scope-fixture',room='relay-fixture',origin='https://relay-fixture.invalid';
const sockets=new Map(),wire=[],requests=[],errors=[];
const scripts=Object.fromEntries(await Promise.all(['net','signal'].map(async n=>[n,await readFile('js/net/'+n+'.js','utf8')])));
function members(){for(const [,ws] of sockets)ws.send(JSON.stringify({t:'members',host:H,m:[{uid:H},{uid:J}],run:null,region:'kanto'}));}
function deliver(to,obj){const conn=sockets.get(to);if(conn)conn.send(JSON.stringify(obj));}
async function client(id){
 const c=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});
 await c.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==origin){requests.push({external:u.origin});return r.abort();}
   if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:`<!doctype html><script>
   const G=window.G={COOP_CONFIG:{relaySocket:true,signalUrl:'wss://relay-fixture.invalid/api/coop/room/',build:'halo-0.3.8-alpha-coop-1',runtimeHash:'${'1'.repeat(64)}'},HaloAccount:{accountScope:'${scope}'},Coop:{},Social:{me:{uid:'${id}',name:'fixture'}},DB:{save:{partner:1}}};
   window.received=[];window.peerLog=[];window.rtcAttempts=0;window.testBuffer=0;
   window.wsAttempts=[];const RealWS=window.WebSocket;window.WebSocket=function(...args){try{wsAttempts.push(args[0]);const socket=new RealWS(...args);Object.defineProperty(socket,'bufferedAmount',{configurable:true,get(){return window.testBuffer},set(){}});return socket}catch(e){wsAttempts.push(e.message);throw e}};window.WebSocket.prototype=RealWS.prototype;window.RTCPeerConnection=function(){rtcAttempts++;throw Error('RTC must not open')};

   </script><script src="/signal.js"></script><script src="/net.js"></script><script>
   G.Net.on((u,m)=>{received.push([u,m]);if(m.k==='start')G.Net.beginRun(m);});G.Net.onPeer((u,m)=>peerLog.push([u,m]));</script>`});
   if(u.pathname==='/net.js'||u.pathname==='/signal.js')return r.fulfill({contentType:'application/javascript',body:scripts[u.pathname.slice(1,-3)]});
   requests.push({path:u.pathname,scope:r.request().headers()['x-halo-account']||null});
   return r.fulfill({status:u.pathname.includes('/turn')?503:200,contentType:'application/json',body:'{}'});
 });
 await c.routeWebSocket(/relay-fixture\.invalid/,ws=>{
   const u=new URL(ws.url());assert.equal(u.pathname,'/api/coop/room/'+room);assert.equal(u.searchParams.get('uid'),id);assert.equal(u.searchParams.get('v'),'halo-0.3.8-alpha-coop-1');
   sockets.set(id,ws);
   ws.onMessage(payload=>{
      let m;try{m=JSON.parse(String(payload))}catch{return}
      wire.push({id,m});
      if(m.t==='ping'){ws.send(JSON.stringify({t:'pong'}));return}
      if(m.t==='sig'||m.t==='relay'){
        assert.ok(m.to!==id&&(id===H||m.to===H));
        const outbound=m.t==='relay'?{t:'relay',f:id,channel:m.channel,d:m.d}:{t:'sig',f:id,d:m.d};
        deliver(m.to,outbound);
      }
   });
   ws.onClose(()=>{if(sockets.get(id)===ws)sockets.delete(id)});
   setTimeout(()=>{if(sockets.get(id)!==ws)return;ws.send(JSON.stringify({t:'hello',uid:id,host:H,epoch:1}));members();},25);
 });
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log('browser',id.slice(0,1),m.text())});await p.goto(origin);return {c,p};
}
const wait=(p,peer)=>p.waitForFunction(u=>G.Net.mode(u)==='direct'&&!!G.Net.generation(u),peer,{timeout:12000});
try{
 const h=await client(H),j=await client(J);
 await h.p.evaluate(async()=>{await G.Signal.create({});});
 assert.equal(requests.find(r=>r.path==='/api/coop/rooms')?.scope,scope);
 await h.p.evaluate(({room,H})=>G.Net.open(room,true,H,{uid:H,name:'Host',dex:1}),{room,H});
 // Simulated member exists before its socket; actual first offer is lost.
 await h.p.waitForTimeout(200);
 await j.p.evaluate(({room,H,J})=>G.Net.open(room,false,H,{uid:J,name:'Guest',dex:4}),{room,H,J});
 await Promise.all([wait(h.p,J),wait(j.p,H)]);
 const g1=await h.p.evaluate(J=>G.Net.generation(J),J);assert.deepEqual(g1,await j.p.evaluate(H=>G.Net.generation(H),H));
 assert.equal(await h.p.evaluate(J=>G.Net.info(J).transport,J),'websocket');
 assert.equal(await j.p.evaluate(H=>G.Net.viaTurn(H),H),false);
 await h.p.evaluate(()=>G.Net.broadcast({k:'start',seed:123,region:'kanto'}));
 await j.p.waitForFunction(()=>received.some(([,m])=>m.k==='start'));
 const g2=await h.p.evaluate(J=>G.Net.generation(J),J);assert.ok(g2.runGen>g1.runGen);assert.deepEqual(g2,await j.p.evaluate(H=>G.Net.generation(H),H));
 assert.equal(await h.p.evaluate(J=>G.Net.send(J,{k:'f',ev:[],seq:42}),J),true);
 assert.equal(await j.p.evaluate(()=>G.Net.toHost({k:'fixture-fact',seq:99})),true);
 await Promise.all([h.p.waitForFunction(()=>received.some(([,m])=>m.seq===99)),j.p.waitForFunction(()=>received.some(([,m])=>m.seq===42))]);
 const state=wire.find(w=>w.m.t==='relay'&&JSON.parse(w.m.d).seq===42);assert.equal(state.m.channel,'state');
 const fact=wire.find(w=>w.m.t==='relay'&&JSON.parse(w.m.d).seq===99);assert.equal(fact.m.channel,'ctl');
 // Shared WebSocket backpressure preserves native latest-state skip and tiny keep-list.
 const caps=await h.p.evaluate(J=>{testBuffer=66000;const frame=G.Net.send(J,{k:'f',ev:[],seq:43}),keep=G.Net.send(J,{k:'k',seq:44}),ctl=G.Net.send(J,{k:'fixture-fact',seq:45});testBuffer=1048577;const hard=G.Net.send(J,{k:'fixture-fact',seq:46});testBuffer=0;const oversized=G.Signal.relay(J,'ctl','é'.repeat(140000));return {frame,keep,ctl,hard,oversized};},J);
 assert.deepEqual(caps,{frame:false,keep:true,ctl:true,hard:false,oversized:false});
 await j.p.waitForFunction(()=>received.some(([,m])=>m.seq===45));
 // A stale generation cannot deliver a packet even through the authenticated peer.
 deliver(J,{t:'relay',f:H,channel:'ctl',d:JSON.stringify({k:'fixture-stale',...g1})});
 await j.p.waitForTimeout(100);assert.ok(!(await j.p.evaluate(()=>received.some(([,m])=>m.k==='fixture-stale'))));
 // Real socket disconnect; no data is queued for later, fresh connGen on reconnect.
 sockets.get(J).close({code:1012,reason:'fixture disconnect'});
 await j.p.waitForFunction(()=>!G.Signal.relayOnline);assert.equal(await j.p.evaluate(()=>G.Net.toHost({k:'offline-fact',seq:88})),false);
 await Promise.all([wait(h.p,J),wait(j.p,H)]);
 const g3=await h.p.evaluate(J=>G.Net.generation(J),J);assert.ok(g3.connGen>g2.connGen);assert.deepEqual(g3,await j.p.evaluate(H=>G.Net.generation(H),H));
 assert.equal(await h.p.evaluate(J=>G.Net.send(J,{k:'f',ev:[],seq:77}),J),true);await j.p.waitForFunction(()=>received.some(([,m])=>m.seq===77));
 await j.p.waitForFunction(()=>Number.isFinite(G.Net.hostNow()),{},{timeout:5000});
 assert.ok(!wire.some(w=>w.m.t==='relay'&&JSON.parse(w.m.d).seq===88));
 // Native live state-rebuild handshake reuses the same generation and budget machinery.
 assert.equal(await j.p.evaluate(H=>G.Net.recoverState(H),H),true);
 await Promise.all([wait(h.p,J),wait(j.p,H)]);
 const g4=await h.p.evaluate(J=>G.Net.generation(J),J);
 assert.ok(g4.connGen>g3.connGen);assert.deepEqual(g4,await j.p.evaluate(H=>G.Net.generation(H),H));
 assert.equal(await j.p.evaluate(H=>G.Net.stateRecovering(H),H),false);
 sockets.get(H).close({code:1012,reason:'fixture host disconnect'});
 await h.p.waitForFunction(()=>!G.Signal.relayOnline);
 await Promise.all([wait(h.p,J),wait(j.p,H)]);
 const g5=await h.p.evaluate(J=>G.Net.generation(J),J);
 assert.ok(g5.connGen>g4.connGen);assert.deepEqual(g5,await j.p.evaluate(H=>G.Net.generation(H),H));
 assert.equal(await h.p.evaluate(J=>G.Net.send(J,{k:'f',ev:[],seq:79}),J),true);
 await j.p.waitForFunction(()=>received.some(([,m])=>m.seq===79));
 assert.equal(await h.p.evaluate(()=>rtcAttempts),0);assert.equal(await j.p.evaluate(()=>rtcAttempts),0);
 assert.ok(!requests.some(r=>r.external||r.path?.endsWith('/turn')));
 assert.deepEqual(errors,[]);console.log('PASS native relay generation, hello/ack, ordered ctl/state, backpressure/cap, stale rejection, reconnect, clock and no TURN/RTC',g1,g2,g3,g4,g5);
 // Negative same-origin configuration: fail before any third-party socket.
 const denied=await j.p.evaluate(()=>{G.Net.close();G.COOP_CONFIG.signalUrl='wss://other.invalid/api/coop/room/';try{G.Net.open('r2',false,'a'.repeat(64),{uid:'b'.repeat(64),name:'Guest'});return false}catch{return true}});
 assert.equal(denied,true);assert.equal(await j.p.evaluate(()=>G.Net.open_),false);
 await h.c.close();await j.c.close();
}finally{await browser.close();}
