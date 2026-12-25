import assert from 'node:assert/strict';
process.env.IMPORT_FIXTURE='1';
const {browser,fixture,boot,visible,snap,key,errors}=await import('./halo-keyboard-reward-browser.mjs');
const cards='#pick-cards>.card:not(.halo-page-hidden)',pager='.halo-choice-pages';
async function page(p,i,count){await p.waitForFunction(({i,count})=>document.querySelector('.halo-choice-page-count')?.textContent===i+' / '+count,{i,count});const a=await p.locator(cards+' > .key').allTextContents();assert.deepEqual(a,a.map((_,i)=>String(i+1)));assert.ok(a.length<=4);assert.equal(await p.locator('#pick-cards>.halo-page-hidden:not([inert])').count(),0);return a.length;}
async function open(p){
 const ids=await p.evaluate(()=>{const pl=G.Game.player;const all=Object.keys(G.Items.BY).filter(id=>G.Items.BY[id].max>1).slice(0,15);pl.items={};for(const id of all)pl.items[id]=1;for(const n of G.MapObj.list)n.used=true;G.MapObj.debugPlace('ditto',10,0);G.MapObj.update(0,pl,G.Game.st.time);return all;});assert.equal(ids.length,15);
 await key(p,'e');await visible(p,'#scr-pick');assert.match(await p.locator('#pick-title').innerText(),/Arbiter Replicator/);assert.equal(await page(p,1,4),4);return ids;
}
async function choose(p,ids,index){await p.waitForFunction(()=>G.Game.state==='playing');const n=await p.evaluate(ids=>ids.map(id=>G.Game.player.stacks(id)),ids);assert.deepEqual(n,ids.map((_,i)=>i===index?2:1));}
async function pulse(p,i,ms=110){await p.evaluate(i=>window.__pad.buttons[i]={pressed:true,touched:true,value:1},i);await p.waitForTimeout(ms);await p.evaluate(i=>window.__pad.buttons[i]={pressed:false,touched:false,value:0},i);await p.waitForTimeout(120);}
async function one(label,vp,v2){
 const {c,page:p}=await fixture(vp,'en',v2,null,v2);
 try{
  await c.addInitScript(()=>{window.__pad={id:'Xbox Wireless Controller (simulated)',index:0,connected:true,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.__pad]});});
  await boot(p,v2);let ids=await open(p);await snap(p,label+'-page1');const fit=await p.evaluate(()=>{const list=document.querySelector('#pick-cards'),r=list.getBoundingClientRect();return [...list.querySelectorAll('.card:not(.halo-page-hidden)')].every(el=>{const c=el.getBoundingClientRect();return c.top>=r.top-1&&c.bottom<=r.bottom+1&&c.left>=r.left-1&&c.right<=r.right+1});});assert.ok(fit,'all four cards fit visible choice region');
  await key(p,'q');await page(p,1,4);
  await key(p,'e');await page(p,2,4);
  await p.keyboard.down('e');await p.waitForTimeout(160);await p.keyboard.down('e');await p.keyboard.up('e');await page(p,3,4);
  await key(p,'e');assert.equal(await page(p,4,4),3);await key(p,'e');await page(p,4,4);
  await key(p,4);assert.ok(await p.locator('#scr-pick').isVisible());await key(p,9);assert.ok(await p.locator('#scr-pick').isVisible());await snap(p,label+'-page4');
  await key(p,3);await choose(p,ids,14);
  ids=await open(p);if(v2)await p.locator(pager+' button').last().tap();else await p.locator(pager+' button').last().click();await page(p,2,4);if(v2)await p.locator(cards).nth(1).tap();else await p.locator(cards).nth(1).click();await choose(p,ids,5);
  // Claim standard API gamepad with a movement pulse before next modal.
  await p.evaluate(()=>window.__pad.axes[0]=.8);await p.waitForFunction(()=>G.Gamepad.owner?.mapping==='standard');await p.evaluate(()=>window.__pad.axes[0]=0);await p.waitForTimeout(180);
  ids=await open(p);await pulse(p,6,550);await page(p,2,4);await pulse(p,5);await page(p,2,4);await pulse(p,4);await page(p,1,4);await pulse(p,4);await page(p,1,4);await pulse(p,6);await page(p,2,4);await pulse(p,6);await page(p,3,4);await pulse(p,6);await page(p,4,4);
  await pulse(p,15,500);await page(p,4,4);assert.ok(await p.locator('#scr-pick').isVisible());await pulse(p,14,600);await choose(p,ids,14);assert.deepEqual(await p.evaluate(()=>G.Gamepad.axis()),[0,0]);
  // Inventory changes through genuine native copy, not a fixture callback.
  const d=await p.evaluate(()=>({state:G.Game.state,save:G.DB.save.created}));assert.equal(d.state,'playing');assert.ok(d.save);
  console.log('PASS',label,'actual 15-item replicator, 4/4/4/3, Q/E, held key, touch, LB/LT, RB inert, last blank D-pad, exact native once-only item award');
 }finally{await c.close();}
}
try{for(const [n,v,v2] of [['desktop',{width:1280,height:800},false],['mobile',{width:844,height:390},true]])await one(n,v,v2);assert.deepEqual(errors,[]);}finally{await browser.close();}
