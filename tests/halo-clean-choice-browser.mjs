import assert from 'node:assert/strict';
process.env.IMPORT_FIXTURE='1';
const {browser,fixture,boot,visible,snap,modal,key,errors}=await import('./halo-keyboard-reward-browser.mjs');
const noInfo=async(p,id='#scr-pick')=>{await visible(p,id);await p.waitForTimeout(200);assert.equal(await p.locator(id+' .card-details').count(),0);assert.equal(await p.locator('.card-details-tip:visible,.hud-items-hint:visible,.hud-item-tip:visible').count(),0);};
async function one(name,vp,v2,locale='en'){
 const {c,page:p}=await fixture(vp,locale,v2,null,v2);
 try{
  await boot(p,v2);
  const ids=await p.evaluate(()=>{const pl=G.Game.player;let all=Object.keys(G.Items.BY).filter(id=>G.Items.BY[id].max>1);all=all.sort((a,b)=>G.Items.desc(b).length-G.Items.desc(a).length).slice(0,15);pl.items={};for(const id of all)pl.items[id]=1;
   window.__itemProbe=all[0];const orig=G.ItemIcons.draw;G.ItemIcons.draw=function(ctx,id,x,y,size){if(ctx.canvas.id==='game'&&id===window.__itemProbe&&size===18){const m=ctx.getTransform(),r=ctx.canvas.getBoundingClientRect();window.__itemPoint={x:(m.a*(x+size/2)+m.c*(y+size/2)+m.e)*r.width/ctx.canvas.width+r.left,y:(m.b*(x+size/2)+m.d*(y+size/2)+m.f)*r.height/ctx.canvas.height+r.top};}return orig.apply(this,arguments)};
   for(const n of G.MapObj.list)n.used=true;G.MapObj.debugPlace('ditto',10,0);G.MapObj.update(0,pl,G.Game.st.time);return all;});
  await p.waitForFunction(()=>!!window.__itemPoint);
  if(v2){
   // Touch mode: actual HUD hold teaching hint appears during gameplay only.
   await p.locator('#game').tap({position:{x:40,y:vp.height/2}});
   await visible(p,'.hud-items-hint');
   const d=await p.evaluate(()=>G.HUD.dashGeom());await p.locator('#game').tap({position:{x:d.x-d.r-14-22,y:d.y}});
  }else{
   const pt=await p.evaluate(()=>window.__itemPoint);await p.mouse.move(pt.x,pt.y);await visible(p,'.hud-item-tip');await key(p,'e');
  }
  await noInfo(p);const cards='#pick-cards>.card:not(.halo-page-hidden)';
  assert.equal(await p.locator(cards).count(),4);
  for(let page=0;page<4;page++){
   const count=Math.min(4,ids.length-page*4);
   assert.equal(await p.locator(cards).count(),count);
   const expected=await p.evaluate(ids=>ids.map(id=>({name:G.Items.name(id),desc:G.Items.desc(id),stack:G.L('eco.stacks',1,G.Items.BY[id].max),rarity:G.L('item.rarity.'+G.Items.BY[id].rarity)})),ids.slice(page*4,page*4+count));
   const actual=await p.locator(cards).evaluateAll(es=>es.map(e=>({name:e.querySelector('.nm').textContent,desc:e.querySelector('.ds').textContent,stack:e.querySelector('.stk').textContent,rarity:e.querySelector('.tag-chip').textContent,fit:e.querySelector('.txt').scrollWidth<=e.querySelector('.txt').clientWidth+1})));
   for(let i=0;i<count;i++){assert.ok(actual[i].name.includes(expected[i].name));assert.equal(actual[i].desc,expected[i].desc);assert.equal(actual[i].stack,expected[i].stack);assert.equal(actual[i].rarity,expected[i].rarity);assert.ok(actual[i].fit);}
   assert.ok(await p.evaluate(()=>{const b=document.querySelector('#scr-pick>.box'),r=b.getBoundingClientRect();return b.scrollWidth<=b.clientWidth+1&&r.left>=-1&&r.right<=innerWidth+1}));
   if(page===0||page===3)await snap(p,name+'-replicator-page'+(page+1));
   if(page!==3){if(v2)await p.locator('.halo-choice-pages button').last().tap();else await key(p,'e');await p.waitForFunction(n=>document.querySelector('.halo-choice-page-count')?.textContent===n+' / 4',page+2);}
  }
  if(v2)await p.locator(cards).nth(2).tap();else await key(p,3);
  await p.waitForFunction(()=>G.Game.state==='playing');assert.deepEqual(await p.evaluate(ids=>ids.map(id=>G.Game.player.stacks(id)),ids),ids.map((_,i)=>i===14?2:1));
  // Inspect real inventory icon still works outside reward modal (hover/hold).
  const pt=await p.evaluate(()=>window.__itemPoint);
  let cdp=null;if(v2){cdp=await c.newCDPSession(p);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pt.x,y:pt.y}]});await p.waitForTimeout(480);}else{await p.mouse.move(pt.x+40,pt.y+40);await p.mouse.move(pt.x,pt.y);}
  await visible(p,'.hud-item-tip');assert.ok((await p.locator('.hud-item-tip').innerText()).includes(await p.evaluate(()=>G.Items.desc(window.__itemProbe))));await snap(p,name+'-inventory-real-details');if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  // Other actual reward constructors retain inline unique text and native action.
  for(const k of ['cache','merchant','quartermaster','refit','item']){
    const id=await modal(p,k);await noInfo(p,id);
    assert.ok(await p.locator(id+' .card .nm').count()>0);
    assert.ok(await p.locator(id+' .card .ds').count()>0);
    if(k==='merchant'){assert.ok(await p.locator('#pick-cards .price').count()>0);await snap(p,name+'-merchant');await key(p,'Escape');}
    else if(k==='refit'){await key(p,'Escape');}
    else{await snap(p,name+'-'+k);await key(p,1);}
    await p.waitForFunction(()=>G.Game.state==='playing');
  }
  await p.evaluate(()=>G.Game.debugLevelUp());await noInfo(p,'#scr-levelup');assert.ok(await p.locator('#cards .delta').count()>0);await snap(p,name+'-levelup');await key(p,1);await p.waitForFunction(()=>G.Game.state==='playing');
  console.log('PASS',name,locale,'all 15 actual replicator summaries, no duplicate info/overlay, exact native stack award, real field inventory detail still available, cache/merchant/quartermaster/refit/held item/level-up');
 }finally{await c.close();}
}
try{for(const [name,vp,v2,locale] of [['desktop',{width:1280,height:800},false,'en'],['touch-landscape',{width:844,height:390},true,'en'],['compact-touch',{width:568,height:320},true,'de']])await one(name,vp,v2,locale);assert.deepEqual(errors,[]);}finally{await browser.close();}
