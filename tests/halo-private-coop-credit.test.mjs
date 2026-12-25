import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

// Exercise the actual private admission and existing local journal code in an
// isolated VM; no server accounts, storage, or gameplay secrets.
const coop=readFileSync(new URL('../js/net/coop.js',import.meta.url),'utf8');
const game=readFileSync(new URL('../js/game.js',import.meta.url),'utf8');
const take=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const map=new Map(),id='a'.repeat(32),room='b'.repeat(32);
const host='fixture-host',guest='fixture-guest';
const fixture=()=>{
  const G={COOP_CONFIG:{relaySocket:true},Cloud:{coopRewards:false},HaloAccount:{signedIn:true},Net:{uid:host,roomId:room,hostUid:host,slow:()=>false,viaTurn:()=>false,info:()=>({transport:'websocket',rtt:1})},Signal:{uid:host,run:{id,startedAt:1,roster:[host,guest]}},DB:{save:{created:1},binding:()=>1}};
  const ctx=vm.createContext({G,localStorage:{getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)}});
  vm.runInContext(take(coop,'  function privateRewardKey(cfg)','  function accountKey()')+take(game,"  const COOP_JOURNAL_KEY","  /* T025 A1: the run end")+take(coop,'  const RATE_FAST','  const NEAR'),ctx);
  const cfg={boardRunId:id,host,members:[{uid:host},{uid:guest}],room};
  const key=()=>ctx.privateRewardKey(cfg),claim=k=>ctx.claimCoopReward(k,'end');
  return {G,ctx,cfg,key,claim};
};
test('private receipt uses same committed run and independent member namespace, even same local save.created',()=>{
  map.clear();const {G,key,claim}=fixture();
  const a=key();assert.equal(a,'halo-private:'+host+':'+id);
  assert.equal(claim(a),true);assert.equal(claim(a),false);assert.ok(G.DB.save.coopCredited[a]);
  // Different account, same physical local storage, same millisecond save line
  // and boardRunId. A hit in the first user's journal is not a second user's.
  G.DB.save={created:1};G.Net.uid=G.Signal.uid=guest;
  const b=key();assert.notEqual(a,b);assert.equal(claim(b),true);assert.equal(claim(b),false);assert.deepEqual(Object.keys(G.DB.save.coopCredited),[b]);
  // Reload the original account save: even without the in-memory marker, the
  // prior journal refuses the same credit (normal saved copy has both).
  G.DB.save={created:1};G.Net.uid=G.Signal.uid=host;assert.equal(claim(key()),false);
});
test('invalid identity, room, uncommitted or mismatched run cannot fall back to legacy reward',()=>{
  const f=fixture(),{G,cfg,key}=f;
  for(const [obj,prop,bad] of [
    [G.HaloAccount,'signedIn',false],[G.Net,'uid','intruder'],[G.Net,'roomId','other'],
    [cfg,'boardRunId','forged'],[cfg,'room','wrong'],[cfg,'host','wrong'],
    [G.Signal,'run',null],[G.Signal,'run',{id:'c'.repeat(32),startedAt:1,roster:[host]}],
    [G.Signal,'run',{id,roster:[host]}],[G.Signal,'run',{id,startedAt:1,roster:[guest]}]]){
    const saved=obj[prop];obj[prop]=bad;assert.equal(key(),null,prop);obj[prop]=saved;
  }
  G.COOP_CONFIG.relaySocket=false;assert.equal(key(),undefined);G.COOP_CONFIG.relaySocket=true;
  G.COOP_CONFIG.a1Handoff=true;assert.equal(key(),undefined);G.COOP_CONFIG.a1Handoff=false;
  cfg.megaBinding={run:id};assert.equal(key(),undefined);delete cfg.megaBinding;
  G.Cloud.coopRewards=true;assert.equal(key(),undefined);
});
test('relay gets 4 Hz while existing direct, slow and TURN rates remain native',()=>{
 const {G,ctx}=fixture();
 assert.equal(vm.runInContext("rateFor('other')",ctx),.25);
 G.Net.info=()=>({rtt:1,transport:'webrtc'});assert.equal(vm.runInContext("rateFor('other')",ctx),1/15);
 G.Net.slow=()=>true;assert.equal(vm.runInContext("rateFor('other')",ctx),1/3);
 G.Net.slow=()=>false;G.Net.viaTurn=()=>true;assert.equal(vm.runInContext("rateFor('other')",ctx),1/4);
 vm.runInContext('relay8hz=true',ctx);assert.equal(vm.runInContext("rateFor('other')",ctx),1/8);
});
test('actual end-of-run guard rejects changed save or binding; private full refresh never reaches orphan reconciliation',()=>{
 const {G,ctx,key}=fixture();
 const save=G.DB.save,rec={key:key(),save,binding:G.DB.binding()};
 ctx.privateReward=rec;ctx.save=save;
 const guard='(()=>{'+take(game,'    const privateValid =','    const settle =')+';return privateValid;})()';
 assert.equal(vm.runInContext(guard,ctx),true);
 G.DB.binding=()=>2;assert.equal(vm.runInContext(guard,ctx),false);
 G.DB.binding=()=>1;ctx.save={...save};assert.equal(vm.runInContext(guard,ctx),false);
 ctx.save=save;rec.key=null;assert.equal(vm.runInContext(guard,ctx),false);
 const restore=take(coop,'    let raw = sessionStorage.getItem(SESSION_KEY);\n    // The private Halo relay','    creditsDone = reconcileCredits();');
 let stored=JSON.stringify({cfg:{haloPrivate:true}});
 ctx.sessionStorage={getItem:()=>stored,removeItem:()=>{stored=null}};
 ctx.SESSION_KEY='fixture';ctx.stillCurrent=()=>true;
 const outcome=vm.runInContext('(()=>{'+restore+'return {state:"unexpected"};})()',ctx);
 assert.equal(outcome.state,'none');assert.equal(outcome.reason,'private-full-reload-unsupported');assert.equal(stored,null);
});
