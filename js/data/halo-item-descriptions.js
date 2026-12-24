/* Halo item effect copy, applied at presentation registration only. The native
 * G.Items.desc obtains live args getters; no item values or mechanics change.
 * Localized simple stat copy is retained; complex re-themed copy uses English
 * until it has an independently reviewed translation. Language selection reloads.
 */
(()=>{
  const N=id=>G.Items.name(id);
  const english={
    maxrevive:'Revive once with {0}% HP. Each stack is one revive.',
    rarecandy:'+{0} levels right away and +{1}% damage.',
    masterball:'+{0}% damage, +{1} luck.',
    maxpp:'+{0} projectile for projectile, orbit and chain weapon systems.',
    maxelixir:'+{0}% attack speed.',
    shinystone:'+{0}% damage, +{1}% area.',
    duskstone:'+{0}% critical damage, +{1}% critical chance.',
    lifeorb:'+{0}% damage, -{1}% max HP.',
    choiceband:'+{0}% damage, -{1}% attack speed.',
    choicescarf:'+{0}% movement speed, +{1}% attack speed.',
    expertbelt:'+{0}% damage against targets weak to the weapon class.',
    assaultvest:'+{0} armor, +{1}% max HP.',
    expshare:'+{0}% experience, +{1}% pickup radius.',
    starpiece:'+{0} luck.',
    metronome:'+{0}% damage per stack for every {1} s without taking damage, up to +{2}% per stack. Taking damage resets the bonus.',
    quickclaw:'+{0}% attack speed.',
    shellbell:'Recover {0}% of damage credited to direct weapon hits per stack, at most {1}% of max HP per second. Pending healing is capped at {2}% of max HP and is spent even at full HP. Damage over time, item damage and dashes do not contribute. '+N('bigroot')+' does not increase this healing.',
    leftovers:'+{0} HP per second.',
    rockyhelmet:'Hostiles that touch your armor take {0} damage.',
    amuletcoin:'+{0}% field credits.',
    luckyegg:'+{0}% experience.',
    muscleband:'+{0}% damage.',
    scopelens:'+{0}% critical damage.',
    lightclay:'+{0}% duration.',
    sitrusberry:'While below {0}% HP, heal {1}% of max HP. New cooldowns are {2} s divided by your '+N('sitrusberry')+' stacks; adding a stack does not shorten an active cooldown.',
    smokeball:'{0}% chance per stack (up to {2}%) after surviving a hit to gain protection from hits for {1} s.',
    flameorb:'{0}% chance per stack on hit to add burn, up to {1} burn stacks. Applying burn refreshes its duration to {2} s.',
    toxicorb:'{0}% chance per stack on hit to add poison, up to {1} poison stacks. Applying poison refreshes its duration to {2} s.',
    snowball:'{0}% chance per stack on hit to slow movement by {1}% for {2} s. Slow strength does not add; the stronger slow and longer duration are kept.',
    bigroot:'+{0}% healing per stack from healing effects such as medical packs. Does not increase '+N('shellbell')+' healing or HP regeneration.',
    oranberry:'+{0} max HP.',
    quickpowder:'+{0}% movement speed.',
    brightpowder:'+{0}% dodge.',
    razorclaw:'+{0}% critical chance.',
    widelens:'+{0}% area.',
    safetygoggles:'+{0} armor.',
    nugget:'+{0}% field credits.',
    bignugget:'Supply caches cost {0}% less, up to {1}%.',
    focussash:'{0}% chance to survive a lethal hit with 1 HP, once every {1} s.',
    honey:'Supply caches offer {0} equipment items instead of {1}.',
    kingsrock:"{0}% chance per direct weapon hit per stack to stop a non-boss hostile's normal movement for {1} s ({2} s for a co-op guest's hit). Attacks, jumps and knockback continue; an existing longer slow can extend the stop.",
    protectivepads:'-{0}% damage from touching hostiles.',
    lumberry:'Heal {1}% of max HP. New intervals are {0} s divided by your '+N('lumberry')+' stacks; adding a stack does not shorten an active interval.',
    eviolite:'While your deployed armor has an available armor upgrade: +{0}% armor, +{1}% max HP.',
    firestone:'Burning hostiles explode when defeated: {0} + {1} per player level damage within {2} world units. Hostiles hit by either detonator explosion cannot trigger another detonator explosion for {3} s, even if another attack defeats them.',
    icestone:'Slowed hostiles explode when defeated: {0} + {1} per player level damage within {2} world units. If the '+N('firestone')+' also triggers, only its explosion occurs. Hostiles hit by either detonator explosion cannot trigger another detonator explosion for {3} s, even if another attack defeats them.',
    stickybarb:'Hostiles overlapping a radius of {1} world units take {0} base damage per second per stack, before pulse rounding. Pulses are scheduled every {2} s; combined pulse damage is rounded to whole HP.',
    revive:'Revive once with {0}% HP. Each stack is one revive.',
    powerbracer:'+{0}% damage, -{1}% movement speed.',
    reapercloth:'+{0}% damage for every {1} defeated hostiles, up to +{2}%.',
    cometshard:'+{0}% field credits, +{1} luck.',
    moonstone:'+{0} projectiles, +{1}% area.'
  };
  // Reviewed straightforward stat strings need no lore changes. Keep their
  // existing translations only when the exact placeholder multiset agrees.
  const neutral=new Set(['maxrevive','rarecandy','masterball','maxelixir','shinystone','duskstone','lifeorb','choiceband','choicescarf','assaultvest','expshare','starpiece','quickclaw','leftovers','luckyegg','muscleband','scopelens','lightclay','oranberry','quickpowder','brightpowder','razorclaw','widelens','safetygoggles','focussash','revive','powerbracer','moonstone']);
  // The class name is injected from the exact active Halo class label rather
  // than translated or repeated as a fixed elemental type.
  const booster={
    en:n=>'+{0}% '+n+' weapon damage, +{1}% damage.',
    es:n=>'+{0}% de daño de armas de clase '+n+', +{1}% de daño.',
    'pt-BR':n=>'+{0}% de dano de armas da classe '+n+', +{1}% de dano.',
    fr:n=>'+{0}% de dégâts des armes de classe '+n+', +{1}% de dégâts.',
    de:n=>'+{0}% Waffenschaden der Klasse '+n+', +{1}% Schaden.',
    it:n=>'+{0}% danni delle armi di classe '+n+', +{1}% danni.',
    tr:n=>n+' sınıfı silah hasarı +%{0}, hasar +%{1}.',
    vi:n=>'+{0}% sát thương vũ khí lớp '+n+', +{1}% sát thương.',
    ru:n=>'+{0}% урона оружия класса «'+n+'», +{1}% урона.',
    ja:n=>n+'クラスの武器ダメージ+{0}%、ダメージ+{1}%。',
    zh:n=>n+'类别武器伤害+{0}%，伤害+{1}%。',
    'zh-Hant':n=>n+'類別武器傷害+{0}%，傷害+{1}%。'
  };
  const markers=Array.from({length:10},(_,i)=>'{'+i+'}');
  const slots=s=>(s.match(/\{\d+\}/g)||[]).sort().join('|');
  const lang=G.I18n.lang;
  const en={}, active={};
  for(const item of G.Items.LIST){
    const key='item.'+item.id+'.desc';
    if(item.booster){
      en[key]=booster.en(G.HaloDynamic.types[item.type]);
      active[key]=(booster[lang]||booster.en)(G.U.TYPE_NAME[item.type]);
    }else{
      const template=english[item.id];
      if(!template)throw Error('Missing Halo item description: '+item.id);
      en[key]=active[key]=template;
      if(lang!=='en'&&neutral.has(item.id)){
        const original=G.L(key,...markers);
        if(slots(original)===slots(template))active[key]=original;
      }
    }
  }
  G.HaloLocales.extend('en',en);
  if(lang!=='en')G.HaloLocales.extend(lang,active);
  // Same original API, same native arguments: these keys are consumed by the
  // cache cards, tooltips, armory lab, field atlas, pause and HUD inventory.
})();
