// Synthetic Browser fixture; uses upstream engine and served HTML assets, not Google.
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(), origin='https://halo-browser.invalid';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg','.webmanifest':'application/manifest+json'};
const context=await browser.newContext({viewport:{width:1280,height:800}});
let account='a'; const scopes={a:'a'.repeat(64),b:'b'.repeat(64)}, saves={a:null,b:null}, revs={a:0,b:0};
const response=(route,body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
await context.route('**/*',async route=>{
 const url=new URL(route.request().url()),path=url.pathname;
 if(url.origin!==origin)return route.abort();
 if(path==='/api/config')return response(route,{googleLogin:true});
 if(path==='/api/save'){
   if(!account)return response(route,{signedIn:false,save:null,rev:0});
   if(route.request().method()==='PUT'){
     const data=route.request().postDataJSON();
     if(route.request().headers()['x-halo-account']!==scopes[account])return response(route,{error:'account-changed'},409);
     if(revs[account]!==data.rev)return response(route,{error:'conflict',rev:revs[account]},409);
     saves[account]=data.save;return response(route,{rev:++revs[account],updatedAt:Date.now()});
   }
   return response(route,{signedIn:true,scope:scopes[account],save:saves[account],rev:revs[account]});
 }
 if(path==='/api/auth/logout'){if(account&&route.request().headers()['x-halo-account']!==scopes[account])return response(route,{error:'account-changed'},409);account=null;return response(route,{ok:true});}
 const name=path==='/'?'index.html':decodeURIComponent(path).slice(1);
 try {const data=await readFile(resolve(root,name));return route.fulfill({status:200,contentType:mime[extname(name)]||'application/octet-stream',body:data});}
 catch {return route.fulfill({status:404,body:''});}
});
const page=await context.newPage(), errors=[];
page.on('pageerror',e=>errors.push(e.message));
const boot=async()=>{await page.goto(origin);await page.waitForFunction(()=>window.haloReady,{},{timeout:30000});if(await page.locator('#tap-start').isVisible())await page.click('#tap-start');if(account){if(await page.locator('#first-begin').isVisible()){await page.click('#first-begin');for(let i=0;i<6;i++)await page.locator('.first-egg').first().click();await page.click('#first-confirm');}await page.locator('#scr-menu').waitFor({state:'visible'});await page.waitForTimeout(450);if(await page.locator('#cl-close').isVisible())await page.click('#cl-close');}};
const synced=async()=>{await page.waitForFunction(()=>document.querySelector('#login-mode').textContent.includes('progress synced'),{},{timeout:10000});};
try{
 await boot();await synced();
 await page.evaluate(()=>{G.DB.save.stats.runs=4;G.DB.commit(true);});
 await synced();assert.equal(saves.a.stats.runs,4);
 await page.click('#btn-logout');await page.waitForFunction(()=>window.haloReady && document.querySelector('#login-mode').textContent.includes('Local progress'));
 assert.notEqual(await page.evaluate(()=>G.DB.save.stats.runs),4);
 account='b';await boot();await synced();
 assert.notEqual(await page.evaluate(()=>G.DB.save.stats.runs),4);
 await page.evaluate(()=>{G.DB.save.stats.runs=9;G.DB.commit(true);});
 await synced();assert.equal(saves.a.stats.runs,4);assert.equal(saves.b.stats.runs,9);
 account='a';await boot();await synced();assert.equal(await page.evaluate(()=>G.DB.save.stats.runs),4);
 // Simulate session switching while an old tab holds prior account's state.
 account='b';await page.evaluate(()=>{G.DB.save.stats.runs=99;G.DB.commit(true);});
 await page.waitForFunction(()=>document.querySelector('#login-mode').textContent.includes('Account changed'));
 assert.equal(saves.b.stats.runs,9);
 assert.deepEqual(errors,[]);
 console.log('Browser: two independently scoped saves, local guest isolation, same-account restore, stale-tab fence; no page errors.');
}finally{await browser.close();}
