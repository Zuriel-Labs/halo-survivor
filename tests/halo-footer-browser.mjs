import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const root=process.cwd(),origin='https://halo-footer-fixture.invalid',out=process.env.SCREENSHOT_DIR;
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf'};
const urls=['https://x.com/Mnilax','https://github.com/Mnilax/poketide'];
if(out)await mkdir(out,{recursive:true});
const modes=[['desktop-classic',1600,1000,false,'en'],['desktop-v2',1280,800,true,'en'],['mobile-classic',390,844,false,'en'],['mobile-v2',390,844,true,'en'],['landscape-v2',844,390,true,'en'],...['es','pt-BR','fr','de','it','tr','vi','ru','ja','zh','zh-Hant'].map(l=>['locale-'+l,1280,800,false,l])];
try{for(const [mode,w,h,v2,lang] of modes){
 const c=await browser.newContext({viewport:{width:w,height:h},serviceWorkers:'block'});
 await c.addInitScript(({lang,v2})=>{if(window===window.top){localStorage.setItem('ps.lang',lang);if(v2)localStorage.setItem('pt.uiV2','1');}},{lang,v2});
 const missing=[],errors=[],external=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin){external.push(u.origin);return r.abort();}
 if(u.pathname==='/api/config'||u.pathname==='/api/save')return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({googleLogin:true,signedIn:false,save:null,rev:0})});
 if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});
 const file=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
 if(/\.(mp3|ogg|wav|mid|midi)$/i.test(file)||file==='js/data/music.js'||file==='js/core/audio.js')return r.fulfill({status:404,body:''});
 try{return r.fulfill({status:200,contentType:types[extname(file)]||'application/octet-stream',body:await readFile(resolve(root,file))});}catch{missing.push(file);return r.fulfill({status:404,body:''});}});
 const page=await c.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(origin);await page.waitForFunction(()=>window.haloReady&&G.PUBLIC_VERSION==='0.3.3-alpha',{},{timeout:60000});
 if(await page.locator('#tap-start').isVisible())await page.click('#tap-start');
 assert.doesNotMatch(await page.locator('#login-official').innerText(),/pok[eé]tide|Mnilax|halo\.footer/i);
 await page.click('#btn-guest');await page.click('#first-begin');for(let i=0;i<3;i++)await page.locator('.first-egg').first().click();await page.click('#first-confirm');
 await page.locator('#scr-menu').waitFor({state:'visible'});if(await page.locator('#cl-close').isVisible()){assert.match(await page.locator('#cl-body').innerText(),/0\.3\.3-alpha/);await page.click('#cl-close');}
 await page.waitForTimeout(450);const footer=await page.locator('#credits-line').innerText();assert.doesNotMatch(footer,/pok[eé]tide|Mnilax|halo\.footer/i);if(mode!=='landscape-v2')assert.match(footer,/Halo © Microsoft/);else assert.match(await page.locator('#credits-line').textContent(),/Halo © Microsoft/);
 const state=await page.evaluate(()=>{const e=document.querySelector('#credits-line'),l=e.querySelector('[data-legal]'),r=l.getBoundingClientRect();return {footer:e.getBoundingClientRect().toJSON(),visible:r.width>0&&r.height>0,clickable:r.x>=0&&r.y>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,lang:G.L('halo.footer.disclaimer'),screen:[innerWidth,innerHeight]};});
 assert.equal(state.visible,true,mode+' legal link hidden');assert.equal(state.clickable,true,mode+' legal link off-screen');assert.doesNotMatch(state.lang,/halo\.footer/i);
 if(out&&lang==='en')await page.screenshot({path:resolve(out,'footer-'+mode+'.png')});
 await page.locator('#credits-line [data-legal]').click();await page.locator('#scr-legal').waitFor({state:'visible'});assert.match(await page.locator('#scr-legal').innerText(),/Halo © Microsoft/);
 for(const url of urls){const link=page.locator('#scr-legal a[href="'+url+'"]');assert.equal(await link.count(),1);assert.equal(await link.isVisible(),true);const box=await link.boundingBox();assert.ok(box&&box.width>0&&box.height>0);assert.equal(await link.innerText(),url);}
 if(out&&lang==='en')await page.screenshot({path:resolve(out,'legal-'+mode+'.png')});
 await page.click('#legal-close');if(v2&&await page.locator('[data-shortcut=settings]').isVisible())await page.click('[data-shortcut=settings]');else await page.click('#btn-settings');
 await page.click('#set-tabs [data-t=about]');for(const url of urls){const l=page.locator('#set-body a[href="'+url+'"]');assert.ok(await l.count());assert.equal(await l.first().isVisible(),true);}
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);assert.deepEqual(external,[]);console.log('PASS',mode,lang,footer.replace(/\s+/g,' '),'guest Legal & About both links visible');await c.close();
}}finally{await browser.close();}
