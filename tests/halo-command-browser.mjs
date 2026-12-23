// Real browser test of command deck, account isolation and actual synthesized audio.
// API identity fixture is synthetic; no Google network calls are made.
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const origin='https://halo-command.invalid',root=process.cwd(),mimes={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
const context=await browser.newContext({viewport:{width:1280,height:800}});
let account=null;const scopes={a:'a'.repeat(64),b:'b'.repeat(64)},saves={a:null,b:null},rev={a:0,b:0};
await context.route('**/*',async route=>{
 const u=new URL(route.request().url()),path=u.pathname;
 if(u.origin!==origin)return route.abort();
 const out=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 if(path==='/api/config')return out({googleLogin:true});
 if(path==='/api/save'){
  if(!account)return out({signedIn:false,save:null,rev:0});
  if(route.request().method()==='PUT'){
   const data=route.request().postDataJSON();
   if(route.request().headers()['x-halo-account']!==scopes[account])return out({error:'account-changed'},409);
   if(data.rev!==rev[account])return out({error:'conflict',rev:rev[account]},409);
   saves[account]=data.save;return out({rev:++rev[account]});
  }
  return out({signedIn:true,scope:scopes[account],save:saves[account],rev:rev[account]});
 }
 if(path==='/api/auth/logout'){account=null;return out({ok:true});}
 try{const f=path==='/'?'index.html':decodeURIComponent(path).slice(1);return route.fulfill({status:200,contentType:mimes[extname(f)]||'application/octet-stream',body:await readFile(resolve(root,f))});}
 catch{return route.fulfill({status:404,body:''});}
});
const page=await context.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));
const boot=async()=>{await page.goto(origin);await page.waitForFunction(()=>window.haloReady,{},{timeout:30000});};
const synced=async()=>page.waitForFunction(()=>document.querySelector('#halo-account-status').textContent.includes('progress synced'),{},{timeout:10000});
const armor=async id=>{
 await page.click('#halo-enter');
 await page.click('[data-armor="'+id+'"]');
 await page.click('#halo-armor-done');
 assert.equal(await page.evaluate(()=>G.DB.save.haloArmor),id);
 assert.equal(await page.evaluate(()=>G.DB.save.partner),2001);
};
const nav=async id=>page.locator('#halo-nav [data-halo-nav="'+id+'"]').click();
try{
 await boot();await armor('mkv');
 await page.waitForFunction(()=>[...document.querySelectorAll('#halo-armor-grid img')].every(im=>im.complete&&im.naturalWidth>0));
 assert.equal(await page.evaluate(()=>G.Sprites.portraitSrc(2001)), 'assets/pokemon/2001/f/mkv/portrait.png');
 await nav('records');assert.ok(await page.locator('#halo-record-stats').innerText().then(s=>s.includes('HOSTILES DOWN')));
 await nav('systems');assert.ok(await page.locator('#halo-screen-systems').innerText().then(s=>s.includes('IN RESTORATION')));
 await nav('settings');
 await page.waitForFunction(()=>G.Audio.canPlay()&&G.Audio.track==='halo-command');
 const music=await page.evaluate(()=>G.Audio.debugMeter(900));assert.ok(music.peak>0.001,JSON.stringify(music));
 // Silence music, then measure selection effect independently through the same master output.
 await page.evaluate(()=>{G.Audio.setVolume('music',0);G.Audio.setVolume('sfx',.7);});
 await page.waitForTimeout(250);
 const effect=await page.evaluate(async()=>{const p=G.Audio.debugMeter(450);G.Audio.sfx('halo-confirm');return p;});assert.ok(effect.peak>0.001,JSON.stringify(effect));
 await page.click('#halo-mute');await page.waitForTimeout(400);
 const muted=await page.evaluate(async()=>{const p=G.Audio.debugMeter(450);G.Audio.sfx('halo-confirm');return p;});assert.ok(muted.peak<.001,JSON.stringify(muted));
 await page.click('#halo-mute');await page.evaluate(()=>G.Audio.setVolume('music',.55));
 await nav('home');await page.click('#halo-launch');await page.waitForFunction(()=>G.Game.state==='playing',{},{timeout:10000});
 const pos=()=>page.evaluate(()=>({x:G.Game.player.x,y:G.Game.player.y,id:G.Game.player.dex,move:G.Game.player.moves[0].id}));
 const before=await pos();await page.keyboard.down('d');await page.waitForTimeout(750);await page.keyboard.up('d');const after=await pos();
 assert.equal(before.move,'ma5');assert.notEqual(before.x,after.x);assert.equal(await page.evaluate(()=>G.DB.save.partner),2001);
 console.log('Run alive with cosmetic armor/unchanged MA5 and movement',before,after);
 await page.keyboard.press('Escape');await page.waitForTimeout(200);assert.equal(await page.evaluate(()=>G.Game.state),'paused');
 await boot();await page.click('#halo-enter');assert.equal(await page.evaluate(()=>G.DB.save.haloArmor),'mkv');
 account='a';await boot();await armor('mkvi-h3');await synced();assert.equal(saves.a.haloArmor,'mkvi-h3');
 await page.click('#halo-signout');await page.waitForFunction(()=>window.haloReady&&document.querySelector('#halo-account-status').textContent.includes('Local progress'));
 assert.equal(await page.evaluate(()=>G.DB.save.haloArmor),'mkv');
 account='b';await boot();await armor('mkvi-h4');await synced();assert.equal(saves.b.haloArmor,'mkvi-h4');
 account='a';await boot();await synced();await page.click('#halo-enter');assert.equal(await page.evaluate(()=>G.DB.save.haloArmor),'mkvi-h3');
 assert.deepEqual(errors,[]);
 console.log('Command/armor/stat navigation, account separation, local restore, sound peak/music/mute',music,effect,muted);
}finally{await browser.close();}
