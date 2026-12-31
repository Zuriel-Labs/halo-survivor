// Private same-origin co-op. The original directory remains authoritative for
// room admission, revisions, readiness, run fences and membership epochs.
// Rooms are ephemeral, bounded, and lost if this single application process
// restarts. Account saves still use the existing independent SQLite store.
import {createHash} from 'node:crypto';
import {WebSocketServer,WebSocket} from 'ws';
import {CoopDirectory} from '../workers/coop/directory.js';
import {CoopRoom} from '../workers/coop/room.js';
import {COOP_CONFIG} from './coop-config.js';
import {validateStats,groupStats} from './coop-t7/stats.js';
import {MAX_TIME_S} from './plausible.js';
import {reply,bad,readBody,validId,directoryValue,PROTOCOL,sameOrigin,MAX_MESSAGE,size,validPartnerDex} from '../workers/coop/common.js';
import {sessionIdentity} from './halo-google.mjs';

export const HALO_COOP_BUILD='halo-0.3.37-alpha-coop-2';
const MAX_ROOMS=16,MAX_SOCKETS=64,MAX_RELAY_BYTES=262144,MAX_RELAY_QUEUE=384*1024,
  MAX_RELAY_PER_SECOND=120,MAX_RELAY_SECOND_BYTES=4*1024*1024,MAX_ENVELOPE=512*1024+4096;
export const HALO_COOP_LIMITS=Object.freeze({
  rooms:MAX_ROOMS,sockets:MAX_SOCKETS,pendingBytes:12*1024*1024,pendingMessages:256,
  socketPendingBytes:768*1024,socketPendingMessages:24,outboundBytes:8*1024*1024
});

// Reserve before retaining raw input in an async room queue. Closing a socket
// immediately frees unstarted buffers; an active operation keeps its
// reservation until it settles. Each reservation is released exactly once.
export function makePendingBudget(limits=HALO_COOP_LIMITS){
  let bytes=0,count=0;
  const socket=()=>{
    let localBytes=0,localCount=0,closed=false;
    const held=new Set();
    function release(entry){
      if(!held.delete(entry))return;
      bytes-=entry.bytes;count--;localBytes-=entry.bytes;localCount--;entry.raw=null;
    }
    return {
      reserve(raw){
        const n=raw.length;
        if(closed||!Number.isSafeInteger(n)||n<0||bytes+n>limits.pendingBytes||count>=limits.pendingMessages||
          localBytes+n>limits.socketPendingBytes||localCount>=limits.socketPendingMessages)return null;
        const entry={raw,bytes:n,active:false};held.add(entry);bytes+=n;count++;localBytes+=n;localCount++;return entry;
      },
      start(entry){if(closed||!held.has(entry))return null;entry.active=true;return entry.raw;},
      release,
      close(){closed=true;for(const entry of held)if(!entry.active)release(entry);}
    };
  };
  return {socket,usage:()=>({count,bytes})};
}
const clone=v=>v===undefined?undefined:structuredClone(v);
const request=(url,init)=>url instanceof Request?url:new Request(url,init);
const digest=x=>createHash('sha256').update(x).digest('hex');

// The directory's committed ordinary run is the only start authority. Its
// stable run ID is the client-side per-account dedupe fence; never let a
// peer mint, replace or replay someone else's admission through the relay.
function committedStart(payload,room,actor){
  const run=room.run,roster=run?.roster,members=payload.members;
  if(actor!==room.host||room.phase!=='playing'||room.mode!=='normal'||!validId(run?.id)||!Number.isSafeInteger(run.startedAt)||
    payload.boardRunId!==run.id||payload.host!==room.host||
    (Object.hasOwn(payload,'room')&&payload.room!==room.room)||
    !Array.isArray(roster)||roster.length<2||roster.length>4||
    !Array.isArray(members)||members.length!==roster.length||
    !Array.isArray(room.m)||room.m.length!==roster.length)return false;
  const allowed=new Set(['k','seed','host','members','boardRunId','room','runKey','runGen','connGen','megaJournal','relay8hz']);
  if(Object.keys(payload).some(key=>!allowed.has(key))||
    (Object.hasOwn(payload,'megaJournal')&&payload.megaJournal!==false)||
    roster.some(uid=>typeof uid!=='string')||new Set(roster).size!==roster.length)return false;
  const byUid=new Map(room.m.map(m=>[m.uid,m]));
  if(byUid.size!==roster.length||!roster.every(uid=>byUid.has(uid)))return false;
  const seen=new Set();
  for(const member of members){
    const live=byUid.get(member?.uid);
    if(!live||!member||Object.keys(member).length!==4||!['uid','name','dex','shiny'].every(key=>Object.hasOwn(member,key))||seen.has(live.uid)||member.dex!==live.dex||member.shiny!==live.shiny||member.name!==live.name)return false;
    seen.add(live.uid);
  }
  return seen.size===roster.length;
}


// The small Durable Object storage subset used by the native workers.
// Copy-on-read/write avoids sharing mutable records between operations.
class MemoryStorage {
  constructor(maxEntries,alarm){this.data=new Map();this.maxEntries=maxEntries;this.alarm=alarm;this.timer=null;this.at=null;}
  async get(key){return clone(this.data.get(key));}
  async put(key,value){if(!this.data.has(key)&&this.data.size>=this.maxEntries)bad('room-limit',429);this.data.set(key,clone(value));}
  async delete(key){return this.data.delete(key);}
  async list({prefix='',startAfter='',limit=Infinity}={}){return new Map([...this.data].filter(([k])=>k.startsWith(prefix)&&k>startAfter).sort(([a],[b])=>a.localeCompare(b)).slice(0,limit).map(([k,v])=>[k,clone(v)]));}
  async getAlarm(){return this.at;}
  async setAlarm(at){if(this.timer)clearTimeout(this.timer);this.at=at;this.timer=setTimeout(()=>{this.timer=null;this.at=null;Promise.resolve(this.alarm()).catch(()=>{});},Math.max(0,at-Date.now()));this.timer.unref();}
  async transaction(fn){return fn(this);} // CoopDirectory serializes its whole request queue, including alarms.
  stop(){if(this.timer)clearTimeout(this.timer);this.timer=null;this.at=null;}
}

class RoomContext {
  constructor(storage){this.storage=storage;this.sockets=new Set();this.chain=Promise.resolve();}
  blockConcurrencyWhile(fn){const p=this.chain.then(fn);this.chain=p.catch(()=>{});return p;}
  getWebSockets(){return [...this.sockets].filter(ws=>ws.readyState===WebSocket.OPEN);}
  acceptWebSocket(ws){this.sockets.add(ws);}
}

class NodeRoom extends CoopRoom {
  async attachNode(ws,ticket){
    const {self,room}=ticket;
    await directoryValue(this.env,'check',{room,uid:self.uid,token:self.token,epoch:self.epoch});
    await this.db.put('id',room);
    for(const old of this.ctx.getWebSockets())if(old.deserializeAttachment()?.uid===self.uid)old.close(4001,'replaced');
    this.ctx.acceptWebSocket(ws);
    this.attach(ws,{room,uid:self.uid,token:self.token,epoch:self.epoch,at:Date.now(),count:0,bytes:0});
    await directoryValue(this.env,'online',{room,uid:self.uid,token:self.token,epoch:self.epoch});
    this.send(ws,{t:'hello',uid:self.uid,host:ticket.host,epoch:self.epoch,v:ticket.v,p:ticket.p});
    const queue=await this.db.get('queue:'+self.uid)||[];
    await this.db.delete('queue:'+self.uid);
    for(const q of queue)if(q.until>Date.now()&&ticket.m.some(m=>m.uid===q.f))this.send(ws,{t:'sig',f:q.f,d:q.d});
    await this.broadcast();await this.db.setAlarm(Date.now()+30000);
  }
  async message(ws,raw){
    // Signaling keeps native caps. Gameplay relay has an independent, bounded
    // budget and never enters native signaling/queue logic.
    let m;
    if(typeof raw==='string'){
      try{m=JSON.parse(raw);}catch{}
    }
    if(m?.t==='sig'&&m.d?.vr){
      const a=ws.deserializeAttachment(),d=m.d,now=Date.now(),bytes=Buffer.byteLength(raw);
      if(!a||bytes>MAX_MESSAGE||!['offer','ack'].includes(d.vr)||Object.keys(d).length!==2||
        (!(Number.isSafeInteger(d.cid)&&d.cid>0)&&!(typeof d.cid==='string'&&/^[\w:.-]{1,96}$/.test(d.cid)))){
        return this.send(ws,{t:'error',why:'bad-signal'});
      }
      // Apply the original signaling rate budget to the virtual-channel handshake.
      if(now-a.at>=60000){a.at=now;a.count=0;a.bytes=0;}a.count++;a.bytes+=bytes;this.attach(ws,a);
      if(a.count>240||a.bytes>512*1024){ws.close(4008,'rate-limit');return;}
      try{
        const room=await directoryValue(this.env,'check',a);
        if(m.to===a.uid||!room.m.some(p=>p.uid===m.to)||(d.vr==='offer'&&a.uid!==room.host)||(d.vr==='ack'&&m.to!==room.host))
          return this.send(ws,{t:'error',why:'bad-target'});
        const target=this.ctx.getWebSockets().find(w=>{const t=w.deserializeAttachment();return t?.uid===m.to&&t.epoch===room.epochs.find(p=>p.uid===m.to)?.epoch;});
        if(target&&this.send(target,{t:'sig',f:a.uid,d:{vr:d.vr,cid:d.cid}}))return;
        // Same bounded queue as native SDP/ICE. No gameplay data is queued.
        const key='queue:'+m.to,queue=(await this.db.get(key)||[]).filter(q=>q.until>now);
        queue.push({f:a.uid,d:{vr:d.vr,cid:d.cid},until:now+60000});
        while(queue.length>256||size(queue)>65536)queue.shift();
        await this.db.put(key,queue);
      }catch(e){if([403,404].includes(e.status))ws.close(4003,e.code||'not-member');else this.send(ws,{t:'error',why:'room-unavailable'});}
      return;
    }
    if(m?.t!=='relay')return super.message(ws,raw);
    const a=ws.deserializeAttachment(),bytes=Buffer.byteLength(raw);
    if(!a||bytes>MAX_ENVELOPE||Object.keys(m).length!==4||
      typeof m.to!=='string'||!['ctl','state'].includes(m.channel)||typeof m.d!=='string'||Buffer.byteLength(m.d)>MAX_RELAY_BYTES){
      ws.close(4008,'relay-limit');return;
    }
    const now=Date.now(),r=ws.relayBudget||{at:now,count:0,bytes:0};
    if(now-r.at>=1000){r.at=now;r.count=0;r.bytes=0;}r.count++;r.bytes+=bytes;ws.relayBudget=r;
    if(r.count>MAX_RELAY_PER_SECOND||r.bytes>MAX_RELAY_SECOND_BYTES){ws.close(4008,'relay-limit');return;}
    let payload;try{payload=JSON.parse(m.d);}catch{return this.send(ws,{t:'error',why:'bad-relay'});}
    if(!payload||typeof payload!=='object'||Array.isArray(payload)||typeof payload.k!=='string'||payload.k.length>32||
      (m.channel==='state')!==['f','k'].includes(payload.k))return this.send(ws,{t:'error',why:'bad-relay'});
    try{
      const room=await directoryValue(this.env,'check',a);
      if(m.to===a.uid||!room.m.some(p=>p.uid===m.to)||(a.uid!==room.host&&m.to!==room.host))
        return this.send(ws,{t:'error',why:'bad-target'});
      if(payload.k==='start'&&!committedStart(payload,room,a.uid))
        return this.send(ws,{t:'error',why:'run-uncommitted'});
      const target=this.ctx.getWebSockets().find(w=>{const t=w.deserializeAttachment();return t?.uid===m.to&&t.epoch===room.epochs.find(p=>p.uid===m.to)?.epoch;});
      if(!target)return; // Never queue gameplay; peers reconnect/resync through their native protocol.
      // Reserve room for this serialized envelope within the process-wide
      // socket buffer budget. Drop state (native resync); a saturated reliable
      // control link is closed so the normal reconnect fence takes over.
      const outgoing={t:'relay',f:a.uid,d:m.d,channel:m.channel},outBytes=size(outgoing);
      if(target.bufferedAmount+outBytes>MAX_RELAY_QUEUE+MAX_ENVELOPE||
         (this.env.HALO_BUFFERED?.()||0)+outBytes>HALO_COOP_LIMITS.outboundBytes){
        if(m.channel==='ctl')target.close(4008,'relay-backpressure');return;
      }
      if(m.channel==='state'&&target.bufferedAmount>65536)return;
      this.send(target,outgoing);
    }catch(e){if([403,404].includes(e.status))ws.close(4003,e.code||'not-member');else this.send(ws,{t:'error',why:'room-unavailable'});}
  }
}

export function createHaloCoop(cfg,store,{enabled=false,build=HALO_COOP_BUILD}={}){
  const active=enabled===true&&cfg.enabled===true,rooms=new Map(),env={},pending=makePendingBudget();
  let directory;
  const ds=new MemoryStorage(4096,()=>directory.alarm());
  directory=new CoopDirectory({storage:ds,blockConcurrencyWhile:fn=>fn()},env);
  env.COOP_DIRECTORY={idFromName:name=>name,get:()=>({fetch:(url,init)=>directory.fetch(request(url,init))})};
  const dir=(action,body)=>directoryValue(env,action,body);
  let admissions=Promise.resolve();
  function createRoom(body){
    const result=admissions.then(async()=>{
      if((await ds.list({prefix:'room:',limit:MAX_ROOMS})).size>=MAX_ROOMS)bad('room-limit',429);
      return dir('create',body);
    });
    admissions=result.catch(()=>{});return result;
  }
  function roomFor(id){
    let room=rooms.get(id);
    if(room)return room;
    if(rooms.size>=MAX_ROOMS)bad('room-limit',429);
    const rs=new MemoryStorage(16,async()=>{
      await room.ctx.blockConcurrencyWhile(()=>room.alarm());
      if(!await rs.get('id')&&!room.ctx.sockets.size){rooms.delete(id);rs.stop();}
    });
    room=new NodeRoom(new RoomContext(rs),env);rooms.set(id,room);return room;
  }
  async function refresh(room){const r=rooms.get(room);if(r)await r.ctx.blockConcurrencyWhile(()=>r.broadcast());}
  env.COOP_ROOMS={idFromName:name=>name,get:id=>({fetch:(url,init)=>roomFor(id).fetch(request(url,init))})};
  async function identity(req,{permit=true,mutation=false}={}){
    if(!active)bad('coop-disabled',503);
    if(!sameOrigin(req,cfg))bad('origin',403);
    const i=await sessionIdentity(cfg,req,store);
    if(!i)bad('signed-out',401);
    if(mutation&&req.headers.get('X-Halo-Account')!==i.scope)bad('account-changed',409);
    // Domain-separated public peer identifier; never share account ID, verified
    // Google subject, account save scope, session hash or account email with peers.
    const uid=digest('halo-coop-peer:'+i.scope);
    const save=store.read(i.account).save;
    const nick=save?.profile?.nick||save?.nick;
    const name=typeof nick==='string'&&/^[\p{L}\p{N} _.-]{1,32}$/u.test(nick.trim())?nick.trim():'Spartan';
    if(permit)await dir('permit',{uid});
    return {i,me:{uid,name,aliases:[uid]}};
  }
  function checkVersion(b){if(b.v!==build||b.p!==PROTOCOL)bad('version',409);}
  const exact=(b,keys)=>Object.keys(b).length===keys.length&&keys.every(k=>Object.hasOwn(b,k));
  const publicOnly=value=>{const {self,epochs,...out}=value;return out;};
  function memberBody(b,me,room){
    if(Object.hasOwn(b,'dex')&&!validPartnerDex(b.dex))bad('bad-partner');
    const allowed=['v','p','dex','shiny','mode','region','difficulty','phoneHost','capacity','code','revision','ready','public'];
    return {...Object.fromEntries(allowed.filter(k=>Object.hasOwn(b,k)).map(k=>[k,b[k]])),...me,...(room?{room}:{})};
  }
  async function api(req){
    try{
      const u=new URL(req.url),route=u.pathname.replace(/^\/api\/coop\/?/,''),method=req.method;
      if(route==='config'&&method==='GET'){
        if(!active)return reply(200,{...COOP_CONFIG,build,beta:{enabled:false,allowed:false},turn:{available:false},privateOnly:true,relaySocket:false});
        const {me}=await identity(req);
        return reply(200,{...COOP_CONFIG,build,beta:{enabled:true,allowed:true},turn:{available:false},privateOnly:true,relaySocket:true,self:{uid:me.uid,name:me.name}});
      }
      const {me}=await identity(req,{mutation:method==='POST'});
      if(!['GET','POST'].includes(method))bad('method',405);
      const b=method==='POST'?await readBody(req):null;
      if(route==='rooms'&&method==='POST'){
        checkVersion(b);if(b.mode&&b.mode!=='normal')bad('normal-runs-only');
        return reply(201,{...await createRoom(memberBody(b,me)),self:{uid:me.uid,name:me.name}});
      }
      if(route==='join'&&method==='POST'){
        checkVersion(b);const code=typeof b.code==='string'?b.code.trim().toUpperCase():'';
        const {room}=await dir('lookup',{code});
        // Explicit code entry is not the membership recovery route. The directory
        // may refuse a second connection for this authenticated account atomically.
        return reply(200,{...await dir('join',{...memberBody({...b,code},me,room),explicitHaloInvite:true}),self:{uid:me.uid,name:me.name}});
      }
      if(route==='turn'&&['GET','POST'].includes(method)){
        const room=u.searchParams.get('room');if(!validId(room))bad('no-room',404);
        await dir('check',{room,uid:me.uid});
        // No external STUN/TURN provider; same-origin relay is a separate, authenticated transport.
        return reply(200,{iceServers:[],expiresAt:Date.now()+3600000});
      }
      if(route==='hoststats'&&method==='POST'){
        if(!validId(b.room))bad('no-room',404);const value=await dir('check',{room:b.room,uid:me.uid});
        if(value.host!==me.uid)bad('not-host',403);
        // A host cannot fabricate a roster or recover a departed account's
        // result. If a run's member was removed before submission, keep the
        // native neutral/unavailable result. This route never writes rewards.
        const members=new Map(value.m.map(m=>[m.uid,m.name])),roster=b.roster;
        if(!Array.isArray(roster)||roster.length<2||roster.length>4||roster.length!==members.size||new Set(roster.map(e=>e?.uid)).size!==roster.length||!roster.every(e=>members.has(e?.uid)))bad('roster',409);
        if(!Number.isSafeInteger(b.elapsedMs)||b.elapsedMs<0||b.elapsedMs>MAX_TIME_S*1000)return reply(400,{error:'hoststats-invalid',reasons:['elapsed-ms']});
        const rows=[],reasons=new Set();
        for(const e of roster){const checked=validateStats(e.stats,{elapsedMs:b.elapsedMs,rosterSize:roster.length,env});if(checked.ok)rows.push({uid:e.uid,name:members.get(e.uid),stats:checked.value});else for(const reason of checked.reasons)reasons.add(reason);}
        if(reasons.size)return reply(400,{error:'hoststats-invalid',reasons:[...reasons]});
        const {players,totals}=groupStats(rows);
        return reply(200,{mode:'beta0-host',status:'host-final',acceptedByServer:false,configVersion:COOP_CONFIG.version,elapsedMs:b.elapsedMs,players,totals});
      }
      const match=/^room\/([a-f0-9]{32})(?:\/(join|leave|lobby|mega))?$/.exec(route);
      if(!match)bad('not-found',404);
      const [,room,action]=match;
      if(!action&&method==='GET')return reply(200,publicOnly(await dir('check',{room,uid:me.uid})));
      if(!action||method!=='POST')bad('method',405);
      if(action==='join'){
        checkVersion(b); // Never admit by raw room ID alone: native directory checks invitation or membership.
        return reply(200,{...await dir('join',memberBody(b,me,room)),self:{uid:me.uid,name:me.name}});
      }
      if(action==='leave'){const value=await dir('leave',{room,uid:me.uid});await refresh(room);return reply(200,value);}
      if(action==='lobby'){
        checkVersion(b);if(b.public===true)bad('private-only',403);
        const value=await dir('lobby',{...memberBody(b,me,room),haloRequireOnline:true});await refresh(room);return reply(200,value);
      }
      // The original ordinary run lock uses the /mega route for prepare/commit.
      // No Mega authorizations, reward claims, rank writes or PvP are admitted.
      checkVersion(b);
      const fields={prepare:['key','revision','configVersion'],'commit-run':['runId'],'cancel-run':['runId'],'finish-run':['runId'],'abandon-prepare':['key']}[b.op];
      if(b.mv!=='coop-mega/1'||!fields||!exact(b,['v','p','mv','op',...fields]))bad('mega-schema');
      const view=await dir('check',{room,uid:me.uid});
      if(view.host!==me.uid)bad('host-only',403);
      if(b.op==='prepare'){
        if(!/^ord-[a-zA-Z0-9_-]{1,60}$/.test(b.key||'')||!Number.isSafeInteger(b.revision)||b.revision<1||b.configVersion!==COOP_CONFIG.version)bad('mega-schema');
        const value=await dir('prepare-run',{room,uid:me.uid,key:b.key,revision:b.revision,configVersion:b.configVersion});
        await refresh(room);return reply(200,{mv:b.mv,room,run:value.run});
      }
      if(b.op==='abandon-prepare'){
        const value=await dir('abandon-prepare',{room,uid:me.uid,key:b.key});
        await refresh(room);return reply(200,{mv:b.mv,room,phase:value.phase,run:value.run});
      }
      if(!validId(b.runId)||view.run?.id!==b.runId)bad('run-mismatch',409);
      const startedAt=view.run.startedAt??Math.max(Date.now(),view.run.preparedAt);
      const value=await dir(b.op,{room,uid:me.uid,runId:b.runId,...(b.op==='commit-run'?{startedAt}:{})});
      await refresh(room);
      if(b.op==='commit-run'){
        const current=await dir('check',{room,uid:me.uid});
        return reply(200,{mv:b.mv,room,run:current.run,members:current.epochs,roomRevision:current.revision});
      }
      return reply(200,{mv:b.mv,room,phase:value.phase,run:value.run});
    }catch(e){return reply(e.status||503,{error:e.code||'coop-unavailable',...(e.room?{room:e.room}:{})});}
  }

  const wss=new WebSocketServer({noServer:true,perMessageDeflate:false,maxPayload:MAX_ENVELOPE});
  env.HALO_BUFFERED=()=>[...wss.clients].reduce((n,ws)=>n+ws.bufferedAmount,0);
  const closeHttp=(socket,status)=>{if(!socket.destroyed){socket.write('HTTP/1.1 '+status+' Refused\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');socket.destroy();}};
  let shuttingDown=false;
  function attach(server){
    server.on('upgrade',async(req,socket,head)=>{
      socket.on('error',()=>{});
      try{
        if(shuttingDown||!active)bad('coop-disabled',503);
        if(!req.url?.startsWith('/')||req.url.startsWith('//')||req.headers.host!==new URL(cfg.origin).host)bad('origin',403);
        const u=new URL(req.url,cfg.origin),m=/^\/api\/coop\/room\/([a-f0-9]{32})$/.exec(u.pathname);
        if(!m||req.headers.origin!==cfg.origin)bad('origin',403);
        if(wss.clients.size>=MAX_SOCKETS)bad('room-limit',429);
        const {i,me}=await identity(new Request(u,{headers:req.headers}));
        if(u.searchParams.get('uid')!==me.uid)bad('account-changed',409);
        checkVersion({v:u.searchParams.get('v'),p:Number(u.searchParams.get('p'))});
        const ticket=await dir('connect',{room:m[1],...me,v:build,p:PROTOCOL}),room=roomFor(m[1]);
        // Authentication may lapse while waiting for the directory.
        if(!store.sessionMatches(i.hash,i.account,Date.now()))bad('signed-out',401);
        if(shuttingDown||wss.clients.size>=MAX_SOCKETS)bad('room-limit',429);
        wss.handleUpgrade(req,socket,head,ws=>{
          let attachment=null;
          ws.serializeAttachment=a=>{attachment=clone(a);};ws.deserializeAttachment=()=>clone(attachment);
          const budget=pending.socket();
          const signedIn=()=>{try{return store.sessionMatches(i.hash,i.account,Date.now());}catch{return false;}};
          ws.on('message',(raw,binary)=>{
            if(!signedIn()){ws.close(4003,'signed-out');return;}
            if(binary){ws.close(4008,'bad-message');return;}
            const entry=budget.reserve(raw);
            if(!entry){ws.close(4008,'relay-limit');return;}
            room.ctx.blockConcurrencyWhile(async()=>{
              const next=budget.start(entry);
              if(next&&ws.readyState===WebSocket.OPEN&&signedIn())await room.message(ws,next.toString('utf8'));
            }).catch(()=>ws.close(1011,'room-unavailable')).finally(()=>budget.release(entry));
          });
          ws.on('close',(code,why)=>{
            budget.close();
            room.ctx.sockets.delete(ws);
            room.ctx.blockConcurrencyWhile(()=>room.webSocketClose(ws,code,why.toString(),true)).catch(()=>{});
          });
          ws.on('error',()=>ws.terminate());
          const authTimer=setInterval(()=>{if(!signedIn())ws.close(4003,'signed-out');},10000);authTimer.unref();
          ws.once('close',()=>clearInterval(authTimer));
          room.ctx.blockConcurrencyWhile(()=>room.attachNode(ws,ticket)).catch(()=>ws.close(4003,'not-member'));
        });
      }catch(e){closeHttp(socket,e.status||503);}
    });
  }
  function close(){shuttingDown=true;ds.stop();for(const r of rooms.values())r.db.stop();for(const ws of wss.clients)ws.terminate();wss.close();}
  return {api,attach,close};
}
