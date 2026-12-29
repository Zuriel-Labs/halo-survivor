/* Exact native release/Atlas evidence for the scoped White-Hot Sweep candidate. */
import {createRequire} from 'node:module';import {readFile,mkdir,writeFile} from 'node:fs/promises';import {resolve,extname} from 'node:path';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--mute-audio']});
const origin='https://halo-flame-release-fixture.invalid',root=process.cwd(),out=resolve(process.env.SCREENSHOT_DIR||'../halo18-release-evidence');await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf'};
const rows=[];
try{
 for(const [name,width,height,touch] of [['full',1280,1100,false],['tablet-landscape',1180,820,true],['tablet-portrait',820,1180,true],['mobile-landscape',880,400,true],['mobile-portrait',400,880,true]]){
  const c=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage(),errors=[],missing=[];
  await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(u.pathname==='/api/config'||u.pathname==='/api/save')return r.fulfill({contentType:'application/json',body:JSON.stringify({googleLogin:false,signedIn:false,save:null,rev:0})});if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});let f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);if(/\.(mp3|ogg|wav|mid|midi|flac|m4a|aac|opus)$/i.test(f)||f==='js/data/music.js'||f==='js/core/audio.js')return r.fulfill({status:404,body:''});const abs=resolve(root,f);if(!abs.startsWith(root+'/'))return r.abort();try{return r.fulfill({contentType:mime[extname(f)]||'application/octet-stream',body:await readFile(abs)})}catch{missing.push(f);return r.fulfill({status:404,body:''})}});
  p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);await p.waitForFunction(()=>window.haloReady&&G.Game,{},{timeout:90000});assert.equal(await p.evaluate(()=>G.PUBLIC_VERSION),'0.3.29-alpha');
  const snap=async(kind,selector)=>{const file=name+'-'+kind+'.png';await p.screenshot({path:resolve(out,file)});const geometry=await p.evaluate(sel=>{const r=e=>{const v=e.getBoundingClientRect();const x=Math.max(0,v.left),y=Math.max(0,v.top),right=Math.min(innerWidth,v.right),bottom=Math.min(innerHeight,v.bottom);return {x,y,w:Math.max(0,right-x),h:Math.max(0,bottom-y)}};return [...document.querySelectorAll(sel)].filter(e=>e.getClientRects().length&&!e.closest('.hidden')).map(e=>({tag:e.tagName,id:e.id||null,news:e.dataset.news||null,atlas:e.dataset.atlasKey||null,text:(e.innerText||e.getAttribute('aria-label')||e.getAttribute('title')||'').trim().slice(0,220),rect:r(e)})).filter(e=>e.rect.w&&e.rect.h)},selector);rows.push({name,viewport:[width,height],kind,file,sourceVersion:'0.3.29-alpha',geometry})};
  await snap('title','#tap-start,#rotate,#scr-title h1,#scr-title button,[id*=version]');
  if(await p.locator('#rotate').isVisible()){assert.equal(name,'mobile-portrait');await c.close();continue}
  const act=async loc=>touch?loc.tap():loc.click();if(await p.locator('#tap-start').isVisible())await act(p.locator('#tap-start'));
  await act(p.locator('#btn-guest'));await act(p.locator('#first-begin'));for(let i=0;i<3;i++)await act(p.locator('.first-egg').first());await act(p.locator('#first-confirm'));await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await act(p.locator('#cl-close'));
  await act(p.locator('#btn-news'));await p.locator('#scr-news').waitFor({state:'visible'});
  const item=p.locator('[data-news="halo-0.3.29-alpha"]');assert.equal(await item.count(),1);await act(item);
  assert.match(await p.locator('#news-article').innerText(),/continuous white-hot plume across the fixed front arc/i);
  await snap('release','#scr-news .news-box,#scr-news h2,#news-close,#news-list,#news-list [data-news],#news-article,#news-article h1,#news-article h2,#news-article p,#news-article li');
  await act(p.locator('#news-close'));await p.evaluate(()=>G.AtlasUI.open());
  await p.locator('#atlas-search').fill('Flamethrower');await act(p.locator('[data-atlas-key="flamethrower"]'));assert.match(await p.locator('#atlas-desc').innerText(),/continuous white-hot flame across the front arc/i);
  await snap('atlas','#scr-atlas,#atlas-search,#atlas-desc,#atlas-params,[data-atlas-key="flamethrower"],#atlas-version');
  const baseFacts=await p.locator('#atlas-params').innerText();assert.match(baseFacts,/Sweep damage budget/i);assert.match(baseFacts,/Damage samples per sweep/i);assert.match(baseFacts,/1.65/);
  await act(p.locator('#atlas-version'));const refitFacts=await p.locator('#atlas-params').innerText();assert.match(refitFacts,/1.44/);
  await snap('atlas-refit','#scr-atlas,#atlas-search,#atlas-desc,#atlas-params,[data-atlas-key="flamethrower"],#atlas-version');
  const locale=await p.evaluate(()=>({current:G.HALO_CHANGELOG[0].version,prior:G.HALO_CHANGELOG[1].version,next:G.HALO_CHANGELOG[2].version,entries:G.Atlas.entries().length}));assert.deepEqual(locale,{current:'0.3.29-alpha',prior:'0.3.28-alpha',next:'0.3.27-alpha',entries:258});
  assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);console.log('PASS native release and stable Atlas entry',name);await c.close();
 }
 await writeFile(resolve(out,'flame-sweep-release-native.json'),JSON.stringify(rows,null,2));
}finally{await browser.close()}
