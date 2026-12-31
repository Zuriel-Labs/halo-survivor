/* Shared deterministic, one-time curated roster migration. All allocation
 * operates on a staged copy, and the caller commits receipt+save+backup. */
(function(){
  const rates=[0,15,30,60,120,300],fields=['got','out','used','rec'];
  const uint=n=>Number.isSafeInteger(n)&&n>=0;
  const sum=(a,b)=>{const n=a+b;if(!uint(n))throw Error('roster-counter-overflow');return n;};
  const getC=()=>typeof G!=='undefined'?G.CopyEconomy:globalThis[Symbol.for('halo.copy.economy.v1')];
  const live=e=>e.got-e.out-e.used-e.rec;
  const ordered=o=>Object.entries(o||{}).sort((a,b)=>Number(a[0])-Number(b[0]));
  function index(c){if(c?.version!==1||!Array.isArray(c.profiles))throw Error('roster-catalog-invalid');return new Set(c.profiles.map(p=>String(p.id)));}
  function validReceipt(r,profile,c,rarity){
    try{
      if(!r||r.version!==1||r.profile!==profile||!uint(profile)||!uint(r.refund)||!Array.isArray(r.entries)||r.entries.length>1932)return false;
      const cur=index(c), seen=new Set(), groups=new Map();let dust=0;
      for(const x of r.entries){
        if(!Array.isArray(x)||x.length!==13)return false;
        const [old,target,variant,got,out,used,rec,tin,keep,invest,recycle,credit,rate]=x;
        if(typeof old!=='string'||!Object.hasOwn(c.legacyMapping,old)||String(c.legacyMapping[old])!==String(target)||!cur.has(String(target))||![0,1].includes(variant)||x.slice(3).some(n=>!uint(n))||seen.has(old+':'+variant)||got<out+used+rec||keep>1||keep>got-out-used-rec||sum(sum(keep,invest),recycle)!==got-out-rec||rate!==rates[rarity(old)]*(variant?3:1)||credit!==recycle*rate)return false;
        seen.add(old+':'+variant);const k=String(target),v=groups.get(k)||[0,0,0];v[variant]+=keep;v[2]+=invest;groups.set(k,v);dust=sum(dust,credit);
      }
      return dust===r.refund&&[...groups.values()].every(([a,b,s])=>a<=1&&b<=1&&s<=4);
    }catch{return false;}
  }
  const key=r=>r?JSON.stringify([r.version,r.profile,r.refund,r.entries]):'';
  const sameReceipt=(a,b,c,rarity)=>validReceipt(a?.rosterMigration,a?.created,c,rarity)&&validReceipt(b?.rosterMigration,b?.created,c,rarity)&&key(a.rosterMigration)===key(b.rosterMigration);
  function validSave(s,c,rarity){
    try{const ids=index(c);return validReceipt(s.rosterMigration,s.created,c,rarity)&&getC().monotonic(s,s)&&['owned','shiny'].every(k=>ordered(s[k]).every(([id])=>ids.has(id)))&&(!s.partner||ids.has(String(s.partner)))&&uint(s.coins);}catch{return false;}
  }
  function migrate(s,c,rarity){
    if(!s||!uint(s.created)||!uint(s.coins))throw Error('invalid-roster-profile');
    if(s.rosterMigration){if(!validSave(s,c,rarity))throw Error('invalid-roster-receipt');return s;}
    if(!getC().monotonic(s,s))throw Error('invalid-prior-copy-receipt');
    const d=structuredClone(s), ids=index(c), groups=new Map(), rows=[], beforePartner=String(s.partner||'');
    const target=id=>{const mapped=c.legacyMapping[id];if(!ids.has(String(mapped)))throw Error('unknown-roster-legacy-id');return String(mapped);};
    for(const [variant,name] of ['owned','shiny'].entries())for(const [old,e] of ordered(d[name])){
      const t=target(old), rate=rates[rarity(old)]*(variant?3:1);
      const v=Object.fromEntries(fields.map(k=>[k,e[k]??(k==='got'?1:0)])), tin=e.tin??0;
      if(Object.values(v).some(n=>!uint(n))||!uint(tin)||live(v)<0||!uint(rate)||rate===0)throw Error('invalid-roster-ledger');
      const row={old,t,variant,e,v,tin,rate,keep:0,invest:0,recycle:0};rows.push(row);
      const g=groups.get(t)||[];g.push(row);groups.set(t,g);
    }
    d.owned={};d.shiny={};let refund=0;
    for(const [t,g] of groups){
      g.sort((a,b)=>Number(b.old===beforePartner)-Number(a.old===beforePartner)||Number(a.old)-Number(b.old)||a.variant-b.variant);
      for(const variant of [0,1]){const r=g.find(r=>r.variant===variant&&live(r.v)>0);if(r)r.keep=1;}
      let left=4;
      for(const r of g){r.invest=Math.min(left,r.v.used);left-=r.invest;r.recycle=r.v.used-r.invest;}
      for(const r of g){const spare=live(r.v)-r.keep,n=Math.min(left,spare);r.invest+=n;left-=n;r.recycle+=spare-n;}
      for(const variant of [0,1]){
        const selected=g.filter(r=>r.variant===variant), retained=selected.find(r=>r.keep), any=retained||selected[0];if(!any)continue;
        const used=selected.reduce((n,r)=>sum(n,r.invest),0), rec=selected.reduce((n,r)=>sum(n,r.recycle),0), keep=retained?1:0;
        const box=variant?d.shiny:d.owned;box[t]={at:any.e.at,from:any.e.from,got:sum(sum(keep,used),rec),out:0,used,rec};
      }
    }
    const entries=rows.sort((a,b)=>Number(a.old)-Number(b.old)||a.variant-b.variant).map(r=>{
      const credit=r.recycle*r.rate;if(!uint(credit))throw Error('roster-credit-overflow');refund=sum(refund,credit);
      return [r.old,Number(r.t),r.variant,r.v.got,r.v.out,r.v.used,r.v.rec,r.tin,r.keep,r.invest,r.recycle,credit,r.rate];
    });
    if(s.partner){d.legacyPartner=s.partner;d.partner=Number(target(s.partner));}
    // Original starter and first-offer identity remain archived in the exact
    // source backup; firstPartner's historical offer is not regenerated.
    if(s.starter)d.legacyStarter=s.starter;
    if(s.mastery){d.rosterLegacyMastery=structuredClone(s.mastery);d.mastery={};for(const [old,m] of ordered(s.mastery)){
      const t=target(old),x=d.mastery[t]||{runs:0,ko:0,best:0,evo:0,rib:0};
      for(const k of ['runs','ko','evo'])x[k]=sum(x[k],m[k]??0);
      for(const k of ['best','rib']){if(!uint(m[k]??0))throw Error('invalid-roster-mastery');x[k]=Math.max(x[k],m[k]??0);}
      d.mastery[t]=x;
    }}
    if(s.fav){d.fav={};for(const [old,x] of ordered(s.fav)){
      const t=target(old),p=d.fav[t];if(!p||x.at>p.at||(x.at===p.at&&!x.on))d.fav[t]=x;
    }}
    if(Array.isArray(s.profile?.favs)){d.profile.favs=s.profile.favs.map(f=>f==null||f===0?f:typeof f==='object'?{...f,dex:Number(target(f.dex))}:Number(target(f)));}
    for(const k of ['pstart2','pbind','pban'])if(s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k])){
      d[k]={};for(const [old,x] of ordered(s[k]).sort((a,b)=>Number(a[0]===beforePartner)-Number(b[0]===beforePartner)))d[k][target(old)]=x;
    }
    if(s.ivm&&typeof s.ivm==='object'){d.ivm={};for(const [old,n] of ordered(s.ivm)){
      if(!Number.isSafeInteger(n)||n < -300||n > 300)throw Error('invalid-roster-potential');
      const t=target(old);d.ivm[t]=Math.max(d.ivm[t]??-300,n);
    }}
    if(s.target&&typeof s.target==='object'){d.target={};for(const [gen,old] of Object.entries(s.target)){
      if(old===null){d.target[gen]=null;continue;}
      if(!old||typeof old!=='object'||!uint(old.n))throw Error('invalid-roster-target');
      d.target[gen]={...old,dex:Number(target(old.dex))};
    }}
    d.coins=sum(d.coins,refund);d.rosterMigration={version:1,profile:d.created,refund,entries};
    if(!validSave(d,c,rarity))throw Error('roster-migration-conservation');
    Object.assign(s,d);return s;
  }
  const hasRefund=s=>!!s?.rosterMigration?.refund;
  const api=Object.freeze({migrate,validReceipt,validSave,key,sameReceipt,hasRefund});
  if(typeof G!=='undefined')G.RosterMigration=api;
  if(typeof process!=='undefined'&&process.versions?.node)globalThis[Symbol.for('halo.roster.migration.v1')]=api;
})();
