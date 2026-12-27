import assert from 'node:assert/strict';
process.env.IMPORT_FIXTURE='1';
const {browser,fixture,boot,visible,snap,errors}=await import('./halo-keyboard-reward-browser.mjs');
try{
 for(const [name,viewport,v2,touch] of [['desktop',{width:1280,height:800},false,false],['mobile',{width:880,height:400},true,true]]){
  const {c,page:p}=await fixture(viewport,'en',v2,null,touch);
  try{
   await boot(p,v2);
   const before=await p.evaluate(()=>({t1:G.Game.player.t1,t10:G.Game.player.t10,wallet:G.Gacha.voucherCount(G.DB.save.tickets),coins:G.DB.save.coins}));
   // Real pickup spawn/collection paths, no direct balance mutation.
   await p.evaluate(()=>{const pl=G.Game.player;G.Pickups.drop('ticket',pl.x,pl.y,1,'other');G.Pickups.drop('ticket10',pl.x,pl.y,1,'other');});
   await p.waitForFunction(b=>G.Game.player.t1===b.t1+1&&G.Game.player.t10===b.t10+1,before,{timeout:10000});
   const after=await p.evaluate(()=>({t1:G.Game.player.t1,t10:G.Game.player.t10,wallet:G.Gacha.voucherCount(G.DB.save.tickets),coins:G.DB.save.coins,src:G.Game.player.tkSrc?.other}));
   assert.equal(after.wallet-before.wallet,11);assert.equal(after.coins,before.coins);assert.equal(after.src.t1,1);assert.equal(after.src.t10,1);
   await p.evaluate(()=>{clearInterval(window.__guard);G.Game.quit()});await visible(p,'#scr-over');
   const text=await p.locator('#scr-over').innerText();assert.match(text,/Kills/i);assert.match(text,/Holo Vouchers/i);assert.doesNotMatch(text,/Defeated|Defeats|Supply credits|Stardust/i);
   assert.match(await p.locator('#over-stats').innerText(),/Holo Vouchers/i);
   assert.match(await p.locator('#over-stats').innerText(),/\+11/);
   await snap(p,name+'-voucher-run-results');
   console.log('PASS native voucher pickup 1+10, actual result label and aggregate, independent Data Chips wallet',name,before,after);
  }finally{await c.close()}
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
