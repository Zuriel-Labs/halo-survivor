/* Data-only test against the real native move modules, without needing a browser or assets. */
const assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm');
const langs=['en','es','pt-BR','ru','fr','de','it','ja','tr','vi','zh','zh-Hant'];
const read=f=>fs.readFileSync('js/data/'+f,'utf8');
const run=(lang,themed)=>{
 const cat={},f=()=>{};
 const G={I18n:{lang,register(l,v){Object.assign(cat[l]||={},v)},add:f},L(k,...args){return (cat[lang]?.[k]??cat.en?.[k]??k).replace(/\{(\d+)\}/g,(m,i)=>args[i]??'')},U:{TYPE_NAME:{},TYPE_COLOR:{}},Items:{LIST:[],BY:{}},Upgrades:{LIST:[]},Gacha:{RARITY_NAME:[],BANNERS:[]},Regions:{ALL:[]},AchDefs:{CATS:[],LIST:[]},Icons:{html:f,draw:f},ItemIcons:{html:f,draw:f,object:f,ui:f,uiHtml:f}};
 const ctx=vm.createContext({G,self:{},Image:function(){}});
 const evalFile=f=>vm.runInContext(read(f),ctx,{filename:f});
 if(themed){evalFile('halo-locales.js');evalFile('halo-combat-locales.js');}
 evalFile('lang-en.js');evalFile('moves.js');evalFile('moves12.js');evalFile('moves12-register.js');
 if(themed){evalFile('halo-dynamic-theme.js');evalFile('halo-weapon-descriptions.js');}
 const mechanics=o=>JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(o).filter(([k,v])=>['id','kind','type','native','original','evolved'].includes(k)||typeof v==='number'||typeof v==='boolean'))));
 const rows=G.Moves.ALL.map(d=>{
   const m=G.Moves.instance(d.id),levels=[];
   for(let l=1;l<=d.maxLvl;l++){levels.push(mechanics(m));if(l<d.maxLvl)G.Moves.levelUp(m);}
   let info=G.Moves.evoInfo(m,Object.fromEntries(Object.keys(G.Moves.NEED_NAME).map(k=>[k,1])));if(info)G.Moves.evolve(m);
   if(themed){
     assert.equal(d.name,G.HaloDynamic.moves[d.id]);assert.equal(m.name,m.evolved?G.HaloDynamic.refitName(d.id):d.name);
     assert.match(d.desc,/^(UNSC|Covenant|Banished|Forerunner) · /);assert.ok(!/\{\w+\}/.test(m.desc),m.desc);
   }
   return {id:d.id,levels,final:mechanics(m),mods:JSON.parse(JSON.stringify(d.ups.map(u=>u.m))),needs:info?.needs}
 });
 assert.equal(rows.length,114);
 if(themed){
  assert.equal(new Set(Object.values(G.HaloDynamic.moves)).size,114);
  assert.equal(Object.keys(G.HaloDynamic.arsenalFaction).length,114);
  assert.equal(G.Moves.BY_ID.bubble.name,'Needler');assert.match(G.Moves.BY_ID.bubble.desc,/0\.44 s.*40%.*60%/);
  assert.equal(G.Moves.BY_ID['mud-shot'].name,'Plasma Grenade');assert.match(G.Moves.BY_ID['mud-shot'].desc,/0\.68 s/);
  assert.equal(G.Moves.BY_ID['vine-whip'].name,'Plasma Sword');assert.equal(G.Moves.EVO.bubble[0],'Pinpoint Needler');
  const sk=Object.keys(cat[lang]).filter(k=>k.startsWith('megaSignature.')&&k.endsWith('.name'));assert.equal(sk.length,39);assert.ok(sk.every(k=>cat[lang][k].startsWith('Overcharge · ')));
 }
 return JSON.parse(JSON.stringify(rows));
};
const baseline=run('en',false);
for(const lang of langs){assert.deepEqual(run(lang,true),baseline,lang+' native move mechanics');console.log('PASS',lang,114,'names/descriptions, all levels and refits, 39 signatures');}
