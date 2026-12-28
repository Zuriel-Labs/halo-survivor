import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
function fixture(base=false){
 const log=[],fx=[],props=[],enemies=[];let wall=null;
 const noop=()=>{},distance=(a,b,c,d)=>(a-c)**2+(b-d)**2;
 const pl={x:-500,y:-500,hitR:10,r:10,dead:false,critChance:0,critMul:1.75,dmgDealt:0,S:{},onDealt:noop,heal:noop};
 const G={LIFT:18,U:{dist2:distance,norm:(x,y)=>{const d=Math.hypot(x,y)||1;return[x/d,y/d]},damp:(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt)),fxRandom:()=>1,TYPE_COLOR:{ground:'#555',water:'#aaf',normal:'#aaa'}},Game:{player:pl},FX:{sp:(...a)=>fx.push(a),ring:noop,burst:noop,withAlly:(_,f)=>f(),spark:noop},Types:{mult:()=>1,label:()=>null},Weather:{mult:()=>1},RunItems:{superK:()=>1},Moves:{BY_ID:{'bubble':{id:'bubble',type:'water'},'mud-shot':{id:'mud-shot',type:'ground',haloSplashPierceFactor:0.4},'water-gun':{id:'water-gun',type:'water'}}},Camera:{baseSees:()=>true,sees:()=>true},EnemyMgr:{all:()=>enemies,queryCircle:(x,y,r)=>enemies.filter(e=>!e.dead&&distance(x,y,e.x,e.y)<=(r+e.r)**2)},World:{projectileBlock:(x,y,r)=>wall?.(x,y,r)||null,propsInCircle:(x,y,r)=>props.filter(p=>distance(x,y,p.x,p.y)<=(r+p.r)**2),damageProp:(p,d)=>{p.hp-=d;log.push(['prop',p.id,d]);}},RunStats:{damage:(id,d)=>log.push(['stat',id,d])}};
 // Mock the new swept-cover contract; exact procedural geometry is verified independently by halo-terrain-browser.
 G.World.traceSolid=(ax,ay,bx,by,r=0,ignore=null)=>{
   const n=Math.max(1,Math.ceil(Math.hypot(bx-ax,by-ay)/.25));
   for(let i=0;i<=n;i++){const t=i/n,x=ax+(bx-ax)*t,y=ay+(by-ay)*t,block=wall?.(x,y,r);
     if(block&&block!==ignore)return {t,x,y,block};}
   return null;
 };
 G.World.clearShot=(ax,ay,bx,by,ignore=null)=>!G.World.traceSolid(ax,ay,bx,by,0,ignore);
 G.World.isFree=(x,y,r)=>!wall?.(x,y,r);
 const ctx=vm.createContext({G,console});
 for(const f of ['js/entities/projectile.js','js/systems/combat.js']){
   const code=base?globalThis.baseline[f]:fs.readFileSync(f,'utf8');vm.runInContext(code,ctx);
 }
 const enemy=(x,y,hp=1000)=>{const e={id:enemies.length+1,x,y,r:12,bodyH:24,hp,maxHp:hp,dead:false,types:['normal'],cy(){return this.y},hurt(d){this.hp-=d;log.push(['hit',this.id,d]);if(this.hp<=0)this.dead=true;},applySlow(){log.push(['slow',this.id])},applyBurn:noop,applyPoison:noop};enemies.push(e);return e};
 let now=0;const step=(dt)=>{now+=dt;G.Projectiles.update(dt,pl,enemies);G.Combat.resolve(dt,pl,now);};
 const shoot=(mid,o={})=>G.Projectiles.spawn({mid,mtype:G.Moves.BY_ID[mid]?.type||'normal',x:0,y:0,vx:100,vy:0,dmg:10,r:6,life:2,hits:new Set(),friendly:true,owner:pl,...o});
 return {G,enemy,shoot,step,log,fx,props,pl,wall:f=>wall=f};
}
test('Needler turns gradually, preserves speed and non-Needler trajectory',()=>{
 const f=fixture(),e=f.enemy(90,120);
 const n=f.shoot('bubble'),b=f.shoot('water-gun',{y:-50});let angle=0,dist0=Math.hypot(e.x,e.y);
 for(let i=0;i<8;i++){f.step(.04);const a=Math.atan2(n.vy,n.vx);assert.ok(a>angle&&a-angle<=.091);angle=a;assert.ok(Math.abs(Math.hypot(n.vx,n.vy)-100)<1e-9);}
 assert.ok(Math.hypot(e.x-n.x,e.y-n.y)<dist0);assert.equal(b.vy,0);assert.equal(b.y,-50);
});
test('Needler impact + delayed explosion exactly twice, follows moving foe, preserves original budget and single status proc',()=>{
 const f=fixture(),e=f.enemy(20,0);f.shoot('bubble',{slow:.45});
 f.step(.1);assert.equal(e.hp,996);let res=f.G.Projectiles.all().find(p=>p.haloFuse);assert.ok(res);
 e.x+=35;e.y+=10;f.step(.2);assert.equal(e.hp,996);assert.equal(res.x,e.x+res.haloFuse.dx);
 f.step(.25);assert.equal(e.hp,990);f.step(.7);assert.equal(e.hp,990);
 assert.deepEqual(f.log.filter(x=>x[0]==='hit').map(x=>x[2]),[4,6]);
 assert.equal(f.log.filter(x=>x[0]==='slow').length,1);assert.equal(f.pl.dmgDealt,10);
 assert.ok(f.fx.some(x=>x[0]==='halo-attack-needler-burst'));
});
test('Needler pierce retains additional native collision budget; death and ghost cannot repeat damage',()=>{
 const f=fixture(),a=f.enemy(20,0),b=f.enemy(55,0);f.shoot('bubble',{pierce:1});
 f.step(.1);f.step(.30);f.step(.45);assert.equal(a.hp+b.hp,1980);
 const d=fixture(),e=d.enemy(20,0,3);d.shoot('bubble');d.step(.1);assert.equal(e.dead,true);d.step(.6);assert.equal(d.log.filter(x=>x[0]==='hit').length,1);
 const g=fixture(),v=g.enemy(20,0);g.shoot('bubble',{ghost:true});g.step(.1);g.step(.6);assert.equal(v.hp,1000);
});
test('Plasma grenade adheres to moving enemy, delays, divides existing damage budget, no duplicate damage',()=>{
 const f=fixture(),e=f.enemy(30,0),n=f.enemy(60,0);const p=f.shoot('mud-shot');
 f.step(.2);assert.ok(p.haloFuse);assert.equal(p.haloFuse.enemy,e);assert.equal(e.hp,1000);
 e.x+=10;f.step(.4);assert.equal(p.x,e.x+p.haloFuse.dx);assert.equal(e.hp,1000);
 f.step(.29);assert.equal(e.hp+n.hp,1990);f.step(1);assert.equal(e.hp+n.hp,1990);
 assert.equal(f.G.Projectiles.all().length,0);
});
test('Plasma grenade sweeps walls, sticks to destructible prop, drops when enemy dies, arms on flight expiry',()=>{
 const f=fixture(),e=f.enemy(50,10);f.wall((x)=>x>=25&&x<=30?'wall':null);const p=f.shoot('mud-shot',{vx:200});f.step(.2);
 assert.ok(p.haloFuse);assert.ok(p.x>=25&&p.x<=30);f.step(.69);assert.equal(e.hp,1000); // solid wall shields the far side
 const g=fixture(),prop={id:9,x:20,y:0,r:10,hp:100,destructible:true};g.props.push(prop);g.wall((x)=>x>=15&&x<=30?prop:null);
 g.shoot('mud-shot');g.step(.2);assert.equal(prop.hp,100);g.step(.69);assert.equal(prop.hp,90);
 const h=fixture(),d=h.enemy(30,0),k=h.enemy(55,0);const q=h.shoot('mud-shot');h.step(.2);d.dead=true;const x=q.x;h.step(.2);assert.equal(q.x,x);h.step(.5);assert.equal(k.hp,990);
 const j=fixture();const r=j.shoot('mud-shot',{life:.1});j.step(.11);assert.ok(r.haloFuse);j.step(.7);assert.equal(j.G.Projectiles.all().length,0);
});
test('Non-opted-in ballistic projectile unchanged',()=>{
 const f=fixture(),e=f.enemy(30,0);f.shoot('water-gun');f.step(.2);assert.equal(e.hp,990);f.step(.6);assert.equal(e.hp,990);
});

test('Upgraded sticky grenade keeps the direct hit cap, with diminishing pierce splash budget',()=>{
 const direct=fixture(),a=direct.enemy(30,0);direct.shoot('mud-shot',{pierce:2});
 direct.step(.2);assert.equal(a.hp,1000);direct.step(.6);assert.equal(a.hp,1000);direct.step(.1);assert.equal(a.hp,990);
 const f=fixture(),targets=[f.enemy(30,0),f.enemy(45,0),f.enemy(45,12)];
 f.shoot('mud-shot',{pierce:2});f.step(.2);assert.ok(f.G.Projectiles.all()[0].haloFuse);
 f.step(.69);assert.deepEqual(targets.map(t=>+(1000-t.hp).toFixed(3)),[6,6,6]);
 f.step(1);assert.deepEqual(targets.map(t=>+(1000-t.hp).toFixed(3)),[6,6,6]);
});

test('New fictional player guided impact shares a bounded splash and never hits twice',()=>{
 const f=fixture(),primary=f.enemy(35,0),secondary=f.enemy(40,20),far=f.enemy(80,0);
 const p=f.shoot('water-gun',{vx:300,haloImpact:{radius:26,color:'#ffba70',art:'rocket-hydra'},life:1});
 f.step(.1);assert.ok(p.haloFuse);assert.equal(primary.hp,1000);
 f.step(.02);assert.equal(primary.hp,990);assert.equal(secondary.hp,998.5);assert.equal(far.hp,1000);
 f.step(.2);assert.equal(primary.hp,990);assert.equal(secondary.hp,998.5);
 assert.equal(f.G.Projectiles.all().length,0);
});
test('New player ordnance cannot damage through a solid wall or ghost cast',()=>{
 const f=fixture(),e=f.enemy(55,0);f.wall(x=>x>=25&&x<=30?'wall':null);
 f.shoot('water-gun',{vx:300,haloImpact:{radius:36,color:'#82e75f',art:'fuel-rod'}});
 f.step(.1);f.step(.02);assert.equal(e.hp,1000);
 const g=fixture(),a=g.enemy(30,0);g.shoot('water-gun',{vx:300,ghost:true,haloImpact:{radius:36,color:'#82e75f',art:'fuel-rod'}});
 g.step(.1);g.step(.02);assert.equal(a.hp,1000);
});
test('Visible Skewer spike applies existing low-health bonus, with bounded forward continuation',()=>{
 const f=fixture(),a=f.enemy(30,0,10),b=f.enemy(65,0,1000);a.maxHp=100;b.maxHp=1000;
 f.shoot('water-gun',{vx:300,haloSkewer:{remaining:2,threshold:.3,executeK:2,bossK:1.5,extraXp:false}});
 f.step(.1);assert.equal(a.dead,true);f.step(.12);assert.equal(b.hp,990);
 f.step(.5);assert.equal(b.hp,990);assert.equal(f.G.Projectiles.all().length,0);
});

test("Selected hardlight ricochet reflects at solid cover and consumes only existing bounce capacity",()=>{
 const f=fixture();f.wall(x=>x>=25&&x<=30?"wall":null);
 const p=f.shoot("water-gun",{vx:300,bounce:1,haloRicochet:"power-gem",vis:{proj:"halo-attack-cindershot",pal:"halo_attack_cindershot"}});
 f.step(.10);assert.equal(p.bounce,0);assert.ok(p.vx<0);assert.ok(p.x<25);
 f.step(.02);assert.ok(p.x<25);assert.equal(f.G.Projectiles.all().length,1);
});
test("Cindershot-like fictional player impact budget has only bounded additional nearby splash",()=>{
 const f=fixture(),a=f.enemy(30,0),b=f.enemy(32,20);
 f.shoot("water-gun",{vx:300,haloRicochet:"power-gem",vis:{proj:"halo-attack-cindershot",pal:"halo_attack_cindershot"}});
 f.step(.10);assert.equal(a.hp,990);assert.ok(Math.abs(b.hp-999.2)<1e-8);
 f.step(.1);assert.equal(a.hp,990);
});

test('Split actual damage packets retain one original passive event and credit a later kill once',()=>{
 const f=fixture(),e=f.enemy(30,0,25);const form={key:'synthetic-form'};f.pl.playerMega=form;
 let direct=0,requests=0,kill=0;
 f.G.MegaPassives={FLAG:true,
  prepareHit(pl,target,damage){direct++;return {state:{form:pl.playerMega},damage:damage*1.2,event:{hpFrac:target.hp/target.maxHp},enemy:target,requests:['native']}},
  finishHit(h){requests+=h.requests.length;if(h.enemy.dead&&h.event.hpFrac>0)kill++;},finishGroupedKill(pl,target,slot){if(target.dead&&slot.event.hpFrac>0)kill++;}
 };
 const group={seen:new Map(),maxHits:1};
 for(let i=0;i<3;i++)f.shoot('water-gun',{vx:300,dmg:10,haloLogicalGroup:group,haloLogicalScale:3});
 f.step(.10);
 assert.equal(direct,1);assert.equal(requests,1);assert.equal(kill,1);assert.equal(e.dead,true);
 assert.ok(Math.abs(f.pl.dmgDealt-36)<1e-8);
});
test('A split volley may not retain an expired Overcharge multiplier',()=>{
 const f=fixture(),e=f.enemy(30,0,1000);const form={key:'synthetic-form'};f.pl.playerMega=form;
 let direct=0;
 f.G.MegaPassives={FLAG:true,prepareHit(pl,target,damage){direct++;return {state:{form:pl.playerMega},damage:damage*2,event:{hpFrac:target.hp/target.maxHp},enemy:target,requests:[]}},finishHit(){}};
 const group={seen:new Map(),maxHits:1};
 f.shoot('water-gun',{vx:300,dmg:5,haloLogicalGroup:group,haloLogicalScale:2});f.step(.10);
 assert.equal(e.hp,990);f.pl.playerMega=null;
 f.shoot('water-gun',{vx:300,dmg:5,haloLogicalGroup:group,haloLogicalScale:2});f.step(.10);
 assert.equal(e.hp,985);assert.equal(direct,1);
});


test('Flame sweep samples rebase to owner motion without sweeping through solid cover or adding visual projectiles',()=>{
 const f=fixture();f.pl.x=0;f.pl.y=0;
 const a=f.shoot('flamethrower',{x:20,y:0,vx:100,vy:0,haloFlameSample:true,haloFlameOwnerX:0,haloFlameOwnerY:0});
 f.pl.x=12;f.pl.y=8;f.step(.01);
 assert.equal(a.px,32);assert.equal(a.py,8);assert.equal(a.x,33);assert.equal(a.y,8);
 assert.equal(a.haloFlameOwnerX,12);assert.equal(a.haloFlameOwnerY,8);
 f.G.Settings={get:()=>false,attackAlpha:()=>1};
 const fail=()=>{throw Error('hidden damage sample was drawn')};
 f.G.VFX={forType:fail,draw:fail};
 f.G.Projectiles.draw({beginPath:fail,save:fail});
 f.wall(x=>x>=42&&x<=45?'wall':null);
 f.pl.x=35;f.step(.01);
 assert.equal(f.G.Projectiles.all().length,0);
});
