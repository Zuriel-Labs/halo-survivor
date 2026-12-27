import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {execFileSync} from 'node:child_process';
import http from 'node:http';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const ref='9849a3059c8217110458f2a041ea30091a813341',root=process.cwd();
const changed=new Set(execFileSync('git',['diff','--name-only',ref],{encoding:'utf8'}).trim().split('\n'));
let newVersion=false;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.webp':'image/webp','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.ttf':'font/ttf','.webmanifest':'application/manifest+json'};
const s=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/api/config'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"googleLogin":false}');return;}
 if(u.pathname.startsWith('/api/')){res.writeHead(404);res.end();return;}
 const f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
 if(f.split('/').includes('..')||f==='js/data/music.js'||f==='js/core/audio.js'){res.writeHead(404);res.end();return;}
 try{
 const body=!newVersion&&changed.has(f)?execFileSync('git',['show',ref+':'+f],{maxBuffer:32*1024*1024}):await readFile(resolve(root,f));
 res.writeHead(200,{'Content-Type':mime[extname(f)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(body);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(done=>s.listen(0,'127.0.0.1',done));const origin='http://127.0.0.1:'+s.address().port;
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const c=await b.newContext({viewport:{width:1280,height:800},serviceWorkers:'allow'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const boot=async()=>{await p.goto(origin,{waitUntil:"domcontentloaded",timeout:60000});await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start')};
 await boot();assert.equal(await p.evaluate(()=>G.PUBLIC_VERSION),'0.3.23-alpha');
 await p.click('#btn-guest');await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 const before=await p.evaluate(async()=>{G.DB.save.stats.runs=7;G.DB.save.tickets={t1:5,t10:1};G.DB.commit(true);await navigator.serviceWorker.ready;return {save:JSON.parse(localStorage.getItem('ps.save.halo-pristine-local')),caches:await caches.keys()};});
 assert.equal(before.save.stats.runs,7);assert.ok(before.caches.includes('halo-0.3.23-code-v1'));
 // Switch source server to candidate. Real service worker activation, no
 // cache or storage clearing; exactly the transition an existing user sees.
 newVersion=true;await p.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update();});
 await boot();if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest');
 await p.waitForFunction(()=>G.PUBLIC_VERSION==='0.3.24-alpha',{},{timeout:60000});await p.locator('#scr-menu').waitFor({state:'visible'});
 await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',{},{timeout:30000});
 await p.locator('#scr-changelog').waitFor({state:'visible'});assert.match(await p.locator('#cl-body').innerText(),/0\.3\.24-alpha/);await p.click('#cl-close');
 await p.reload({waitUntil:"domcontentloaded",timeout:60000});await p.waitForFunction(()=>window.haloReady&&G.PUBLIC_VERSION==='0.3.24-alpha',{},{timeout:60000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest');
 await p.waitForFunction(async()=>!(await caches.keys()).includes('halo-0.3.23-code-v1'),{},{timeout:30000});
 await p.locator('#scr-menu').waitFor({state:'visible'});assert.equal(await p.locator('#scr-changelog').isVisible(),false);
 const after=await p.evaluate(async()=>{await navigator.serviceWorker.ready;return {save:JSON.parse(localStorage.getItem('ps.save.halo-pristine-local')),caches:await caches.keys(),version:G.PUBLIC_VERSION,vouchers:G.Gacha.voucherCount(G.DB.save.tickets),loaded:await G.HaloAttackArt.ready};});
 assert.equal(after.save.partner,before.save.partner);assert.equal(after.save.created,before.save.created);assert.equal(after.save.stats.runs,7);assert.equal(after.vouchers,15);assert.deepEqual(after.save.tickets,before.save.tickets);assert.equal(after.loaded,true);assert.ok(after.caches.includes('halo-0.3.24-code-v1'));assert.ok(!after.caches.includes('halo-0.3.23-code-v1'));
 assert.deepEqual(errors,[]);console.log('PASS real service worker upgrade 0.3.23→0.3.24 with existing profile and save stats preserved:',after.version,after.caches);
 await c.close();
}finally{await b.close();await new Promise(done=>s.close(done));}
