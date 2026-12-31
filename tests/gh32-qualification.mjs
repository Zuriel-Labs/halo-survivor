/* Actual native five-profile curated Armory and old-local rollback qualification.
   Only fictional local accounts and local browser fixture routes. */
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
process.env.IMPORT_FIXTURE='1';
const {browser,fixture,visible,errors}=await import('./halo-keyboard-reward-browser.mjs');
const origin='https://halo-keyboard-audit.invalid', key='ps.save.halo-pristine-local';
const shots=process.env.SCREENSHOT_DIR;if(shots)await mkdir(shots,{recursive:true});
const names=['Core','Specialist Armor I','Specialist Armor II','Advanced Armor I','Advanced Armor II'], counts=[12,29,30,30,31];
async function enter(p){
 await p.goto(origin);await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest');
 if(await p.locator('#first-begin').isVisible()){
  await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');
 }
 await visible(p,'#scr-menu');if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
}
async function snap(p,name){if(shots){await p.waitForTimeout(250);await p.screenshot({path:shots+'/'+name+'.png'});}}
async function profile(name,vp,touch){
 const {c,page:p}=await fixture(vp,'en',touch,null,touch);
 try{
  await c.addInitScript(()=>{window.__pad={id:'Synthetic Standard Gamepad',index:0,connected:true,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{value:()=>[window.__pad]});});
  await enter(p);
  const catalog=await p.evaluate(()=>{
   const R=G.PlayerRoster,s=G.DB.save,mods=G.PLAYER_MEGAS.filter(f=>R.form(f.dex)&&!G.MegaForms.isHidden(f.key)),assets=new Set(),forms=[];
   for(const m of mods){const row=G.MegaSignatures.lookup(m.key),d=R.resolve(m.dex),p=G.DEX_BY[d];forms.push({id:m.dex,form:m.key,move:row?.baseMoveId,legal:!!row&&G.Moves.poolFor(p).includes(row.baseMoveId),art:G.HaloVisuals.source(m.key,'Idle','armor')});}
   for(const p of R.records){assets.add(G.HaloVisuals.source(p.dex,'Idle','armor'));if(G.DEX.some(d=>d.dex===p.dex))throw Error('player leaked into enemy pool');}
   return {version:G.PUBLIC_VERSION,changelog:G.HALO_CHANGELOG.slice(0,3).map(r=>[r.version,(r.chg||r.fix)[0]]),enemy:G.DEX.length,base:R.records.length,forms,art:assets.size,partner:s.partner,receipt:!!s.rosterMigration,missions:G.Regions.ALL.length,banners:Array.from({length:9},(_,i)=>[1,2,3,4,5].every(n=>G.Gacha.targetPool(i+1).some(p=>p.rarity===n)))};
  });
  assert.equal(catalog.version,'0.3.38-alpha');assert.deepEqual(catalog.changelog,[['0.3.38-alpha','halo.release.0338.silhouettes'],['0.3.37-alpha','halo.release.0337.roster'],['0.3.36-alpha','halo.release.0336.duplicates']]);assert.equal(catalog.enemy,966);assert.equal(catalog.base,132);assert.equal(catalog.art,28);assert.equal(catalog.forms.length,35);assert.ok(catalog.forms.every(f=>f.legal&&f.move&&f.art.includes('/v-')));assert.equal(new Set(catalog.forms.map(f=>f.art)).size,35);assert.equal(catalog.forms.find(f=>f.id===302).move,'bite');assert.equal(catalog.missions,9);assert.ok(catalog.banners.every(Boolean));assert.ok(catalog.receipt);
  await p.locator('[data-go=dex]').click();await visible(p,'#scr-dex');
  assert.match(await p.locator('#dex-total').innerText(),/\/ 167$/);
  assert.deepEqual(await p.locator('#dex-gens button b').allTextContents(),names);
  for(let i=0;i<5;i++){
   await p.locator('#dex-gens button').nth(i).click();
   assert.equal(await p.locator('#dex-grid .cell').count(),counts[i],name+' '+names[i]);
   assert.ok(await p.locator('#dex-grid .cell .armor-profile-types').first().isVisible());
   if(i===0||i===4)await snap(p,name+'-'+i);
  }
  const verified=await p.evaluate(()=>{
   const s=G.DB.save,selected=Number(document.querySelector('#dex-grid .cell.on')?.dataset.dex),armor=G.PlayerRoster.byCategory('Advanced Armor II').find(p=>p.dex!==selected&&!s.owned[p.dex]),coins=s.coins;
   G.Copies.add(s,armor.dex,false,'fixture');s.tickets={t1:12,t10:0};
   G.Gacha.setTarget(s,1,G.Gacha.targetPool(1)[0].dex);
   const p=G.Gacha.targetPool(1)[0],prior=s.owned[p.dex];if(!prior)G.Copies.add(s,p.dex,false,'fixture');
   // Force only existing target guarantee; no production flags/state.
   let hits=[];for(let i=0;i<5;i++){s.target[1].n=G.Gacha.TARGET_PITY-1;const r=G.Gacha.pull(s,1,1,'t1')?.[0];hits.push(r?.dex);}
   const ok=G.DB.commit(true);G.MenuUI.dex();
   return {armor:armor.dex,selected,ok,hits,expected:p.dex,coins:s.coins-coins,stars:G.Stars.of(s,p.dex),owned:G.Copies.of(s,p.dex,false)};
  });
  assert.ok(verified.ok);assert.ok(verified.hits.every(x=>x===verified.expected));assert.equal(verified.stars,4);assert.equal(verified.owned,1);
  assert.notEqual(verified.armor,verified.selected);
  const cell=p.locator('#dex-grid .cell[data-dex="'+verified.armor+'"]');await cell.scrollIntoViewIfNeeded();
  assert.equal(await cell.evaluate(e=>e.classList.contains('on')),false,'must test a distinct unselected cell');
  if(name==='desktop') {await cell.focus();await p.keyboard.press('Enter');}
  else if(name==='desktop-tall'){
    const pulse=async()=>{await p.evaluate(()=>window.__pad.buttons[0]={pressed:true,touched:true,value:1});await p.waitForTimeout(220);await p.evaluate(()=>window.__pad.buttons[0]={pressed:false,touched:false,value:0});await p.waitForTimeout(180);};
    // Actual gamepad contract consumes first ownership-claim press.
    if(!await p.evaluate(()=>!!G.Gamepad.owner)){await pulse();await p.waitForFunction(()=>!!G.Gamepad.owner,{},{timeout:5000});}
    await cell.focus();await pulse();
  } else await (touch?cell.tap():cell.click());
  try {
    await p.waitForFunction(id=>Number(document.querySelector('#dex-grid .cell.on')?.dataset.dex)===id,verified.armor,{timeout:5000});
    await p.locator('#dex-pick').waitFor({state:'visible',timeout:5000});
  } catch(e){
    console.log('SELECTION_DIAG',name,await p.evaluate(id=>({target:id,selected:document.querySelector('#dex-grid .cell.on')?.dataset.dex,active:document.activeElement?.outerHTML?.slice(0,150),detail:document.querySelector('#dex-detail')?.innerText,owner:!!G.Gamepad.owner,owned:G.Copies.of(G.DB.save,id,false),screen:G.GamepadUI.root()?.id}),verified.armor));
    await snap(p,name+'-selection-failed');throw e;
  }
  await p.locator('#dex-pick').click();
  assert.equal(await p.evaluate(()=>G.DB.save.partner),verified.armor);
  const ownershipBefore=await p.evaluate(()=>JSON.stringify(G.DB.save.limitedMega));
  await p.locator('#dex-filters button').filter({hasText:'Overcharge'}).click();
  assert.equal(await p.locator('#dex-grid .cell[data-mega]').count(),35);assert.equal(await p.locator('[data-mega="382/f/0001"]').count(),0);
  await snap(p,name+'-overcharge');
  assert.equal(await p.evaluate(()=>JSON.stringify(G.DB.save.limitedMega)),ownershipBefore);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  if(name==='desktop'){
    // Emulate a real prior .36 local canonical save plus its independent
    // complete copy journal. A fresh current journal is deliberately absent.
    const legacy=await p.evaluate(key=>{
      const s=structuredClone(G.DB.save),t=String(s.created);delete s.rosterMigration;delete s.legacyPartner;delete s.legacyStarter;delete s.copyMigration;
      s.owned={4:{got:5,out:0,used:4,rec:0,at:1,from:'fixture'},155:{got:2,out:0,used:1,rec:0,at:2,from:'fixture'}};s.shiny={4:{got:1,at:3,from:'fixture'}};s.partner=4;s.starter=4;s.mastery={4:{runs:5,ko:9,best:60,evo:1,rib:2}};s.fav={};s.profile={favs:[],title:''};s.pstart2={};s.pbind={};s.pban={};s.target={};s.coins=500;s.tickets={t1:8,t10:2};s.ach.shiny1=1;s.ach.own1=1;s.updated+=1;
      G.CopyEconomy.migrate(s,d=>G.DEX_BY[d].rarity);
      localStorage.removeItem('halo.roster.v1.journal.'+key+'.'+t);localStorage.removeItem('halo.roster.v1.backup.'+key+'.'+t);
      localStorage.setItem('halo.copy.v1.journal.'+key+'.'+t,JSON.stringify({version:1,profile:s.created,after:s,pending:false}));localStorage.setItem(key,JSON.stringify(s));
      return s;
    },key);
    await enter(p);
    const migrated=await p.evaluate(key=>{const s=G.DB.save;return {save:structuredClone(s),backup:JSON.parse(localStorage.getItem('halo.roster.v1.backup.'+key+'.'+s.created)),journal:!!localStorage.getItem('halo.roster.v1.journal.'+key+'.'+s.created)};},key);
    assert.ok(migrated.journal);assert.deepEqual(migrated.backup,legacy);assert.ok(migrated.save.rosterMigration);assert.ok(migrated.save.partner>=86000);assert.deepEqual(migrated.save.tickets,legacy.tickets);
    await p.evaluate(({key,legacy})=>{legacy.updated+=500;localStorage.setItem(key,JSON.stringify(legacy));localStorage.setItem('halo.copy.v1.journal.'+key+'.'+legacy.created,JSON.stringify({version:1,profile:legacy.created,after:legacy,pending:false}));},{key,legacy});
    await enter(p);
    const repaired=await p.evaluate(key=>({save:structuredClone(G.DB.save),conflict:!!localStorage.getItem('halo.roster.v1.journal.'+key+'.'+G.DB.save.created+'.conflict')}),key);
    assert.equal(repaired.conflict,true);assert.equal(repaired.save.coins,migrated.save.coins);assert.deepEqual(repaired.save.owned,migrated.save.owned);assert.deepEqual(repaired.save.tickets,migrated.save.tickets);assert.deepEqual(repaired.save.rosterMigration,migrated.save.rosterMigration);
    await snap(p,'legacy-recovered');
    // Exact original Overcharge 302 remains an entitled module through real
    // native gift/stone receipt, ordinary run admission and KO transform.
    const prepared=await p.evaluate(()=>{
      const s=G.DB.save,d=G.PlayerRoster.resolve(302),form=G.PLAYER_MEGAS.find(f=>f.dex===302);
      G.Copies.add(s,d,false,'fixture');s.partner=d;s.legacyPartner=302;
      const token=G.Limited.grantGiftStone(s,'gh32-signature-fixture');
      const granted=!!token&&G.Limited.chooseStone(s,token.id,form.key),owned=G.MegaForms.owns(form.key),start=G.startMoveOf(d);
      const saved=G.DB.commit(true);
      return {d,form:form.key,granted,owned,start,saved};
    });
    assert.ok(prepared.granted&&prepared.owned&&prepared.saved);assert.equal(prepared.start,'bite');
    await p.evaluate(()=>{G.Game.startRun(null,{region:'kanto'});});
    await p.waitForFunction(()=>G.Game.state==='playing'&&G.Game.player?.moves?.some(m=>m.id==='bite'));
    await p.waitForTimeout(450);await p.evaluate(()=>{G.Game.player.kills+=G.KO_MEGA.koToFill;});
    await p.waitForFunction(()=>G.KoMega.isActive(G.Game.player),{},{timeout:10000});
    const transformed=await p.evaluate(()=>{const pl=G.Game.player,base=pl.moves.find(m=>m.id==='bite'),m=G.MegaSignatures.resolve(pl,base);return {dex:pl.dex,module:pl.playerMega.key,signature:m.megaSignature,effect:m.megaEffect,types:m.damageTypes,art:G.HaloVisuals.source(pl.playerMega.key,'Idle','player:'+pl.dex)};});
    assert.equal(transformed.dex,prepared.d);assert.equal(transformed.module,prepared.form);assert.equal(transformed.signature,'mega-signature-302');assert.ok(transformed.effect&&transformed.types?.length);assert.match(transformed.art,/v-8669/);
    await snap(p,'native-signature-302');
    console.log('PASS exact current legacy302 native receipt, KO Overcharge, Bite signature effect',JSON.stringify(transformed));
  }
  console.log('PASS',name,'132 profiles / 35 native signatures / 28+35 actual visual aliases / categories + equip + target guarantee');
 }finally{await c.close();}
}
try{
 for(const [name,w,h,touch] of [['desktop',1280,800,false],['desktop-tall',1280,1100,false],['tablet-landscape',1180,820,true],['tablet-portrait',820,1180,true],['mobile-landscape',880,400,true]])await profile(name,{width:w,height:h},touch);
 assert.deepEqual(errors,[]);console.log('PASS all five native profiles, historical local save rollback and actual roster mapping');
}finally{await browser.close();}
