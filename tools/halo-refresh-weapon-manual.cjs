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
 return {moves:G.Moves.ALL.map(d=>{const m=G.Moves.instance(d.id,d.maxLvl),evo=G.Moves.evoInfo(m,{});return {id:d.id,name:d.name,kind:d.kind,desc:d.desc,upgrades:d.ups.map(x=>x.t),base:G.Moves.attackFacts(G.Moves.instance(d.id)),max:G.Moves.attackFacts(m),refit:evo&&{name:evo.name,text:evo.text,needName:evo.needName}};}),passives:(G.COOP_MEGA_PASSIVES||[]).map(p=>({id:p.dex,name:G.L(p.nameKey),desc:G.L(p.descKey)})),signatures:Object.entries(cat[lang]||{}).filter(([k])=>k.startsWith('megaSignature.')&&k.endsWith('.desc')).map(([key,desc])=>({key,desc,name:G.L(key.replace(/\.desc$/,'.name'))})),solo:(G.MegaPassivesDraft?.list||[]).map(r=>({key:r.key,...G.HaloWeaponDescriptions.soloPassive(r.key)}))};
};

const rows=run("en",true).moves, p="wiki/moves/index.html";let html=fs.readFileSync(p,"utf8");
const escape=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#x27;"}[c]));
const roles={"water-gun":"Rapid Volley","ember":"Rapid Volley","dragon-breath":"Impact Ordnance","knock-off":"Precision Spike","psybeam":"Sustained Beam","dragon-rage":"Sustained Beam","ice-beam":"Sustained Beam","aura-sphere":"Guided Impact","air-slash":"Guided Impact","sucker-punch":"Guided Impact"};
for(const r of rows){
 const re=new RegExp('<tr data-tags="[^"]+" id="move-'+r.id+'">[\\s\\S]*?<\\/tr>');
 assert.ok(re.test(html),r.id);
 html=html.replace(re,row=>{
  row=row.replace(/<small style="color:var\(--mut\)">[^<]*<\/small>/,'<small style="color:var(--mut)">'+escape(r.desc)+'</small>');
  row=row.replace(/<ol start="2"[^>]*>[\s\S]*?<\/ol>/,'<ol start="2" style="margin:0;padding-left:20px">'+r.upgrades.map(v=>"<li>"+escape(v)+"</li>").join("")+"</ol>");
  if(roles[r.id]){row=row.replace(/<td class="kd">[^<]+<\/td>/,'<td class="kd">'+roles[r.id]+"</td>");
   if(Number.isFinite(r.base.dmg)&&Number.isFinite(r.max.dmg)){const a=Math.round(r.base.dmg),b=Math.round(r.max.dmg);row=row.replace(/<td class="nw" data-sort="[^"]+">[^<]+<\/td>/,'<td class="nw" data-sort="'+a+'">'+(a===b?a:a+" → "+b)+"</td>");}
  }return row;
 });
 if(r.refit){
 const rr=new RegExp('<tr><td><img class="wiki-weapon-icon"[^>]*><a href="#move-'+r.id+'">[\\s\\S]*?<\\/tr>');assert.ok(rr.test(html),r.id);
 html=html.replace(rr,row=>row.replace(/<td>[^<]*<\/td><\/tr>$/,"<td>"+escape(r.refit.text)+"</td></tr>"));
 }
}
fs.writeFileSync(p,html);
