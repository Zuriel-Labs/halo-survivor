import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';

const source=readFileSync('js/systems/gacha.js','utf8'), copies=readFileSync('js/systems/copies.js','utf8');
const old=execFileSync('git',['show','9849a3059c8217110458f2a041ea30091a813341:js/systems/gacha.js'],{encoding:'utf8'});
const json=x=>JSON.parse(JSON.stringify(x));
const total=s=>s.tickets.t1+10*s.tickets.t10;
function engine(code=source,seed=29){
 const DEX=Array.from({length:15},(_,i)=>({dex:i+1,gen:1,rarity:1+i%5,bst:100+i}));
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
 const G={L:k=>k,DEX,DEX_BY:Object.fromEntries(DEX.map(d=>[d.dex,d])),SPRITE_META:Object.fromEntries(DEX.map(d=>[d.dex,true])),
  Regions:{genOpen:g=>g===1},Sprites:{hasShiny:()=>true},U:{pick:xs=>xs[Math.floor(random()*xs.length)]},COPY_CAP:3};
 const ctx={G,Math:Object.assign(Object.create(Math),{random}),Date:{now:()=>123456},structuredClone};
 runInNewContext(copies,ctx);runInNewContext(code,ctx);return G;
}
const save=(t1,t10)=>({tickets:{t1,t10},coins:200,owned:{},shiny:{},pity:{1:69},fresh:{1:14},target:{1:{dex:1,n:499}},stats:{},settings:{}});
const withoutWallet=s=>{const {tickets,...rest}=s;return json(rest)};
test('legacy ledgers are interpreted without migration writes; all bounded mixed-cost cases preserve value',()=>{
 const G=engine();
 for(let t1=0;t1<=103;t1++)for(let t10=0;t10<=13;t10++)for(const n of [1,10,100]){
  const s=save(t1,t10),prior=json(s),cost=G.Gacha.costOf(s,n,'voucher');
  assert.equal(G.Gacha.voucherCount(s.tickets),t1+10*t10);assert.deepEqual(s,prior);
  if(total(s)<n){assert.equal(cost,null);continue}
  assert(cost);const after={t1:t1-cost.t1,t10:t10-cost.t10};
  assert(after.t1>=0&&after.t10>=0);assert.equal(G.Gacha.voucherCount(after),total(s)-n);
 }
 const s=save(5,1);assert.equal(G.Gacha.voucherCount(s.tickets),15);
 assert.equal(G.Gacha.voucherCount(json(s).tickets),15);
 for(const n of [0,2,9,11,-1,NaN,Infinity])assert.equal(G.Gacha.costOf(s,n,'voucher'),null);
 assert.equal(G.Gacha.costOf(save(Number.MAX_SAFE_INTEGER,1),1,'voucher'),null);
});
test('seeded real old/new draw results, pity, target, fresh, copies, refunds and ten-batch guarantees are identical',()=>{
 for(let seed=1;seed<=30;seed++)for(const n of [1,10,100]){
   const original=engine(old,seed), modern=engine(source,seed);
   const a=save(n,0),b=save(n===1?0:5,n===1?1:n/10);
   const ra=n===100?original.Gacha.pullBatch(a,1,'t1'):original.Gacha.pull(a,n,1,'t1');
   const rb=n===100?modern.Gacha.pullBatch(b,1,'voucher'):modern.Gacha.pull(b,n,1,'voucher');
   const sameDraw=x=>Array.isArray(x)?x.map(({invested,stars,...v})=>v):Object.fromEntries(Object.entries(x).map(([k,v])=>[k,k==='results'?sameDraw(v):k==='steps'?v.map(sameDraw):v]));
   assert.deepEqual(json(sameDraw(rb)),json(sameDraw(ra)));assert.deepEqual(withoutWallet(a),withoutWallet(b));
   assert.equal(total(b),n===1?9:5);
   if(n===10)assert(rb.some(r=>r.rarity>=4));
   if(n===100){assert.equal(rb.results.length,100);assert.equal(rb.steps.length,10);assert(rb.steps.every(rs=>rs.some(r=>r.rarity>=4)))}
 }
});
test('insufficient, locked, unexpected failure and direct 100 do not touch real save',()=>{
 const G=engine();for(const [s,n,gen] of [[save(9,0),10,1],[save(9,9),100,1],[save(5,1),10,2],[save(0,10),100,1]]){
  const before=json(s);assert.equal(n===100&&total(s)<100?G.Gacha.pullBatch(s,gen,'voucher'):G.Gacha.pull(s,n,gen,'voucher'),null);assert.deepEqual(s,before);
 }
 const s=save(5,1),before=json(s);G.Copies.add=()=>{throw Error('synthetic receipt fault')};assert.throws(()=>G.Gacha.pull(s,1,1,'voucher'),/receipt fault/);assert.deepEqual(s,before);
});
test('explicit 5+1 legacy scenarios and retained source cap rules',()=>{
 const G=engine();for(const [n,left] of [[1,14],[10,5]]){const s=save(5,1);assert(G.Gacha.pull(s,n,1,'voucher'));assert.equal(total(s),left);assert.equal(G.Gacha.voucherCount(json(s).tickets),left);}
 const conf=readFileSync('js/core/proto-config.js','utf8'),original=execFileSync('git',['show','9849a3059c8217110458f2a041ea30091a813341:js/core/proto-config.js'],{encoding:'utf8'});
 assert.equal(conf,original);assert.match(conf,/capT1: 80, capT10: 5/);
});
