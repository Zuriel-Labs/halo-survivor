/* Visual and textual overlays on native PokéTide screens; no engine geometry. */
(()=>{
  const art={play:'radar',dex:'helmet',atlas:'map',pc:'backpack',upgrades:'upgrade',gacha:'capsule',eggs:'capsule',missions:'medal',settings:'settings',endless:'shield','species-upgrades':'glove',collectibles:'journal',notebook:'journal',social:'team',calendar:'calendar',clans:'shield',mega:'battery',wiki:'manual',discord:'radio',friends:'team',rank:'medal',daily:'calendar',board:'medal'};
  G.HALO_UI_ART=Object.fromEntries(Object.entries(art).map(([key,value])=>[key,'assets/halo/ui/'+value+'.png']));
  const topArt={profile:'helmet',news:'journal',settings:'settings',contact:'radio',mail:'journal'};
  const topHtml=G.ItemIcons.topHtml;
  G.ItemIcons.topHtml=function(id,size,fallback){
    const img=topArt[id];if(!img)return topHtml(id,size,fallback);
    return '<img class="pix top-ic" src="assets/halo/ui/'+img+'.png" width="'+size+'" height="'+size+'" alt="" draggable="false">';
  };
    G.Icons.rarity=function(n,size=12){const grade=Math.min(5,Math.max(1,Number(n)||1));const hue=[0,75,150,220,0][grade-1];return '<img class="pix" style="filter:hue-rotate('+hue+'deg)" src="assets/halo/ui/shield.png" width="'+size+'" height="'+size+'" alt="Armor class '+grade+'">';};
  // Preserve every original region and unlock gate. Palette/name only.
  const names=['Forerunner Outpost','Installation 04','Reach','Silent Cartographer','New Mombasa','High Charity','Delta Halo','The Ark','Requiem'];
  G.Regions.ALL.forEach((r,i)=>{r.name=names[i];r.floor=['#34454b','#3a4c52','#304147'];r.dirt=['#4e5c5d','#576566','#485657'];});
  // Tile palettes were copied before the visual theme loaded. Keep their display names
  // synchronized with the native region names, including dusk/night palette slots.
  for(const region of G.Regions.ALL)for(const i of G.Tiles.REGION_LOOKS[region.id]||[]){
    G.Tiles.BIOMES[i].name=region.name;
  }
  for(const biome of G.Tiles.BIOMES)Object.assign(biome,{
   floor:['#34454b','#3a4c52','#304147'],dirt:['#4e5c5d','#576566','#485657'],
   speck:'#27383c',light:'#627477',flowers:['#7f9ea1','#9bb8b7','#7fa4aa'],
   wallTop:['#57696e','#647579','#506166'],wallLight:'#87999a',wallEdge:'#202e31',
   wallFace:['#354348','#2f3b3e'],wallFaceDark:'#1b282c',
   liq:'#274e62',liqDeep:'#173547',foam:'#4d788c',shore:'#21333c',
   leaf:['#344a4d','#4d6367','#70888c','#a6babc'],trunk:['#343f43','#4a5b60'],
   rock:['#56676c','#718387','#9aa9ad'],grass:['#3b5152','#526a6b','#697f80']
  });
  G.GAME_NAME='Halo Survivor';G.PUBLIC_VERSION='0.1-alpha';
  for(const mon of G.DEX)mon.name=G.HaloVisuals.label(mon.dex);
  // Names only; the original catalog, IDs, stats, effects and ladders remain.
  const labels={'vine-whip':'Energy Sword','ember':'Plasma Rifle','water-gun':'MA5 Assault Rifle','razor-leaf':'Battle Rifle','bubble':'Needler Burst'};
  for(const [id,label] of Object.entries(labels))if(G.Moves.BY_ID[id])G.Moves.BY_ID[id].name=label;

})();
