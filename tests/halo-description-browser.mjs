// Actual browser audit of native screens, not a service or account login test.
import {createRequire} from 'node:module';import {readFile,mkdir} from 'node:fs/promises';import {resolve,extname} from 'node:path';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
const root=process.cwd(),origin='https://halo-theme-audit.invalid',out=process.env.SCREENSHOT_DIR||'/tmp/halo-theme-audit';
await mkdir(out,{recursive:true});
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf'};
const errors=[],findings=[],coverage=[];
const rawKey=/\b(?:halo\.patch\.[a-z0-9.-]+|halo\.release\.[a-z0-9.-]+|(?:html|text|ui|attr)\.[0-9a-f]{8,})\b/i;
const franchise=/(?:pok[ée]mon|pok[ée]dex|pok[ée]ball|pok[ée]tide|shiny|gacha|mega evolution|mega forms|hatch(?:ed|ing)?\s+(?:a|an|your|the|[0-9]+)?\s*(?:egg|partner)|\b(?:Bulbasaur|Pikachu|Charmander|Charizard|Squirtle|Gengar|Eevee|Mewtwo)\b)/i;
const permitted=/PokéTide by Mnilax|Original PokéTide|original source|engine reference|SpriteCollab|Upstream engine/i;
async function fixture(viewport,locale='en',v2=false,init=null){
 const c=await browser.newContext({viewport,serviceWorkers:'block'});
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
async function snap(p,name){await p.waitForTimeout(240);await p.screenshot({path:resolve(out,name+'.png')});}
async function inspect(p,selector,label,{capture=true,strict=false}={}){
 const loc=p.locator(selector);await loc.waitFor({state:'visible',timeout:15000});
 const text=await loc.innerText();const lines=text.split('\n').map(x=>x.trim()).filter(Boolean);
 const attrs=await loc.evaluate(e=>[...e.querySelectorAll('[aria-label],[title],[alt]')].filter(el=>el.getClientRects().length&&!el.closest('.hidden')).flatMap(el=>['aria-label','title','alt'].map(k=>el.getAttribute(k)).filter(Boolean)));
 const leaks=[...new Set([...lines,...attrs].filter(line=>!permitted.test(line)&&(franchise.test(line)||rawKey.test(line))))];
 coverage.push({label,lines:lines.length,leaks:leaks.length});
 if(leaks.length){findings.push({label,leaks:leaks.slice(0,25)});console.log('LEAK',label,JSON.stringify(leaks.slice(0,8)));}
 if(capture)await snap(p,label);
 if(strict)assert.equal(leaks.length,0,label+' '+leaks.join(' | '));
 return text;
}
async function login(p){
 await p.goto(origin);await p.waitForFunction(()=>window.haloReady,{},{timeout:40000});
 if(await p.locator('#tap-start').isVisible()){await inspect(p,'#tap-start','title',{capture:false});await p.click('#tap-start');}
}
async function enterNew(p,locale,saveScreens=true){
 await login(p);await p.locator('#scr-login').waitFor({state:'visible'});
 if(saveScreens)await inspect(p,'#scr-login','login-'+locale);
 await p.click('#btn-guest');await p.locator('#first-begin').click();
 const cards=p.locator('.first-egg');assert.equal(await cards.count(),6);
 assert.ok((await cards.first().locator('img').getAttribute('src')).includes('cryo/pod-0'));
 if(saveScreens)await inspect(p,'#scr-test','cryo-closed-'+locale,{strict:true});
 const selected=await p.evaluate(()=>{const ids=G.DB.save.firstPartner.ids;let i=ids.findIndex(d=>G.Moves.BY_ID[G.STARTER_BY[d]?.start]?.kind==='projectile');return i<0?0:i;});
 const taps=await p.evaluate(()=>G.FIRST_PARTNER.taps);
 for(let i=1;i<=taps;i++){
  await cards.nth(selected).click();
  const src=await cards.nth(selected).locator('.halo-cryo-frame').getAttribute('src');assert.ok(src.endsWith(Math.round(4*i/taps)===2?'pod-2-silhouette.png':'pod-'+Math.round(4*i/taps)+'.png'));
  if(saveScreens&&i<=taps)await snap(p,'cryo-stage-'+i+'-'+locale);
 }
 assert.ok(await cards.nth(selected).locator('.halo-cryo-actor').isVisible());
 await cards.nth(selected).click();
 await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});await p.waitForTimeout(450);
 await p.locator('#scr-changelog').waitFor({state:'visible',timeout:8000});
 const notes=await inspect(p,'#scr-changelog','patch-notes-'+locale,{capture:saveScreens,strict:true});
 assert.equal(await p.locator('#cl-body .cl-entry').count(),2);
 assert.ok(notes.includes('0.2.0-alpha'));
 await p.click('#cl-close');await p.waitForTimeout(150);
 if(saveScreens)await inspect(p,'#scr-menu','native-menu-'+locale);
 await p.click('#btn-news');
 await p.locator('#scr-news').waitFor({state:'visible'});
 assert.equal(await p.locator('#news-list [data-news]').count(),2);
 const newsText=await inspect(p,'#scr-news','news-'+locale,{capture:saveScreens,strict:true});
 assert.ok(!rawKey.test(newsText));
 await p.click('#news-close');
}
async function reset(p){await p.evaluate(()=>{G.UI.hideAll();G.MenuUI.open();});await p.waitForTimeout(250);if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');}
async function clickScreen(p,go,screen,label){
 await reset(p);const tile=p.locator('[data-go="'+go+'"]').first();if(!(await tile.isVisible())){coverage.push({label,blocked:'native availability'});return;}
 await tile.click();await inspect(p,screen,label);
}
async function screenAudit(p,mode){
 if(mode==='native-v2'){await reset(p);await p.click('[data-shortcut=missions]');await inspect(p,'#scr-goals','missions-'+mode);}else await clickScreen(p,'goals','#scr-goals','missions-'+mode);
 if(!(await p.locator('#goals-tabs').isVisible())){await p.evaluate(()=>G.GoalsUI.open());await inspect(p,'#scr-goals','missions-direct-native-'+mode);}
 for(const tab of ['ach','profile']){
  await p.click('#goals-tabs [data-tab="'+tab+'"]');await inspect(p,'#scr-goals',tab+'-'+mode);
  if(tab==='ach'){
   const chips=p.locator('#goals-body .chip');for(let i=0;i<await chips.count();i++){await chips.nth(i).click();await inspect(p,'#scr-goals','achievement-category-'+i+'-'+mode,{capture:false});}
  }
 }
 await clickScreen(p,'dex','#scr-dex','armory-'+mode);
 await clickScreen(p,'upgrades','#scr-upgrades','lab-'+mode);
 await clickScreen(p,'eggs','#scr-eggs','recovery-'+mode);
 await clickScreen(p,'gacha','#scr-gacha','requisition-'+mode);
 await clickScreen(p,'atlas','#scr-atlas','atlas-'+mode);
 await reset(p);const pc=p.locator('[data-go=pc]');if(await pc.isVisible()){await pc.click();await inspect(p,'#scr-pc','storage-'+mode);}
 await reset(p);const mega=p.locator('[data-go=mega]');if(await mega.isVisible()){await mega.click();const panel=p.locator('.scr:not(.hidden)').last();await panel.waitFor({state:'visible'});await inspect(p,'#'+await panel.getAttribute('id'),'overcharge-'+mode);}
 await reset(p);await p.click(mode==='native-v2'?'[data-shortcut=settings]':'#btn-settings');for(const tab of ['sound','gfx','ctl','acc','about']){await p.click('#set-tabs [data-t="'+tab+'"]');await inspect(p,'#scr-settings','settings-'+tab+'-'+mode);}
 await p.click('#set-close');
 await reset(p);if(mode==='classic-desktop'||mode==='classic-mobile'){await p.click('[data-go=play]');await inspect(p,'#scr-regions','missions-map-'+mode);}
}
async function migrate(){
 const old={v:3,created:123456789,updated:123456790,partner:2001,starter:2001,owned:{2001:{at:123456789,from:'starter'}},stats:{runs:7,bestLevel:12,kills:87},haloArmor:'mkv'},raw=JSON.stringify(old);
 const {c,page}=await fixture({width:1280,height:800},'en',false,{key:'ps.save.halo-survivor-local',value:raw});
 await login(page);await page.locator('#scr-menu').waitFor({state:'visible',timeout:15000});
 const copy=await page.evaluate(()=>({old:localStorage.getItem('ps.save.halo-survivor-local'),current:JSON.parse(localStorage.getItem('ps.save.halo-pristine-local'))}));
 assert.equal(copy.old,raw);assert.equal(copy.current.partner,4);assert.equal(copy.current.stats.runs,7);assert.equal(copy.current.stats.bestLevel,12);console.log('PASS legacy save original raw copy retained and migrated counters');await c.close();
}
const locales=['en','es','pt-BR','fr','de','it','tr','vi','ru','zh','zh-Hant','ja'];
const checked=[],catalogResults=[];
const untargeted=/\b(?:Normal|Fire|Water|Grass|Electric|Ice|Fighting|Poison|Ground|Flying|Psychic|Bug|Rock|Ghost|Dragon|Dark|Steel|Fairy)\s+(?:move|type|weapon)\s+damage\b|\b(?:Pokémon|Poké Ball|Meowth|Ditto|Snorlax|Shell Bell|Big Root|Sitrus Berry|Lum Berry|Fire Stone|Ice Stone)\b/i;
const missing=/\{(?:\d+|[A-Za-z_][A-Za-z0-9_]*)\}|\b(?:item|move|atlas|types|card|text|ui)\.[a-z0-9.-]+\b/i;
async function verifyDescriptions(p,locale){
 const c=await p.evaluate(()=>{
  const item=G.Items.LIST.map(it=>({id:it.id,type:it.type,booster:!!it.booster,name:G.Items.name(it.id),desc:G.Items.desc(it.id),typeName:it.type?G.L('type.'+it.type):null,args:it.args,stats:it.stats}));
  const moves=G.Moves.ALL.map(d=>{const m=G.Moves.instance(d.id);const max=G.Moves.instance(d.id,d.maxLvl);const evo=G.Moves.evoInfo(max,{});G.Moves.evolve(max);return {id:d.id,kind:d.kind,type:d.type,name:d.name,desc:d.desc,instance:m.desc,evolved:max.desc,upgrade:G.Moves.nextUpText(m),evo:evo?.text};});
  return {lang:G.I18n.lang,item,moves,upgrades:G.Upgrades.LIST.map(u=>({id:u.id,name:u.name,unit:u.unit})),stats:G.LevelUp.STATS.map(s=>({id:s.id,title:s.title,desc:s.desc})),signatures:(G.MEGA_SIGNATURE_PARTS||[]).map(row=>({id:row.signatureId,name:G.L(row.nameKey),desc:G.L(row.descriptionKey),types:row.damageTypes}))};
 });
 assert.equal(c.lang,locale);assert.equal(c.item.length,70);assert.equal(c.moves.length,114);assert.equal(c.upgrades.length,18);
 for(const it of c.item){assert.ok(it.name&&it.desc,locale+' item '+it.id);assert.ok(!missing.test(it.desc),locale+' '+it.id+' '+it.desc);if(it.booster){assert.ok(it.desc.toLocaleLowerCase().includes(it.typeName.toLocaleLowerCase()),locale+' booster '+it.id+' expected '+it.typeName+' got '+it.desc);assert.ok(!untargeted.test(it.desc),locale+' '+it.desc);}}
 for(const m of c.moves){assert.ok(m.desc&&m.instance,locale+' move '+m.id);for(const d of [m.desc,m.instance,m.evolved,m.upgrade,m.evo].filter(Boolean)){assert.ok(!missing.test(d),locale+' '+m.id+' '+d);assert.ok(!untargeted.test(d),locale+' '+m.id+' '+d);}}
 for(const u of c.upgrades){assert.ok(u.name&&u.unit);assert.ok(!missing.test(u.unit)&&!untargeted.test(u.unit),locale+' '+u.id+' '+u.unit);}
 for(const s of c.stats){assert.ok(s.title&&s.desc);assert.ok(!untargeted.test(s.desc),locale+' '+s.id+' '+s.desc);}
 for(const sig of c.signatures){assert.ok(sig.name&&sig.desc,locale+' '+sig.id);assert.ok(!/(Mega (?:Charizard|Mawile|Altaria|Banette|Absol|Latias|Latios|Alakazam|Slowbro|Gengar|Kangaskhan|Aerodactyl|Mewtwo|Steelix|Houndoom|Tyranitar|Glalie|Gardevoir|Skarmory|Sableye|Diancie|Manectric|Lopunny|Lucario|Gallade|Excadrill|Camerupt|Sceptile|Darkrai|Drampa|Zeraora|Dragalge|Tatsugiri|Hawlucha)|Primal (?:Kyogre|Groudon))/i.test(sig.desc),locale+' '+sig.id+' '+sig.desc);}
 catalogResults.push(c);checked.push({locale,items:c.item.length,boosters:c.item.filter(i=>i.booster).length,moves:c.moves.length,upgrades:c.upgrades.length,stats:c.stats.length,signatures:c.signatures.length});
}
async function nativeCards(p,locale){
 await p.evaluate(()=>{G.UI.hideAll();G.PickUI.items({title:'Supply cache',ids:['sharpbeak','nevermeltice','quickclaw'],pl:null,noAuto:true},()=>{});});
 const cards=p.locator('#pick-cards .card');assert.equal(await cards.count(),3);
 for(let i=0;i<3;i++){const desc=await cards.nth(i).locator('.ds').innerText();const expected=await p.evaluate(id=>G.Items.desc(id),['sharpbeak','nevermeltice','quickclaw'][i]);assert.equal(desc,expected);assert.ok(!untargeted.test(desc));}
 if(locale==='en')await snap(p,'supply-cache-actual');
 await p.evaluate(()=>G.PickUI.close());
}
async function atlasLab(p){
 await login(p);await p.click('#btn-guest');await p.click('#first-begin');const card=p.locator('.first-egg').first();for(let i=0;i<6;i++)await card.click();await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 await p.evaluate(()=>{G.DB.save.itemsFound={sharpbeak:true,nevermeltice:true,quickclaw:true};G.DB.save.settings={...(G.DB.save.settings||{}),labTour:true};G.UI.hideAll();G.AtlasUI.open();});
 await p.click('#atlas-tab-items');await p.click('#atlas-item-sharpbeak');assert.equal(await p.locator('#atlas-item-desc').innerText(),await p.evaluate(()=>G.Items.desc('sharpbeak')));await snap(p,'atlas-air-support-module');await p.evaluate(()=>G.AtlasUI.close());
 await p.evaluate(()=>{G.UI.hideAll();G.LabUI.open();});await p.click('#lab-tabs [data-tab=items]');assert.equal(await p.locator('.lab-item').count(),70);const lab=await p.locator('.lab-item .ds').allTextContents();assert.ok(lab.includes(await p.evaluate(()=>G.Items.desc('nevermeltice'))));assert.ok(!lab.some(t=>untargeted.test(t)));await snap(p,'lab-item-descriptions');
 await p.evaluate(()=>{G.UI.hideAll();G.AtlasUI.open();});await p.click('#atlas-tab-types');await p.locator('#atlas-panel').waitFor({state:'visible'});const txt=await p.locator('#atlas-panel').innerText();assert.ok(!untargeted.test(txt));await snap(p,'atlas-combat-class-chart');
}
try{
 for(const locale of locales){const f=await fixture({width:1280,height:800},locale);await login(f.page);await verifyDescriptions(f.page,locale);await nativeCards(f.page,locale);await f.c.close();console.log('PASS',locale);}
 const f=await fixture({width:1280,height:800});await atlasLab(f.page);await f.c.close();assert.deepEqual(errors,[]);
 if(process.env.CATALOG_OUT)await import('node:fs/promises').then(({writeFile})=>writeFile(process.env.CATALOG_OUT,JSON.stringify(catalogResults,null,2)));
 console.log('PASS native supply cache, Atlas and Lab',JSON.stringify(checked));
}finally{await browser.close();}
