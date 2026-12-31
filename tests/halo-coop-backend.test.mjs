import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {generateKeyPairSync,sign} from 'node:crypto';
import {createRequire} from 'node:module';
import {HALO_CURATED_PARTNER_IDS} from '../workers/coop/halo-roster-ids.js';
import {openStore} from '../server/halo-store.mjs';
import {haloConfig,GOOGLE_ENDPOINTS} from '../server/halo-google.mjs';
import {createApi} from '../server/halo-api.mjs';
import {createHaloCoop,HALO_COOP_BUILD,HALO_COOP_LIMITS,makePendingBudget} from '../server/halo-coop.mjs';
const {WebSocket}=createRequire(new URL('../server/package.json',import.meta.url))('ws');
const origin='https://halo-test.invalid';
const cfg=haloConfig({PUBLIC_ORIGIN:origin,GOOGLE_LOGIN:'true',GOOGLE_CLIENT_ID:'synthetic-client',GOOGLE_CLIENT_SECRET:'synthetic-secret',GOOGLE_ID_SECRET:'fixture-id-key-'.repeat(4),SESSION_SECRET:'fixture-session-key-'.repeat(4)});
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'fixture',alg:'RS256'};
const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
function jar(response,base=''){
 const m=new Map(base.split(/; */).filter(Boolean).map(x=>[x.split('=')[0],x.substring(x.indexOf('=')+1)]));
 for(const line of response.headers.getSetCookie()){const [nv]=line.split(';'),i=nv.indexOf('=');if(/Max-Age=0(?:;|$)/.test(line))m.delete(nv.slice(0,i));else m.set(nv.slice(0,i),nv.slice(i+1));}
 return [...m].map(([k,v])=>k+'='+v).join('; ');
}
test('private relay reserves bounded aggregate bytes/counts and releases closed sockets safely',()=>{
 const l=HALO_COOP_LIMITS;assert.equal(l.rooms,16);assert.equal(l.sockets,64);
 const pending=makePendingBudget(l),sockets=Array.from({length:l.sockets},()=>pending.socket());
 const chunk=Buffer.alloc(512*1024),entries=[];
 for(const socket of sockets){
  const e=socket.reserve(chunk);if(!e)break;entries.push([socket,e]);
 }
 assert.equal(entries.length,24);assert.equal(pending.usage().bytes,l.pendingBytes);
 assert.equal(sockets.at(-1).reserve(chunk),null);
 const [first,e]=entries[0];assert.equal(first.start(e),chunk);first.close();
 assert.equal(pending.usage().bytes,l.pendingBytes,'active buffer remains reserved until done');
 entries[1][0].close();assert.equal(pending.usage().bytes,l.pendingBytes-chunk.length);
 assert.equal(entries[1][0].start(entries[1][1]),null,'cancelled entry never reaches room');
 const again=sockets.at(-1).reserve(chunk);assert.ok(again);
 first.release(e);first.release(e); // exact once
 for(const [s,h] of entries)s.release(h);
 sockets.at(-1).release(again);
 assert.deepEqual(pending.usage(),{bytes:0,count:0});
 const capped=makePendingBudget(l),one=capped.socket();
 assert.ok(one.reserve(chunk));assert.equal(one.reserve(chunk),null);one.close();
 assert.deepEqual(capped.usage(),{bytes:0,count:0});
 const tiny=Buffer.alloc(1),many=Array.from({length:64},()=>capped.socket());
 let n=0;for(const socket of many)for(let i=0;i<l.socketPendingMessages+1;i++)if(socket.reserve(tiny))n++;
 assert.equal(n,l.pendingMessages);for(const socket of many)socket.close();
 assert.deepEqual(capped.usage(),{bytes:0,count:0});
});

test('authenticated private rooms, original run fences, same-origin relay, session revocation and no writes to other saves',async()=>{
 const store=openStore(':memory:'),tokens=new Map();
 const fetchImpl=async(url,opts)=>{
  if(url===GOOGLE_ENDPOINTS.jwks)return Response.json({keys:[jwk]});
  if(url===GOOGLE_ENDPOINTS.token){const b=new URLSearchParams(opts.body),t=tokens.get(b.get('code'));if(!t)throw Error('unknown fixture');tokens.delete(b.get('code'));return Response.json({id_token:t});}
  throw Error('No real Google network');
 };
 const auth=createApi(cfg,store,{fetchImpl});
 const apiGet=(path,cookie='')=>auth(new Request(origin+path,{headers:{Cookie:cookie}}));
 async function login(sub){
  const start=await apiGet('/api/auth/google/start'),target=new URL(start.headers.get('location'));
  const now=Math.floor(Date.now()/1000),h=encode({alg:'RS256',kid:'fixture'}),b=encode({iss:'https://accounts.google.com',aud:cfg.clientId,iat:now,exp:now+3600,sub,nonce:target.searchParams.get('nonce')});
  tokens.set(sub,h+'.'+b+'.'+sign('RSA-SHA256',Buffer.from(h+'.'+b),privateKey).toString('base64url'));
  const end=await apiGet('/api/auth/google/callback?code='+sub+'&state='+target.searchParams.get('state'),jar(start));
  assert.match(end.headers.get('location'),/status=ok/);
  const cookie=jar(end,jar(start)),scope=(await (await apiGet('/api/save',cookie)).json()).scope;
  return {cookie,scope};
 }
 const service=createHaloCoop(cfg,store,{enabled:true});
 const server=http.createServer((q,s)=>s.end('fixture'));service.attach(server);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
 const peers=[];
 async function call(ac,path,body,override={}){
  const headers={Origin:origin, ...(ac?{Cookie:ac.cookie,'X-Halo-Account':ac.scope}:{}),...override};
  const r=await service.api(new Request(origin+'/api/coop/'+path,{method:body===undefined?'GET':'POST',headers,...(body===undefined?{}:{body:JSON.stringify(body)})}));
  return {status:r.status,body:await r.json()};
 }
 function connect(ac,room,uid=ac.uid){
  return new Promise((resolve,reject)=>{
   const ws=new WebSocket('ws://127.0.0.1:'+port+'/api/coop/room/'+room+'?v='+HALO_COOP_BUILD+'&p=1&uid='+uid,{origin,headers:{Host:new URL(origin).host,Cookie:ac.cookie}});
   const messages=[],waiters=new Set();
   ws.on('message',raw=>{const msg=JSON.parse(raw);messages.push(msg);for(const f of waiters)f(msg);});
   const p={ws,messages,wait(match){const old=messages.find(match);if(old)return Promise.resolve(old);return new Promise((ok,bad)=>{const fn=m=>{if(match(m)){waiters.delete(fn);clearTimeout(t);ok(m);}};const t=setTimeout(()=>{waiters.delete(fn);bad(Error('Timed out waiting for message'));},5000);waiters.add(fn);});},send:m=>ws.send(JSON.stringify(m))};
   ws.once('open',()=>{peers.push(p);resolve(p);});
   ws.once('error',reject);
  });
 }
 const v={v:HALO_COOP_BUILD,p:1},[hostDex,guestDex,thirdDex]=HALO_CURATED_PARTNER_IDS;
 try{
  const a=await login('fake-a'),b=await login('fake-b'),c=await login('fake-c'),outsider=await login('fake-d'),a2=await login('fake-a'),b2=await login('fake-b');
  for(const x of [a,b,c,outsider,a2,b2]){
   const config=await call(x,'config');assert.equal(config.status,200);assert.equal(config.body.relaySocket,true);
   x.uid=config.body.self.uid;assert.match(x.uid,/^[a-f0-9]{64}$/);assert.notEqual(x.uid,x.scope);assert.equal(config.body.privateOnly,true);
  }
  assert.notEqual(a.uid,b.uid);assert.equal(a.uid,a2.uid);assert.equal(b.uid,b2.uid);assert.notEqual(a.cookie,a2.cookie);assert.notEqual(b.cookie,b2.cookie);
  assert.equal((await call(null,'config')).status,401);
  assert.equal((await call(a,'rooms',{...v},{Origin:'https://foreign.invalid'})).status,403);
  assert.equal((await call(a,'rooms',{...v},{'X-Halo-Account':b.scope})).status,409);
  assert.equal((await call(a,'rooms',{...v,v:'wrong'})).status,409);
  assert.equal((await call(a,'rooms',{...v,v:'halo-0.3.8-alpha-coop-1',dex:4})).status,409);
  assert.equal((await call(a,'rooms',{...v,dex:999999})).status,400);
  const create=await call(a,'rooms',{...v,dex:hostDex,mode:'normal',uid:outsider.uid});
  assert.equal(create.status,201,JSON.stringify(create));const room=create.body.room;
  assert.equal(create.body.host,a.uid);assert.match(create.body.code,/^[A-F0-9]{12}$/);assert.equal(create.body.public,false);
  assert.deepEqual(await call(a,'room/'+room+'/lobby',{...v,revision:create.body.revision,ready:true}),{status:409,body:{error:'peers-connecting'}});
  assert.equal((await call(a,'room/'+room)).body.m[0].ready,false);
  assert.equal((await call(outsider,'room/'+room)).status,403);
  assert.equal((await call(outsider,'join',{...v,code:'AAAAAAAAAAAA'})).status,403);
  const duplicateHost=await call(a2,'join',{...v,code:create.body.code,dex:hostDex});
  assert.deepEqual(duplicateHost,{status:409,body:{error:'distinct-account-required'}});
  assert.equal((await call(a,'room/'+room)).body.m.length,1);
  assert.equal((await call(b,'join',{...v,code:create.body.code,dex:guestDex})).status,200);
  // Lost-response retry before a socket joins, including another legitimate session.
  const retry=await call(b2,'join',{...v,code:create.body.code,dex:guestDex});
  assert.equal(retry.status,200);assert.equal(retry.body.m.length,2);
  assert.deepEqual(await call(b2,'room/'+room+'/lobby',{...v,revision:retry.body.revision,ready:true,haloRequireOnline:false}),{status:409,body:{error:'peers-connecting'}});
  assert.equal((await call(c,'join',{...v,code:create.body.code,dex:thirdDex})).status,200);
  assert.equal((await call(a,'rooms',{...v})).status,409);
  let pa=await connect(a,room),pb=await connect(b,room);const pc=await connect(c,room);
  for(const [x,p] of [[a,pa],[b,pb],[c,pc]])assert.equal((await p.wait(m=>m.t==='hello')).uid,x.uid);
  await pa.wait(m=>m.t==='members'&&m.m.length===3&&m.m.every(q=>q.on));
  // Explicit invite duplicates must not replace a connected host or guest.
  for(const duplicate of [a2,b2]){
    const refused=await call(duplicate,'join',{...v,code:create.body.code});
    assert.deepEqual(refused,{status:409,body:{error:'distinct-account-required'}});
  }
  assert.equal(pa.ws.readyState,WebSocket.OPEN);assert.equal(pb.ws.readyState,WebSocket.OPEN);
  // Host's existing create recovery and direct authenticated room join are unchanged.
  const recovered=await call(a2,'rooms',{...v});
  assert.equal(recovered.status,409);assert.equal(recovered.body.error,'already-in-room');assert.equal(recovered.body.room.room,room);
  assert.equal((await call(a2,'room/'+room+'/join',{...v})).status,200);
  // Refresh race: new same-account signaling is admitted, stale socket close
  // may not mark the new connection offline or permanently prevent recovery.
  const oldHost=pa,oldClosed=new Promise(ok=>oldHost.ws.once('close',ok));
  pa=await connect(a2,room);await pa.wait(m=>m.t==='hello');assert.equal(await oldClosed,4001);
  await pa.wait(m=>m.t==='members'&&m.m.length===3&&m.m.every(q=>q.on));
  const oldGuest=pb,guestClosed=new Promise(ok=>oldGuest.ws.once('close',ok));oldGuest.ws.close();await guestClosed;
  let offline=false;for(let i=0;i<30;i++){const view=await call(b2,'room/'+room);if(view.body.m.some(x=>x.uid===b.uid&&!x.on)){offline=true;break;}await new Promise(r=>setTimeout(r,20));}
  assert.ok(offline,'guest must become offline after transport close');
  const disconnected=await call(b2,'room/'+room);assert.deepEqual(await call(b2,'room/'+room+'/lobby',{...v,revision:disconnected.body.revision,ready:true}),{status:409,body:{error:'peers-connecting'}});
  const guestRejoin=await call(b2,'join',{...v,code:create.body.code,dex:guestDex});
  assert.equal(guestRejoin.status,200);assert.equal(guestRejoin.body.m.length,3);
  pb=await connect(b2,room);await pb.wait(m=>m.t==='hello');
  await pb.wait(m=>m.t==='members'&&m.m.length===3&&m.m.every(q=>q.on));
  // Even when a guest has a stale live socket, explicit invite is denied but
  // the existing same-account room recovery endpoint and socket remain valid.
  assert.equal((await call(b,'join',{...v,code:create.body.code})).body.error,'distinct-account-required');
  assert.equal((await call(b,'room/'+room+'/join',{...v})).status,200);
  const oldAgain=pb,againClosed=new Promise(ok=>oldAgain.ws.once('close',ok));pb=await connect(b,room);await pb.wait(m=>m.t==='hello');assert.equal(await againClosed,4001);
  await pb.wait(m=>m.t==='members'&&m.m.length===3&&m.m.every(q=>q.on));

  await assert.rejects(connect(outsider,room));
  await assert.rejects(connect(b,room,a.uid));
  pa.send({t:'sig',to:b.uid,d:{vr:'offer',cid:'test-cid'}});
  assert.equal((await pb.wait(m=>m.t==='sig'&&m.d.vr==='offer')).f,a.uid);
  pb.send({t:'sig',to:a.uid,d:{vr:'ack',cid:'test-cid'}});
  assert.equal((await pa.wait(m=>m.t==='sig'&&m.d.vr==='ack')).f,b.uid);
  const ctl=JSON.stringify({k:'~hello',fixture:1});
  pa.send({t:'relay',to:b.uid,channel:'ctl',d:ctl});
  assert.deepEqual(await pb.wait(m=>m.t==='relay'),{t:'relay',f:a.uid,channel:'ctl',d:ctl});
  pb.send({t:'relay',to:c.uid,channel:'ctl',d:ctl});
  assert.equal((await pb.wait(m=>m.t==='error'&&m.why==='bad-target')).why,'bad-target');
  const t=await call(a,'turn?room='+room,{});assert.equal(t.status,200);assert.deepEqual(t.body.iceServers,[]);
  const view=await call(a,'room/'+room);const revision=view.body.revision;
  assert.equal(view.body.m.find(m=>m.uid===a.uid).dex,hostDex);assert.equal(view.body.m.find(m=>m.uid===b.uid).dex,guestDex);assert.equal(view.body.m.find(m=>m.uid===c.uid).dex,thirdDex);
  const startMembers=view.body.m.map(({uid,name,dex,shiny})=>({uid,name,dex,shiny}));
  const start={k:'start',seed:123,host:a.uid,members:startMembers,boardRunId:'f'.repeat(32),room,runKey:'fixture-run',runGen:1,connGen:1};
  const sendStart=(peer,to,body)=>peer.send({t:'relay',to,channel:'ctl',d:JSON.stringify(body)});
  async function refusedStart(peer,to,body){
   const errors=()=>peer.messages.filter(m=>m.t==='error'&&m.why==='run-uncommitted').length,before=errors();
   sendStart(peer,to,body);await peer.wait(m=>m.t==='error'&&m.why==='run-uncommitted'&&errors()>before);
  }
  await refusedStart(pa,b.uid,start); // no committed run yet

  assert.equal((await call(b,'room/'+room+'/lobby',{...v,revision,public:true})).status,403);
  assert.equal((await call(a,'room/'+room+'/lobby',{...v,revision:revision-1,ready:true})).status,409);
  for(const x of [a,b,c])assert.equal((await call(x,'room/'+room+'/lobby',{...v,revision,ready:true})).status,200);
  const cfgReply=(await call(a,'config')).body,roomPath='room/'+room+'/mega',prep={...v,mv:'coop-mega/1',op:'prepare',key:'ord-'+ 'a'.repeat(32),revision,configVersion:cfgReply.version};
  assert.equal((await call(b,roomPath,prep)).status,403);
  const prepared=await call(a,roomPath,prep);assert.equal(prepared.status,200,JSON.stringify(prepared));const runId=prepared.body.run.id;
  const committed=await call(a,roomPath,{...v,mv:'coop-mega/1',op:'commit-run',runId});
  assert.equal(committed.status,200,JSON.stringify(committed));assert.equal(committed.body.run.id,runId);assert.equal(committed.body.members.length,3);
  const legit={...start,boardRunId:runId};
  await refusedStart(pb,a.uid,legit); // only authenticated host
  await refusedStart(pa,b.uid,{...legit,boardRunId:'e'.repeat(32)});
  await refusedStart(pa,b.uid,{...legit,host:b.uid});
  await refusedStart(pa,b.uid,{...legit,members:[startMembers[0],startMembers[0],startMembers[2]]});
  await refusedStart(pa,b.uid,{...legit,members:startMembers.slice(0,2)});
  await refusedStart(pa,b.uid,{...legit,members:startMembers.map((m,i)=>i===1?{...m,dex:999}:m)});
  await refusedStart(pa,b.uid,{...legit,members:startMembers.map((m,i)=>i===1?{...m,shiny:!m.shiny}:m)});
  await refusedStart(pa,b.uid,{...legit,members:startMembers.map((m,i)=>i===1?{...m,name:'Forged'}:m)});
  await refusedStart(pa,b.uid,{...legit,megaBinding:{run:runId}});
  await refusedStart(pa,b.uid,{...legit,advanced:true});
  assert.equal(pb.messages.filter(m=>m.t==='relay'&&JSON.parse(m.d).k==='start').length,0);
  sendStart(pa,b.uid,legit);
  const admitted=await pb.wait(m=>m.t==='relay'&&JSON.parse(m.d).k==='start');
  assert.equal(admitted.f,a.uid);assert.deepEqual(JSON.parse(admitted.d),legit);
  // Repeated native start after transport reconnect is the same committed ID, not a newly minted run.
  sendStart(pa,c.uid,legit);
  assert.equal(JSON.parse((await pc.wait(m=>m.t==='relay'&&JSON.parse(m.d).k==='start')).d).boardRunId,runId);
  const state=JSON.stringify({k:'f',ev:[],fixture:'x'.repeat(100000)});
  pa.send({t:'relay',to:b.uid,channel:'state',d:state});assert.equal((await pb.wait(m=>m.t==='relay'&&m.channel==='state')).d,state);
  assert.equal((await call(a,roomPath,{...v,mv:'coop-mega/1',op:'finish-run',runId})).status,200);
  await refusedStart(pa,b.uid,legit); // stale after finish
  assert.equal((await call(b,'room/'+room+'/leave',{})).status,200);
  assert.equal((await call(b,'room/'+room)).status,403);
  const logout=await auth(new Request(origin+'/api/auth/logout',{method:'POST',headers:{Cookie:c.cookie,Origin:origin,'X-Halo-Account':c.scope}}));
  assert.equal(logout.status,200);
  const closed=new Promise(ok=>pc.ws.once('close',ok));pc.send({t:'ping',at:10});assert.equal(await closed,4003);
  assert.equal((await call(c,'config')).status,401);
  assert.equal((await call(a,'room/'+room+'/leave',{})).status,200);
  assert.equal((await call(a,'room/'+room)).status,404);
  for(const x of [a,b,outsider])assert.equal((await (await apiGet('/api/save',x.cookie)).json()).rev,0);
  for(let index=0;index<HALO_COOP_LIMITS.rooms;index++){
   const x=await login('room-cap-'+index);
   assert.equal((await call(x,'rooms',v)).status,201);
  }
  const tooMany=await login('room-cap-excess');
  assert.equal((await call(tooMany,'rooms',v)).status,429);

 }finally{
  service.close();for(const p of peers)p.ws.terminate();await new Promise(r=>server.close(r));store.close();
 }
});
