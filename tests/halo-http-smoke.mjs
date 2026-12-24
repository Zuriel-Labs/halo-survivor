import {createRequire} from 'node:module';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright'),port=Number(process.env.HALO_SMOKE_PORT||18992),origin='http://127.0.0.1:'+port;
const proc=spawn(process.execPath,['server/halo-server.mjs'],{cwd:process.cwd(),env:{...process.env,PORT:String(port),SQLITE_PATH:'/tmp/halo-pristine-http-smoke.sqlite',PUBLIC_ORIGIN:'https://halo-pristine.test',GOOGLE_LOGIN:'false'},stdio:'pipe'});
let browser;try{
 for(let i=0;i<40;i++){try{if((await fetch(origin+'/healthz')).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 for(const path of ['/','/wiki/','/privacy','/sw.js','/manifest.webmanifest','/assets/halo/ui/helmet.png','/js/data/halo-theme.js']){const r=await fetch(origin+path);assert.equal(r.status,200,path);console.log(path,r.headers.get('content-type'));}
 assert.equal((await fetch(origin+'/js/data/music.js')).status,404);
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1280,height:800},serviceWorkers:'block'}),errors=[],bad=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('/api/'))bad.push([r.status(),new URL(r.url()).pathname]);});
 await page.goto(origin);await page.waitForFunction(()=>window.haloReady,{},{timeout:30000});if(await page.locator('#tap-start').isVisible())await page.click('#tap-start');await page.click('#btn-guest');await page.click('#first-begin');for(let i=0;i<6;i++)await page.locator('.first-egg').first().click();await page.click('#first-confirm');await page.locator('#scr-menu').waitFor({state:'visible'});await page.waitForTimeout(500);if(await page.locator('#cl-close').isVisible())await page.click('#cl-close');
 await page.click('#btn-settings');await page.locator('#scr-settings').waitFor({state:'visible'});await page.locator('#set-tabs [data-t=acc]').click();console.log('Account settings',await page.locator('#set-body').innerText());await page.click('#set-close');
 await page.click('[data-go=play]');await page.locator('#scr-regions').waitFor({state:'visible'});await page.click('#regions-play');await page.waitForFunction(()=>G.Game.state==='playing',{},{timeout:12000});
 assert.deepEqual(errors,[]);console.log('HTTP actual server browser entry and original deployment passed; static non-API failures',bad.slice(0,16));
}finally{if(browser)await browser.close();proc.kill('SIGTERM');}
