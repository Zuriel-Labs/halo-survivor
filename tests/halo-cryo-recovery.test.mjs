import test from 'node:test';
import assert from 'node:assert/strict';
// Load the same native modules used by the upstream server settlement,
// without requiring unavailable upstream hosted administration modules.
globalThis.G = { L:k=>k };
for (const mod of ['core/proto-config','core/util','data/pokedex','data/sprites-meta','data/regions','systems/copies','systems/ivev','systems/gacha','data/moves','data/achievements','data/missions','data/enemies','data/eggs','net/ranking','systems/eggs','systems/mastery','systems/research','systems/progress','systems/economy']) await import('../js/'+mod+'.js');
G.U.TYPE_NAME=Object.fromEntries(Object.keys(G.U.TYPE_COLOR).map(t=>[t,t]));
G.Sprites={hasShiny:dex=>!!G.SPRITE_META[dex]?.sh};
const withCoopSettlement=fn=>fn(G);


const blank = eggs => ({coins:0,owned:{},shiny:{},eggs,stats:{runs:0,totalKills:0,bestTime:0,bestLevel:0,coinsEarned:0},ach:{},missions:{},lab:{},research:{},researchKo:{},koByDex:{},itemsUnlocked:{}});
test('exact thresholds, migration across all queues, ready results and metadata preserved',async()=>{
 await withCoopSettlement(G=>{
  assert.deepEqual(Object.values(G.EGG_TIERS).map(t=>t.kills),[100,200,400]);
  const s=blank({distance:17000,slots:[{tier:'common',steps:500.5,fixedDex:4},{tier:'rare',steps:2000},{tier:'ultra',kills:20,steps:4000}],ready:[{tier:'ultra',steps:4000,fixedDex:150}],waiting:[{tier:'rare',steps:10,kind:'dark',shinyX:3,source:'gift'}],hatched:[{dex:4,shiny:false,isNew:true}]});
  const e=G.Eggs.ensure(s);
  assert.ok(Math.abs(e.slots[0].kills-25.025)<1e-12);assert.deepEqual(e.slots.slice(1).map(p=>p.kills),[100,20]);assert.equal(e.ready[0].kills,200);assert.equal(e.waiting[0].kills,.5);
  assert.equal(e.slots[0].fixedDex,4);assert.equal(e.ready[0].fixedDex,150);assert.equal(e.waiting[0].shinyX,3);assert.equal(e.waiting[0].source,'gift');
  assert.equal(e.distance,17000);assert.deepEqual(e.hatched,[{dex:4,shiny:false,isNew:true}]);assert.deepEqual(s.owned,{});
  const serialized=JSON.stringify(s);
  assert.equal(JSON.stringify(G.Eggs.ensure(JSON.parse(serialized)).slots),JSON.stringify(e.slots));
  assert.deepEqual(G.Eggs.advance(s,0),[]);assert.equal(JSON.stringify(s),serialized);
  assert.deepEqual(G.Eggs.advance(s,-1),[]);assert.deepEqual(G.Eggs.advance(s,NaN),[]);
  for(const queue of [e.slots,e.ready,e.waiting])assert.ok(queue.every(p=>!('steps' in p)));
 });
});
test('simultaneous kill credit, fractional completion, existing ready and gift queue priority, cargo starts at zero',async()=>{
 await withCoopSettlement(G=>{
  const s=blank({slots:[{tier:'common',steps:1990,fixedDex:4},{tier:'rare',kills:198.25,fixedDex:7,fixedShiny:false},{tier:'ultra',kills:397,fixedDex:150}],ready:[{tier:'common',kills:10,fixedDex:1}],waiting:[{tier:'rare',kills:50,fixedDex:25,fixedShiny:true}],hatched:[]});
  const results=G.Eggs.advance(s,3,()=>.9);
  assert.deepEqual(results.map(r=>r.dex),[4,7,150]);assert.equal(results[0].research,true);
  assert.deepEqual(s.eggs.slots.map(p=>[p.fixedDex,p.kills]),[[1,12],[25,51]]);
  assert.equal(s.eggs.hatched.length,3);assert.equal(s.owned[4].got,1);
  G.Eggs.finish(s,[{tier:'common'}]);assert.deepEqual(s.eggs.slots[2],{tier:'common',kills:0});
  let balance=s.coins;G.Eggs.finish(s,[{tier:'ultra'}]);assert.equal(s.coins-balance,1200);
  assert.equal(G.Eggs.advance(s,1,()=>.9).length,0);assert.equal(s.eggs.slots[0].kills,13);
  assert.equal(s.eggs.slots[1].kills,52);assert.equal(s.eggs.slots[2].kills,1);
 });
});
test('normal server settlement credits kills before current run cargo; research and reward IDs unchanged',async()=>{
 const save=blank({slots:[{tier:'common',steps:1900,fixedDex:4}],hatched:[],waiting:[]});
 const totals={time:60,kills:5,bosses:0,minis:0,level:1,goldTotal:0,coins:0,ko:{},bossKills:[],legendWins:[],megaKills:[],megaForms:[],newSeen:[],legends:0,shinies:0,evo:0,types:['normal'],hardReward:0,t1:0,t10:0,eggCargo:['rare'],judge:null};
 const player={...totals,starterDex:4,evolutionStage:0,mon:{types:totals.types}};
 G.DB={save,commit(){}};
 G.Eco.resetRunCounters(player);
 G.Eco.settleRunRewards(save,player,totals.time,{coop:true,megaMode:false,region:null,shinies:0,now:Date.now(),silent:true,eggCargo:totals.eggCargo.map(tier=>({tier}))});
 assert.equal(save.stats.totalKills,5);assert.equal(save.stats.runs,1);
 assert.equal(save.eggs.hatched[0].dex,4);assert.equal(save.owned[4].got,1);
 assert.deepEqual(save.eggs.slots,[{tier:'rare',kills:0}]);
});

test('current Halo API persists a real settled recovery payload under synthetic signed-in account, rejects stale replay',async()=>{
 await import('../js/data/halo-roster-runtime.js');await import('../js/data/halo-player-roster.js');
 const {generateKeyPairSync,sign}=await import('node:crypto');
 const {openStore}=await import('../server/halo-store.mjs');
 const {haloConfig,GOOGLE_ENDPOINTS}=await import('../server/halo-google.mjs');
 const {createApi}=await import('../server/halo-api.mjs');
 const origin='https://halo-cryo-api.invalid', now=Date.now();
 const config=haloConfig({PUBLIC_ORIGIN:origin,GOOGLE_LOGIN:'true',GOOGLE_CLIENT_ID:'synthetic-client',GOOGLE_CLIENT_SECRET:'synthetic-secret',GOOGLE_ID_SECRET:'fixture-id-key-'.repeat(4),SESSION_SECRET:'fixture-session-key-'.repeat(4)});
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048}),jwk={...publicKey.export({format:'jwk'}),kid:'fixture',alg:'RS256'};
 const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 let challenge,nonce;
 const fetchImpl=async(url,opts)=>{
  if(url===GOOGLE_ENDPOINTS.jwks)return Response.json({keys:[jwk]});
  if(url===GOOGLE_ENDPOINTS.token){
   const fields=new URLSearchParams(opts.body);
   const derived=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(fields.get('code_verifier')))).toString('base64url');
   assert.equal(derived,challenge);
   const msg=encode({alg:'RS256',kid:'fixture'})+'.'+encode({iss:'https://accounts.google.com',aud:config.clientId,iat:Math.floor(now/1000),exp:Math.floor(now/1000)+3600,sub:'fake-cryo-recovery-account',nonce});
   return Response.json({id_token:msg+'.'+sign('RSA-SHA256',Buffer.from(msg),privateKey).toString('base64url')});
  }
  throw Error('No real external network');
 };
 const store=openStore(':memory:');
 try {
  const api=createApi(config,store,{fetchImpl,now:()=>now});
  const get=(path,cookie='')=>api(new Request(origin+path,{headers:{Cookie:cookie}}));
  const start=await get('/api/auth/google/start');assert.equal(start.status,302);
  const target=new URL(start.headers.get('location'));challenge=target.searchParams.get('code_challenge');nonce=target.searchParams.get('nonce');
  const cookie0=start.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ');
  const login=await get('/api/auth/google/callback?code=fixture&state='+target.searchParams.get('state'),cookie0);
  assert.match(login.headers.get('location'),/status=ok/);
  const cookie=login.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ');
  const read=async()=>await (await get('/api/save',cookie)).json(),profile=await read();
  assert.equal(profile.signedIn,true);assert.equal(profile.rev,0);
  const put=(save,rev)=>api(new Request(origin+'/api/save',{method:'PUT',headers:{Cookie:cookie,Origin:origin,'X-Halo-Account':profile.scope,'X-Halo-Armory-Version':'1','X-Halo-Copy-Version':'1','X-Halo-Roster-Version':'1','Content-Type':'application/json'},body:JSON.stringify({save,rev})}));
  const save=blank({slots:[{tier:'common',steps:1990,fixedDex:25,fixedShiny:false},{tier:'rare',steps:1000}],hatched:[],waiting:[]});
  save.created=now;save.updated=now;
  assert.equal((await put(save,0)).status,200);
  const received=(await read()).save;
  const player={kills:3,bosses:0,minis:0,level:1,goldTotal:0,coins:0,ko:{},bossKills:[],legendWins:[],megaKills:[],megaForms:[],newSeen:[],evolutionStage:0,starterDex:4,mon:{types:['normal']}};
  G.DB={save:received,commit(){}};
  G.Eco.resetRunCounters(player);
  G.Eco.settleRunRewards(received,player,40,{coop:true,megaMode:false,region:null,shinies:0,now,silent:true,eggCargo:[]});
  received.updated++;
  assert.equal((await put(received,1)).status,200);
  const accepted=await read();assert.equal(accepted.rev,2);assert.equal(accepted.save.eggs.hatched.length,1);
  assert.equal(accepted.save.eggs.slots[0].kills,53);const issued=G.PlayerRoster.resolve(25);assert.equal(accepted.save.owned[issued].got,1);assert.equal(accepted.save.owned[25],undefined);
  assert.equal((await put(received,1)).status,409);assert.equal((await put(save,0)).status,409);
  assert.deepEqual(await read(),accepted);
 }finally{store.close();}
});
