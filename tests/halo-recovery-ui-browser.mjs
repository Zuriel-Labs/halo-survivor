import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const root=process.cwd(),origin='https://halo-recovery-fixture.invalid',out=process.env.SCREENSHOT_DIR;
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf'};
if(out)await mkdir(out,{recursive:true});
const modes=[['desktop-classic',1600,1000,false,'en'],['desktop-v2',1280,800,true,'en'],['mobile-classic',390,844,false,'en'],['mobile-v2',390,844,true,'en'],['landscape-v2',844,390,true,'en'],...['es','pt-BR','fr','de','it','tr','vi','ru','ja','zh','zh-Hant'].map(l=>['locale-'+l,1280,800,false,l])];
try{for(const [mode,w,h,v2,lang] of modes){
 const c=await browser.newContext({viewport:{width:w,height:h},serviceWorkers:'block'});
 await c.addInitScript(({lang,v2})=>{if(window===window.top){localStorage.setItem('ps.lang',lang);if(v2)localStorage.setItem('pt.uiV2','1');}},{lang,v2});
 const missing=[],errors=[],external=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin){external.push(u.origin);return r.abort();}
 if(u.pathname==='/api/config'||u.pathname==='/api/save')return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({googleLogin:false,signedIn:false,save:null,rev:0})});
 if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});
 const file=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
 if(/\.(mp3|ogg|wav|mid|midi)$/i.test(file)||file==='js/data/music.js'||file==='js/core/audio.js')return r.fulfill({status:404,body:''});
 try{return r.fulfill({status:200,contentType:mime[extname(file)]||'application/octet-stream',body:await readFile(resolve(root,file))});}catch{missing.push(file);return r.fulfill({status:404,body:''});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);await p.waitForFunction(()=>window.haloReady&&G.PUBLIC_VERSION==='0.3.18-alpha',{},{timeout:60000});if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');await p.click('#btn-guest');await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 await p.click('[data-go=eggs]');await p.locator('#scr-eggs').waitFor({state:'visible'});assert.equal(await p.locator('#egg-slots .egg-empty').count(),3);
 if(out&&lang==='en')await p.screenshot({path:resolve(out,'recovery-empty-'+mode+'.png')});
 const before=await p.evaluate(()=>{const save=G.DB.save;save.eggs={slots:[{tier:'common',steps:500,fixedDex:4},{tier:'rare',steps:2000,kind:'dark',shinyX:3},{tier:'ultra',steps:4000}],ready:[{tier:'rare',steps:0,fixedDex:152}],waiting:[],hatched:[],distance:0};const state=G.Eggs.ensure(save);G.EggsUI.open();return {kills:state.slots.map(x=>x.kills),tiers:Object.values(G.EGG_TIERS).map(x=>x.kills),coin:save.coins,owned:JSON.stringify(save.owned)};});
 assert.deepEqual(before.tiers,[100,200,400]);assert.deepEqual(before.kills,[25,100,200]);
 const card=await p.evaluate(()=>[...document.querySelectorAll('#egg-slots .egg-slot')].map(e=>{const art=e.querySelector('.egg-art'),pr=e.querySelector('progress'),style=getComputedStyle(art),label=e.querySelector('p:last-child').textContent;return{image:style.backgroundImage,radius:style.borderRadius,filter:style.filter,value:pr.value,max:pr.max,label,expected:G.L('eggs.steps',Math.floor(pr.value),pr.max),title:e.querySelector('h3').textContent}}));
 for(const r of card){assert.match(r.image,/assets\/halo\/cryo\/pod-0\.png/);assert.equal(r.radius,'0px');assert.equal(r.label,r.expected);}
 assert.deepEqual(card.map(r=>[r.value,r.max]),[[25,100],[100,200],[200,400]]);assert.equal(new Set(card.map(r=>r.filter)).size,3);assert.equal(await p.locator('#egg-slots .egg-art.mini').count(),1);
 assert.match(await p.locator('#egg-slots .egg-art.mini').evaluate(e=>getComputedStyle(e).backgroundImage),/assets\/halo\/cryo\/pod-0\.png/);
 assert.equal(await p.locator('#egg-slots .egg-research').count(),1);
 const layout=await p.evaluate(()=>{const e=document.querySelector('#scr-eggs .box'),r=e.getBoundingClientRect();return{left:r.left,right:r.right,vw:innerWidth,overflow:e.scrollWidth>e.clientWidth+2};});assert.ok(layout.left>=-1&&layout.right<=layout.vw+1&&!layout.overflow,JSON.stringify(layout));
 // A real native image decode ensures CSS references a valid authored sprite.
 assert.equal(await p.evaluate(async()=>{const img=new Image();img.src='assets/halo/cryo/pod-0.png';await img.decode();return img.naturalWidth>0&&img.naturalHeight>0;}),true);
 if(out&&lang==='en')await p.screenshot({path:resolve(out,'recovery-occupied-'+mode+'.png')});
 // Plain rare and dark rare share the native goal but have different visual treatment.
 await p.evaluate(()=>{const e=G.Eggs.ensure(G.DB.save).slots[1];delete e.kind;delete e.shinyX;G.EggsUI.open();});
 assert.equal(await p.locator('#egg-slots .egg-slot .egg-art.rare.dark').count(),0);
 if(out&&lang==='en')await p.screenshot({path:resolve(out,'recovery-standard-rare-ultra-'+mode+'.png')});
 await p.evaluate(()=>{const e=G.Eggs.ensure(G.DB.save).slots[1];e.kind='dark';e.shinyX=3;G.EggsUI.open();});
 // Native advance and native reveal; no account or real user save. Kills are synthetic for this UI fixture; mechanics worker tests actual runs.
 const finished=await p.evaluate(()=>{const save=G.DB.save;const prior=G.Eggs.ensure(save);const pre=JSON.stringify(save.owned);const result=G.Eggs.advance(save,100,()=>0.2);G.EggsUI.open();return{results:result.length,pending:prior.hatched.length,afterOwned:JSON.stringify(save.owned),pre,remaining:prior.slots.map(x=>[x.tier,x.kills])};});
 assert.equal(finished.results,2);assert.equal(finished.pending,2);assert.ok(finished.remaining.some(r=>r[0]==='ultra'&&r[1]===300));
 assert.equal(await p.locator('#w3-1-egg-reveal button').count(),2);
 if(out&&lang==='en')await p.screenshot({path:resolve(out,'recovery-complete-'+mode+'.png')});
 await p.locator('#w3-1-egg-reveal button').first().click();assert.equal(await p.locator('#egg-hatched .egg-hatched').count(),1);
 assert.equal(await p.evaluate(()=>G.Eggs.ensure(G.DB.save).hatched.length),1);
 if(out&&lang==='en')await p.screenshot({path:resolve(out,'recovery-revealed-'+mode+'.png')});
 await p.click('#egg-ack');await p.locator('#w3-1-egg-reveal button').first().click();assert.equal(await p.evaluate(()=>G.Eggs.ensure(G.DB.save).hatched.length),0);
 assert.equal(await p.evaluate(()=>JSON.stringify(G.DB.save.owned)),finished.afterOwned);
 await p.click('#egg-ack');assert.equal(await p.locator('#w3-1-egg-reveal button').count(),0);
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);assert.deepEqual(external,[]);console.log('PASS',mode,lang,'three native pod tiers, migration and kills labels, real Halo art (dark and queued), 2 completed/revealed once, no overflow',card.map(x=>x.label));await c.close();
}}finally{await browser.close();}
