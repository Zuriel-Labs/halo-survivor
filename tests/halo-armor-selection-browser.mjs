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
const modes=[['desktop-classic',1280,800,false],['desktop-new',1280,800,true],['mobile-classic',390,844,false],['mobile-new',390,844,true],['landscape',844,390,false]];
const locales=['en','es','fr','de','it','ja','ru','tr','pt-BR','vi','zh','zh-Hant'];
async function check(locale,mode,viewport,v2,snap=false){
 const {c,page:p}=await fixture(viewport,locale,v2);
 try{
  await p.goto(origin);await p.waitForFunction(()=>window.haloReady,{},{timeout:40000});
  if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
  await p.locator('#scr-login').waitFor({state:'visible'});
  await p.click('#btn-guest');await p.locator('#first-begin').click();
  const cards=p.locator('.first-egg');assert.equal(await cards.count(),6);
  const expected=await p.evaluate(()=>G.DB.save.firstPartner.ids.map(d=>({id:d,name:G.HaloVisuals.label(d),tags:G.DEX_BY[d].types.map(t=>{const el=document.createElement('span');el.style.backgroundColor=G.U.TYPE_COLOR[t];return {name:G.U.TYPE_NAME[t],color:el.style.backgroundColor}})})));
  const checkCards=async()=>{
   const visible=await cards.evaluateAll(nodes=>nodes.map(n=>({name:n.querySelector('b').textContent,tags:[...n.querySelectorAll('.halo-cryo-type-tags .type')].map(t=>({name:t.textContent,color:t.style.backgroundColor})),arity:n.querySelectorAll('.first-egg-sub').length,aria:n.getAttribute('aria-label'),cardWidth:n.getBoundingClientRect().width,spanWidth:n.querySelector('.halo-cryo-type-tags').getBoundingClientRect().width})));
   for(let i=0;i<6;i++){
    assert.equal(visible[i].name,expected[i].name);
    assert.ok(!/\bS\d{4}\b|\((?:CE|H[234])\)/.test(visible[i].name));
    assert.equal(visible[i].arity,1);assert.deepEqual(visible[i].tags.map(t=>t.name),expected[i].tags.map(t=>t.name));
    assert.deepEqual(visible[i].tags.map(t=>t.color),expected[i].tags.map(t=>t.color));assert.ok(visible[i].aria.includes(expected[i].name));
    assert.ok(visible[i].spanWidth<=visible[i].cardWidth);
   }
  };
  await checkCards();assert.equal(await cards.locator('.halo-cryo-frame').count(),6);
  if(snap)await p.screenshot({path:resolve(out,mode+'-closed.png')});
  const taps=await p.evaluate(()=>G.FIRST_PARTNER.taps);
  assert.equal(taps,2);
  const help=await p.locator('#first-offer > .sub').textContent();
  const words={en:'twice',es:'dos veces','pt-BR':'duas vezes',fr:'deux fois',de:'zweimal',it:'due volte',ru:'два раза',tr:'iki kez',ja:'2回',vi:'hai lần',zh:'两次','zh-Hant':'兩次'};
  assert.ok(help.includes(words[locale]),locale+' help count '+help);
  assert.ok((await cards.nth(0).getAttribute('aria-label')).includes(await p.evaluate(()=>G.L('first.crack','01',0,2))));
  await cards.nth(0).click();
  assert.equal(await cards.nth(0).locator('.halo-cryo-actor').count(),0);
  assert.ok((await cards.nth(0).locator('.halo-cryo-frame').getAttribute('src')).endsWith('pod-2-silhouette.png'));
  assert.ok((await cards.nth(0).getAttribute('aria-label')).includes(await p.evaluate(()=>G.L('first.crack','01',1,2))));
  await cards.nth(0).click();
  assert.ok((await cards.nth(0).locator('.halo-cryo-frame').getAttribute('src')).endsWith('pod-4.png'));
  assert.equal(await cards.nth(0).locator('.halo-cryo-frame').count(),1);
  assert.equal(await cards.nth(0).locator('.halo-cryo-actor').count(),1);
  const podActor=cards.nth(0).locator('.halo-cryo-actor');await p.waitForFunction(()=>{const cv=document.querySelector('.halo-cryo-actor');return cv && cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data.some((n,i)=>i%4===3&&n>0)},{},{timeout:15000});
  const opaqueHeight=async cv=>cv.evaluate(c=>{const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let lo=c.height,hi=-1;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(a[4*(y*c.width+x)+3]>0){lo=Math.min(lo,y);hi=Math.max(hi,y)}return (hi-lo+1)*c.getBoundingClientRect().height/c.height;});
  const smallHeight=await opaqueHeight(podActor);
  await cards.nth(0).click();
  await p.waitForTimeout(250);
  assert.equal(await cards.nth(0).getAttribute('aria-pressed'),'true');
  assert.equal(await cards.nth(0).locator('.halo-cryo-frame').count(),0);
  const selected=cards.nth(0).locator('.halo-cryo-selected-actor');
  assert.equal(await selected.count(),1);
  await p.waitForFunction(()=>{const cv=document.querySelector('.halo-cryo-selected-actor');return cv && cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data.some((n,i)=>i%4===3&&n>0)},{},{timeout:15000});
  const bigHeight=await opaqueHeight(selected);assert.ok(bigHeight>smallHeight, 'selected suit should enlarge: '+smallHeight+'→'+bigHeight);
  if(snap){console.log('Native opaque sprite height',mode,smallHeight.toFixed(1),'→',bigHeight.toFixed(1));await p.screenshot({path:resolve(out,mode+'-selected.png')});}
  for(let i=0;i<taps;i++)await cards.nth(1).click();
  await cards.nth(1).click();
  assert.equal(await cards.nth(0).getAttribute('aria-pressed'),'false');
  assert.equal(await cards.nth(0).locator('.halo-cryo-frame').count(),1);
  assert.equal(await cards.nth(1).locator('.halo-cryo-selected-actor').count(),1);
  await checkCards();
  assert.equal(await p.evaluate(()=>G.DB.save.firstPartner.selected),1);
  await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});
  assert.equal(await p.evaluate(()=>G.DB.save.partner),expected[1].id);
  assert.ok(!(await p.evaluate(()=>G.HaloVisuals.label(G.DB.save.partner))).match(/\bS\d{4}\b|\((CE|H[234])\)/));
  await p.reload();await p.waitForFunction(()=>window.haloReady,{},{timeout:40000});
  if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
  await p.locator('#scr-menu').waitFor({state:'visible'});
  assert.equal(await p.evaluate(()=>G.DB.save.partner),expected[1].id);
  assert.equal(await p.evaluate(()=>G.I18n.lang),locale);
  console.log('PASS',locale,mode,'six actual type tags, tap/reveal, select/switch/restored chamber, persistent confirmed armor');
 }finally{await c.close();}
}
async function legacy(){
 const {c,page:p}=await fixture({width:1280,height:800},'en',false);
 try{
  await p.goto(origin);await p.waitForFunction(()=>window.haloReady,{},{timeout:40000});
  if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
  await p.click('#btn-guest');await p.locator('#first-begin').click();
  const original=await p.evaluate(()=>{
   const o=G.DB.save.firstPartner;
   delete o.tapGoal;o.ids=[4,152,158,179,228,252];o.cracks=[0,1,2,3,4,5];o.selected=5;o.begun=true;
   const before=JSON.stringify(o);
   const confirmed={partner:o.ids[5],firstPartner:JSON.parse(before)};
   G.FirstPartner.ensure(confirmed);
   if(JSON.stringify(confirmed.firstPartner)!==before)throw Error('Confirmed old offer mutated');
   if(!G.DB.commit())throw Error('Legacy fixture not saved');
   return JSON.parse(before);
  });
  await p.reload();await p.waitForFunction(()=>window.haloReady,{},{timeout:40000});
  if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
  if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest');
  await p.locator('#first-offer').waitFor({state:'visible'});
  const state=await p.evaluate(()=>G.DB.save.firstPartner);
  assert.deepEqual(state.ids,original.ids);assert.deepEqual(state.cracks,[0,1,1,1,1,2]);assert.equal(state.tapGoal,2);assert.equal(state.selected,5);
  const cards=p.locator('.first-egg');assert.equal(await cards.nth(5).locator('.halo-cryo-selected-actor').count(),1);
  for(let i=1;i<=4;i++){assert.ok((await cards.nth(i).locator('.halo-cryo-frame').getAttribute('src')).endsWith('pod-2-silhouette.png'));assert.equal(await cards.nth(i).locator('.halo-cryo-actor').count(),0);}
  await cards.nth(3).click();assert.equal(await cards.nth(3).locator('.halo-cryo-actor').count(),1);
  assert.equal(await p.evaluate(()=>G.DB.save.firstPartner.selected),5);
  await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});
  assert.equal(await p.evaluate(()=>G.DB.save.partner),original.ids[5]);
  const snapshot=await p.evaluate(()=>JSON.stringify(G.DB.save.firstPartner));
  async function reloadMenu(){
   await p.reload();await p.waitForFunction(()=>window.haloReady,{},{timeout:40000});
   if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
   await p.locator('#scr-menu').waitFor({state:'visible'});
   assert.equal(await p.evaluate(()=>G.DB.save.partner),original.ids[5]);
  }
  for(let r=0;r<2;r++){await reloadMenu();assert.equal(await p.evaluate(()=>JSON.stringify(G.DB.save.firstPartner)),snapshot);}
  // Separately emulate a profile that had confirmed its original five-tap
  // offer before upgrading; it must reopen normally without rewriting it.
  await p.evaluate(o=>{G.DB.save.firstPartner=o;if(!G.DB.commit())throw Error('Confirmed old-profile fixture not saved');},original);
  await reloadMenu();assert.deepEqual(await p.evaluate(()=>G.DB.save.firstPartner),original);
  console.log('PASS legacy five-click save migration: fixed IDs retained, selected old slot confirmed exactly, reload twice stable; independently confirmed old profile unchanged');
 }finally{await c.close();}
}
try{
 await legacy();
 if(!process.env.LEGACY_ONLY)for(const [m,w,h,v] of modes)await check('en',m,{width:w,height:h},v,true);
 if(!process.env.LEGACY_ONLY)for(const locale of locales.filter(x=>x!=='en'))await check(locale,'locale-desktop',{width:1280,height:800},false,false);
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
