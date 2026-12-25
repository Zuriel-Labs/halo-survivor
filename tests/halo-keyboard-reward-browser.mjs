// Actual browser audit of native screens, not a service or account login test.
import {createRequire} from 'node:module';import {readFile,mkdir} from 'node:fs/promises';import {resolve,extname} from 'node:path';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
const root=process.cwd(),origin='https://halo-keyboard-audit.invalid',out=process.env.SCREENSHOT_DIR||'/tmp/halo-theme-audit';
await mkdir(out,{recursive:true});
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf'};
const errors=[],findings=[],coverage=[];
const rawKey=/\b(?:halo\.patch\.[a-z0-9.-]+|halo\.release\.[a-z0-9.-]+|(?:html|text|ui|attr)\.[0-9a-f]{8,})\b/i;
const franchise=/(?:pok[ée]mon|pok[ée]dex|pok[ée]ball|pok[ée]tide|shiny|gacha|mega evolution|mega forms|hatch(?:ed|ing)?\s+(?:a|an|your|the|[0-9]+)?\s*(?:egg|partner)|\b(?:Bulbasaur|Pikachu|Charmander|Charizard|Squirtle|Gengar|Eevee|Mewtwo)\b)/i;
const permitted=/PokéTide by Mnilax|Original PokéTide|original source|engine reference|SpriteCollab|Upstream engine/i;
async function fixture(viewport,locale='en',v2=false,init=null,touch=false){
 const c=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
 await c.addInitScript(({locale,v2,init})=>{localStorage.setItem('ps.lang',locale);if(v2)localStorage.setItem('pt.uiV2','1');if(init&&!localStorage.getItem(init.key))localStorage.setItem(init.key,init.value);},{locale,v2,init});
 await c.route('**/*',async r=>{const u=new URL(r.request().url()),p=u.pathname;if(u.origin!==origin)return r.abort();
 const json=(body,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 if(p==='/api/config')return json({googleLogin:true});if(p==='/api/save')return json({signedIn:false,save:null,rev:0});
 if(p.startsWith('/api/'))return json({ok:false,error:'instance-service-unavailable'},503);
 let f=p==='/'?'index.html':decodeURIComponent(p).slice(1);if(f.endsWith('/'))f+='index.html';
 try{return r.fulfill({status:200,contentType:types[extname(f)]||'application/octet-stream',body:await readFile(resolve(root,f))});}catch{return r.fulfill({status:404,body:''});}});
 const page=await c.newPage();page.on('pageerror',e=>errors.push({locale,message:e.message}));
 return {c,page};
}

const modes=[['desktop-classic',1280,800,false],['desktop-new',1280,800,true],['mobile-classic',390,844,false],['mobile-new',390,844,true],['landscape-new',844,390,true]];
const key=(p,n)=>p.keyboard.press(String(n));
const visible=(p,id)=>p.locator(id).waitFor({state:'visible',timeout:15000});
async function shortcut(p,selector){
 // Visibility can precede the modal's pointer-enabled state during its transition.
 await p.waitForFunction(sel=>{const r=G.SelectionKeys.root(),a=G.SelectionKeys.targets(r);return a.some(x=>x.matches(sel));},selector,{timeout:4000});
 const n=await p.evaluate(sel=>{const r=G.SelectionKeys.root(),a=G.SelectionKeys.targets(r);return a.findIndex(x=>x.matches(sel))+1},selector);
 assert.ok(n>=1&&n<=9,'shortcut unavailable '+selector);
 await key(p,n);
}
async function snap(p,name){await p.waitForTimeout(220);await p.screenshot({path:resolve(out,name+'.png')});}
async function dimensions(p,id){
 return p.evaluate(id=>{const e=document.querySelector(id),box=e.querySelector('.box'),r=box.getBoundingClientRect(),txt=[...e.querySelectorAll('.card .txt')];return {w:r.width,h:r.height,x:r.left,y:r.top,vw:innerWidth,vh:innerHeight,overflow:box.scrollWidth>box.clientWidth+1,txt:txt.map(t=>t.scrollWidth<=t.clientWidth+1),tipCount:e.querySelectorAll('.card-details').length,scale:getComputedStyle(box).getPropertyValue('--ui-scale'),computedWidth:getComputedStyle(box).width,computedHeight:getComputedStyle(box).height,rules:[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules].filter(r=>r.selectorText&&box.matches(r.selectorText)&&(r.style.width||r.style.height)).map(r=>[s.href,r.selectorText,r.style.width,r.style.getPropertyPriority('width'),r.style.height])}catch{return []}})}},id)
}
async function assertLayout(p,id,name){
 await p.waitForTimeout(280);const d=await dimensions(p,id);assert.ok(d.w<=Math.min(d.vw-4,805)&&d.x>=-1&&d.y>=-1,name+' '+JSON.stringify(d));
 assert.equal(d.overflow,false,name+' panel scrolls horizontally');assert.ok(d.txt.every(Boolean),name+' text overflows');return d;
}
async function noMenuNumbers(p,id){
 const root=p.locator(id);await root.waitFor({state:'visible'});await p.waitForTimeout(100);
 assert.equal(await root.locator('.halo-choice-kbd,[data-halo-choice-key]').count(),0,id+' new badges');
 assert.equal(await p.evaluate(()=>G.SelectionKeys.targets(G.SelectionKeys.root()).length),0,id+' new shortcuts');
 for(let i=1;i<=9;i++)await key(p,i);
 assert.ok(await root.isVisible(),id+' digits navigated away');
}
async function boot(p,v2){
 await p.goto(origin);await p.waitForFunction(()=>window.haloReady,{},{timeout:40000});
 if(await p.locator('#tap-start').isVisible()){await noMenuNumbers(p,'#tap-start');await p.click('#tap-start');}
 await visible(p,'#scr-login');await noMenuNumbers(p,'#scr-login');
 await p.click('#btn-guest');await visible(p,'#first-begin');
 await p.click('#first-begin');await visible(p,'#first-grid');await noMenuNumbers(p,'#scr-test');
 for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();
 assert.equal(await p.locator('.first-egg.selected').count(),1);
 await p.click('#first-confirm');await visible(p,'#scr-menu');
 if(await p.locator('#scr-changelog').isVisible())await key(p,'Escape');
 await p.waitForTimeout(200);
 if(await p.locator('#scr-changelog').isVisible())await p.click('#cl-close');
 await noMenuNumbers(p,'#scr-menu');
 if(process.env.MENU_CAPTURE)await snap(p,process.env.MENU_CAPTURE+'-command-deck');
 await p.locator('[data-go=play]').first().click();
 if(v2 && await p.locator('.v2-play-dialog').isVisible()){
   await noMenuNumbers(p,'.v2-play-dialog');
   await p.locator('.v2-play-option').first().click();await visible(p,'#scr-dex');
   await noMenuNumbers(p,'#scr-dex');
   await p.locator('#dex-pick,.v2-confirm-partner').first().waitFor({state:'visible'});
   await p.locator('#dex-pick,.v2-confirm-partner').first().click();
 }
 await visible(p,'#scr-regions');await noMenuNumbers(p,'#scr-regions');
 await p.locator('#regions-play').click();
 await p.waitForFunction(()=>G.Game.state==='playing',{},{timeout:20000});
 await p.evaluate(()=>{window.__guard=setInterval(()=>{if(G.Game.player&&!G.Game.player.dead)G.Game.player.hp=G.Game.player.maxHp},25);G.Game.player.coins=1000;});
 // F is the nearby map alias, M remains intact; the close key is symmetric.
 await key(p,'f');await visible(p,'#scr-map');await key(p,'f');await p.waitForFunction(()=>!G.HudMap.open);
 await key(p,'m');await visible(p,'#scr-map');await key(p,'Escape');await p.waitForFunction(()=>!G.HudMap.open);
}
async function modal(p,kind){
 await p.evaluate(kind=>{
   const pl=G.Game.player;window.__result=null;
   const ids=Object.keys(G.Items.BY).filter(id=>G.Items.BY[id].name).slice(0,4);
   const doneWith=done=>x=>{window.__result=x;done()};
   if(kind==='bond'){
     for(const i of ['water-gun','bubble','ember','razor-leaf'])if(pl.slots.length<3)pl.addMove(i);
     pl.bonds=1;G.Game.offerBond();return;
   }
   if(kind==='item'){G.RunUI.showItemChoice(ids[0],ids[1],x=>{window.__result=x});return;}
   G.Game.openChoice(done=>{
    if(kind==='cache')G.PickUI.items({title:'Supply cache',ids,pl,noAuto:true},doneWith(done));
    if(kind==='nine')G.PickUI.items({title:'Supply cache',ids:Object.keys(G.Items.BY).slice(0,9),pl,noAuto:true},doneWith(done));
    if(kind==='merchant')G.PickUI.shop({pl,offers:ids.slice(0,3).map((id,i)=>({id,price:10,sold:i===0})),refresh:5},{buy:i=>{window.__result=i;G.PickUI.close();done()},refresh:()=>{window.__result='refresh'},leave:()=>{window.__result='leave';done()}});
    if(kind==='advisor')G.PickUI.hypno({pl,price:10,remaining:2},doneWith(done));
    if(kind==='replicator'){const id=Object.keys(G.Items.BY).find(id=>G.Items.BY[id].max>1);pl.items[id]=1;G.PickUI.ditto({pl},doneWith(done));}
    if(kind==='quartermaster')G.PickUI.snorlax({buff:{icon:'star',text:'+15 luck for this run'},gold:60},doneWith(done));
    if(kind==='refit')G.PickUI.show('Armor refit','Inspect refit before confirming.',[{html:'<div class="txt"><div class="nm">Mark VI</div><div class="ds">Refit option</div></div><span class="key">1</span>',onClick:()=>{window.__picked=true}}],[{label:'Later',key:'Escape',onClick:()=>{G.PickUI.close();doneWith(done)('later')}},{label:'Confirm',key:'Enter',gold:true,onClick:()=>{G.PickUI.close();doneWith(done)('confirm')}}]);

   })
 },kind);
 const id=kind==='bond'?'#scr-bond':kind==='item'?'#scr-item':'#scr-pick';try{await visible(p,id);}catch(e){console.log('Modal missing',kind,await p.evaluate(()=>({state:G.Game.state,choice:G.Game.debugChoice(),root:G.SelectionKeys.root()?.id,visible:[...document.querySelectorAll('.scr:not(.hidden)')].map(x=>x.id)})),errors);throw e}return id;
}
async function play(p,name,v2){
 await boot(p,v2);
 // A normal gameplay digit toggles a real weapon, while held repeat cannot.
 await p.waitForTimeout(550);const before=await p.evaluate(()=>G.CastMode.state(G.Game.player.slots[0][0]));
 await key(p,1);const after=await p.evaluate(()=>G.CastMode.state(G.Game.player.slots[0][0]));
 if(await p.evaluate(()=>G.Game.player.slots[0][0].kind!=='orbit'))assert.notEqual(after,before);
 await key(p,1);
 // Native LevelUp offer and card info. Actual native keyboard event, no pointer.
 await p.evaluate(()=>{const pl=G.Game.player;pl.rerollBonus=5;pl.skips=2;pl.cardBansMax=2;G.Game.debugLevelUp()});
 await visible(p,'#scr-levelup');await p.waitForTimeout(100);
 const d=await assertLayout(p,'#scr-levelup',name+' levelup');assert.equal(d.tipCount,0);
 assert.ok(await p.locator('#cards .delta').count()>0);
 await snap(p,name+'-levelup');
 // Tab cycles within visible native modal (not gameplay or menu behind).
 await key(p,'Tab');assert.ok(await p.evaluate(()=>document.activeElement.closest('#scr-levelup')));
 await key(p,'Shift+Tab');assert.ok(await p.evaluate(()=>document.activeElement.closest('#scr-levelup')));
 // Reroll via its numbered footer. Card count may change but indices remain visible.
 const oldReroll=await p.evaluate(()=>G.Game.player.rerolls||0);await shortcut(p,'#lvl-reroll');
 assert.equal(await p.evaluate(()=>G.Game.player.rerolls),oldReroll+1);
 const d2=await assertLayout(p,'#scr-levelup',name+' reroll');assert.ok(Math.abs(d.w-d2.w)<2,JSON.stringify({d,d2}));
 await shortcut(p,'#lvl-ban');assert.ok(await p.locator('#lvl-ban.on').count());await key(p,'Escape');assert.equal(await p.locator('#lvl-ban.on').count(),0);
 await key(p,1);await p.waitForFunction(()=>G.Game.state==='playing');
 await p.evaluate(()=>G.Game.debugLevelUp());await visible(p,'#scr-levelup');
 const oldSkip=await p.evaluate(()=>G.Game.player.skipsUsed||0);await shortcut(p,'#lvl-skip');await p.waitForFunction(()=>G.Game.state==='playing');assert.equal(await p.evaluate(()=>G.Game.player.skipsUsed),oldSkip+1);
 // Native item cache retains its distinct detail affordance, and numpad works.
 let id=await modal(p,'cache');await assertLayout(p,id,name+' cache');assert.equal(await p.locator('#pick-cards .card-details').count(),0);assert.ok(await p.locator('#pick-cards .card .ds').count()>0);await snap(p,name+'-cache');
 await p.keyboard.press('Numpad2');await p.waitForFunction(()=>G.Game.state==='playing');assert.ok(await p.evaluate(()=>!!window.__result));
 await modal(p,'nine');assert.equal(await p.locator('#pick-cards .card').count(),9);const ninth=await p.evaluate(()=>Object.keys(G.Items.BY)[8]);await key(p,'e');await key(p,'e');await key(p,1);await p.waitForFunction(()=>G.Game.state==='playing');assert.equal(await p.evaluate(()=>window.__result),ninth);
 // Merchant unavailable card must not shift numbering or trigger a purchase.
 await modal(p,'merchant');await key(p,1);assert.ok(await p.locator('#scr-pick').isVisible());assert.equal(await p.evaluate(()=>window.__result),null);
 await shortcut(p,'#pick-foot button[data-halo-action-key=KeyR]');assert.equal(await p.evaluate(()=>window.__result),'refresh');
 await snap(p,name+'-merchant');await key(p,'Escape');await p.waitForFunction(()=>G.Game.state==='playing');
 // The actual Armory Advisor two-stage confirmation, back and explicit commit.
 await p.evaluate(()=>{const pl=G.Game.player;for(const id of ['water-gun','bubble','ember'])if(pl.moves.length<2)pl.addMove(id)});
 await modal(p,'advisor');await key(p,1);await visible(p,'#pick-foot');
 assert.equal(await p.locator('#pick-cards .card').count(),0);
 await snap(p,name+'-advisor-confirm');
 await key(p,2);assert.ok(await p.locator('#pick-cards .card').count()>0);
 await p.keyboard.down('1');await p.keyboard.down('1');await p.keyboard.up('1');
 assert.equal(await p.locator('#pick-cards .card').count(),0);assert.equal(await p.evaluate(()=>window.__result),null);
 await key(p,1);await p.waitForFunction(()=>G.Game.state==='playing');assert.ok(await p.evaluate(()=>typeof window.__result==='string'));
 await modal(p,'replicator');await snap(p,name+'-replicator');await key(p,1);await p.waitForFunction(()=>G.Game.state==='playing');assert.ok(await p.evaluate(()=>typeof window.__result==='string'));
 await modal(p,'quartermaster');await snap(p,name+'-quartermaster');await key(p,2);await p.waitForFunction(()=>G.Game.state==='playing');assert.equal(await p.evaluate(()=>window.__result),'gold');
 await modal(p,'refit');await key(p,1);assert.ok(await p.evaluate(()=>window.__picked));await shortcut(p,'#pick-foot button.gold');await p.waitForFunction(()=>G.Game.state==='playing');assert.equal(await p.evaluate(()=>window.__result),'confirm');
 await modal(p,'bond');const loose=await p.evaluate(()=>G.Game.player.bondOptions().loose.map(m=>m.id));
 assert.equal(loose.length,3);await key(p,1);assert.equal(await p.locator('#bond-cards .card').count(),2);await key(p,'Escape');assert.equal(await p.locator('#bond-cards .card').count(),3);
 await snap(p,name+'-bond');await key(p,1);await key(p,2);await p.waitForFunction(()=>G.Game.state==='playing');
 assert.ok(await p.evaluate(ids=>G.Game.player.slots.some(g=>g.map(m=>m.id).includes(ids[0])&&g.map(m=>m.id).includes(ids[2])),loose));
 await modal(p,'item');const heldDesc=await p.locator('#item-cards .card .ds').allTextContents();assert.ok(heldDesc.every(t=>t&&t!=='undefined'));await snap(p,name+'-held-item');await key(p,2);await p.waitForFunction(()=>G.Game.state==='playing');assert.ok(await p.evaluate(()=>!!window.__result));
 // Any modal overlay owns digits; a typed digit is not a card pick.
 await modal(p,'cache');await p.evaluate(()=>{let input=document.createElement('input');input.id='fixture-input';document.querySelector('#pick-title').after(input);input.focus();});
 await p.keyboard.type('123456789');assert.equal(await p.locator('#fixture-input').inputValue(),'123456789');assert.equal(await p.evaluate(()=>window.__result),null);
 await p.locator('#fixture-input').evaluate(el=>el.remove());
 await p.evaluate(()=>{const d=document.createElement('div');d.id='fixture-dialog';d.setAttribute('role','dialog');d.style.cssText='position:fixed;inset:0;z-index:999;background:transparent';document.body.append(d);});
 await key(p,1);assert.equal(await p.evaluate(()=>window.__result),null);
 await p.locator('#fixture-dialog').evaluate(el=>el.remove());await key(p,1);await p.waitForFunction(()=>G.Game.state==='playing');
 // Numbered pause moves/settings and native results remain mission shortcuts.
 await key(p,'Escape');await visible(p,'#scr-pause');await shortcut(p,'#btn-pause-settings');await visible(p,'#scr-settings');
 await shortcut(p,'#set-tabs [data-t=ctl]');assert.match(await p.locator('#set-body').innerText(),/1–9/);assert.match(await p.locator('#set-body').innerText(),/F or M/);
 await key(p,'Escape');await visible(p,'#scr-pause');await shortcut(p,'#btn-resume');await p.waitForFunction(()=>G.Game.state==='playing');
 await p.evaluate(()=>{clearInterval(window.__guard);G.Game.quit()});await visible(p,'#scr-over');assert.ok(await p.locator('#scr-over .halo-choice-kbd').count()>=2);
 await shortcut(p,'#btn-over-menu');await visible(p,'#scr-menu');await noMenuNumbers(p,'#scr-menu');
 console.log('PASS',name,'keyboard onboarding/gameplay, LevelUp/full stats/no hover, bounded width, reroll/ban/skip, nine-slot cache, merchant/advisor/replicator/quartermaster/refit/bond/item, text/overlay isolation and focus');
}
async function interactKey(){
 const {c,page:p}=await fixture({width:1280,height:800},'en',false);
 try{
  await boot(p,false);
  await p.evaluate(()=>{const pl=G.Game.player;for(const o of G.MapObj.list)o.used=true;const n=G.MapObj.debugPlace('snorlax',pl.x+10,pl.y);G.MapObj.update(0,pl,G.Game.st.time);window.__npc=n;
    const input=document.createElement('input');input.id='fixture-e-input';document.body.append(input);input.focus();});
  await p.keyboard.type('e1');
  assert.equal(await p.locator('#fixture-e-input').inputValue(),'e1');assert.equal(await p.evaluate(()=>G.Game.state),'playing');assert.equal(await p.evaluate(()=>window.__npc.used),false);
  await p.locator('#fixture-e-input').evaluate(e=>e.remove());
  const before=await p.evaluate(()=>G.Game.player.coins);
  await key(p,'e');await visible(p,'#scr-pick');assert.equal(await p.locator('#pick-title').innerText(),'UNSC Quartermaster');
  await key(p,2);await p.waitForFunction(()=>G.Game.state==='playing');
  assert.ok(await p.evaluate(n=>G.Game.player.coins>n,before));
  console.log('PASS real adjacent Quartermaster: typing e1 does not act; ordinary E opens NPC and key 2 resolves reward');
 }finally{await c.close();}
}
async function longCards(locale,v2){
 const {c,page:p}=await fixture({width:390,height:844},locale,v2);
 try{
  await boot(p,v2);
  const cards=await p.evaluate(()=>{
    const pl=G.Game.player;G.Game.debugSpeed(0);
    for(const id of ['water-gun','ember','bubble'])if(pl.moves.length<2)pl.addMove(id);
    const m=pl.moves.find(m=>G.Moves.EVO[m.id])||pl.moves[0],need=G.Moves.EVO[m.id]?.[1];
    if(need){while(m.lvl<m.def.maxLvl)G.Moves.levelUp(m);pl.statsTaken[need]=99;}
    const candidates=[
      ...G.Moves.poolFor(pl.mon).filter(id=>!pl.hasMove(id)).map(id=>'new:'+id),
      ...pl.moves.map(m=>'up:'+m.id),...pl.moves.map(m=>'evo:'+m.id),
      ...G.LevelUp.STATS.map(s=>'stat:'+s.id)
    ].map(k=>{try{return G.LevelUp.restoreOffers(pl,[k])[0]}catch{return null}}).filter(Boolean);
    const chosen=[];
    for(const type of ['new','up','evo','stat']){const c=candidates.filter(c=>c.type===type).sort((a,b)=>b.desc.length-a.desc.length)[0];if(c)chosen.push(c);}
    for(const c of candidates.sort((a,b)=>b.desc.length-a.desc.length))if(chosen.length<6&&!chosen.includes(c))chosen.push(c);
    window.__stressPicked=null;G.RunUI.showLevelUp(25,chosen,c=>{window.__stressPicked=c.key});
    return chosen.map(c=>({key:c.key,desc:c.desc,details:c.details?.length||c.rows?.length||0,type:c.type}));
  });
  assert.ok(cards.length>=4);assert.ok(cards.some(c=>c.type==='new'));assert.ok(cards.some(c=>c.type==='up'));assert.ok(cards.some(c=>c.type==='stat'));assert.ok(cards.some(c=>c.type==='evo'));
  await visible(p,'#scr-levelup');await assertLayout(p,'#scr-levelup',locale+' long cards');
  const rows=await p.locator('#cards .card').evaluateAll(nodes=>nodes.map(n=>({desc:n.querySelector('.ds').textContent,rows:n.querySelectorAll('.delta').length})));
  for(let i=0;i<cards.length;i++){assert.equal(rows[i].desc,cards[i].desc);assert.ok(rows[i].rows>=cards[i].details);}
  await snap(p,locale+'-long-cards-'+(v2?'new':'classic'));
  await key(p,'e');await p.waitForFunction(()=>document.querySelector('.halo-choice-page-count')?.textContent==='2 / 2');await key(p,2);assert.equal(await p.evaluate(()=>window.__stressPicked),cards[5].key);
  console.log('PASS long text and all four reward types',locale,v2,cards.map(x=>x.type));
 }finally{await c.close();}
}
async function localeControls(){
 for(const locale of ['en','es','pt-BR','fr','de','it','tr','vi','ru','zh','zh-Hant','ja']){
  const {c,page:p}=await fixture({width:1000,height:700},locale,false);
  try{
   await p.goto(origin);await p.waitForFunction(()=>window.haloReady,{},{timeout:40000});
   assert.equal(await p.evaluate(()=>G.I18n.lang),locale);
   const labels=await p.evaluate(()=>['ui.06b76b6c82','html.06b76b6c82','ui.6408e43ce3','life.map.hint','life.map.ctl','gamepad.help.move'].map(k=>G.L(k)));
   assert.match(labels[0],/1–9/);assert.match(labels[1],/F\/M/);assert.match(labels[2],/1–9/);
   assert.match(labels[3],/F\/M/);assert.match(labels[4],/F\/M/);assert.match(labels[5],/Start/);
   assert.match(labels[5],/A/);assert.match(labels[5],/B/);
   console.log('PASS mission-only controls copy',locale);
  }finally{await c.close();}
 }
}
if(!process.env.IMPORT_FIXTURE)try{
 if(process.env.LOCALES_ONLY){await localeControls();}else if(process.env.E_ONLY){await interactKey();}else if(process.env.LONG_ONLY){await longCards('de',false);await longCards('ru',true);}else
 for(const [name,w,h,v2] of modes.filter(m=>!process.env.CASE||m[0]===process.env.CASE)){const {c,page}=await fixture({width:w,height:h},'en',v2);try{await play(page,name,v2);}finally{await c.close();}}
 assert.deepEqual(errors,[]);
}finally{await browser.close();}

export {browser,fixture,boot,visible,snap,modal,key,errors,out,shortcut};
