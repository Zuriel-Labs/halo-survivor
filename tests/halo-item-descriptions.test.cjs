process.chdir(require('node:path').resolve(__dirname,'..'));
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const languages=['en','es','pt-BR','ru','fr','de','zh','zh-Hant','ja','tr','it','vi'];
const read=p=>fs.readFileSync(p,'utf8');
const dyn=read('js/data/halo-dynamic-theme.js');
const typeNames=vm.runInNewContext('('+dyn.match(/const types=(\{[^\n]+\});/)[1]+')');
const itemNames=vm.runInNewContext('('+dyn.match(/const items=(\{[^\n]+\});/)[1]+')');
let total=0;
for(const lang of languages){
 const tables={};
 const G={I18n:{lang,register:(l,dict)=>Object.assign(tables[l]||(tables[l]={}),dict),add:()=>{}},Stats:{BALL_COST_MAX:.4},ITEM_EFFECTS:{burnStacks:8,burnDuration:3,poisonStacks:8,poisonDuration:4,slowFactor:.35,slowDuration:1.2,bellQueue:.08,bellRate:.04}};
 const ctx=vm.createContext({G,self:{},console});
 const load=p=>vm.runInContext(read(p),ctx,{filename:p});
 G.L=(key,...args)=>{const v=tables[lang]?.[key]??tables.en?.[key];assert.equal(typeof v,'string',lang+':'+key);return v.replace(/\{(\d+)\}/g,(_,i)=>String(args[+i]??''))};
 if(lang!=='en'){load('js/data/lang-'+lang+'.js');G.I18n.register(lang,ctx.self.PT_LOCALES[lang]);}
 load('js/data/halo-locales.js');
 load('js/data/lang-en-1.1.js');load('js/data/item-texts-en.js');
 // The real English effective item descriptions, independently load original files with no Halo override.
 const upstream={};const ref=vm.createContext({G:{I18n:{register:(l,d)=>Object.assign(upstream,d)}}});
 vm.runInContext(read('js/data/lang-en-1.1.js'),ref);vm.runInContext(read('js/data/item-texts-en.js'),ref);
 load('js/data/items.js');
 G.U={TYPE_NAME:Object.fromEntries(Object.keys(typeNames).map(t=>[t,G.L('type.'+t)]))};
 G.HaloDynamic={types:typeNames};
 for(const it of G.Items.LIST)it.name=G.HaloLocales.has('item.'+it.id)?G.L('item.'+it.id):itemNames[it.id];
 const snapshot=JSON.stringify(G.Items.LIST);
 const originalDesc=G.Items.desc;
 load('js/data/halo-item-descriptions.js');
 assert.equal(G.Items.desc,originalDesc);
 assert.equal(JSON.stringify(G.Items.LIST),snapshot,lang+' item data changed');
 const markerArgs=Array.from({length:10},(_,i)=>'{'+i+'}');
 const slots=s=>(s.match(/\{\d+\}/g)||[]).sort();
 let boosters=0;
 assert.equal(G.Items.LIST.length,70);
 for(const it of G.Items.LIST){
  const key='item.'+it.id+'.desc';
  const template=G.L(key,...markerArgs);
  assert.deepEqual(slots(template),slots(upstream[key]),lang+' '+key+' placeholders');
  assert.equal(new Set(slots(template)).size,it.args.length,lang+' '+key+' args');
  const sentence=G.Items.desc(it.id);
  assert.ok(sentence&&!/\{\d+\}|undefined|NaN/.test(sentence),lang+': '+sentence);
  assert.ok(!/Pok[eé]balls?|Pok[eé]mon|Big Root|Shell Bell|Sitrus Berry|Lum Berry|Fire Stone|Ice Stone/i.test(sentence),lang+': '+sentence);
  if(it.booster){assert.ok(sentence.includes(G.U.TYPE_NAME[it.type]),lang+' '+it.type+': '+sentence);boosters++;}
  if(it.id==='shellbell') assert.ok(sentence.includes(G.Items.name('bigroot')));
  if(it.id==='bigroot') assert.ok(sentence.includes(G.Items.name('shellbell')));
  if(it.id==='icestone') assert.ok(sentence.includes(G.Items.name('firestone')));
  total++;
 }
 assert.equal(boosters,18);
 console.log(lang,'70 items, 18 class boosters, unchanged placeholders and native state');
}
console.log('PASS',total,'description cases');
