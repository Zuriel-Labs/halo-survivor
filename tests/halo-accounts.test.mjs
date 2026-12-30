import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,randomBytes,createHash} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openStore} from '../server/halo-store.mjs';
import {haloConfig,GOOGLE_ENDPOINTS,googleIdentity,seal} from '../server/halo-google.mjs';
import {createApi} from '../server/halo-api.mjs';
const origin='https://halo-test.invalid';
const config=haloConfig({PUBLIC_ORIGIN:origin,GOOGLE_LOGIN:'true',GOOGLE_CLIENT_ID:'synthetic-client',GOOGLE_CLIENT_SECRET:'synthetic-secret',GOOGLE_ID_SECRET:'fixture-id-key-'.repeat(4),SESSION_SECRET:'fixture-session-key-'.repeat(4)});
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'fixture',alg:'RS256'};
const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
function token(sub,nonce,now,override={}){
  const header=encode({alg:'RS256',kid:'fixture'}),claims=encode({iss:'https://accounts.google.com',aud:config.clientId,iat:Math.floor(now/1000),exp:Math.floor(now/1000)+3600,sub,nonce,...override});
  const signed=header+'.'+claims;
  return signed+'.'+sign('RSA-SHA256',Buffer.from(signed),privateKey).toString('base64url');
}
function jar(response,base=''){
  const m=new Map(base.split(/; */).filter(Boolean).map(x=>[x.split('=')[0],x.substring(x.indexOf('=')+1)]));
  for(const line of response.headers.getSetCookie()){
    const [nameValue]=line.split(';');const i=nameValue.indexOf('=');
    if(/Max-Age=0(?:;|$)/.test(line))m.delete(nameValue.slice(0,i));else m.set(nameValue.slice(0,i),nameValue.slice(i+1));
  }
  return [...m].map(([k,v])=>k+'='+v).join('; ');
}

test('synthetic OAuth state/PKCE, two accounts, revisioned save isolation, logout, invalid/expired sessions',async()=>{
  const store=openStore(':memory:');let now=Date.now(), tokenForCode=new Map();
  const fetchImpl=async(url,opts)=>{
    if(url===GOOGLE_ENDPOINTS.jwks)return Response.json({keys:[jwk]});
    if(url===GOOGLE_ENDPOINTS.token){
      const fields=new URLSearchParams(opts.body), fixture=tokenForCode.get(fields.get('code'));
      if(!fixture||fields.get('redirect_uri')!==origin+'/api/auth/google/callback')return new Response(null,{status:400});
      const challenge=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(fields.get('code_verifier')))).toString('base64url');
      if(challenge!==fixture.challenge)return new Response(null,{status:400});
      tokenForCode.delete(fields.get('code'));
      return Response.json({id_token:fixture.jwt,access_token:'fixture-not-stored'});
    }
    throw Error('No real Google network in fixture');
  };
  const api=createApi(config,store,{fetchImpl,now:()=>now});
  const get=(path,cookie='')=>api(new Request(origin+path,{headers:{Cookie:cookie}}));
  const put=(cookie,scope,rev,save,from=origin)=>api(new Request(origin+'/api/save',{method:'PUT',headers:{Cookie:cookie,Origin:from,'Content-Type':'application/json','X-Halo-Account':scope},body:JSON.stringify({rev,save})}));
  async function login(sub,code,override={}){
    const start=await get('/api/auth/google/start');assert.equal(start.status,302);
    const target=new URL(start.headers.get('location'));assert.equal(target.origin,'https://accounts.google.com');assert.equal(target.searchParams.get('scope'),'openid');
    for(const line of start.headers.getSetCookie()){assert.match(line,/HttpOnly/);assert.match(line,/; Secure/);assert.match(line,/SameSite=Lax/);}
    tokenForCode.set(code,{challenge:target.searchParams.get('code_challenge'),jwt:token(sub,target.searchParams.get('nonce'),now,override)});
    const cookie=jar(start), state=target.searchParams.get('state');
    const bad=await get('/api/auth/google/callback?code='+code+'&state=bad',cookie);
    assert.match(bad.headers.get('location'),/reason=state/);
    const end=await get('/api/auth/google/callback?code='+code+'&state='+state,cookie);
    return {end,cookie:jar(end,cookie)};
  }
  try {
    const a=await login('fake-alice','a');assert.match(a.end.headers.get('location'),/status=ok/);
    const b=await login('fake-bob','b');assert.match(b.end.headers.get('location'),/status=ok/);
    const wrong=await login('fake-mallory','m',{nonce:'wrong'});
    assert.match(wrong.end.headers.get('location'),/reason=token/);
    await login('fake-eve','e',{aud:'incorrect-client'}).then(x=>assert.match(x.end.headers.get('location'),/reason=token/));
    const sa=await (await get('/api/save',a.cookie)).json(),sb=await (await get('/api/save',b.cookie)).json();
    assert.notEqual(sa.scope,sb.scope);assert.equal(sa.rev,0);assert.equal(sb.rev,0);
    const one={v:3,created:1,updated:2,stats:{runs:3},tickets:{t1:5,t10:1}},two={v:3,created:3,updated:4,stats:{runs:7},tickets:{t1:7,t10:6}};
    assert.equal((await put(a.cookie,sa.scope,0,one)).status,200);
    assert.equal((await put(b.cookie,sb.scope,0,two)).status,200);
    assert.equal((await put(b.cookie,sa.scope,1,one)).status,409);
    assert.equal((await put(a.cookie,sa.scope,0,two)).status,409);
    assert.equal((await put(a.cookie,sa.scope,1,two,'https://bad.invalid')).status,403);
    assert.deepEqual((await (await get('/api/save',a.cookie)).json()).save,one);
    assert.deepEqual((await (await get('/api/save',b.cookie)).json()).save,two);
    const aAgain=await login('fake-alice','a2');
    assert.equal((await (await get('/api/save',aAgain.cookie)).json()).scope,sa.scope);
    assert.deepEqual((await (await get('/api/save',aAgain.cookie)).json()).save,one);
    // New client spent ten of the 15 legacy vouchers. An older concurrent reader
    // presenting its previously valid legacy ledger may not restore the ten-token.
    const spent={...one,updated:3,tickets:{t1:5,t10:0}};
    assert.equal((await put(aAgain.cookie,sa.scope,1,spent)).status,200);
    assert.equal((await put(a.cookie,sa.scope,1,one)).status,409);
    assert.deepEqual((await (await get('/api/save',a.cookie)).json()).save,spent);
    assert.deepEqual((await (await get('/api/save',b.cookie)).json()).save,two);
    assert.equal((await (await get('/api/save','__Host-halo_session=invalid')).json()).signedIn,false);
    const logout=await api(new Request(origin+'/api/auth/logout',{method:'POST',headers:{Cookie:a.cookie,Origin:origin,'X-Halo-Account':sa.scope}}));
    assert.equal(logout.status,200);assert.match(logout.headers.getSetCookie()[0],/Max-Age=0/);
    assert.equal((await (await get('/api/save',a.cookie)).json()).signedIn,false);
    assert.equal((await put(a.cookie,sa.scope,1,one)).status,401);
    now+=91*24*3600*1000;
    assert.equal((await (await get('/api/save',b.cookie)).json()).signedIn,false);
  }finally{store.close();}
});
test('missing configuration fails closed',async()=>{
  const cfg=haloConfig({PUBLIC_ORIGIN:origin,GOOGLE_LOGIN:'true'}),store=openStore(':memory:');
  try{const api=createApi(cfg,store);
    assert.deepEqual(await (await api(new Request(origin+'/api/config'))).json(),{googleLogin:false});
    assert.equal((await api(new Request(origin+'/api/save'))).status,404);
    assert.equal((await api(new Request('https://foreign.invalid/api/config'))).status,403);
  }finally{store.close();}
});

test('SQLite account save survives close/reopen without changing another account',()=>{
 const dir=mkdtempSync(join(tmpdir(),'halo-fixture-'));const path=join(dir,'test.sqlite');
 try{
  let store=openStore(path);assert.equal(store.write('fixture-a',{created:1,updated:2,value:3},0,2),true);
  assert.equal(store.write('fixture-b',{created:3,updated:4,value:7},0,4),true);
  store.close();store=openStore(path);
  assert.equal(store.read('fixture-a').save.value,3);assert.equal(store.read('fixture-b').save.value,7);
  assert.equal(store.write('fixture-a',{value:9},0,5),false);assert.equal(store.read('fixture-b').rev,1);
  store.close();
 }finally{rmSync(dir,{recursive:true,force:true});}
});

// Explicit conflict resolution compares exact server bytes and revision. Ordinary
// saves keep the established monotonic paid-rank compatibility rule.
test('explicit compared conflict CAS is exact and keeps ordinary paid armor protection',async()=>{
 const store=openStore(':memory:'),api=createApi(config,store),now=Date.now();
 const session=async label=>{const account=await googleIdentity(label,config.idSecret),sid=randomBytes(32).toString('hex'),e=now+60000;store.createSession(createHash('sha256').update(sid).digest('hex'),account,e,now);const cookie='__Host-halo_session='+await seal(config.sessionSecret,'session',{a:account,sid,e});const state=await(await api(new Request(origin+'/api/save',{headers:{Cookie:cookie}}))).json();return {cookie,scope:state.scope,account}};
 const put=(u,rev,save,resolution,scope=u.scope,from=origin)=>api(new Request(origin+'/api/save',{method:'PUT',headers:{Cookie:u.cookie,Origin:from,'Content-Type':'application/json','X-Halo-Account':scope,'X-Halo-Armory-Version':'1'},body:JSON.stringify({rev,save,...(resolution===undefined?{}:{resolution})})}));
 const digest=save=>createHash('sha256').update(JSON.stringify(save)).digest('hex');
 try{
  const a=await session('tab-exact-a'),b=await session('tab-exact-b');
  const high={v:3,created:10,updated:20,armorUpg:{atk:5},speciesUpg:{4:{atk:5}},tickets:{t1:5,t10:1},stats:{runs:4}},low={...high,updated:21,armorUpg:{atk:1},speciesUpg:{4:{atk:1}},tickets:{t1:2,t10:3},stats:{runs:2}};
  assert.equal((await put(a,0,high)).status,200);assert.equal((await put(b,0,{...high,created:99})).status,200);
  const original=store.read(a.account),other=store.read(b.account);
  // Existing exact approval never authorizes restoring lower paid ranks.
  const lower={...original.save,updated:21,armorUpg:{atk:1},speciesUpg:{4:{atk:1}},tickets:low.tickets,stats:low.stats};
  assert.equal((await put(a,1,lower)).status,409);
  const existing=store.read(a.account);
  assert.equal((await put(a,1,lower,{mode:'replace-compared',previous:'0'.repeat(64)})).status,409);
  const exact={mode:'replace-compared',previous:digest(existing.save)};
  const selectedCopy={...existing.save,updated:22,tickets:low.tickets,stats:low.stats};
  assert.equal((await put(a,0,selectedCopy,exact)).status,409);assert.equal((await put(b,1,selectedCopy,exact,a.scope)).status,409);assert.equal((await put(a,1,selectedCopy,exact,a.scope,'https://other.invalid')).status,403);assert.equal((await put(a,1,selectedCopy,{mode:'wrong',previous:exact.previous})).status,400);
  assert.deepEqual(store.read(a.account),existing);assert.equal((await put(a,1,lower,exact)).status,409);assert.equal((await put(a,1,selectedCopy,exact)).status,200);
  const selected=await(await api(new Request(origin+'/api/save',{headers:{Cookie:a.cookie}}))).json();assert.deepEqual(selected.save,selectedCopy);assert.equal(selected.rev,2);assert.deepEqual(store.read(b.account),other);
  assert.equal((await put(a,2,{...selectedCopy,updated:23,armorUpg:{atk:0}})).status,200);assert.equal(store.read(a.account).save.armorUpg.atk,5);

 }finally{store.close()}
});
