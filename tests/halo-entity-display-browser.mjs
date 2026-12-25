/* Player-facing labels only. Exact internal dex/form IDs, ownership,
 * encounter roles, stats, numeric weapon names and technical manual columns stay. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
process.env.IMPORT_FIXTURE='1';
const {browser,fixture,visible,snap,errors,out}=await import('./halo-keyboard-reward-browser.mjs');
const idSuffix=/(?:\bS\d{4}\b|(?:\s·\s|\s)\d{4}(?:-\d{2})?$|^(?:#|№|Nº)\s*\d+$)/u;
async function menu(p){
 await p.goto('https://halo-keyboard-audit.invalid');
 await p.waitForFunction(()=>window.haloReady&&G.HaloVisuals,{},{timeout:45000});
 if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 await p.click('#btn-guest');await p.click('#first-begin');
 for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();
 await p.click('#first-confirm');await visible(p,'#scr-menu');await p.waitForTimeout(350);
 if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 return await p.evaluate(()=>G.DB.save.partner);
}
async function catalog(p){
 const result=await p.evaluate(()=>{
  const H=G.HaloVisuals, labels=[],families=Object.keys(H.enemyArt),ids=G.DEX.map(m=>m.dex);
  for(const dex of ids){
   labels.push(H.label(dex),H.label(dex,'enemy'),H.label(dex,'boss'));
   for(const role of ['enemy:','boss:'])for(const f of families){
    const key=role+f,name=H.label(dex,key);
    if(name!==H.enemyArt[f].label)throw Error('Wrong family label '+dex+'/'+key);
   }
  }
  const npc={meowth:'obj.meowth',snorlax:'obj.snorlax',ditto:'obj.ditto',hypno:'hypno.title',lost:'life.map.k.lost'};
  for(const [key,l] of Object.entries(npc))if(H.label(4,'npc:'+key)!==G.L(l))throw Error('NPC display mismatch '+key);
  const a=G.AchDefs.LIST.filter(a=>a.dex).map(a=>({dex:a.dex,title:a.title||a.name,desc:a.desc||''}));
  return {ids,labels,families,a,roles:['enemy:scout','boss:scout'].map(r=>H.label(4,r)),unknown:H.label(999999),moves:G.Moves.ALL.filter(m=>m.kind==='turret').map(m=>m.name),allMoves:G.Moves.ALL.map(m=>m.name)}
 });
 assert.equal(result.ids.length,966);assert.equal(new Set(result.ids).size,966);assert.equal(result.families.length,36);
 for(const s of [...result.labels,...result.roles,result.unknown,...result.moves,...result.a.map(x=>x.title)])assert.ok(!idSuffix.test(s),'ID in '+s);
 assert.ok(result.moves.length>0);assert.ok(result.allMoves.some(n=>n.includes('MA5')));assert.ok(result.a.length>0);
 console.log('Catalog: 966 identities, 36 enemy families, 69,552 explicit role-label checks, '+result.a.length+' boss achievements; turret and numeric canonical weapon names remain');
 return result.ids;
}
async function menus(p,mode,dex){
 // Native classic armory selector, in the new mode its picker uses the same detail/grid.
 await p.evaluate(()=>G.MenuUI.dex(true));await visible(p,'#scr-dex');
 const cells=p.locator('#dex-grid .cell');assert.ok(await cells.count()>0);
 assert.equal(await cells.locator('.no').count(),0);
 const detail=p.locator('#dex-detail');await detail.locator('h3').first().waitFor();
 const header=await detail.locator(':scope > .center > div').first().textContent();assert.ok(header&&!/\b(?:Nº|No\.|Nr\.|№)\s*\d/i.test(header));assert.ok(!idSuffix.test(header));
 await snap(p,mode+'-armory');
 await p.evaluate(()=>G.MenuUI.open());await visible(p,'#scr-menu');
 await p.evaluate(()=>G.PCUI.open({actions:['atlas']}));await visible(p,'#scr-pc');
 const card=p.locator('#pc-grid .pc-card[data-dex="'+dex+'"]');await card.waitFor();
 assert.equal(await card.locator('.pc-card-top > small').count(),0);
 assert.equal(await card.getAttribute('data-dex'),String(dex));await card.locator('.pc-open').click();
 await visible(p,'#pc-panel-name');assert.equal(await p.locator('#pc-panel .pc-panel-head small').count(),0);
 await snap(p,mode+'-storage');
 await p.evaluate(d=>G.AtlasUI.open({speciesDex:d,onBack:()=>{G.MenuUI.open()}}),dex);
 await visible(p,'#atlas-species-detail');
 const atlas=await p.locator('.atlas-species-id').innerText();assert.ok(!/№|#\d{3,}/.test(atlas));assert.ok(await p.locator('.atlas-stats').count()>0);await snap(p,mode+'-atlas');
 await p.evaluate(()=>{G.AtlasUI.close();G.MenuUI.open()});await visible(p,'#scr-menu');
 await p.evaluate(()=>G.GoalsUI.open('ach'));await visible(p,'#scr-goals');
 if(await p.locator('#goals-tabs [data-tab=ach]').isVisible())await p.locator('#goals-tabs [data-tab=ach]').click();
 const names=await p.locator('#goals-body').innerText();assert.ok(!/(?:Covenant Scout|Commander|Knight|Brute|Hunter|Elite|Sentinel) · \d{4}/.test(names));await snap(p,mode+'-achievements');
 await p.evaluate(()=>G.MenuUI.open());
 // The separately gated Overcharge picker is not forced on; test its native screen if available.
 const enabled=await p.evaluate(()=>G.MegaMode.enabled());
 if(enabled){await p.evaluate(()=>G.MegaModeUI.open());await visible(p,'#mega-mode-dialog');assert.equal(await p.locator('#mega-mode-dialog .mp-no').count(),0);assert.ok(await p.locator('#mega-mode-dialog .mp-card[data-form]').count()>0);await snap(p,mode+'-overcharge');await p.locator('#mega-mode-dialog').evaluate(el=>el.close());}
 else console.log('Overcharge test-run picker unavailable by actual native flag (source badge removed)');
 await p.evaluate(()=>G.MenuUI.open());
}
async function extraLabels(p,mode,dex){
 // The native Armor Upgrades dropdown still stores exactly the numeric identity
 // as its value, never as a display label. The equipped indicator is retained.
 await p.evaluate(d=>G.UpgradesUI.open(d),dex);
 await visible(p,'#spu-pick');
 const pick=p.locator('#spu-pick'),side=p.locator('#spu-side .who');
 assert.equal(await pick.inputValue(),String(dex));
 const values=await pick.locator('option').evaluateAll(nodes=>nodes.map(n=>({id:n.value,text:n.textContent})));
 assert.ok(values.some(v=>v.id===String(dex)));
 assert.ok(values.every(v=>!/^#\d+/.test(v.text)),JSON.stringify(values));
 assert.doesNotMatch(await side.innerText(),/#\d+/);
 assert.ok((await side.innerText()).includes(await p.evaluate(()=>G.L('upg.partner'))));
 await snap(p,mode+'-armor-upgrade');
 // Test actual native co-op view's missing/loading portrait path with a local
 // provider fixture. No production room, auth state or account is modified.
 const result=await p.evaluate(d=>{
  G.UpgradesUI.close();
  const view=G.Coop.view,portrait=G.Sprites.portrait,fill=CanvasRenderingContext2D.prototype.fillText,drawn=[];
  const backup=JSON.stringify(G.DB.save),provider={lobby:()=>({signedIn:true,generation:'local-fixture'})};
  let ui;
  try{
   G.Coop.view=()=>({me:'local-test',players:[{id:'local-test',name:'Spartan Test',dex:d,level:12,hp:20,hpMax:100,ready:true}]});
   G.Sprites.portrait=()=>null;
   CanvasRenderingContext2D.prototype.fillText=function(t,...args){drawn.push(String(t));return fill.call(this,t,...args)};
   ui=G.CoopUIV1.create(provider,()=>{});
   const host=document.createElement('section');ui.renderRoster(host);
   return {drawn,content:host.textContent,portraits:host.querySelectorAll('canvas').length,unchanged:JSON.stringify(G.DB.save)===backup};
  }finally{ui?.destroy();G.Coop.view=view;G.Sprites.portrait=portrait;CanvasRenderingContext2D.prototype.fillText=fill;}
 },dex);
 assert.deepEqual(result.drawn,['?']);assert.equal(result.portraits,1);assert.ok(result.content.includes('12'));assert.ok(result.unchanged);
 console.log('PASS actual armor ID values retained, display clean; loading co-op portrait renders unnumbered placeholder',mode,values,result);
 await p.evaluate(()=>G.MenuUI.open());
}
async function mission(p,mode){
 await p.evaluate(()=>G.Flow.play());await visible(p,'#scr-regions');await p.click('#regions-play');
 await p.waitForFunction(()=>G.Game.state==='playing',{},{timeout:20000});
 const result=await p.evaluate(async()=>{
  const pl=G.Game.player;for(const n of G.MapObj.list)n.used=true;
  const existing=G.EnemyMgr.all().map(e=>({id:e.id,dex:e.dex,name:e.name}));
  const d=G.Enemies.resumeDef(4,0);
  const normal=G.EnemyMgr.add(new G.Enemy(d,pl.x+82,pl.y,{hp:1,spd:1,dmg:1},false));
  const boss=G.Spawner.debugBoss(0); // native scheduled boss definition, directly opened for display-only QA
  boss.x=pl.x+135;boss.y=pl.y-60;
  const old=CanvasRenderingContext2D.prototype.fillText,drawn=[];
  CanvasRenderingContext2D.prototype.fillText=function(t,...args){drawn.push(String(t));return old.call(this,t,...args)};
  await new Promise(r=>setTimeout(r,400));CanvasRenderingContext2D.prototype.fillText=old;
  const npc=G.MapObj.debugPlace('hypno',pl.x+12,pl.y);pl.coins=1000;
  for(const id of ['water-gun','bubble','ember'])if(pl.moves.length<2)pl.addMove(id);
  G.MapObj.update(0,pl,G.Game.st.time);
  return {normal:{id:normal.id,dex:normal.dex,name:normal.name},boss:{id:boss.id,dex:boss.dex,name:boss.name},manager:G.EnemyMgr.get(boss.id)===boss,existing,drawn:drawn.filter(t=>t.includes(boss.name.toUpperCase())||t.includes(boss.name)),npc:G.HudMap.nameOf(npc.kind)};
 });
 assert.ok(result.normal.id>0&&result.normal.dex===4);assert.ok(result.boss.id>0&&result.manager);
 for(const n of [result.normal.name,result.boss.name,...result.existing.map(e=>e.name),result.npc])assert.ok(!idSuffix.test(n),n);
 assert.ok(result.drawn.length>0,'native HUD did not draw the boss label');assert.ok(result.drawn.every(t=>!/(?:·|:)\s*\d{4}\b/.test(t)),JSON.stringify(result.drawn));
 await snap(p,mode+'-boss-name');
 await p.keyboard.press('e');await visible(p,'#scr-pick');assert.equal(await p.locator('#pick-title').innerText(),'UNSC Armory Advisor');
 await snap(p,mode+'-advisor');await p.keyboard.press('Escape');await p.waitForFunction(()=>G.Game.state==='playing');
 await p.evaluate(()=>G.Game.quit());await visible(p,'#scr-over');
 assert.ok(!/(?:Covenant Scout|Commander|Knight|Brute|Hunter|Elite|Sentinel) · \d{4}/.test(await p.locator('#scr-over').innerText()));await snap(p,mode+'-results');
 console.log('Native mission label proof',mode,result.normal,result.boss,result.npc,result.drawn.slice(0,3));
}
async function localeCheck(locale){
 const {c,page:p}=await fixture({width:1000,height:700},locale,false);
 try{
  await p.goto('https://halo-keyboard-audit.invalid');await p.waitForFunction(()=>window.haloReady,{},{timeout:40000});
  const result=await p.evaluate(()=>({locale:G.I18n.lang,unknown:G.L('halo.entity.unknown'),commander:G.L('halo.entity.commander'),scout:G.L('halo.entity.scout'),header:G.L('ui.a0883822b0','','INTERNAL1234','REGIONNAME','ARMORNAME','','','','','')}));
  assert.equal(result.locale,locale);for(const k of ['unknown','commander','scout'])assert.ok(result[k]&&!result[k].startsWith('halo.entity.')&&!idSuffix.test(result[k]));
  assert.ok(result.header.includes('REGIONNAME'));assert.ok(result.header.includes('ARMORNAME'));assert.ok(!result.header.includes('INTERNAL1234'));
  console.log('PASS localized entity labels and Armory template',locale);
 }finally{await c.close();}
}
try{
 if(process.env.LOCALES_ONLY){for(const locale of ['en','es','pt-BR','fr','de','it','tr','vi','ru','zh','zh-Hant','ja'])await localeCheck(locale);}
 else{
  for(const [mode,view,v2] of [['desktop-classic',{width:1280,height:800},false],['mobile-new',{width:390,height:844},true]]){
   const {c,page:p}=await fixture(view,'en',v2);try{const dex=await menu(p);const ids=await catalog(p);await menus(p,mode,dex);await extraLabels(p,mode,dex);await mission(p,mode);
    await p.goto('https://halo-keyboard-audit.invalid/wiki/creatures/');const nameRows=await p.locator('table.filterable tbody tr td:nth-child(2)').allTextContents();assert.ok(nameRows.length>=900);assert.ok(nameRows.every(x=>!idSuffix.test(x.trim())));assert.ok((await p.locator('table.filterable tbody tr td:first-child').first().textContent()).includes('#'));
    await p.goto('https://halo-keyboard-audit.invalid/wiki/forms/charizard-x/');assert.match(await p.locator('main h1').innerText(),/Overcharge X/);assert.doesNotMatch(await p.locator('main h1').innerText(),idSuffix);
   }finally{await c.close();}
  }
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
