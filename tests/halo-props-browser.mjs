import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const root=process.cwd(),origin='https://halo-props.invalid',mimes={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
const shots=process.env.SCREENSHOT_DIR;await mkdir(shots,{recursive:true});
try{
 const context=await browser.newContext({viewport:{width:1280,height:760},serviceWorkers:'block'});
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
  if(u.pathname.startsWith('/api/'))return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(u.pathname==='/api/config'?{googleLogin:false}:{signedIn:false,save:null,rev:0})});
  const f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
  try{return await route.fulfill({status:200,contentType:mimes[extname(f)]||'application/octet-stream',body:await readFile(resolve(root,f))});}catch{return route.fulfill({status:404,body:f});}
 });
 const page=await context.newPage();const errors=[],assetFailures=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().includes('/assets/halo/world/')&&r.status()!==200)assetFailures.push(r.url());});
 await page.goto(origin);await page.waitForFunction(()=>window.haloReady,{},{timeout:40000});if(await page.locator('#tap-start').isVisible())await page.click('#tap-start');
 await page.locator('#btn-guest').click();await page.locator('#first-begin').click();const cards=page.locator('.first-egg');for(let i=0;i<6;i++)await cards.first().click();
 await page.locator('#first-confirm').click();await page.locator('#scr-menu').waitFor({state:'visible'});await page.waitForTimeout(500);if(await page.locator('#cl-close').isVisible())await page.click('#cl-close');
 await page.locator('[data-go=play]').click();await page.locator('#scr-regions').waitFor({state:'visible'});await page.locator('#regions-play').click();
 await page.waitForFunction(()=>G.Game.state==='playing',{},{timeout:15000});await page.waitForFunction(()=>G.Tiles.haloPropSprite(0,'tree'),{},{timeout:10000});
 const regions=await page.evaluate(()=>G.Regions.ALL.map(r=>r.id));const geometry=[];
 for(const id of regions){
  const details=await page.evaluate(id=>{
    G.Game.debugSpeed(0);const p=G.Game.player;G.World.reset(173,id);G.World.setBiome(G.Tiles.REGION_BIOMES[id],true);
    const props=G.World.visibleProps({left:()=>-900,top:()=>-900,w:1800,h:1800,sees:()=>true});
    const prop=props.find(q=>q.type==='tree'&&Math.hypot(q.x,q.y)<500&&G.World.isFree(q.x+q.r+p.r+5,q.y,p.r,true));
    if(!prop)throw Error('No tree sample '+id);
    p.x=prop.x+prop.r+p.r+5;p.y=prop.y;
    G.Camera.x=p.x;G.Camera.y=p.y;
    const img=G.Tiles.haloPropSprite(G.World.biome,'tree');if(!img)throw Error('Missing generated tree '+id);
    const c=document.createElement('canvas');c.width=c.height=112;const ctx=c.getContext('2d');ctx.translate(56-prop.x,76-prop.y);ctx.imageSmoothingEnabled=false;
    G.World.drawProp(ctx,prop,0);
    const bytes=c.getContext('2d').getImageData(0,0,112,112).data;
    let min=112,max=0;for(let y=0;y<112;y++)for(let x=0;x<112;x++)if(bytes[(y*112+x)*4+3]>220){min=Math.min(min,x);max=Math.max(max,x);}
    if(min<56-prop.r||max>56+prop.r)throw Error('Prop ink outside horizontal radius '+id+' '+min+' '+max);
    return {id,asset:img.src.split('/').pop(),width:img.width*G.Sprites.PX,radius:prop.r,opaqueBounds:[min,max],playerAlongside:true};
  },id);geometry.push(details);
  await page.waitForTimeout(350);
  await page.screenshot({path:resolve(shots,id+'.png')});
 }
 const variants=await page.evaluate(()=>{
  const requirements={rock:2,goldrock:2,chest:1,bigchest:1,altar:8,spring:2,trap:3,grass:2},rows=[];
  for(const [type,n] of Object.entries(requirements))for(let v=0;v<n;v++){
    const img=G.Tiles.haloPropSprite(0,type,v);if(!img)throw Error('Missing original generated '+type+':'+v);rows.push([type,v,img.width,img.height]);
  }return rows;
 });
 assert.deepEqual(errors,[]);assert.deepEqual(assetFailures,[]);console.log(JSON.stringify({regions:geometry,variants,errors,assetFailures},null,2));await context.close();
}finally{await browser.close();}
