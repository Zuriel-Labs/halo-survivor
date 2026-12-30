/* Shared, versioned permanent-upgrade catalog and Lab retirement. No UI/storage. */
(function () {
  const rows = [
    ['hp',10,60,1.35],['atk',10,80,1.38],['spd',8,70,1.4],['cd',8,90,1.42],
    ['def',8,80,1.4],['regen',5,120,1.5],['magnet',6,50,1.4],['xp',8,100,1.42],
    ['coins',8,120,1.45],['crit',10,90,1.4],
    ['moves',1,3000,1],['reroll',5,150,1.6],['ban',3,300,1.9],['luck',6,140,1.45],
    ['skip',5,80,1.5],['choice4',1,3000,1],['revive',1,5000,1],['archive',2,800,1.6]
  ];
  const ids = rows.map(x=>x[0]), statIds = ids.slice(0,10);
  const by = Object.fromEntries(rows.map(([id,max,base,grow])=>[id,Object.freeze({id,max,base,grow})]));
  const level=(map,id)=>Math.max(0,Math.min(by[id].max,Math.floor(Number(map?.[id])||0)));
  const cost=(id,lvl,legacy=false)=>Math.round((legacy&&id==='moves'?1500:by[id].base)*Math.pow(by[id].grow,lvl)/10)*10;
  const spent=(id,lvl,legacy=false)=>Array.from({length:level({[id]:lvl},id)},(_,i)=>cost(id,i,legacy)).reduce((a,b)=>a+b,0);
  const ranks=(map,keys=ids)=>Object.fromEntries(keys.flatMap(id=>level(map,id)?[[id,level(map,id)]]:[]));
  function accountLevels(save) {
    const r=ranks(save?.armorUpg);
    for(const old of Object.values(save?.speciesUpg||{}))for(const id of statIds){
      const n=Math.max(level(r,id),level(old,id));if(n)r[id]=n;
    }
    return r;
  }
  // Older pupg migration must precede the retirement; mirrors the original
  // 1.1 calculation using historical prices and retains its receipt.
  function legacyLab(save){
    if(save.labV>=1){save.lab=save.lab||{};return;}
    const lab=ranks(save.lab),per=save.pupg||{};let paid=0;
    for(const m of Object.values(per))for(const id of ids){const n=level(m,id);paid+=spent(id,n,true);if(n>level(lab,id))lab[id]=n;}
    const kept=ids.reduce((a,id)=>a+spent(id,level(lab,id),true),0);
    const refund=Math.max(0,paid-kept);
    save.coins=(Number(save.coins)||0)+refund;save.lab=lab;save.labV=1;save.labRefund=refund;
  }
  function refundFor(map,legacyRepertoire=false){return ids.reduce((n,id)=>n+spent(id,level(map,id),legacyRepertoire),0);}
  // Halo's imported public source and its first native launch both cost 3000.
  // Only an attested retained pre-1.1 pupg rank supports the 1500 exception.
  function inheritedRepertoire(save){return save.labV>=1&&Object.values(save.pupg||{}).some(m=>level(m,'moves')===1);}
  function validReceipt(r,created){
    if(!r||r.version!==1||r.profile!==created||!Number.isSafeInteger(created)||created<0||!r.retired||typeof r.retired!=='object'||Array.isArray(r.retired)||!Number.isSafeInteger(r.beforeCoins)||r.beforeCoins<0||!Number.isSafeInteger(r.refund))return false;
    const clean=ranks(r.retired);
    return Object.keys(r.retired||{}).length===Object.keys(clean).length&&ids.every(id=>(r.retired?.[id]||0)===(clean[id]||0))&&typeof r.legacyRepertoire==='boolean'&&r.refund===refundFor(clean,r.legacyRepertoire)&&r.beforeCoins+r.refund<=Number.MAX_SAFE_INTEGER;
  }
  function receiptKey(r){return r?JSON.stringify([r.version,r.profile,r.beforeCoins,r.legacyRepertoire,ids.map(id=>r.retired?.[id]||0),r.refund]):'';}
  function sameReceipt(a,b){return validReceipt(a?.armoryMigration,a?.created)&&validReceipt(b?.armoryMigration,b?.created)&&receiptKey(a.armoryMigration)===receiptKey(b.armoryMigration);}
  function migrate(save){
    if(!save)return save;
    if(save.armoryMigration){
      if(!validReceipt(save.armoryMigration,save.created))throw Error('invalid-armory-receipt');
      // Never recredit, even if a rollback writer has resurrected stale Lab ranks.
      // The persistence layer rejects such conflicting writes before this projection.
      save.lab={};save.armorUpg=accountLevels(save);return save;
    }
    legacyLab(save);
    const retired=ranks(save.lab),legacyRepertoire=inheritedRepertoire(save),refund=refundFor(retired,legacyRepertoire);
    const beforeCoins=Number(save.coins);
    if(!Number.isSafeInteger(beforeCoins)||beforeCoins<0||!Number.isSafeInteger(beforeCoins+refund))throw Error('invalid-armory-balance');
    save.armoryMigration={version:1,profile:save.created,retired,refund,beforeCoins,legacyRepertoire};
    save.coins=beforeCoins+refund;save.lab={};save.armorUpg=accountLevels(save);
    return save;
  }
  const exclusive=save=>ranks(save?.armorUpg,ids.slice(10));
  const hasLab=save=>ids.some(id=>level(save?.lab,id)>0);
  const nondecreasing=(old,next)=>ids.every(id=>level(accountLevels(next),id)>=level(accountLevels(old),id));
  const api=Object.freeze({ids,statIds,by,level,cost,spent,ranks,accountLevels,legacyLab,refundFor,validReceipt,receiptKey,sameReceipt,migrate,exclusive,hasLab,nondecreasing});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(typeof G!=='undefined')G.ArmoryEconomy=api;
  if(typeof process!=='undefined'&&process.versions?.node)globalThis[Symbol.for('halo.armory.economy.v1')]=api;
})();
