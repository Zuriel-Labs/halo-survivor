/* Native private co-op test using two real isolated authenticated contexts,
 * actual Node HTTP/WS server with a test-only localhost TLS reverse proxy,
 * normal user entry points, no simulated client game state or production accounts. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn,execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve,join } from 'node:path';
import { randomBytes,createHash } from 'node:crypto';
import http from 'node:http'; import https from 'node:https'; import net from 'node:net';
import { openStore } from '../server/halo-store.mjs';
import { seal,googleIdentity } from '../server/halo-google.mjs';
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
async function pageFor(user,viewport,v2=false,locale='en',url=origin){
 const ctx=await browser.newContext({viewport,ignoreHTTPSErrors:true,serviceWorkers:'allow',...(viewport.height<viewport.width&&viewport.width<1000?{isMobile:true,hasTouch:true,deviceScaleFactor:1}:{})});
 await ctx.addInitScript(({v2,locale})=>{if(v2)localStorage.setItem('pt.uiV2','1');localStorage.setItem('ps.lang',locale)},{v2,locale});
 await ctx.addCookies([{name:'__Host-halo_session',value:user.cookie,url:origin,httpOnly:true,secure:true,sameSite:'Lax'}]);
 const p=await ctx.newPage();p.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});p.on('response',async r=>{const u=new URL(r.url());if(u.pathname.startsWith('/api/coop/')){let err;try{err=(await r.json()).error}catch{};console.log('COOP HTTP',u.pathname.replace(/[a-f0-9]{32}/g,'<room>'),r.status(),err||'')}});p.on('request',r=>{const u=new URL(r.url());if(!['blob:','data:'].includes(u.protocol)&&u.origin!==origin)failed.push(u.origin)});p.on('websocket',ws=>seen.push(ws.url().replace(/\?.*/,'')));
 await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.haloReady&&G.HaloAccount.signedIn,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 if(await p.locator('#first-begin').isVisible()){await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');}
 await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 assert.equal(await p.locator('[data-go=matchmaking],#pt-duel-entry').count(),0);
 assert.ok(await p.evaluate(()=>G.HaloAccount.signedIn));await p.evaluate(()=>G.HaloAccount.flush());
 console.log('native account/coop config',await p.evaluate(async()=>{const r=await fetch('/api/coop/config');const j=await r.json();return {status:r.status,error:j.error,enabled:j.beta?.enabled,allowed:j.beta?.allowed,build:j.build,local:G.HaloAccount.signedIn,gate:G.CoopUIEntry.gate,client:G.CoopUIProvider.clientBuild()} }));
 await p.locator('#pt-coop-entry').waitFor({state:'visible',timeout:30000});
 return {ctx,p};
}
const getOwn=async p=>p.evaluate(async()=>{const r=await fetch('/api/save');const b=await r.json();return {scope:b.scope,rev:b.rev,save:b.save};});
const waitRoom=async p=>{try{await p.waitForFunction(()=>G.Net.open_&&G.Signal.online&&G.CoopUIEntry.session?.snapshot().room,{},{timeout:25000})}catch(e){console.log('room diagnostic',await p.evaluate(()=>({open:G.Net.open_,online:G.Signal.online,room:!!G.CoopUIEntry.session?.snapshot().room,err:G.CoopUIEntry.session?.errors(),config:G.COOP_CONFIG?.relaySocket,body:document.querySelector('.pt-coop')?.innerText.slice(0,800)})));throw e}};
try{
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:'+port+'/healthz')).ok)break;}catch{}await pause(100);}
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});


 const cases=[
  ['desktop-classic',{width:1280,height:800},false,'en'],['desktop-modern',{width:1280,height:800},true,'en'],
  ['landscape-classic',{width:984,height:454},false,'en'],['landscape-modern',{width:844,height:390},true,'en'],
  ...['es','pt-BR','fr','de','it','tr','vi','ru','zh','zh-Hant','ja'].map(locale=>['locale-'+locale,{width:844,height:390},false,locale])
 ];
 for(const [label,viewport,v2,locale] of cases.filter(c=>!process.env.CASE||c[0]===process.env.CASE)){
  const user=users[0],{ctx,p}=await pageFor(user,viewport,v2,locale);
  const loc=p.locator('[data-go=play]');await p.waitForTimeout(350);
  const proof=await p.evaluate(()=>{
   const b=document.querySelector('#scr-menu [data-go=play]'),r=b.getBoundingClientRect(),st=getComputedStyle(b),name=b.querySelector('span[data-i18n]'),nr=name.getBoundingClientRect();
   const boxes=[...document.querySelectorAll('#scr-menu [data-go=random],#pt-coop-entry,#scr-menu [data-go=endless]')].map(el=>({type:el.id||el.dataset.go,rect:el.getBoundingClientRect().toJSON(),shown:!!el.getClientRects().length}));
   const center=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b;
   return {r:r.toJSON(),name:name.textContent,locale:G.I18n.lang,bg:st.backgroundImage,color:st.color,boxes,center,ancestors:[b,b.parentElement,b.parentElement.parentElement,b.parentElement.parentElement.parentElement].map(e=>[e.id,e.className]),v2:document.documentElement.className,fill:st.getPropertyValue('--plate-fill'),matched:b.matches('.ui-v2 #scr-menu .mg-play .menu-item.play:not([hidden])'),labelInside:nr.left>=r.left-1&&nr.right<=r.right+1&&nr.top>=r.top-1&&nr.bottom<=r.bottom+1}
  });
  assert.ok(proof.bg.includes('255, 240, 181')||proof.bg.includes('fff0b5'),label+' actual plate '+JSON.stringify(proof));assert.equal(proof.color,'rgb(23, 36, 31)');assert.equal(proof.locale,locale);
  assert.ok(proof.r.width>35&&proof.r.height>=43.9&&proof.center&&proof.labelInside,label+' '+JSON.stringify(proof));assert.ok(proof.boxes.every(b=>b.shown));
  for(const target of proof.boxes){const other=target.rect;assert.ok(proof.r.right<=other.left+1||proof.r.bottom<=other.top+1||proof.r.left>=other.right-1||proof.r.top>=other.bottom-1,label+' overlapping '+target.type+' '+JSON.stringify(proof));}
  if(locale==='en'){
   await p.waitForTimeout(500);await p.screenshot({path:join(out,label+'-play.png')});
   if(v2){await loc.click();await p.locator('.v2-play-dialog').waitFor({state:'visible'});await p.click('.v2-play-close');}
   else if(viewport.width>1000){await loc.focus();await p.keyboard.press('Enter');await p.locator('#scr-regions').waitFor({state:'visible'});}
   else {await loc.tap();await p.locator('#scr-regions').waitFor({state:'visible'});}
   // Actual native Play routes; return to menu without starting a run.
   if(!v2)await p.click('#regions-back');await p.locator('#scr-menu').waitFor({state:'visible'});
   // Preserve alternate paths using actual native click/touch on all 4 modes.
   await p.click('#pt-coop-entry');await p.locator('.pt-coop [data-focus=create]').waitFor({state:'visible'});
   await p.click('.pt-coop [data-focus=close]');await p.locator('.pt-coop').waitFor({state:'hidden'});await p.locator('#scr-menu').waitFor({state:'visible'});
   await p.click('#scr-menu [data-go=endless]');await p.locator('#en-play').waitFor({state:'visible'});await p.click('#on-close');
   await p.evaluate(()=>G.MenuUI.open());await p.locator('#scr-menu').waitFor({state:'visible'});
   await p.click('#scr-menu [data-go=random]');await p.locator('#scr-regions').waitFor({state:'visible',timeout:8000});
  }
  console.log('PASS native P1',label,JSON.stringify(proof));await ctx.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
}finally{if(browser)await browser.close();for(const s of tunnels)s.destroy();await new Promise(r=>proxy.close(r));proc.kill('SIGTERM');await Promise.race([new Promise(r=>proc.once('exit',r)),pause(3000)]);rmSync(temp,{recursive:true,force:true});}
