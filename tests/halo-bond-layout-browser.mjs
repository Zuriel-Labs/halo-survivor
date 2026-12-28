import assert from 'node:assert/strict';
process.env.IMPORT_FIXTURE='1';
const {browser,fixture,boot,visible,snap,key,errors}=await import('./halo-keyboard-reward-browser.mjs');
const cases=[['desktop-wide',2556,1325,false,true],['desktop',1280,800,false,true],['tablet-landscape',1180,820,true,true],['tablet-portrait',820,1180,true,true],['mobile-landscape',880,400,true,true],['compact',568,320,true,true],['classic-wide',2556,1325,false,false],['classic-mobile',880,400,true,false],['german-compact',568,320,true,true,'de',150],['russian-tablet',820,1180,true,true,'ru',150]];
const baseline=process.env.BASELINE==='1';
const modes=cases.filter(c=>!process.env.CASE||c[0]===process.env.CASE);
async function geometry(p){
 return p.evaluate(()=>{
  const root=document.querySelector('#scr-bond'), box=root.querySelector('.box'), grid=root.querySelector('#bond-cards'),foot=box.querySelector('.row');
  const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom,right:r.right}};
  return {viewport:[innerWidth,innerHeight],scale:getComputedStyle(box).getPropertyValue('--ui-scale'),box:rect(box),grid:rect(grid),foot:rect(foot),gridColumns:getComputedStyle(grid).gridTemplateColumns,gridScroll:[grid.clientHeight,grid.scrollHeight],panelScroll:[box.clientWidth,box.scrollWidth,box.clientHeight,box.scrollHeight],cards:[...grid.querySelectorAll('.card:not(.halo-page-hidden)')].map(c=>({r:rect(c),txt:rect(c.querySelector('.txt')),name:c.querySelector('.nm').textContent.trim(),desc:c.querySelector('.ds').textContent.trim(),wrap:getComputedStyle(c.querySelector('.txt')).overflowWrap,scroll:[c.clientWidth,c.scrollWidth]}))};
 });
}
async function audit(p,name,stage){
 await visible(p,'#scr-bond');await p.waitForTimeout(400);
 const m=await geometry(p);console.log(JSON.stringify({name,stage,...m}));
 await snap(p,name+'-'+stage);
 if(baseline)return m;
 assert.ok(m.box.x>=-1&&m.box.y>=-1&&m.box.right<=m.viewport[0]+1&&m.box.b<=m.viewport[1]+1,'panel viewport containment');
 assert.ok(m.foot.b<=m.box.b+1,'footer visible');assert.ok(m.panelScroll[1]<=m.panelScroll[0]+1,'panel horizontal overflow');
 for(const c of m.cards){assert.ok(c.txt.w>=Math.min(160,m.grid.w-100),'usable text width');assert.ok(c.scroll[1]<=c.scroll[0]+1,'card horizontal overflow');}
 assert.ok(m.cards.every(c=>c.wrap==='break-word'),'natural word wrapping');
 if(m.viewport[1]>=700)assert.ok(m.gridScroll[1]<=m.gridScroll[0]+1,'unnecessary scroll');
 return m;
}
try{
 for(const [name,w,h,touch,v2,locale='en',scale] of modes){
 const {c,page:p}=await fixture({width:w,height:h},locale,v2,null,touch);
 try{
 await boot(p,v2);if(scale){await p.evaluate(scale=>G.Settings.set('uiScale',scale),scale);await p.waitForTimeout(200);}
 await p.waitForTimeout(800);
 const fixtureMoves=await p.evaluate(()=>{const pl=G.Game.player;pl.slots=[];pl.moves=[];pl.active=0;for(const id of ['ember','fire-spin','psycho-cut','water-gun'])if(!pl.addMove(id))throw new Error('fixture move not learned');pl.bonds=2;return pl.bondOptions().loose.map(m=>m.id)});
 console.log('fixture',name,fixtureMoves);assert.ok(fixtureMoves.length>=3);
 const before=await p.evaluate(()=>JSON.stringify(G.Game.player.slots.map(g=>g.map(m=>m.id))));
 await p.evaluate(()=>G.Game.offerBond());
 await audit(p,name,'first');
 if(baseline)continue;
 const last=p.locator('#bond-cards .card:visible').last();
 if(touch)await last.tap();else{const focused=()=>p.evaluate(()=>document.activeElement.closest('#bond-cards .card')===document.querySelector('#bond-cards .card:last-child'));for(let i=0;i<fixtureMoves.length+2&&!(await focused());i++)await key(p,'Tab');assert.equal(await focused(),true);await key(p,'Enter');}
 await audit(p,name,'second');
 await p.locator('#bond-back').click();await audit(p,name,'back');
 await p.locator('#bond-skip').click();await p.waitForFunction(()=>G.Game.state==='playing');assert.equal(await p.evaluate(()=>G.Game.player.bonds),2);assert.equal(await p.evaluate(()=>JSON.stringify(G.Game.player.slots.map(g=>g.map(m=>m.id)))),before);
 await p.evaluate(()=>G.Game.offerBond());await visible(p,'#scr-bond');await p.waitForTimeout(350);
 if(touch){await p.locator('#bond-cards .card').first().tap();await p.waitForFunction(n=>document.querySelectorAll('#bond-cards .card').length===n,fixtureMoves.length-1);await p.waitForTimeout(250);await p.locator('#bond-cards .card:visible').last().tap();}
 else{await key(p,'1');await p.waitForFunction(n=>document.querySelectorAll('#bond-cards .card').length===n,fixtureMoves.length-1);await p.waitForTimeout(250);await key(p,'2');}
 await p.waitForFunction(()=>G.Game.player.bonds===1&&G.Game.player.slots.some(g=>g.length===2));
 // The native game immediately offers the next pending bond once the pair is fused.
 await audit(p,name,'add');await p.locator('#bond-cards .card:visible').first().click();await p.waitForFunction(()=>G.Game.state==='playing');assert.equal(await p.evaluate(()=>G.Game.player.bonds),0);assert.ok(await p.evaluate(()=>G.Game.player.slots.some(g=>g.length===3)));
 if(name==='mobile-landscape'){await p.setViewportSize({width:400,height:880});await p.locator('#rotate').waitFor({state:'visible'});await p.setViewportSize({width:880,height:400});await p.locator('#rotate').waitFor({state:'hidden'});}
 console.log('PASS',name);
 }finally{await c.close();}
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
