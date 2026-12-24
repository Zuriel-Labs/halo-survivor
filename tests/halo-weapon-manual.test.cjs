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
 if(themed){evalFile('halo-dynamic-theme.js');evalFile('coop-mega-passives.js');evalFile('passives-draft.js');G.MegaPassives={FLAG:true};evalFile('halo-weapon-descriptions.js');}
 return {moves:G.Moves.ALL.map(d=>{const m=G.Moves.instance(d.id,d.maxLvl),evo=G.Moves.evoInfo(m,{});return {id:d.id,name:d.name,kind:d.kind,desc:d.desc,upgrades:d.ups.map(x=>x.t),refit:evo&&{name:evo.name,text:evo.text,needName:evo.needName}};}),passives:(G.COOP_MEGA_PASSIVES||[]).map(p=>({id:p.dex,name:G.L(p.nameKey),desc:G.L(p.descKey)})),signatures:Object.entries(cat[lang]||{}).filter(([k])=>k.startsWith('megaSignature.')&&k.endsWith('.desc')).map(([key,desc])=>({key,desc,name:G.L(key.replace(/\.desc$/,'.name'))})),solo:(G.MegaPassivesDraft?.list||[]).map(r=>({key:r.key,...G.HaloWeaponDescriptions.soloPassive(r.key)}))};
};
const j=run('en',true),manual=fs.readFileSync('wiki/moves/index.html','utf8'),forms=fs.readFileSync('wiki/mega-forms/index.html','utf8');
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#x27;'}[c]));
assert.equal(j.moves.length,114);assert.equal(j.signatures.length,39);assert.equal(j.solo.length,36);assert.equal(j.passives.length,29);
for(const d of j.moves){
 const row=manual.match(new RegExp('<tr data-tags="[^"]+" id="move-'+d.id+'">[\\s\\S]*?<\\/tr>'))?.[0];assert.ok(row,d.id);
 assert.ok(row.includes('<small style="color:var(--mut)">'+escape(d.desc)+'</small>'),d.id+' base description');
 for(const t of d.upgrades)assert.ok(row.includes('<li>'+escape(t)+'</li>'),d.id+' upgrade');
 if(d.refit){
  const r=manual.match(new RegExp('<tr><td><img class="wiki-weapon-icon"[^>]*><a href="#move-'+d.id+'">[\\s\\S]*?<\\/tr>'))?.[0];
  assert.ok(r&&r.includes('<td>'+escape(d.refit.text)+'</td>')&&r.includes('<td>'+escape(d.refit.needName)+'</td>'),d.id+' refit');
 }
}
for(const r of [...j.signatures,...j.solo,...j.passives])assert.ok(forms.includes(escape(r.desc)),r.key||r.name);
console.log('PASS 114 base descriptions, 456 upgrades, 109 refits, 39 signature and 65 passive effects synchronized to the Field Manual');
