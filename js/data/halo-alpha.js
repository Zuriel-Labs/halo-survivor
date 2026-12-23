/* HALO SURVIVOR prototype: original content/data, using the upstream mechanics. */
(() => {
  G.GAME_NAME = 'Halo Survivor';
  G.PUBLIC_VERSION='0.1-alpha';
  Object.assign(G.PROTO,{accounts:false,gacha:false,rifts:false,thief:false,singleWorld:true,evolutionBranch:false,megaFieldEvolve:false,megaDropCard:false,ranking:false,coop:false,friends:false});
  G.SHINY.rate=0;
  G.DIFFICULTY.density=1.5;
  G.DEX=G.HALO_ROSTER;
  for(const mon of G.DEX) G.DEX_BY[mon.dex]=mon;
  Object.assign(G.SPRITE_META,G.HALO_META);
  // PokéTide promotes one fast plain species per tier into a predictive runner.
  // Halo's small, visually identical Grunt cast can consist entirely of that one
  // species, making ordinary enemies seem to mirror rather than pursue the player.
  // Only fix the degenerate starting tier where every available Grunt is a
  // runner. Keep all stats, later tiers, and the original runner mechanic.
  const rollRun = G.Enemies.rollRun;
  G.Enemies.rollRun = function (...args) {
    const result = rollRun.apply(this,args);
    const first = result.cast[0]?.list || [];
    if (first.length && first.every(enemy => enemy.dex >= 2002 && enemy.dex <= 2012 && enemy.behavior === 'runner'))
      for (const enemy of first) enemy.behavior = 'chase';
    return result;
  };

  G.Regions.BY.kanto.name='Forerunner Outpost';
  const biome=G.Tiles.BIOMES[G.Tiles.REGION_BIOMES.kanto];
  for (const idx of G.Tiles.REGION_LOOKS.kanto) Object.assign(G.Tiles.BIOMES[idx], {
    name:'Forerunner Outpost',
    floor:['#34454b','#3a4c52','#304147'], dirt:['#4e5c5d','#576566','#485657'],
    speck:'#27383c', light:'#627477', flowers:['#7f9ea1','#9bb8b7','#7fa4aa'],
    wallTop:['#57696e','#647579','#506166'],wallLight:'#87999a',wallEdge:'#202e31',
    wallFace:['#354348','#2f3b3e'],wallFaceDark:'#1b282c',
    liq:'#274e62',liqDeep:'#173547',foam:'#4d788c',shore:'#21333c',
    prop:'ruin',leaf:['#344a4d','#4d6367','#70888c','#a6babc'],trunk:['#343f43','#4a5b60'],
    rock:['#56676c','#718387','#9aa9ad'],grass:['#3b5152','#526a6b','#697f80']
  });
  const moves=[
    {id:'ma5',name:'MA5 Assault Rifle',desc:'Automatic suppressive fire toward nearby hostiles.',type:'steel',kind:'projectile',cd:.38,dmg:13,speed:400,count:1,spread:.07,pierce:0,life:.67,size:4},
    {id:'energy-sword',name:'Energy Sword',desc:'A short powerful arc of energy.',type:'ice',kind:'melee',cd:1.4,dmg:52,radius:56,arc:2.5,knock:100},
    {id:'frag-grenade',name:'Frag Grenade',desc:'Area damage against a group of nearby hostiles.',type:'fire',kind:'meteor',cd:2.6,dmg:48,count:1,radius:72,delay:.65},
    {id:'spartan-laser',name:'Spartan Laser',desc:'A focused beam across the battlefield.',type:'fire',kind:'beam',cd:3.5,dmg:105,radius:360,width:14}
  ];
  const evolution={'ma5':['Battle Rifle','atk'],'energy-sword':['Overcharged Sword','atk'],'frag-grenade':['Cluster Grenades','hp'],'spartan-laser':['Focused Laser','cd']};
  G.Moves.registerPack({moves,evolutions:evolution});
  const allowed=moves.map(m=>m.id);
  G.Moves.poolFor=()=>allowed.slice();
  G.Moves.POOL.normal.splice(0,G.Moves.POOL.normal.length,...allowed);
  G.STARTER_BY[2001]={dex:2001,start:'ma5',traits:['brave','loyal']};
  // Narrow alpha removes unrelated overworld collection, festivals and cinematic encounters.
  // Main Game, combat, movement, enemies, spawner, stats, XP and level-up code remains upstream.
  G.MapObj.update=()=>{};
  G.MapObj.drawables=()=>[];
  G.MapObj.drawScreen=()=>{};
  G.MapObj.arrows=()=>[];
  G.HudEco.price=()=>Infinity;
  G.HudEco.arrows=()=>{};
  G.Events.update=()=>{};
  G.Events.drawables=()=>[];
  G.Ping.send=()=>false;
  G.UI_V2_ENABLED=false;
  G.I18n.register('en',{'meta.description':'Unofficial, non-commercial Halo fan-game proof of concept.','run.legend':'hostile commander','run.legends':'hostile commanders'});
})();
