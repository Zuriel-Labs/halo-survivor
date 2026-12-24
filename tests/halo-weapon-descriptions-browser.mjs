import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const root=process.cwd(),origin='https://halo-weapons-audit.invalid';
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf'};
const locales=['en','es','pt-BR','ru','fr','de','it','ja','tr','vi','zh','zh-Hant'];
const invalid=/\b(?:insect[s]?|boulder[s]?|dragon scales|draconic|Pokémon|boomerang[s]?|swords dance|pickpocket|scales|ghostly lick|psychic beam|webs on the ground)\b|\{\w+\}/i;
async function inspect(lang, baseline=false) {
  const ctx=await browser.newContext({serviceWorkers:'block'});
  try{
    await ctx.addInitScript(lang=>localStorage.setItem('ps.lang',lang),lang);
    await ctx.route('**/*',async route=>{
      const u=new URL(route.request().url()),p=u.pathname;if(u.origin!==origin)return route.abort();
      if(p==='/api/config'||p==='/api/save')return route.fulfill({contentType:'application/json',body:JSON.stringify({googleLogin:false,signedIn:false,save:null,rev:0})});
      if(p.startsWith('/api/'))return route.fulfill({status:503,body:'{}'});
      if(baseline&&p.endsWith('/halo-weapon-descriptions.js'))return route.fulfill({contentType:'text/javascript',body:''});
      const f=p==='/'?'index.html':decodeURIComponent(p).slice(1);
      try{return route.fulfill({status:200,contentType:types[extname(f)]||'application/octet-stream',body:await readFile(resolve(root,f))});}catch{return route.fulfill({status:404,body:''});}
    });
    const page=await ctx.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin);await page.waitForFunction(()=>window.haloReady&&window.G.Moves.ALL.length===114,{}, {timeout:40000});
    const snapshot=await page.evaluate(()=>{
      const mechanics=o=>Object.fromEntries(Object.entries(o).filter(([k,v])=>['id','kind','type','native','original','evolved'].includes(k)||typeof v==='number'||typeof v==='boolean'));
      const moves=G.Moves.ALL.map(d=>{
        const inst=G.Moves.instance(d.id),levels=[],upgrades=[];
        for(let i=1;i<=d.maxLvl;i++){
          levels.push({meta:mechanics(inst),desc:inst.desc});
          if(i<d.maxLvl){upgrades.push(G.Moves.nextUpText(inst));G.Moves.levelUp(inst);}
        }
        const evo=G.Moves.evoInfo(inst,Object.fromEntries(Object.keys(G.Moves.NEED_NAME).map(k=>[k,1])));
        if(evo)G.Moves.evolve(inst);
        return {id:d.id,kind:d.kind,desc:d.desc,levels,upgrades,evo,final:{meta:mechanics(inst),desc:inst.desc},mods:d.ups.map(u=>u.m)};
      });
      return {locale:G.I18n.lang,themeIds:G.HaloWeaponDescriptions?.ids,moves};
    });
    assert.deepEqual(errors,[],lang+' page errors');
    return snapshot;
  }finally{await ctx.close();}
}
try{
 const base=await inspect('en',true);const seen=[];
 for(const lang of locales){
   const cur=await inspect(lang);assert.equal(cur.locale,lang);assert.deepEqual(cur.themeIds.slice().sort(),cur.moves.map(m=>m.id).sort());
   for(let i=0;i<cur.moves.length;i++){
     const m=cur.moves[i],b=base.moves[i];assert.equal(m.id,b.id);
     assert.deepEqual(m.levels.map(l=>l.meta),b.levels.map(l=>l.meta),lang+' '+m.id+' level values');
     assert.deepEqual(m.final.meta,b.final.meta,lang+' '+m.id+' evolved values');assert.deepEqual(m.mods,b.mods);
     assert.equal(m.evo?.needs,b.evo?.needs);assert.equal(m.evo?.ready,b.evo?.ready);
     for(const t of [m.desc,...m.levels.map(l=>l.desc),m.final.desc,m.evo?.text].filter(Boolean))assert.ok(!invalid.test(t),lang+' '+m.id+' '+t);
     assert.ok(m.levels.every(v=>typeof v.desc==='string'&&v.desc.length>10));
     if(m.evo)assert.ok(m.evo.text.length>3);
     if(['attack-order','scale-shot','avalanche','rollout','charm','knock-off'].includes(m.id))assert.deepEqual(m.evo.text.match(/\d+(?:\.\d+)?/g),b.evo.text.match(/\d+(?:\.\d+)?/g),m.id+' evolved description numbers');
   }
   seen.push(lang);console.log('PASS',lang,cur.moves.length,'weapon descriptions, all levels, evolution values and requirements unchanged');
 }
 console.log(JSON.stringify({locales:seen.length,moveChecks:seen.length*114,mechanicsUnchanged:true}));
}finally{await browser.close();}
