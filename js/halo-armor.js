/* Cosmetic visual selection. Dex 2001 remains the only player species, so
   damage, speed, collision, upgrades, progression and enemy pools are unchanged. */
G.HaloArmor=(()=>{
 const entries=Object.freeze([
  {id:'mkv',era:'HALO: COMBAT EVOLVED',title:'Mark V',desc:'Classic heavy plating',sprite:'2001/f/mkv'},
  {id:'mkvi',era:'HALO 2',title:'Mark VI',desc:'Original alpha suit',sprite:'2001'},
  {id:'mkvi-h3',era:'HALO 3',title:'Mark VI · H3',desc:'Refined combat armor',sprite:'2001/f/mkvi-h3'},
  {id:'mkvi-h4',era:'HALO 4',title:'Mark VI · H4',desc:'Modern reinforced suit',sprite:'2001/f/mkvi-h4'}
 ]);
 const select=id=>entries.find(x=>x.id===id)||null;
 for(const item of entries) if(item.sprite!=='2001')G.SPRITE_META[item.sprite]=G.HALO_META[2001];
 return {entries,select,selected:()=>select(G.DB.save?.haloArmor),spriteKey:dex=>String(dex)==='2001'?(select(G.DB.save?.haloArmor)?.sprite||'2001'):dex};
})();
