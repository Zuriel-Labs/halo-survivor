import assert from 'node:assert/strict';
process.env.IMPORT_FIXTURE='1';
const {browser,fixture,visible,snap,key,errors}=await import('./halo-keyboard-reward-browser.mjs');
async function enter(p){await p.goto('https://halo-keyboard-audit.invalid');await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest');if(await p.locator('#first-begin').isVisible()){await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');}await visible(p,'#scr-menu');if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');}
async function one(name,viewport,v2){
 const {c,page:p}=await fixture(viewport,'en',v2,null,v2);
 try{
  await enter(p);
  const seed=await p.evaluate(()=>{const s=G.DB.save,a=+s.partner,b=Object.values(G.DEX_BY).find(m=>m.dex!==a&&m.hp!==G.DEX_BY[a].hp&&G.start2Choices(m.dex).length>0).dex;G.DB.grant(b,'starter');s.speciesUpg={[a]:{hp:3,atk:1},[b]:{hp:1,atk:4}};delete s.armorUpg;s.lab={hp:2,moves:1};s.coins=10000;s.settings={...(s.settings||{}),labTour:true};const second=G.start2Choices(b)[0];G.setStartMove2(s,b,second);G.DB.commit(true);return {a,b,second,legacy:JSON.stringify(s.speciesUpg),created:s.created,coins:s.coins};});
  await enter(p);
  const data=()=>p.evaluate(()=>({global:G.SpeciesUpgrades.accountLevels(G.DB.save),stored:G.DB.save.armorUpg,legacy:JSON.stringify(G.DB.save.speciesUpg),coins:G.DB.save.coins,created:G.DB.save.created,lab:G.DB.save.lab}));
  let d=await data();assert.deepEqual(d.global,{hp:3,atk:4});assert.deepEqual(d.stored,d.global);assert.equal(d.legacy,seed.legacy);assert.equal(d.coins,seed.coins);
  // Actual command deck entry, no loadout selector or individual armor.
  await p.locator('[data-go="species-upgrades"]').click();await visible(p,'#spu-grid');assert.equal(await p.locator('#spu-pick,#spu-search,#spu-side select').count(),0);assert.match(await p.locator('#spu-side').innerText(),/Account-wide armor upgrades/);await snap(p,name+'-global-upgrades');
  const price=await p.evaluate(()=>G.SpeciesUpgrades.cost('hp',3));await p.locator('#spu-grid [data-buy=hp]').click();await p.waitForFunction(()=>G.DB.save.armorUpg.hp===4);d=await data();assert.equal(d.coins,seed.coins-price);assert.deepEqual(d.global,{hp:4,atk:4});assert.equal(d.legacy,seed.legacy);
  // UI quote stays account-wide, cancel spends nothing.
  await p.locator('#spu-auto').click();await visible(p,'.pc-dialog');assert.match(await p.locator('.pc-dialog').innerText(),/Account-wide armor upgrades/);await snap(p,name+'-global-auto');await p.locator('.pc-dialog [data-cancel]').click();assert.equal((await data()).coins,d.coins);
  await p.locator('#spu-back').click();await visible(p,'#scr-menu');
  // Existing Lab purchase is tested through native UI, not inferred from labels.
  await p.locator('[data-go=upgrades]').click();await visible(p,'#lab-body');assert.match(await p.locator('#lab-body').innerText(),/Lab upgrades apply to every loadout/);const labPrice=await p.evaluate(()=>G.Upgrades.cost('hp',2));await p.locator('#lab-body .lab-row [data-buy]').first().click();await p.waitForFunction(()=>G.DB.save.lab.hp===3);assert.equal((await data()).coins,seed.coins-price-labPrice);await snap(p,name+'-lab-global');await p.keyboard.press('Escape');if(!(await p.locator('#scr-menu').isVisible()))await p.evaluate(()=>{G.UI.hideAll();G.MenuUI.open()});
  // Collection side retains exact armor-specific second weapon choice.
  await p.locator('[data-go=pc]').click();await visible(p,'#pc-grid');await p.locator('.pc-open[data-dex="'+seed.b+'"]').click();await visible(p,'#pc-panel select[data-start-move2]');assert.equal(await p.locator('#pc-panel select[data-start-move2]').inputValue(),seed.second);await snap(p,name+'-armor-specific-repertoire');await p.evaluate(()=>{G.PCUI.close();G.UI.hideAll();G.MenuUI.open()});
  const both=await p.evaluate(async ({a,b})=>{const s=G.DB.save,out=[];for(const dex of [a,b]){
    const tx=await G.DB.mutatePC({kind:'partner',dex},{binding:G.DB.binding()});if(!tx.ok)throw Error(JSON.stringify(tx));const m=G.DEX_BY[dex],preview=G.PCDetails.stats(s,dex),atlas=G.Atlas.speciesCard(s,dex);
    G.Game.startRun();const pl=G.Game.player;out.push({dex,base:{hp:m.hp,atk:m.atk,types:m.types,move:G.startMoveOf(dex)},species:pl.mods.species,lab:pl.mods.lab,actualHp:pl.maxHp,previewHp:preview.hp,atlasHp:atlas.inRun.hp,pstart2:s.pstart2[dex]||null});
    G.Game.quit();G.UI.hideAll();G.MenuUI.open();
  }return out;},seed);
  assert.notDeepEqual(both[0].base,both[1].base);assert.deepEqual(both[0].species,both[1].species);assert.deepEqual(both[0].lab,both[1].lab);assert.equal(both[0].species.hp,32);assert.equal(both[0].species.dmg,.16);assert.equal(both[0].lab.hp,24);for(const x of both){assert.equal(x.actualHp,x.previewHp);assert.equal(x.actualHp,x.atlasHp);}
  assert.equal(both[1].pstart2,seed.second);
  const before=await data();await enter(p);const after=await data();assert.deepEqual(after,before);assert.equal(after.created,seed.created);assert.equal(after.legacy,seed.legacy);
  const merge=await p.evaluate(()=>{const s=JSON.parse(JSON.stringify(G.DB.save)),old=JSON.parse(JSON.stringify(s));delete old.armorUpg;old.updated=s.updated+1;old.speciesUpg[s.partner].hp=2;const x=G.DB.merge(s,old);const y=G.DB.merge(x,old);return [x.armorUpg,y.armorUpg]});assert.deepEqual(merge,[before.global,before.global]);
  // Execute the actual quoted automatic purchase, including replay safety;
  // budget is deliberately small to make the expected quote compact.
  await p.evaluate(()=>{G.DB.save.coins=1000;G.DB.commit(true)});
  const quote=await p.evaluate(()=>{const q=G.PCBulk.plan({kind:'auto'});return {ok:q.ok,dust:q.dust,changes:q.changes}});
  assert.ok(quote.ok&&quote.changes.length>0&&quote.changes.every(x=>x.dex==null));
  await p.locator('[data-go=species-upgrades]').click();await p.locator('#spu-auto').click();await visible(p,'.pc-dialog');await p.locator('.pc-dialog [data-confirm]').click();await p.locator('.pc-dialog').waitFor({state:'hidden'});
  const bulk=await data();assert.equal(bulk.coins,1000-quote.dust);for(const x of quote.changes.filter((x,i,a)=>a.findLastIndex(y=>y.id===x.id)===i))assert.equal(bulk.global[x.id],x.to);assert.equal(bulk.legacy,seed.legacy);
  console.log('PASS',name,'legacy max level, untouched records+currency, actual purchase and Lab, bulk cancel, two native armor runs same paid bonuses and distinct base/passives, armor-specific second weapon, normal reload idempotence');
 }finally{await c.close();}
}
try{for(const [name,vp,v2] of [['desktop',{width:1280,height:800},false],['mobile',{width:844,height:390},true]])await one(name,vp,v2);assert.deepEqual(errors,[]);}finally{await browser.close();}
