import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openStore} from '../server/halo-store.mjs';
process.env.IMPORT_FIXTURE='1';
const {browser,fixture,visible,errors}=await import('./halo-keyboard-reward-browser.mjs');
const shots=process.env.SCREENSHOT_DIR;
if(shots)await mkdir(shots,{recursive:true});
const origin='https://halo-keyboard-audit.invalid';
async function enter(p){await p.goto(origin);await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest');if(await p.locator('#first-begin').isVisible()){await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');}await visible(p,'#scr-menu');if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');}
const summary=p=>p.evaluate(()=>{const s=G.DB.save,d=s.partner;return {d,created:s.created,coins:s.coins,stars:G.Stars.of(s,d),owned:G.Copies.of(s,d,false),shiny:G.Copies.of(s,d,true),receipt:s.copyMigration};});
async function guest(name,vp,touch){
 const {c,page:p}=await fixture(vp,'en',touch,null,touch);
 try{
  await c.addInitScript(()=>{window.__pad={id:'Synthetic Standard Gamepad',index:0,connected:true,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{value:()=>[window.__pad]});});
  await enter(p);
  const legacy=await p.evaluate(()=>{const s=structuredClone(G.DB.save),d=s.partner,k='ps.save.halo-pristine-local';
   s.owned[d]={at:1,from:'starter',got:8,out:0,used:1,rec:1};s.shiny[d]={at:2,from:'gacha',got:2};s.coins=500;s.ach??={};s.ach.shiny1=Date.now();
   delete s.copyMigration;localStorage.removeItem('halo.copy.v1.journal.'+k+'.'+s.created);localStorage.removeItem('halo.armory.v1.journal.'+k+'.'+s.created);localStorage.setItem(k,JSON.stringify(s));
   return {d,rarity:G.DEX_BY[d].rarity,refund:G.Gacha.REFUND[G.DEX_BY[d].rarity]*5,raw:JSON.stringify(s)};});
  if(name==='Full'){
   await p.evaluate(()=>sessionStorage.setItem('gh26-storage-fail','1'));
   await p.addInitScript(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='ps.save.halo-pristine-local'&&sessionStorage.getItem('gh26-storage-fail'))throw new DOMException('Synthetic full storage','QuotaExceededError');return original.call(this,k,v);};});
   await p.reload();await p.locator('#armory-storage-block').waitFor({state:'visible',timeout:60000});
   const old=await p.evaluate(()=>JSON.parse(localStorage.getItem('ps.save.halo-pristine-local')));assert.equal(old.coins,500);assert.equal(old.copyMigration,undefined);
   await p.evaluate(()=>sessionStorage.removeItem('gh26-storage-fail'));
  }
  await enter(p);const a=await summary(p);console.log('fixture migrated',name,JSON.stringify(a),'expected refund',legacy.refund);
  assert.equal(a.stars,4);assert.equal(a.owned,1);assert.equal(a.shiny,1);assert.equal(a.coins,500+legacy.refund);assert.equal(a.receipt.refund,legacy.refund);
  await enter(p);assert.deepEqual(await summary(p),a);
  await p.locator('[data-go=pc]').click();await visible(p,'#pc-grid');
  const target=p.locator('.pc-open[data-dex="'+legacy.d+'"]');if(name==='Full'){await target.focus();await p.keyboard.press('Enter');}
  else if(name==='Full Tall'){const pulse=async()=>{await p.evaluate(()=>window.__pad.buttons[0]={pressed:true,touched:true,value:1});await p.waitForTimeout(150);await p.evaluate(()=>window.__pad.buttons[0]={pressed:false,touched:false,value:0});await p.waitForTimeout(150);};await target.focus();await pulse();if(!await p.locator('#pc-panel-name').isVisible()){await target.focus();await pulse();}}
  else await (touch?target.tap():target.click());await visible(p,'#pc-panel-name');
  assert.equal(await p.locator('#pc-panel [data-pc-action=recycleOne],#pc-panel [data-pc-action=trade]').count(),0);
  assert.equal(await p.locator('#pc-extra,#pc-raisable').count(),0);assert.equal(await p.locator('#pc-rank-all').isVisible(),false);
  assert.equal(await p.locator('#pc-sort option[value=copies]').count(),0);assert.doesNotMatch(await p.locator('#pc-panel').innerText(),/Copies\s*[:\n]|Invest A Copy|recycled only with|spare copy per/i);
  const rules=await p.evaluate(()=>[G.L('ui.b826d5a2f2','',70),G.L('limited.pickFull'),G.L('limited.rules',70)]);assert.match(rules[0],/automatically add one star up to four/i);assert.match(rules[1],/Max-star units/);assert.match(rules[2],/Duplicates automatically add a star up to four/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  if(shots)await p.screenshot({path:shots+'/'+name.replaceAll(' ','-')+'-armor.png'});
  await p.evaluate(()=>{G.PCUI.close();G.UI.hideAll();G.MenuUI.open()});
  await p.locator('[data-go=dex]').click();await visible(p,'#scr-dex');
  assert.equal(await p.locator('.dex-copies,#st-invest,#st-invest-normal').count(),0);
  assert.doesNotMatch(await p.locator('#dex-filters').innerText(),/Trade/i);
  if(shots)await p.screenshot({path:shots+'/'+name.replaceAll(' ','-')+'-detail.png'});
  await p.evaluate(()=>{G.UI.hideAll();G.MenuUI.open();});
  const acquired=await p.evaluate(()=> {
   const s=G.DB.save,mon=G.Gacha.targetPool(1).find(m=>m.dex!==s.partner);
   if(!mon)throw Error('fixture missing eligible target');
   s.owned[mon.dex]={got:1,at:Date.now()};delete s.shiny[mon.dex];s.tickets={t1:20,t10:0};s.pity={};s.fresh={};
   G.Gacha.setTarget(s,1,mon.dex);
   const orig=Math.random;Math.random=()=>.5;
   const out=[];try{for(let j=0;j<5;j++){s.target[1].n=G.Gacha.TARGET_PITY-1;const coins=s.coins,r=G.Gacha.pull(s,1,1,'t1')?.[0];if(!r)throw Error('fixture pull refused');out.push({dex:r.dex,stars:G.Stars.of(s,mon.dex),count:G.Copies.of(s,mon.dex),refund:s.coins-coins,recycled:r.recycled});}}finally{Math.random=orig;}
   if(!G.DB.commit(true))throw Error('fixture save failed');return {mon:mon.dex,rate:G.Gacha.REFUND[mon.rarity],out};
  });
  for(let n=0;n<4;n++)assert.deepEqual(acquired.out[n],{dex:acquired.mon,stars:n+1,count:1,refund:0,recycled:false});
  assert.deepEqual(acquired.out[4],{dex:acquired.mon,stars:4,count:1,refund:acquired.rate,recycled:true});
  const after=await summary(p);
  const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('ps.save.halo-pristine-local')));
  // Exact shape of old .35 journal, overwritten along with an older canonical.
  // Never let old reward inputs return alongside a newer wallet and ledger.
  async function oldWrite(raw){
   await p.evaluate(raw=>{const k='ps.save.halo-pristine-local',s=JSON.parse(raw),fields=['created','updated','coins','armorUpg','speciesUpg','lab','labV','labRefund','armoryMigration'];
    const old=Object.fromEntries(fields.filter(f=>Object.hasOwn(s,f)).map(f=>[f,s[f]]));
    localStorage.setItem('halo.armory.v1.journal.'+k+'.'+s.created,JSON.stringify({profile:s.created,after:old,pending:false}));localStorage.setItem(k,raw);},raw);
   await enter(p);
   assert.deepEqual(await summary(p),after);
   assert.ok(await p.evaluate(d=>G.DB.save.owned[d]&&G.Stars.of(G.DB.save,d)===4,acquired.mon));
   const recovered=await p.evaluate(()=>{const k='ps.save.halo-pristine-local',s=JSON.parse(localStorage.getItem(k)),backup=localStorage.getItem('halo.copy.v1.journal.'+k+'.'+s.created+'.conflict');return {tickets:s.tickets,pity:s.pity,target:s.target,stats:s.stats,backup:JSON.parse(backup)};});
   assert.deepEqual(recovered.tickets,saved.tickets);assert.deepEqual(recovered.pity,saved.pity);assert.deepEqual(recovered.target,saved.target);assert.deepEqual(recovered.stats,saved.stats);assert.deepEqual(recovered.backup,JSON.parse(raw));
  }
  await oldWrite(legacy.raw);
  // Same valid marker and ledger counters, but older writer changes wallet
  // and reward input. Monotonic counters alone cannot identify this write.
  const sameMarker={...saved,coins:saved.coins+333,tickets:{t1:999,t10:0},updated:saved.updated+10000};
  await oldWrite(JSON.stringify(sameMarker));
  if(name==='Full'){
   const jkey='halo.copy.v1.journal.ps.save.halo-pristine-local.'+after.created;
   const journal=await p.evaluate(k=>localStorage.getItem(k),jkey);
   await p.evaluate(k=>localStorage.setItem(k,'{invalid'),jkey);
   await p.reload();await p.locator('#armory-storage-block').waitFor({state:'visible',timeout:60000});
   await p.evaluate(([k,j])=>localStorage.setItem(k,j),[jkey,journal]);await enter(p);assert.deepEqual(await summary(p),after);
  }
  console.log('PASS',name,'native old-profile migration, retry, exact star/refund, actual five requisition pulls, detail/filter retirement, durable rollback fence');
 }finally{await c.close();}
}
async function signed(){
 const dir=mkdtempSync(join(tmpdir(),'halo-gh26-browser-'));const store=openStore(join(dir,'save.sqlite'));const scope='a'.repeat(64);
 const {c,page:p}=await fixture({width:1280,height:800});
 try{
  await c.route('**/api/save',async route=>{const req=route.request(),reply=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
   if(req.method()==='PUT'){const data=req.postDataJSON();if(req.headers()['x-halo-account']!==scope||req.headers()['x-halo-copy-version']!=='1')return reply({error:'account-changed'},409);
    if(!store.write('synthetic-a',data.save,data.rev,Date.now()))return reply({error:'conflict'},409);
    return reply({rev:store.read('synthetic-a').rev,updatedAt:Date.now()});}
   return reply({signedIn:true,scope,...store.read('synthetic-a')});
  });
  await enter(p);await p.waitForFunction(()=>document.querySelector('#login-mode').textContent.includes('progress synced'),{},{timeout:15000});
  const prior=store.read('synthetic-a'),a=await p.evaluate(()=>{const s=G.DB.save,d=s.partner;const r=G.Copies.add(s,d,false,'gift');G.DB.commit(true);return {d,stars:G.Stars.of(s,d),invested:r.invested};});
  assert.equal(a.invested,true);
  await p.waitForFunction(()=>document.querySelector('#login-mode').textContent.includes('progress synced'),{},{timeout:15000});
  const saved=store.read('synthetic-a');assert.ok(saved.rev>prior.rev);assert.equal(saved.save.owned[a.d].used,a.stars);
  assert.equal(store.write('synthetic-a',prior.save,saved.rev,Date.now()),false);
  await enter(p);assert.equal((await summary(p)).stars,a.stars);assert.deepEqual(store.read('synthetic-a').save.copyMigration,saved.save.copyMigration);
  console.log('PASS actual browser signed-account client against isolated real SQLite, current version header, duplicate persisted once and stale writer refused');
 }finally{await c.close();store.close();rmSync(dir,{recursive:true,force:true});}
}
try{
 for(const [name,vp,touch] of [['Full',{width:1280,height:800},false],['Full Tall',{width:1280,height:1100},false],['Tablet Landscape',{width:1180,height:820},true],['Tablet Portrait',{width:820,height:1180},true],['Mobile Landscape',{width:880,height:400},true]])await guest(name,vp,touch);
 await signed();assert.deepEqual(errors,[]);
}finally{await browser.close();}
