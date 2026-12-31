import assert from 'node:assert/strict';
process.env.IMPORT_FIXTURE='1';
const {browser,fixture,visible,snap,errors}=await import('./halo-keyboard-reward-browser.mjs');
async function enter(p){await p.goto('https://halo-keyboard-audit.invalid');await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest');if(await p.locator('#first-begin').isVisible()){await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');}await visible(p,'#scr-menu');if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');}
async function one(name,viewport,v2){
 const {c,page:p}=await fixture(viewport,'en',v2,null,v2);
 try{
  await enter(p);
  // Build a real old-format local profile from native onboarding; install it
  // before rebooting candidate, never edit a migrated live account.
  const seed=await p.evaluate(()=>{const s=JSON.parse(JSON.stringify(G.DB.save)),a=+s.partner,b=Object.values(G.DEX_BY).find(m=>m.dex!==a&&m.hp!==G.DEX_BY[a].hp&&G.start2Choices(m.dex).length>0).dex;
   s.owned[b]={at:Date.now(),from:'starter'};s.speciesUpg={[a]:{hp:3,atk:1},[b]:{hp:1,atk:4}};s.armorUpg={hp:3,atk:4};
   s.lab={hp:2,moves:1,ban:1,archive:1,luck:2};s.labV=1;s.coins=10000;s.settings={...(s.settings||{}),labTour:true};s.pstart2={[b]:G.start2Choices(b)[0]};s.pban={[b]:G.start2Choices(b).slice(1,2)};
   s.archive=[G.Items.LIST.find(x=>!x.locked).id];s.itemsUnlocked={...s.itemsUnlocked,[G.Items.LIST.find(x=>x.locked).id]:123};
   delete s.armoryMigration;delete s.copyMigration;
   const k='ps.save.halo-pristine-local';localStorage.removeItem('halo.copy.v1.journal.'+k+'.'+s.created);localStorage.removeItem('halo.armory.v1.journal.'+k+'.'+s.created);localStorage.setItem(k,JSON.stringify(s));
   return {a,b,second:s.pstart2[b],legacy:JSON.stringify(s.speciesUpg),created:s.created,coins:s.coins,refund:G.ArmoryEconomy.refundFor(s.lab),arch:s.archive[0],items:s.itemsUnlocked};});
  if(name==='desktop'){
   await p.evaluate(()=>sessionStorage.setItem('synthetic-fail-armory-write','1'));
   await p.addInitScript(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='ps.save.halo-pristine-local'&&sessionStorage.getItem('synthetic-fail-armory-write'))throw new DOMException('Synthetic full storage','QuotaExceededError');return original.call(this,key,value);};});
   await p.reload();await p.locator('#armory-storage-block').waitFor({state:'visible',timeout:60000});
   const raw=await p.evaluate(()=>JSON.parse(localStorage.getItem('ps.save.halo-pristine-local')));
   assert.equal(raw.coins,seed.coins);assert.equal(raw.armoryMigration,undefined);assert.equal(raw.lab.moves,1);
   await p.evaluate(()=>sessionStorage.removeItem('synthetic-fail-armory-write'));
  }
  await enter(p);
  const data=()=>p.evaluate(()=>({global:G.SpeciesUpgrades.accountLevels(G.DB.save),stored:G.DB.save.armorUpg,legacy:JSON.stringify(G.DB.save.speciesUpg),coins:G.DB.save.coins,created:G.DB.save.created,lab:G.DB.save.lab,receipt:G.DB.save.armoryMigration,items:G.DB.save.itemsUnlocked}));
  let d=await data();assert.deepEqual(d.global,{hp:3,atk:4});assert.deepEqual(d.stored,d.global);assert.equal(d.legacy,seed.legacy);assert.equal(d.coins,seed.coins+seed.refund);assert.equal(d.receipt.refund,seed.refund);assert.deepEqual(d.lab,{});assert.deepEqual(d.items,seed.items);
  assert.equal(await p.evaluate(archive=>G.RunItems.archived(G.DB.save,archive),seed.arch),false);
  assert.deepEqual(await p.locator('.mg-pokemon .menu-item').evaluateAll(b=>b.map(x=>x.dataset.go)),['dex','species-upgrades','eggs','gacha','mega','pc']);
  assert.equal(await p.locator('#scr-menu [data-go=upgrades]').count(),0);
  await snap(p,name+'-armory-menu');
  await p.locator('[data-go=species-upgrades]').click();await visible(p,'#spu-grid');
  const cards=await p.locator('#spu-grid [data-upg]').evaluateAll(a=>a.map(x=>x.dataset.upg));assert.equal(cards.length,18);assert.equal(new Set(cards).size,18);assert.equal(await p.locator('#spu-pick,#spu-search,#spu-side select').count(),0);
  assert.doesNotMatch(await p.locator('#scr-species').innerText(),/Account-wide|Armory Lab/i);
  await snap(p,name+'-global-upgrades');
  const buy=async(id,level)=>{await p.locator('#spu-grid [data-buy='+id+']').click();await p.waitForFunction(([id,n])=>G.DB.save.armorUpg[id]===n,[id,level]);};
  const hpPrice=await p.evaluate(()=>G.SpeciesUpgrades.cost('hp',3));await buy('hp',4);
  assert.equal((await data()).coins,seed.coins+seed.refund-hpPrice);
  // Exclusive allowance repurchases use same grid and same paid transaction.
  await buy('moves',1);await buy('archive',1);await buy('ban',1);
  assert.equal(await p.evaluate(archive=>G.RunItems.archived(G.DB.save,archive),seed.arch),true);
  await p.locator('#spu-tabs [data-tab=items]').click();await visible(p,'#spu-items .lab-grid');assert.ok(await p.locator('#spu-items .lab-item').count()>0);await snap(p,name+'-armory-items');
  await p.locator('#spu-tabs [data-tab=upgrades]').click();await visible(p,'#spu-grid');
  const beforeBulk=await data();await p.locator('#spu-auto').click();await visible(p,'.pc-dialog');await p.locator('.pc-dialog [data-cancel]').click();assert.equal((await data()).coins,beforeBulk.coins);
  await p.locator('#spu-back').click();await visible(p,'#scr-menu');
  // Distinct armor passives and stored weapon selection still apply correctly.
  await p.locator('[data-go=pc]').click();await visible(p,'#pc-grid');await p.locator('.pc-open[data-dex="'+seed.b+'"]').click();await visible(p,'#pc-panel select[data-start-move2]');assert.equal(await p.locator('#pc-panel select[data-start-move2]').inputValue(),seed.second);await snap(p,name+'-repertoire');await p.evaluate(()=>{G.PCUI.close();G.UI.hideAll();G.MenuUI.open()});
  const both=await p.evaluate(async({a,b})=>{const out=[];for(const dex of [a,b]){
    const tx=await G.DB.mutatePC({kind:'partner',dex},{binding:G.DB.binding()});if(!tx.ok)throw Error(JSON.stringify(tx));const m=G.DEX_BY[dex],preview=G.PCDetails.stats(G.DB.save,dex),atlas=G.Atlas.speciesCard(G.DB.save,dex);
    G.Game.startRun();const pl=G.Game.player;out.push({base:{hp:m.hp,atk:m.atk,types:m.types,move:G.startMoveOf(dex)},species:pl.mods.species,lab:pl.mods.lab,actualHp:pl.maxHp,previewHp:preview.hp,atlasHp:atlas.inRun.hp});G.Game.quit();G.UI.hideAll();G.MenuUI.open();
  }return out;},seed);
  assert.notDeepEqual(both[0].base,both[1].base);assert.deepEqual(both[0].species,both[1].species);assert.equal(both[0].species.hp,32);assert.equal(both[0].lab.hp,0);for(const x of both){assert.equal(x.actualHp,x.previewHp);assert.equal(x.actualHp,x.atlasHp);}
  const equal=await p.evaluate(()=>{G.Game.startRun(null,{daily:{config:{partner:G.DB.save.partner,region:G.Regions.ensure(G.DB.save).selected,seed:1729}}});const pl=G.Game.player;const result={hp:pl.mods.species?.hp||0,labHp:pl.mods.lab?.hp||0,moves:pl.moves.length};G.Game.quit();G.UI.hideAll();G.MenuUI.open();return result;});
  assert.deepEqual(equal,{hp:0,labHp:0,moves:1});
  const before=await data();await enter(p);const after=await data();assert.deepEqual(after,before);assert.equal(after.receipt.refund,seed.refund);
  // Simulate a rollback binary restoring the original Lab fields and dropping
  // receipt while preserving other state. The durable migration journal fences
  // the old economy on forward load; old copy remains a conflict backup.
  await p.evaluate(()=>{const key='ps.save.halo-pristine-local',s=JSON.parse(localStorage.getItem(key));s.lab={hp:2,moves:1};s.coins=1;delete s.armoryMigration;localStorage.setItem(key,JSON.stringify(s));});
  await enter(p);let recovered=await data();assert.equal(recovered.coins,before.coins);assert.deepEqual(recovered.global,before.global);assert.deepEqual(recovered.receipt,before.receipt);assert.deepEqual(recovered.lab,{});
  assert.ok(await p.evaluate(()=>localStorage.getItem('halo.armory.v1.journal.ps.save.halo-pristine-local.'+G.DB.save.created+'.conflict')));
  if(name==='desktop'){
   const oldRaw=await p.evaluate(()=>localStorage.getItem('halo.armory.v1.journal.ps.save.halo-pristine-local.'+G.DB.save.created+'.conflict'));
   await p.evaluate(()=>{const k='ps.save.halo-pristine-local',fresh=JSON.parse(localStorage.getItem(k));fresh.created+=10000;fresh.lab={};fresh.coins=250;delete fresh.armoryMigration;delete fresh.copyMigration;localStorage.setItem(k,JSON.stringify(fresh));});
   await enter(p);assert.notEqual((await data()).created,seed.created);assert.equal((await data()).receipt.refund,0);
   await p.evaluate(raw=>localStorage.setItem('ps.save.halo-pristine-local',raw),oldRaw);
   await enter(p);const restored=await data();assert.equal(restored.created,seed.created);assert.equal(restored.coins,before.coins);assert.deepEqual(restored.receipt,before.receipt);
  }
  console.log('PASS',name,'six Armory routes, 18 unique purchases, exact one-time old Lab refund and preserved paid ranks/item preferences, rollback journal, repurchase/solo/real UI; no external account');
 }finally{await c.close();}
}
try{for(const [name,vp,v2] of [['desktop',{width:1280,height:800},false],['tablet-landscape',{width:1180,height:820},true],['tablet-portrait',{width:820,height:1180},true],['mobile',{width:880,height:400},true]])await one(name,vp,v2);assert.deepEqual(errors,[]);}finally{await browser.close();}
