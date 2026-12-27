/* Native UNSC armory console: isolated guest and authenticated synthetic account, original odds/debits/awards, responsive scan and receipts. */
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import { createRequire } from 'node:module';
import { spawn,execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve,join } from 'node:path';
import { randomBytes,createHash } from 'node:crypto';
import http from 'node:http'; import https from 'node:https'; import net from 'node:net';
import { openStore } from '../server/halo-store.mjs';
import { seal,googleIdentity } from '../server/halo-google.mjs';
const locales={};
runInNewContext(readFileSync('js/data/halo-locales.js','utf8'),{G:{I18n:{lang:'en',register:(lang,v)=>Object.assign(locales[lang]||={},v)},L:k=>k}});
const consoleKeys=['armory','scanHeader','checklist','scan','match','authorize','issueStep','scanning','matching','authorizing','issued'];
for(const lang of ['en','es','pt-BR','fr','de','it','tr','vi','ru','zh','zh-Hant','ja'])for(const key of consoleKeys){const text=locales[lang]?.['halo.requisition.'+key];assert.ok(text&&!/halo\.requisition|pok[eé]mon|gacha|slot machine/i.test(text),lang+' '+key);}
console.log('PASS all 12 locale armory strings');
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const temp=mkdtempSync(join(tmpdir(),'halo-coop-browser-')),out=resolve(process.env.SCREENSHOT_DIR||join(temp,'shots'));mkdirSync(out,{recursive:true});
const pause=ms=>new Promise(r=>setTimeout(r,ms)),listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',()=>r(s.address().port)));
const reserve=net.createServer(),port=await listen(reserve);await new Promise(r=>reserve.close(r));
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-keyout',join(temp,'key.pem'),'-out',join(temp,'cert.pem')],{stdio:'ignore'});
const proxy=https.createServer({key:readFileSync(join(temp,'key.pem')),cert:readFileSync(join(temp,'cert.pem'))},(req,res)=>{
 const dest=http.request({hostname:'127.0.0.1',port,method:req.method,path:req.url,headers:req.headers},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});
 dest.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});req.pipe(dest);
});
const tunnels=new Set(),relayTunnels=new Map();
proxy.on('upgrade',(req,socket,head)=>{const peer=new URL(req.url,'https://fixture.invalid').searchParams.get('uid');const dst=net.connect(port,'127.0.0.1',()=>{dst.write(req.method+' '+req.url+' HTTP/'+req.httpVersion+'\r\n'+req.rawHeaders.reduce((a,v,i)=>a+(i%2? v+'\r\n':v+': '),'')+'\r\n');if(head.length)dst.write(head);socket.pipe(dst).pipe(socket);});
 if(peer)relayTunnels.set(peer,socket);
 for(const s of [dst,socket]){tunnels.add(s);s.on('close',()=>{tunnels.delete(s);if(relayTunnels.get(peer)===socket)relayTunnels.delete(peer);dst.destroy();socket.destroy()});s.on('error',()=>{dst.destroy();socket.destroy()})}
});
const httpsPort=await listen(proxy),origin='https://127.0.0.1:'+httpsPort,dbPath=join(temp,'test.sqlite');
const idSecret='fixture-id-key-'.repeat(4),sessionSecret='fixture-session-key-'.repeat(4);
const env={...process.env,HOST:'127.0.0.1',PORT:String(port),STATIC_ROOT:process.cwd(),SQLITE_PATH:dbPath,PUBLIC_ORIGIN:origin,GOOGLE_LOGIN:'true',GOOGLE_CLIENT_ID:'fixture-client',GOOGLE_CLIENT_SECRET:'fixture-client-only',GOOGLE_ID_SECRET:idSecret,SESSION_SECRET:sessionSecret,HALO_COOP_ENABLED:'true',HALO_COOP_BUILD:'halo-0.3.8-alpha-coop-1'};
const users=[];const st=openStore(dbPath);
try{for(const sub of ['native-host-fixture','native-guest-fixture','third-fixture']){
 const account=await googleIdentity(sub,idSecret),sid=randomBytes(32).toString('hex'),now=Date.now(),e=now+3600_000;
 st.createSession(createHash('sha256').update(sid).digest('hex'),account,e,now);
 users.push({account,cookie:await seal(sessionSecret,'session',{a:account,sid,e})});
}}finally{st.close()}
const proc=spawn(process.execPath,['server/halo-server.mjs'],{env,stdio:['ignore','pipe','pipe']});proc.stdout.on('data',d=>process.stdout.write(d));proc.stderr.on('data',d=>process.stderr.write(d));
let browser;const seen=[],errors=[],failed=[];
async function pageFor(user,viewport,lang,mode,url=origin){
 const ctx=await browser.newContext({viewport,ignoreHTTPSErrors:true,serviceWorkers:'allow',...(viewport.height<viewport.width&&viewport.width<1000?{isMobile:true,hasTouch:true,deviceScaleFactor:1}:{})});
 await ctx.addInitScript(({lang,mode})=>{localStorage.setItem('ps.lang',lang);localStorage.setItem('pt.uiV2',mode?'1':'0');},{lang,mode});
 if(user)await ctx.addCookies([{name:'__Host-halo_session',value:user.cookie,url:origin,httpOnly:true,secure:true,sameSite:'Lax'}]);
 const p=await ctx.newPage();p.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});p.on('response',async r=>{const u=new URL(r.url());if(u.pathname.startsWith('/api/coop/')){let err;try{err=(await r.json()).error}catch{};console.log('COOP HTTP',u.pathname.replace(/[a-f0-9]{32}/g,'<room>'),r.status(),err||'')}});p.on('request',r=>{const u=new URL(r.url());if(!['blob:','data:'].includes(u.protocol)&&u.origin!==origin)failed.push(u.origin)});p.on('websocket',ws=>seen.push(ws.url().replace(/\?.*/,'')));
 await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest');
 if(await p.locator('#first-begin').isVisible()){await p.click('#first-begin');const i=await p.evaluate(()=>Math.max(0,G.DB.save.firstPartner.ids.findIndex(d=>G.Moves.BY_ID[G.STARTER_BY[d]?.start]?.kind==='projectile')));for(let tap=0;tap<3;tap++)await p.locator('.first-egg').nth(i).click();await p.click('#first-confirm');}
 await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 await p.waitForTimeout(150);return {ctx,p};
}
try{
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:'+port+'/healthz')).ok)break;}catch{}await pause(100);}
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const cases=[['desktop-guest',{width:1280,height:800},null,'en',true,'high'],['tablet-guest',{width:820,height:1180},null,'en',true,'high'],['mobile-account',{width:844,height:390},users[0],'es',false,'low'],['compact-guest',{width:568,height:320},null,'ja',true,'low']];
 for(const [label,viewport,user,lang,mode,quality] of cases.filter(c=>!process.env.CASE||c[0]===process.env.CASE)){
  const {ctx,p}=await pageFor(user,viewport,lang,mode);await p.evaluate(({quality,lang})=>{G.Settings.set('quality',quality);if(G.I18n.lang!==lang)throw Error('locale '+G.I18n.lang+' expected '+lang);},{quality,lang});await p.evaluate(async()=>{
   // Earned tickets and pity are synthetic fixture setup only: actual native
   // click, random draw, cost, commit and presentation still execute normally.
   G.DB.save.tickets={t1:5,t10:1};G.DB.save.pity[1]=69;G.DB.commit(true);if(G.HaloAccount.signedIn)await G.HaloAccount.flush();
   const original=G.Gacha.pull;window.pulls=[];
   const snapshot=s=>JSON.parse(JSON.stringify({owned:s.owned,shiny:s.shiny,tickets:s.tickets,coins:s.coins,pity:s.pity,fresh:s.fresh,target:s.target,ach:s.ach}));
   window.reqSnapshot=()=>snapshot(G.DB.save);
   G.Gacha.pull=function(save,n,gen,use){const before=snapshot(save),result=original.apply(this,arguments),after=snapshot(save);window.pulls.push({n,gen,use,before,result,after});return result;};
   const txt=CanvasRenderingContext2D.prototype.fillText,img=CanvasRenderingContext2D.prototype.drawImage,clear=CanvasRenderingContext2D.prototype.clearRect;
   window.reelFrames=[];window.reelFrame={text:[],images:[]};
   CanvasRenderingContext2D.prototype.clearRect=function(...a){if(this.canvas.id==='slot'){if(window.reelFrame.text.length)window.reelFrames.push(window.reelFrame);if(window.reelFrames.length>2500)window.reelFrames.shift();window.reelFrame={text:[],images:[]};}return clear.apply(this,a)};
   CanvasRenderingContext2D.prototype.fillText=function(t,x,y,...a){if(this.canvas.id==='slot')window.reelFrame.text.push({t:String(t),x,y});return txt.call(this,t,x,y,...a)};
   CanvasRenderingContext2D.prototype.drawImage=function(im,...a){if(this.canvas.id==='slot')window.reelFrame.images.push({name:(im.src||'').split('/').at(-1),natural:[im.naturalWidth,im.naturalHeight],args:a});return img.call(this,im,...a)};
  });
  assert.equal(await p.evaluate(()=>G.Gacha.voucherCount(G.DB.save.tickets)),15);
  assert.equal(await p.locator('#tickets-pill img').count(),1);
  assert.match(await p.locator('#tickets-pill img').getAttribute('src'),/holo-voucher/);
  await p.screenshot({path:join(out,label+'-wallet.png')});
  await p.click('[data-go=gacha]');await p.locator('#pull-10').waitFor({state:'visible'});
  assert.equal(await p.locator('#pull-10b').isVisible(),false);
  assert.equal(await p.locator('#pull-100b').isVisible(),false);
  assert.equal(await p.locator('#pull-100').isDisabled(),true);
  await p.locator('#gacha-info-odds').click();assert.equal(await p.locator('#gacha-info-panel .gacha-info-rate').count(),5);
  assert.equal(await p.locator('#gacha-info-panel > p:not(.gacha-info-rate)').count(),1);
  await p.screenshot({path:join(out,label+'-requisition.png')});
  // Native ten-ticket spend. Capture while still spinning and when all ten are issued.
  await p.click('#pull-10');await p.locator('#pull-fx').waitFor({state:'visible'});
  const committedTen=await p.evaluate(()=>window.reqSnapshot());
  await p.waitForFunction(()=>document.querySelector('#slot').getAttribute('aria-label')?.endsWith('04 / 10'),{},{timeout:35000});
  await p.waitForTimeout(260);await p.screenshot({path:join(out,label+'-animation.png')});
  await p.locator('#pull-close').waitFor({state:'visible',timeout:60000});await p.locator('#pull-results').scrollIntoViewIfNeeded();await p.waitForFunction(()=>[...document.querySelectorAll('#pull-results .req-result-art > canvas')].length===10&&[...document.querySelectorAll('#pull-results .req-result-art > canvas')].every(c=>!!c.dataset.pixelScale),{},{timeout:15000});await p.waitForTimeout(650);
  const proof=await p.evaluate(()=>{
   const c=document.querySelector('#slot'),cards=[...document.querySelectorAll('#pull-results .pcard')],frame=window.reelFrame;
   const st=window.reqSnapshot();
   const imgs=frame.images.filter(x=>x.args.length===4);
   return {count:c.getAttribute('aria-label'),size:[c.width,c.height],frame,phaseTexts:['scanning','matching','authorizing'].map(k=>G.L('halo.requisition.'+k)),allTexts:[...new Set(window.reelFrames.flatMap(f=>f.text.map(t=>t.t)))],scanCounts:window.reelFrames.map(f=>f.images.filter(i=>i.args[2]===82||i.args[2]===67).length),draws:window.pulls,st,symbols:[...new Set(window.reelFrames.flatMap(f=>f.images.map(i=>i.name)))],
    cards:cards.map(x=>({name:x.querySelector('b')?.textContent,label:x.querySelector('.req-rarity')?.textContent,tag:x.querySelector('.tag')?.textContent,rect:x.getBoundingClientRect().toJSON(),art:x.querySelector('.req-result-art > canvas')?.dataset.pixelScale,glyph:x.querySelector('.req-result-glyph')?.getAttribute('src')})),expected:window.pulls[0].result.map(r=>({name:G.DEX_BY[r.dex].name,label:r.shiny?G.L('scToggle.shiny'):G.Gacha.RARITY_NAME[r.rarity],glyph:G.Slots.symbolAsset(r)})),imgs};
  });
  assert.match(proof.count,/10 \/ 10$/);assert.equal(proof.draws.length,1);const draw=proof.draws[0];assert.equal(draw.n,10);assert.equal(draw.use,'voucher');assert.equal(draw.before.tickets.t1+10*draw.before.tickets.t10,15);assert.equal(draw.after.tickets.t1+10*draw.after.tickets.t10,5);
  assert.equal(draw.result.length,10);assert.ok(draw.result.some(r=>r.rarity>=4));for(const k of ['owned','shiny','pity','fresh','target'])assert.deepEqual(proof.st[k],draw.after[k]);assert.deepEqual(proof.st,committedTen);
  assert.equal(proof.cards.length,10);assert.ok(proof.cards.every(c=>c.name&&c.label&&c.tag&&c.art),JSON.stringify(proof.cards));assert.deepEqual(proof.cards.map(c=>({name:c.name.trim(),label:c.label,glyph:c.glyph})),proof.expected);
  const slotNumbers=proof.frame.text.filter(t=>/^\d\d$/.test(t.t));assert.equal(slotNumbers.length,10);assert.equal(new Set(slotNumbers.map(t=>t.t)).size,10);
  const tray=proof.imgs.filter(x=>x.args[2]===38||x.args[2]===40);assert.equal(tray.length,10);
  assert.ok(proof.imgs.every(x=>x.natural[0]===64&&x.natural[1]===64));assert.ok(proof.imgs.every(x=>!x.name.includes('pokemon')));assert.deepEqual(proof.symbols.filter(Boolean).sort(),[...new Set(proof.expected.map(r=>r.glyph.split('/').at(-1)))].sort());
  assert.equal(proof.imgs.length,11,'10 issued compartments and precisely 1 real resolved scanner symbol');
  const scanner=proof.imgs.filter(i=>i.args[2]===82||i.args[2]===67);
  assert.equal(scanner.length,1);assert.equal(scanner[0].name,proof.expected.at(-1).glyph.split('/').at(-1));
  assert.ok(proof.scanCounts.every(n=>n<=1),'never show multiple rolling rarity symbols');
  assert.ok(proof.phaseTexts.every(t=>proof.allTexts.includes(t)),'all three localized scanning stages rendered');
  assert.ok(proof.allTexts.every(t=>!/halo\.requisition\.|pok[eé]mon|gacha|slot machine/i.test(t)),'raw key/franchise leak');
  for(let i=0;i<tray.length;i++)for(let j=i+1;j<tray.length;j++){const [x,y,w,h]=tray[i].args,[u,v,uw,uh]=tray[j].args;assert.ok(x+w<=u||u+uw<=x||y+h<=v||v+uh<=y,'overlapping tray icons')}
  assert.equal(new Set(tray.map(x=>x.args[1])).size,viewport.width<760?2:1);
  if(viewport.width<760)assert.equal(proof.size[0],400);else assert.equal(proof.size[0],600);
  await p.evaluate(()=>document.querySelector('#pull-fx').scrollTop=0);await p.screenshot({path:join(out,label+'-ten-final.png')});
  await p.locator('#pull-close').scrollIntoViewIfNeeded();
  const noOverlap=await p.evaluate(()=>{const a=document.querySelector('#pull-close').getBoundingClientRect();return [...document.querySelectorAll('#pull-results .pcard')].every(c=>{const b=c.getBoundingClientRect();return a.bottom<=b.top+1||a.top>=b.bottom-1||a.right<=b.left+1||a.left>=b.right-1})});
  assert.ok(noOverlap,'Continue overlaps armor results');await p.screenshot({path:join(out,label+'-ten-results.png')});
  // Continue never debits/re-awards. Native single pull, then skip its animation,
  // must still render one complete receipt and keep exactly its committed result.
  await p.click('#pull-close');assert.deepEqual(await p.evaluate(()=>window.reqSnapshot()),proof.st);assert.equal(await p.locator('#pull-10').isDisabled(),(proof.st.tickets.t1+10*proof.st.tickets.t10)<10);
  await p.click('#pull-1');await p.locator('#pull-fx').waitFor({state:'visible'});const normalSingle=await p.evaluate(()=>window.reqSnapshot());await p.locator('#pull-close').waitFor({state:'visible',timeout:20000});
  const normal=await p.evaluate(()=>({count:document.querySelector('#slot').getAttribute('aria-label'),cards:document.querySelectorAll('#pull-results .pcard:not(.wait)').length,draws:window.pulls,st:window.reqSnapshot()}));
  assert.match(normal.count,/01 \/ 01$/);assert.equal(normal.cards,1);assert.equal(normal.draws.length,2);assert.equal(normal.draws[1].before.tickets.t1+10*normal.draws[1].before.tickets.t10-normal.draws[1].after.tickets.t1-10*normal.draws[1].after.tickets.t10,1);assert.deepEqual(normal.st,normalSingle);await p.click('#pull-close');
  await p.click('#pull-1');await p.locator('#pull-fx').waitFor({state:'visible'});
  const committedSingle=await p.evaluate(()=>window.reqSnapshot());await p.click("#pull-skip");await p.locator('#pull-close').waitFor({state:'visible'});
  await p.waitForTimeout(500);
  const one=await p.evaluate(()=>({count:document.querySelector('#slot').getAttribute('aria-label'),cards:document.querySelectorAll('#pull-results .pcard:not(.wait)').length,draws:window.pulls,st:window.reqSnapshot()}));
  assert.match(one.count,/01 \/ 01$/);assert.equal(one.cards,1);assert.equal(one.draws.length,3);assert.equal(one.draws[2].before.tickets.t1+10*one.draws[2].before.tickets.t10-one.draws[2].after.tickets.t1-10*one.draws[2].after.tickets.t10,1);for(const k of ['owned','shiny','pity','fresh','target'])assert.deepEqual(one.st[k],one.draws[2].after[k]);assert.deepEqual(one.st,committedSingle);
  await p.locator('#pull-close').scrollIntoViewIfNeeded();await p.screenshot({path:join(out,label+'-single-final.png')});
  await p.click('#pull-close');if(user)await p.evaluate(()=>G.HaloAccount.flush());
  const saved=await p.evaluate(()=>window.reqSnapshot());assert.deepEqual(saved,one.st);
  await p.reload();await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest');await p.locator('#scr-menu').waitFor({state:'visible'});
  const loaded=await p.evaluate(()=>JSON.parse(JSON.stringify({owned:G.DB.save.owned,shiny:G.DB.save.shiny,tickets:G.DB.save.tickets,coins:G.DB.save.coins,pity:G.DB.save.pity,fresh:G.DB.save.fresh,target:G.DB.save.target,ach:G.DB.save.ach})));
  assert.deepEqual(loaded,saved);assert.equal(await p.locator('#pull-fx').isVisible(),false);
  const earned=await p.evaluate((before)=>G.AchDefs.LIST.filter(a=>G.DB.save.ach?.[a.id]&&!before.ach?.[a.id]).reduce((n,a)=>n+G.Gacha.voucherCount(a.reward),0),proof.draws[0].before);
  assert.equal(await p.evaluate(()=>G.Gacha.voucherCount(G.DB.save.tickets)),3+earned);
  console.log('PASS exact mixed wallet 15 - 10 - 1 - 1 + native earned achievement vouchers',earned);
  const gift=await p.evaluate(async()=>{const before=G.Gacha.voucherCount(G.DB.save.tickets);const won=await G.Eco.claimDailyGift();const after=G.Gacha.voucherCount(G.DB.save.tickets);const duplicate=await G.Eco.claimDailyGift();return {before,after,won,duplicate,final:G.Gacha.voucherCount(G.DB.save.tickets)}});
  if(gift.won==='won'){assert.equal(gift.after-gift.before,10);assert.equal(gift.duplicate,'used');assert.equal(gift.after,gift.final)}
  else assert.equal(gift.won,'used');
  if(user)await p.evaluate(()=>G.HaloAccount.flush());
  // Native insufficient-funds button, independent of awards earned by actual draw.
  await p.evaluate(()=>{G.DB.save.tickets={t1:9,t10:0};G.DB.commit(true)});
  await p.click('[data-go=gacha]');assert.equal(await p.locator('#pull-10').isDisabled(),true);assert.equal(await p.locator('#pull-100').isDisabled(),true);
  if(label==='desktop-guest'){
   await p.evaluate(()=>{G.DB.save.tickets={t1:9,t10:9};G.DB.commit(true);G.GachaUI.refresh()});
   assert.equal(await p.locator('#pull-100').isDisabled(),true);
   await p.evaluate(()=>{G.DB.save.tickets={t1:0,t10:10};G.DB.commit(true);G.GachaUI.refresh();const old=G.Gacha.pullBatch;window.batchDebit=null;G.Gacha.pullBatch=function(s,...args){const before=G.Gacha.voucherCount(s.tickets);const result=old.call(this,s,...args);window.batchDebit={before,after:G.Gacha.voucherCount(s.tickets),count:result?.results.length,guarantees:result?.steps.every(rs=>rs.some(r=>r.rarity>=4))};return result;}});
   assert.equal(await p.locator('#pull-100').isDisabled(),false);
   await p.click('#pull-100');await p.locator('#pull-fx').waitFor({state:'visible'});await p.click('#pull-skip');await p.locator('#pull-close').waitFor({state:'visible',timeout:45000});
   assert.deepEqual(await p.evaluate(()=>window.batchDebit),{before:100,after:0,count:100,guarantees:true});
   await p.screenshot({path:join(out,label+'-100-vouchers.png')});console.log('PASS native 99 reject, 100 atomic ten batches');
  }
  console.log('PASS native requisition',label,proof.size,proof.cards.map(c=>[c.name,c.label,c.art]),'10 original awards, one normal plus one skipped draw, all three scan phases, reload no duplicate',lang,mode?'modern':'classic',quality);
  await ctx.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
}finally{if(browser)await browser.close();for(const s of tunnels)s.destroy();await new Promise(r=>proxy.close(r));proc.kill('SIGTERM');await Promise.race([new Promise(r=>proc.once('exit',r)),pause(3000)]);rmSync(temp,{recursive:true,force:true});}
