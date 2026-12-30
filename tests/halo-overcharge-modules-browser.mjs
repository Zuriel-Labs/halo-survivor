import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
process.env.IMPORT_FIXTURE='1';
const {browser,fixture,visible,errors}=await import('./halo-keyboard-reward-browser.mjs');
const cases=[['Full',{width:1280,height:800},false],['Full Tall',{width:1280,height:1100},false],['Tablet Landscape',{width:1180,height:820},true],['Tablet Portrait',{width:820,height:1180},true],['Mobile Landscape',{width:880,height:400},true]];
const expected=['','kanto','johto','hoenn','sinnoh','unova','kalos','alola','paldea'];
const names=['universal','forerunner-outpost','installation-04','reach','silent-cartographer','new-mombasa','high-charity','delta-halo','requiem'];
const shots=process.env.SCREENSHOT_DIR;
if(shots)await mkdir(shots,{recursive:true});
async function boot(p){
 await p.goto('https://halo-keyboard-audit.invalid');await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest');
 if(await p.locator('#first-begin').isVisible()){await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');}
 await visible(p,'#scr-menu');if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
}
async function one(name,vp,touch){
 const {c,page:p}=await fixture(vp,'en',touch,null,touch);
 try{
  await c.addInitScript(()=>{window.__pad={id:'Synthetic Standard Gamepad',index:0,connected:true,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{value:()=>[window.__pad]});});
  await boot(p);assert.doesNotMatch(await p.locator('[data-go=mega] img').first().getAttribute('src'),/mega\/stones/);
  await p.locator('[data-go=mega]').first().click();await visible(p,'#scr-mega-menu');await p.waitForFunction(()=>document.querySelector('#mm-region')?.options.length>1);
  const activate=el=>touch?el.tap():el.click();
  const pulse=async i=>{await p.evaluate(i=>window.__pad.buttons[i]={pressed:true,touched:true,value:1},i);await p.waitForTimeout(110);await p.evaluate(i=>window.__pad.buttons[i]={pressed:false,touched:false,value:0},i);await p.waitForTimeout(120);};
  const select=p.locator('#mm-region');assert.equal(await select.inputValue(),'');assert.equal(await select.locator('option').first().textContent(),'All Missions');assert.deepEqual(await select.locator('option').evaluateAll(o=>o.map(x=>x.value)),expected);
  assert.equal(await p.locator('#mm-special,#mm-regions').count(),0);
  const full=await p.locator('.mm-row').count();const keys=await p.locator('.mm-row').evaluateAll(rows=>rows.map(x=>x.dataset.formKey));
  assert.equal(new Set(keys).size,full);assert.equal(await p.locator('.mm-group').count(),8);
  const wallet=await p.locator('.mm-wallet img').evaluateAll(imgs=>imgs.map(i=>i.getAttribute('src').split('/').pop().replace('-24.png','')));assert.deepEqual(wallet,names);
  await p.waitForFunction(()=>[...document.querySelectorAll('#scr-mega-menu img.mm-stone')].every(i=>i.complete&&i.naturalWidth>0));
  const before=await p.evaluate(()=>JSON.stringify({coins:G.DB.save.coins,limited:G.DB.save.limitedMega,owned:G.DB.save.owned,mega:G.MegaLedger.state}));
  if(shots){await p.waitForTimeout(3200);await p.screenshot({path:shots+'/'+name.replaceAll(' ','-')+'-all.png'});}
  let count=0;
  for(const region of expected.slice(1)){
   await select.selectOption(region);
   assert.equal(await p.locator('.mm-group').count(),1);assert.equal(await p.locator('.mm-group small').getAttribute('data-mm-group-balance'),region);
   const n=await p.locator('.mm-row').count();assert.ok(n>0);count+=n;
   await activate(p.locator('.mm-row').first());assert.equal(await p.locator('#mm-unlock').isDisabled(),true);
   assert.match(await p.locator('#mm-stone-0 img').getAttribute('src'),new RegExp(names[expected.indexOf(region)]+'-32.png$'));
   if(await p.locator('#mm-back-list').isVisible())await activate(p.locator('#mm-back-list'));
  }
  assert.equal(count,full);await select.selectOption('');assert.deepEqual(await p.locator('.mm-row').evaluateAll(rows=>rows.map(x=>x.dataset.formKey)),keys);
  // Actual keyboard select native behavior, then actual gamepad UI handler using the focused native select.
  await select.focus();await p.keyboard.press('ArrowDown');assert.equal(await select.inputValue(),'kanto');
  await select.focus();await pulse(0);if(await select.inputValue()==='kanto')await pulse(0);assert.equal(await select.inputValue(),'johto');
  await select.selectOption('');assert.equal(await p.evaluate(()=>document.activeElement.id),'mm-region');
  assert.equal(await p.evaluate(()=>JSON.stringify({coins:G.DB.save.coins,limited:G.DB.save.limitedMega,owned:G.DB.save.owned,mega:G.MegaLedger.state})),before);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  const text=await p.locator('#scr-mega-menu').innerText();assert.doesNotMatch(text,/Special\s*·\s*Megas|By Mission|Mega Stone|Mega form|Pokémon/i);
  if(shots){await select.selectOption('kalos');await p.locator('.mm-row').first().click();await p.screenshot({path:shots+'/'+name.replaceAll(' ','-')+'-detail.png'});}
  if(name==='Full'){
   // Synthetic receipt-backed real guest inventory; never contact account services.
   await p.locator('#mm-close').click();
   const proof=await p.evaluate(()=>{
    const save=G.DB.save,d=G.Limited.data(save),line=save.created;
    const form=G.LIMITED_MEGA.forms[0],normal='limited:'+line+':normal:600',dup='limited:'+line+':normal:1200',universal='limited:'+line+':stone:1500';
    d.total=1500;d.owned[form.key]=true;d.receipts[normal]={id:normal,atPull:600,kind:'normal',form:form.key,dex:form.dex};
    d.receipts[dup]={id:dup,atPull:1200,kind:'normal',form:form.key,dex:form.dex};
    d.stones[dup]={id:dup,atPull:1200,used:false,form:null,stoneType:'regional:kanto',quantity:1,sourceForm:form.key};
    d.stones[universal]={id:universal,atPull:1500,used:false,form:null};
    return {local:G.MegaForms.localReady(),form:form.key,owned:G.MegaForms.owns(form.key),before:JSON.stringify(d),coins:save.coins};
   });
   console.log('synthetic guest projection', {local:proof.local,owned:proof.owned});assert.equal(proof.owned,true);
   await p.locator('[data-go=mega]').first().click();await visible(p,'#scr-mega-menu');
   await p.locator('#mm-region').selectOption('kanto');
   await p.locator('[data-form-key="'+proof.form+'"]').click();assert.equal(await p.locator('#mm-unlock').isDisabled(),true);
   const target=await p.evaluate(()=>G.MegaForms.list({}).find(r=>r.regionId==='kanto'&&!G.MegaForms.owns(r.formKey)&&G.Limited.form(r.formKey))?.formKey);
   assert.ok(target);await p.locator('[data-form-key="'+target+'"]').click();
   assert.match(await p.locator('#mm-stone-0').innerText(),/1/);
   assert.match(await p.locator('#mm-stone-1').innerText(),/1/);
   assert.equal(await p.locator('#mm-unlock').isDisabled(),true);
   assert.equal(await p.evaluate(()=>JSON.stringify(G.DB.save.limitedMega)),proof.before);
   const result=await p.evaluate(target=>{
    // Stock Halo persistent guests intentionally have no confirmed ledger owner. Verify the untouched receipt operation on a detached synthetic copy.
    const draft=structuredClone(G.DB.save),regional=G.Limited.availableStones(draft).find(s=>s.stoneType==='regional:kanto');
    const first=G.Limited.chooseStone(draft,regional.id,target),repeat=G.Limited.chooseStone(draft,regional.id,target);
    const mismatch=G.Limited.chooseStone(structuredClone(G.DB.save),regional.id,G.LIMITED_MEGA.forms.find(f=>f.regionId==='johto').key);
    return {first,repeat,mismatch,coins:draft.coins,used:Object.values(draft.limitedMega.stones).filter(s=>s.used).map(s=>s.stoneType),available:G.Limited.availableStones(draft).length};
   },target);
   assert.deepEqual(result,{first:true,repeat:false,mismatch:false,coins:proof.coins,used:['regional:kanto'],available:1});
   assert.equal(await p.evaluate(()=>JSON.stringify(G.DB.save.limitedMega)),proof.before);
   console.log('PASS receipt-backed synthetic guest: owned locked; unconfirmed persistent guest does not spend; detached real receipt operation exact once, ineligible refused, universal preserved');
  }
  console.log('PASS',name,full,'forms across 8 actual mission groups; nine native module icons; focus keyboard/controller; no save/spend mutation');
 }finally{await c.close();}
}
async function signedAccount(){
 const {c,page:p}=await fixture({width:1280,height:800});
 const scope='a'.repeat(64);let save=null,rev=0;
 await c.route('**/api/save',async route=>{
  const req=route.request();const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(req.method()==='PUT'){const data=req.postDataJSON();if(req.headers()['x-halo-account']!==scope||data.rev!==rev)return json({error:'conflict',rev},409);save=data.save;return json({rev:++rev,updatedAt:Date.now()});}
  return json({signedIn:true,scope,save,rev});
 });

 try{
  await boot(p);await p.waitForFunction(()=>G.HaloAccount.signedIn===true,{},{timeout:15000});
  const proof=await p.evaluate(()=>{
   const save=G.DB.save,d=G.Limited.data(save),line=save.created,form=G.LIMITED_MEGA.forms[0];
   const a='limited:'+line+':normal:600',b='limited:'+line+':normal:1200',u='limited:'+line+':stone:1500';
   d.total=1500;d.owned[form.key]=true;d.receipts[a]={id:a,atPull:600,kind:'normal',form:form.key,dex:form.dex};d.receipts[b]={id:b,atPull:1200,kind:'normal',form:form.key,dex:form.dex};
   d.stones[b]={id:b,atPull:1200,used:false,form:null,stoneType:'regional:kanto',quantity:1,sourceForm:form.key};d.stones[u]={id:u,atPull:1500,used:false,form:null};G.DB.commit(true);
   return {ready:G.MegaForms.localReady(),owned:G.MegaForms.owns(form.key),form:form.key,coins:save.coins};
  });
  assert.equal(proof.ready,false);assert.equal(proof.owned,true);
  await p.locator('[data-go=mega]').first().click();await visible(p,'#scr-mega-menu');
  await p.locator('#mm-region').selectOption('kanto');
  await p.locator('[data-form-key="'+proof.form+'"]').click();assert.equal(await p.locator('#mm-unlock').isDisabled(),true);
  const target=await p.evaluate(()=>G.MegaForms.list({}).find(r=>r.regionId==='kanto'&&!G.MegaForms.owns(r.formKey)&&G.Limited.form(r.formKey))?.formKey);
  assert.ok(target);await p.locator('[data-form-key="'+target+'"]').click();
  assert.match(await p.locator('#mm-stone-0').innerText(),/1/);assert.match(await p.locator('#mm-stone-1').innerText(),/1/);
  assert.equal(await p.locator('#mm-unlock').isDisabled(),true);
  if(shots)await p.screenshot({path:shots+'/signed-fixture-funded.png'});
  await p.locator('#mm-region').selectOption('johto');await p.locator('.mm-row').first().click();assert.equal(await p.locator('#mm-unlock').isDisabled(),true);
  assert.equal(await p.evaluate(()=>G.Limited.availableStones(G.DB.save).length),2);
  assert.equal(await p.evaluate(()=>G.DB.save.coins),proof.coins);
  console.log('PASS synthetic actual Halo signed-in account: receipt-backed ownership and correct funded wallet, upstream ledger unavailable stays locked, no spend or balance change');

 }finally{await c.close();}
}
try{if(process.env.SIGNED_ONLY!=='1')for(const [name,vp,touch] of cases)await one(name,vp,touch);await signedAccount();assert.deepEqual(errors,[]);}finally{await browser.close();}
