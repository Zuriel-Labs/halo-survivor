// Local actual browser regression. Does not contact any production endpoint.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';import {readFile,mkdir} from 'node:fs/promises';import {resolve,extname} from 'node:path';import {createHash} from 'node:crypto';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const root=process.cwd(),output=resolve(process.env.SCREENSHOT_DIR||'../halo-arsenal-icon-evidence'),origin='https://halo-arsenal-icons.invalid';await mkdir(output,{recursive:true});
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf'};
const mapping=JSON.parse(await readFile('assets/halo/arsenal/mapping.json','utf8')),rows=mapping.items,base=rows.filter(r=>r.variant==='base'),refits=rows.filter(r=>r.variant==='refit');
assert.equal(base.length,114);assert.equal(refits.length,4);assert.equal(new Set(rows.map(r=>r.sha256)).size,118);
for(const r of rows){const b=await readFile(resolve('assets/halo/arsenal',r.file));assert.equal(createHash('sha256').update(b).digest('hex'),r.sha256);assert.equal(b.readUInt32BE(16),32);assert.equal(b.readUInt32BE(20),32);assert.equal(b[25],6);}
async function fixture(include=true){
 const ctx=await browser.newContext({viewport:{width:1360,height:900},serviceWorkers:'allow'}),errors=[],missing=[];
 await ctx.addInitScript(()=>{if(top===window)try{localStorage.setItem('ps.lang','en');}catch{}});
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url()),p=u.pathname;if(u.origin!==origin)return r.abort();
 if(p==='/sw.js')return r.fulfill({contentType:'text/javascript',body:''});
 if(p==='/api/config'||p==='/api/save')return r.fulfill({contentType:'application/json',body:JSON.stringify({googleLogin:false,signedIn:false,save:null,rev:0})});
 if(p.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});
 let f=p==='/'?'index.html':decodeURIComponent(p).slice(1);if(f.endsWith('/'))f+='index.html';
 try{let b=await readFile(resolve(root,f));if(f==='index.html'){let s=b.toString();if(include&&!s.includes('halo-arsenal-icons.js'))s=s.replace(/(<script defer src="js\/data\/halo-dynamic-theme\.js[^"]*"><\/script>)/,'$1\n<script defer src="js/data/halo-arsenal-icons.js?v=arsenal-art-01"></script>');if(!include)s=s.replace(/<script defer src="js\/data\/halo-arsenal-icons\.js[^"]*"><\/script>/,'');b=Buffer.from(s);}
 return r.fulfill({status:200,contentType:types[extname(f)]||'application/octet-stream',body:b});}
 catch(e){if(p.includes('/assets/halo/arsenal'))missing.push(p);return r.fulfill({status:404,body:''});}});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);await p.waitForFunction(()=>window.haloReady,{},{timeout:45000});return {ctx,p,errors,missing};
}
const catalog=p=>p.evaluate(()=>({moves:G.Moves.ALL.map(({name,desc,ups,...rest})=>({...rest,ups:ups.map(({t,...o})=>o)})),evo:G.Moves.EVO,region:G.Regions.ALL.length,dex:G.DEX.length}));
async function enter(p){if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');await p.click('#btn-guest');await p.click('#first-begin');for(let i=0;i<6;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});await p.waitForTimeout(500);if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');}
async function verify(loc,file,size){await loc.waitFor({state:'visible'});await loc.evaluate(img=>img.decode());const a=await loc.evaluate(img=>[img.getAttribute('src'),+img.getAttribute('width'),img.naturalWidth,img.naturalHeight]);assert.ok(a[0].split('?')[0].endsWith(file),a);assert.equal(a[1],size);assert.equal(a[2],32);assert.equal(a[3],32);}
try{
 const before=await fixture(false),test=await fixture(true),p=test.p;assert.deepEqual(await catalog(p),await catalog(before.p));await before.ctx.close();
 const data=await p.evaluate(async rows=>{let errors=[],actual=0;for(const row of rows){const name=G.HaloArsenal.key(row.id,row.variant==='refit'),path=G.HaloArsenal.file(name);if(!path.split('?')[0].endsWith(row.file))errors.push(row.id+' path');if(!await G.HaloArsenal.preload(name))errors.push(row.id+' load');
 for(const size of [16,32]){const host=document.createElement('div');host.innerHTML=G.Icons.html(name,size);const img=host.firstElementChild;await img.decode();if(img.width!==size||img.height!==size||img.naturalWidth!==32)errors.push(row.id+' size');const c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=true;G.Icons.draw(ctx,name,0,0,size);const a=ctx.getImageData(0,0,size,size).data;let n=0;for(let i=3;i<a.length;i+=4)if(a[i])n++;if(!n||n>=size*size||!ctx.imageSmoothingEnabled)errors.push(row.id+' draw');actual++;}}
 return {errors,actual,ids:G.HaloArsenal.ids.slice().sort(),generic:G.Moves.ALL.filter(d=>!G.HaloArsenal.refits.includes(d.id)).every(d=>G.HaloArsenal.key(d.id,true)===G.HaloArsenal.key(d.id,false)),nonWeapon:G.HaloArsenal.file('coin')};},rows);
 assert.deepEqual(data.errors,[]);assert.equal(data.actual,236);assert.deepEqual(data.ids,base.map(r=>r.id).sort());assert.ok(data.generic);assert.equal(data.nonWeapon,null);console.log('PASS 118 hashes, 236 actual DOM and canvas draws (16/32px); original catalog, regions, IDs and modifiers unchanged');
 await enter(p);await p.click('[data-go=atlas]');await p.locator('#scr-atlas').waitFor({state:'visible'});
 for(const [id,fac] of [['water-gun','UNSC'],['bubble','Covenant'],['thunder-shock','Banished'],['psybeam','Forerunner']]){const r=base.find(a=>a.id===id);await p.locator('#atlas-search').fill(r.name);await p.locator('[data-atlas-key="'+id+'"]').click();await verify(p.locator('#atlas-name img.halo-weapon-icon'),r.file,32);await p.screenshot({path:resolve(output,'Atlas-'+fac+'.png')});await p.locator('[data-atlas-key="'+id+'"]').click();}
 for(const r of refits){const original=base.find(a=>a.id===r.id);await p.locator('#atlas-search').fill(original.name);await p.locator('[data-atlas-key="'+r.id+'"]').click();await p.click('#atlas-version');await verify(p.locator('#atlas-name img.halo-weapon-icon'),r.file,32);await p.screenshot({path:resolve(output,'Refit-'+r.id+'.png')});await p.locator('[data-atlas-key="'+r.id+'"]').click();}
 console.log('PASS actual Atlas four faction cards and all four named refit toggles');
 await p.evaluate(()=>{G.UI.hideAll();G.MenuUI.open();});await p.click('[data-go=play]');await p.click('#regions-play');await p.waitForFunction(()=>G.Game.state==='playing',{},{timeout:20000});
 const choice=await p.evaluate(()=>{const pl=G.Game.player,m=G.Moves.instance('water-gun',G.Moves.BY_ID['water-gun'].maxLvl);pl.moves=[m];pl.slots=[[m]];pl.statsTaken.atk=1;const list=G.LevelUp.restoreOffers(pl,['evo:water-gun']);G.RunUI.showLevelUp(pl.level,list,()=>{});return list[0].key;});
 assert.equal(choice,'evo:water-gun');await verify(p.locator('#cards .card img.halo-weapon-icon'),'icons/refit-water-gun.png',32);await p.screenshot({path:resolve(output,'Native-refit-card.png')});
 assert.deepEqual(test.missing,[]);assert.deepEqual(test.errors,[]);await test.ctx.close();console.log('PASS native evolution-ready choice renderer (synthetic local fixture)');
 const wiki=await fixture(true);await wiki.p.goto(origin+'/wiki/moves/');const imgs=wiki.p.locator('img.wiki-weapon-icon');assert.equal(await imgs.count(),336);
 assert.ok(await imgs.evaluateAll(async all=>(await Promise.all(all.map(async i=>{i.loading='eager';try{await i.decode();return i.naturalWidth===32&&i.naturalHeight===32;}catch{return false;}}))).every(Boolean)));
 await wiki.p.screenshot({path:resolve(output,'Field-Manual.png')});assert.deepEqual(wiki.missing,[]);await wiki.ctx.close();
 console.log(JSON.stringify({assets:118,draws:236,factions:4,refitToggles:4,wikiImages:336,mechanicsUnchanged:true,errors:0,output}));
}finally{await browser.close();}
