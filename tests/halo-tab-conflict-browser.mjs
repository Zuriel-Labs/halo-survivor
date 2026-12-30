/* Issue #7: Native save-choice browser regression. All account responses, tab slots,
   progress and browser storage failures are synthetic and confined to fresh contexts. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {randomBytes,createHash} from 'node:crypto';
import {openStore} from '../server/halo-store.mjs';
import {haloConfig,googleIdentity,seal} from '../server/halo-google.mjs';
import {createApi} from '../server/halo-api.mjs';
import {resolve,extname} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=process.cwd(),origin='https://halo-save-conflict-fixture.invalid';
const scopes={},clone=v=>JSON.parse(JSON.stringify(v));
const progress=v=>{const {updated,base,...rest}=v;return rest};
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf','.webmanifest':'application/manifest+json'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
const cases=process.env.CASE?.split(',')||['held','drift','storage','active','third','race','identity','guest','identical','ranks','resume'];
const out=process.env.SCREENSHOT_DIR;if(out)await mkdir(out,{recursive:true});
const desktop={width:1280,height:800},mobile={width:880,height:400};
async function fixture(viewport=desktop,account='a'){
 const touch=viewport===mobile,ctx=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
 const store=openStore(':memory:');
 const cfg=haloConfig({PUBLIC_ORIGIN:origin,GOOGLE_LOGIN:'true',GOOGLE_CLIENT_ID:'synthetic-client',GOOGLE_CLIENT_SECRET:'fixture-only',GOOGLE_ID_SECRET:'fixture-id-key-'.repeat(4),SESSION_SECRET:'fixture-session-key-'.repeat(4)});
 const api=createApi(cfg,store),accounts={},cookies={};const now=Date.now();
 for(const id of ['a','b']){
  const accountId=await googleIdentity('tab-conflict-fixture-'+id,cfg.idSecret),sid=randomBytes(32).toString('hex'),e=now+3600000;
  accounts[id]=accountId;store.createSession(createHash('sha256').update(sid).digest('hex'),accountId,e,now);
  cookies[id]=await seal(cfg.sessionSecret,'session',{a:accountId,sid,e});
  const data=await(await api(new Request(origin+'/api/save',{headers:{Cookie:'__Host-halo_session='+cookies[id]}}))).json();scopes[id]=data.scope;
 }
 const server={account:null,saves:{},revs:{},puts:[],race:null,dropPutResponse:false,async setAccount(id){
  this.account=id;
  await ctx.clearCookies();
  if(id)await ctx.addCookies([{name:'__Host-halo_session',value:cookies[id],url:origin,httpOnly:true,secure:true,sameSite:'Lax'}]);
 },change(id,mutate){const old=store.read(accounts[id]),next=clone(old.save);const changed=mutate(next);assert(store.write(accounts[id],changed||next,old.rev,Date.now()));}};
 for(const id of ['a','b']){
  Object.defineProperty(server.saves,id,{get:()=>store.read(accounts[id]).save});
  Object.defineProperty(server.revs,id,{get:()=>store.read(accounts[id]).rev});
 }
 await server.setAccount(account);
 const errors=[];const response=(r,v,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(v)});
 await ctx.route('**/*',async route=>{
  const u=new URL(route.request().url()),p=u.pathname;if(u.origin!==origin)return route.abort();
  if(p==='/api/config'||p==='/api/save'){
   const req=route.request(),method=req.method(),headers=await req.allHeaders(),payload=method==='PUT'?req.postData():undefined;
   if(method==='PUT'&&server.race&&JSON.parse(payload).resolution){const change=server.race;server.race=null;change(server);}
   const r=await api(new Request(u.href,{method,headers,body:payload}));
   if(method==='PUT'&&r.ok){const data=JSON.parse(payload);server.puts.push({account:server.account,rev:data.rev,runs:data.save.stats.runs,resolution:data.resolution?.mode||null});
    if(server.dropPutResponse&&data.resolution){server.dropPutResponse=false;return response(route,{error:'synthetic-response-lost'},503);}
   }
   return route.fulfill({status:r.status,contentType:'application/json',body:await r.text()});
  }
  if(p.startsWith('/api/'))return response(route,{error:'fixture-not-supported'},503);
  if(/\.(?:ogg|mp3|wav|mid|midi)$/i.test(p))return route.abort();
  try{const f=p==='/'?'index.html':decodeURIComponent(p).slice(1);return route.fulfill({status:200,contentType:mime[extname(f)]||'application/octet-stream',body:await readFile(resolve(root,f))})}catch{return route.fulfill({status:404,body:''})}
 });
 const page=async()=>{const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));return p};
 const boot=async p=>{await p.goto(origin);await p.waitForFunction(()=>window.haloReady&&G.PUBLIC_VERSION==='0.3.34-alpha',{},{timeout:40000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest');
  if(await p.locator('#first-begin').isVisible()){await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm')}
  await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close')};
 const waitSynced=async p=>p.waitForFunction(()=>G.HaloAccount.canPlay()&&G.HaloAccount.statusText.includes('progress synced')&&!document.querySelector('.tab-choice'),{},{timeout:20000});
 const p=await page();await boot(p);
 if(account)await waitSynced(p);
 await boot(p);if(account)await waitSynced(p);
 // Wait for native starter reward before freezing the exact synthetic comparison.
 await p.waitForTimeout(800);
 await p.evaluate(()=>{G.DB.save.stats.runs=3;G.DB.save.stats.bestTime=783;G.DB.save.ach.time5||=Date.now();G.DB.save.ach.time10||=Date.now();G.DB.save.coins=9;G.DB.save.tickets={t1:5,t10:1};G.DB.commit(true)});
 if(account)await waitSynced(p);
 return {ctx,p,page,boot,waitSynced,server,errors,close:async()=>{try{assert.deepEqual(errors,[]);await ctx.close()}finally{store.close()}}};
}
async function info(p){return p.evaluate(()=>({memory:G.DB.save,durable:G.DB.storedCopy,held:G.DB.heldTab?.save,foreign:G.DB.foreign,blocked:!G.HaloAccount.canPlay(),status:G.HaloAccount.statusText,backups:Object.keys(localStorage).filter(k=>k.startsWith('pt.backup.tab.choice.')).map(k=>JSON.parse(localStorage.getItem(k)))}))}
async function seedHeld(p,copy,slot='fixture-closed'){
 return p.evaluate(({copy,slot})=>{
  const scope=G.HaloAccount.accountScope,k=scope?'ps.save.halo-pristine-account-'+scope:'ps.save.halo-pristine-local';
  const value=copy||JSON.parse(JSON.stringify(G.DB.save));if(!copy){value.stats.runs=2;value.stats.bestTime=394;value.coins=152;value.tickets={t1:2,t10:3};value.updated-=1}
  localStorage.setItem('pt.backup.tab.'+slot,JSON.stringify({at:value.updated,key:k,tab:slot,save:value}));return value;
 },{copy,slot})
}
async function choose(p,which){await p.locator('.tab-choice [data-c="'+which+'"]').waitFor({state:'visible',timeout:15000});await p.locator('.tab-choice [data-c="'+which+'"]').click();await p.locator('.tab-choice [data-a=yes]').waitFor({state:'visible'})}
async function yes(p){await p.locator('.tab-choice [data-a=yes]').click()}
async function checkChosen(f,expected,rejected){
 const {p,server}=f;if(server.account)await f.waitSynced(p);else await p.waitForFunction(()=>!document.querySelector('.tab-choice')&&!G.DB.foreign&&!G.DB.heldTab);
 const state=await info(p);assert.deepEqual(progress(state.memory),progress(expected));assert.deepEqual(progress(state.durable),progress(expected));assert(!state.foreign&&!state.held&&!state.blocked);assert(await p.evaluate(({key,rejected})=>Object.keys(localStorage).filter(k=>k.startsWith('pt.backup.tab.choice.')).some(k=>{const b=JSON.parse(localStorage.getItem(k));return b.key===key&&G.DB.sameProgress(b.save,rejected)}),{key:server.account?'ps.save.halo-pristine-account-'+scopes[server.account]:'ps.save.halo-pristine-local',rejected}));
 if(server.account)assert.deepEqual(progress(server.saves[server.account]),progress(expected));
 return state;
}
async function held(which,stamp,viewport){
 const f=await fixture(viewport);try{
  const {p}=f,other=(await info(p)).memory,mine=await seedHeld(p);await f.boot(p);await choose(p,which);
  if(out)await p.screenshot({path:resolve(out,'held-'+which+'-confirm.png')});
  if(stamp)await p.evaluate(()=>{const before={...G.DB.save,updated:0};G.DB.commit();if(!G.DB.sameProgress(before,G.DB.save))throw Error('unexpected progress')});
  await yes(p);let selected=which==='other'?other:mine,loser=which==='other'?mine:other;
  await checkChosen(f,selected,loser);
  // An identical losing copy from a stale closed peer is already resolved, not a new choice.
  await seedHeld(p,loser,'stale-duplicate');await f.boot(p);await f.waitSynced(p);await checkChosen(f,selected,loser);
  console.log('PASS held',which,stamp?'stamp drift':'no drift',viewport.width,'exact selected/backup/server/reload/no duplicate');
 }finally{await f.close()}
}
async function active(which,closePeer=false,third=false,race=false){
 const f=await fixture(which==='this'?mobile:desktop);try{
  const {p,server}=f;
  await p.locator('[data-go=play]').click();await p.locator('#regions-play').click();await p.waitForFunction(()=>G.Game.state==='playing');
  const peer=await f.page();await f.boot(peer);
  await peer.evaluate(()=>{G.DB.save.stats.runs=4;G.DB.save.coins=9;G.DB.save.tickets={t1:1,t10:2};G.DB.commit(true)});
  await p.waitForFunction(()=>G.DB.foreign);
  if(!closePeer)await f.waitSynced(peer);else await peer.close();
  await p.evaluate(()=>{G.DB.save.stats.runs=2;G.DB.save.coins=152;G.DB.save.tickets={t1:4,t10:1};G.DB.commit('run');G.Game.toUI();G.Flow.goMenu()});
  const before=await info(p);assert(before.foreign&&before.blocked);const chosen=which==='other'?before.durable:before.memory,rejected=which==='other'?before.memory:before.durable;
  await choose(p,which);
  if(third)server.change('a',s=>{s.stats.runs=9;s.coins=777;});
  if(race)server.race=s=>s.change('a',v=>{v.stats.runs=9;v.coins=777;});
  // A real peer's routine metadata-only commit can move the durable bytes and
  // account revision while this native confirmation is open.
  if(!closePeer&&!third&&!race)await peer.evaluate(()=>G.DB.commit());
  await yes(p);
  if(third||race){
   await p.locator('.tab-choice [data-c="other"]').waitFor({state:'visible',timeout:15000});assert.match(await p.locator('.tab-choice').innerText(),/Google account hold different progress|account hold different progress/);
   assert.equal(server.saves.a.stats.runs,9);assert.equal((await info(p)).memory.stats.runs,chosen.stats.runs);
   const cloud=clone(server.saves.a);await choose(p,third?'other':'this');await yes(p);
   await checkChosen(f,third?cloud:chosen,third?chosen:cloud);
  }else{
   await checkChosen(f,chosen,rejected);
  }
  if(!closePeer)await peer.close();
  await f.boot(p);await f.waitSynced(p);assert.equal((await info(p)).memory.stats.runs,third?9:chosen.stats.runs);
  console.log('PASS active tabs',which,closePeer?'closed peer':'open peer',third?'third server chosen':race?'CAS race then local chosen':'selected sync');
 }finally{await f.close()}
}
async function drift(){
 const f=await fixture();try{
  const {p}=f,other=(await info(p)).memory,mine=await seedHeld(p);await f.boot(p);await choose(p,'this');
  await p.evaluate(()=>{const key='pt.backup.tab.fixture-closed',x=JSON.parse(localStorage.getItem(key));x.save.coins=987;/* same timestamp, genuinely different progress */localStorage.setItem(key,JSON.stringify(x))});
  await yes(p);await p.locator('.tab-choice [data-c="this"]').waitFor();assert.equal((await info(p)).memory.stats.runs,3);assert.equal((await info(p)).held.coins,987);
  const updated={...mine,coins:987};await choose(p,'this');await yes(p);await checkChosen(f,updated,other);console.log('PASS genuine same-stamp held content change re-compared without overwrite');
 }finally{await f.close()}
}
async function storageFailure(kind){
 const f=await fixture();try{
  const {p}=f,other=(await info(p)).memory,mine=await seedHeld(p);await f.boot(p);await choose(p,'this');
  await p.evaluate(kind=>{const original=Storage.prototype.setItem;window.__realSetItem=original;Storage.prototype.setItem=function(k,v){if(kind==='backup'&&k.startsWith('pt.backup.tab.choice.')||kind==='canonical'&&k==='ps.save.halo-pristine-account-'+G.HaloAccount.accountScope||kind==='receipt'&&k.startsWith('pt.backup.tab.decision.'))throw new DOMException('synthetic storage failure','QuotaExceededError');return original.call(this,k,v)}},kind);
  await yes(p);const retry=p.locator('.tab-choice [data-retry]');await retry.waitFor({state:'visible'});await p.waitForTimeout(300);assert.equal(await p.locator('.tab-choice').count(),1);
  const state=await info(p);assert.equal(state.durable.stats.runs,kind==='receipt'?2:3);assert.equal(f.server.saves.a.stats.runs,3);
  await p.evaluate(()=>{Storage.prototype.setItem=window.__realSetItem});await retry.click();
  if(kind!=='receipt'){await choose(p,'this');await yes(p)}
  await checkChosen(f,mine,other);console.log('PASS storage failure',kind,'recoverable one retry, both copies kept');
 }finally{await f.close()}
}
async function identity(){
 const f=await fixture();try{
  const {p,server}=f,other=(await info(p)).memory,mine=await seedHeld(p);await f.boot(p);await choose(p,'this');
  await server.setAccount('b');server.change('b',()=>({...clone(other),stats:{...other.stats,runs:10}}));const b=clone(server.saves.b);
  await yes(p);await p.waitForFunction(()=>!document.querySelector('.tab-choice')&&!G.HaloAccount.canPlay()&&G.HaloAccount.statusText.includes('account or session changed'),{},{timeout:15000});
  assert.deepEqual(server.saves.b,b);assert(server.puts.every(v=>v.account==='a'));assert.equal((await info(p)).memory.stats.runs,mine.stats.runs);console.log('PASS switched account no cross-account PUT, selected A copy stays local');
 }finally{await f.close()}
}
async function guest(){
 const f=await fixture(mobile,null);try{
  const {p}=f,other=(await info(p)).memory,mine=await seedHeld(p);await f.boot(p);await choose(p,'this');await p.evaluate(()=>G.DB.commit());await yes(p);await checkChosen(f,mine,other);assert.equal(f.server.puts.length,0);console.log('PASS guest local held stamp drift, no account upload');
 }finally{await f.close()}
}
async function identical(){
 const f=await fixture();try{
  const existing=(await info(f.p)).memory;await seedHeld(f.p,{...existing,updated:existing.updated-1});await f.boot(f.p);await f.waitSynced(f.p);assert.equal(await f.p.locator('.tab-choice').count(),0);assert.deepEqual(progress((await info(f.p)).memory),progress(existing));console.log('PASS identical substantive copies not compared');
 }finally{await f.close()}
}
async function resume(kind){
 const f=await fixture();try{
  const {p,server}=f,other=(await info(p)).memory,mine=await seedHeld(p);await f.boot(p);await choose(p,'this');
  if(kind==='third'){
    server.change('a',v=>{v.stats.runs=9;v.coins=777;});
    await yes(p);await p.locator('.tab-choice [data-c="other"]').waitFor({state:'visible',timeout:15000});assert.equal(server.saves.a.stats.runs,9);
    // Close the tab while the fresh server comparison is still open, then use a
    // genuinely new tab (new sessionStorage) on the same browser/account cache.
    await p.close();const replacement=await f.page();f.p=replacement;await f.boot(replacement);
    await replacement.locator('.tab-choice [data-c="this"]').waitFor({state:'visible',timeout:15000});
    assert.equal(server.saves.a.stats.runs,9);assert.equal((await info(replacement)).memory.stats.runs,2);const rejected=clone(server.saves.a);
    await choose(replacement,'this');await yes(replacement);await checkChosen(f,mine,rejected);
  }else if(kind==='lost-response'){
    server.dropPutResponse=true;await yes(p);await p.waitForFunction(()=>!document.querySelector('.tab-choice')&&!G.HaloAccount.canPlay(),{},{timeout:15000});
    assert.equal(server.saves.a.stats.runs,2);const writes=server.puts.filter(x=>x.resolution).length;
    await p.close();const replacement=await f.page();f.p=replacement;await f.boot(replacement);await f.waitSynced(replacement);await checkChosen(f,mine,other);
    assert.equal(server.puts.filter(x=>x.resolution).length,writes,'no duplicate exact replacement after response loss');
  }else{
    await p.evaluate(()=>{const original=Storage.prototype.setItem;window.__realSetItem=original;Storage.prototype.setItem=function(k,v){if(k.startsWith('halo.pristine.account.tabchoice.'))throw new DOMException('synthetic journal failure','QuotaExceededError');return original.call(this,k,v)}});
    await yes(p);await p.waitForFunction(()=>!document.querySelector('.tab-choice')&&!G.HaloAccount.canPlay(),{},{timeout:15000});
    assert.equal(server.saves.a.stats.runs,3);assert.equal((await info(p)).memory.stats.runs,2);
    await p.evaluate(()=>Storage.prototype.setItem=window.__realSetItem);await p.locator('#halo-resolve').click();await checkChosen(f,mine,other);
  }
  const last=f.p;
  assert.equal(await last.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('halo.pristine.account.tabchoice.'+G.HaloAccount.accountScope+'.')).length),0);
  console.log('PASS durable account choice resume',kind,'no silent overwrite or duplicate CAS');
 }finally{await f.close()}
}
async function ranks(){
 const f=await fixture();try{
  const {p,server}=f;
  await p.evaluate(()=>{const dex=G.DB.save.partner;G.DB.save.armorUpg.atk=3;G.DB.save.speciesUpg[dex]={atk:3};G.DB.commit(true)});
  await f.waitSynced(p);const high=(await info(p)).memory,low=clone(high);low.stats.runs=2;low.armorUpg.atk=1;low.speciesUpg[low.partner].atk=1;low.coins=152;low.updated-=1;
  assert.equal(server.saves.a.armorUpg.atk,3);await seedHeld(p,low);await f.boot(p);await choose(p,'this');
  assert.match(await p.locator('.tab-choice').innerText(),/lower permanent Armor Upgrades or historical armor ranks/);
  if(out)await p.screenshot({path:resolve(out,'lower-ranks-confirm.png')});
  await yes(p);await checkChosen(f,low,high);assert.equal(server.saves.a.armorUpg.atk,1);assert.equal(server.saves.a.speciesUpg[low.partner].atk,1);
  assert(server.puts.some(x=>x.resolution==='replace-compared'));
  // The ordinary, non-conflict CAS still applies the original monotonic rank protection.
  await p.evaluate(()=>{G.DB.save.armorUpg.atk=0;G.DB.save.speciesUpg[G.DB.save.partner].atk=0;G.DB.commit(true)});
  await f.waitSynced(p);assert.equal(server.saves.a.armorUpg.atk,1);assert.equal(server.saves.a.speciesUpg[low.partner].atk,1);
  await f.boot(p);await f.waitSynced(p);
  console.log('PASS lower paid ranks visibly disclosed, exact scoped server CAS, durable higher-rank backup, ordinary monotonic rank guard unchanged');
 }finally{await f.close()}
}
try{
 if(cases.includes('held')){await held('other',true,desktop);await held('this',true,mobile);await held('other',false,mobile);await held('this',false,desktop)}
 if(cases.includes('drift'))await drift();
 if(cases.includes('storage'))for(const k of ['backup','canonical','receipt'])await storageFailure(k);
 if(cases.includes('active')){await active('other');await active('this');await active('other',true);await active('this',true)}
 if(cases.includes('third'))await active('this',false,true);
 if(cases.includes('race'))await active('this',false,false,true);
 if(cases.includes('identity'))await identity();
 if(cases.includes('guest'))await guest();
 if(cases.includes('identical'))await identical();
 if(cases.includes('ranks'))await ranks();
 if(cases.includes('resume'))for(const k of ['third','lost-response','journal'])await resume(k);
}finally{await browser.close()}
