import fs from 'node:fs';import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {decodeStripVolume,composeHierarchy,createStage,drawVolumeInverse,applyOutlines,makeLight,rotAxis,mul3,mulVec3,packRgba} from './ply2d/skills/sprite-stacking/scripts/runtime.js';
const root=path.dirname(fileURLToPath(import.meta.url));
const N={Idle:1,Walk:4,Attack:3,Shoot:3,Charge:3,Hurt:2,Faint:2};
const states=Object.keys(N),S=96,stage=createStage(S,S), pitch=20*Math.PI/180,squash=Math.sin(pitch),lift=Math.cos(pitch);
// Quantized art-directed cel colors, fixed key light, no unbounded gradients or noisy specular pixels.
function shade(r,g,b,nx,ny,nz,mat,emi,light){if(emi)return packRgba(Math.min(255,r+10),Math.min(255,g+8),Math.min(255,b+8));const nd=nx*light.lx+ny*light.ly+nz*light.lz;const k=nd>.63?1.16:nd>.12?1.:nd>-.20?.74:.49;return packRgba(Math.min(255,Math.round(r*k)),Math.min(255,Math.round(g*k)),Math.min(255,Math.round(b*k)));}
function render(rig,vols,pose,dir){
 const parts=rig.parts,st=pose,turn=-dir*Math.PI/4,R=rotAxis('z',turn),xs=composeHierarchy(parts,st,rig.center);
 // Common shared depth buffer, true independent orthographic projections with world lighting.
 stage.clear(0);const ctx={originX:48,originY:75,squash,lift,light:makeLight([-0.55,0.2,0.8],squash,{ambient:1.13,emissiveBoost:1.03}),shadeFn:shade};
 for(let [i,p] of parts.entries()) {let tr=xs.get(p.name);if(!tr.visible)continue;let b=mulVec3(R,...tr.base);drawVolumeInverse(stage,vols[p.name],{M:mul3(R,tr.R),bx:b[0],by:b[1],bz:b[2],partId:i+1},ctx);}
 applyOutlines(stage,{outlineCol:packRgba(12,13,17),creaseCol:packRgba(28,30,36),creaseDepth:3.2});
 return Buffer.from(new Uint8Array(stage.buf32.buffer));
}
function pose(state,f){
 let p={pelvis:{},torso:{},helmet:{},upperL:{},upperR:{},lowerL:{},lowerR:{},thighL:{},thighR:{},shinL:{},shinR:{},footL:{},footR:{}};
 const a=(n,v)=>p[n].angleDeg=v;
 if(state==='Idle'){
  a('lowerL',-6);a('lowerR',-4);a('upperL',2);a('upperR',-2);a('thighL',2);a('thighR',-2);
 }else if(state==='Walk'){
  const q=[[-29,29,11,5],[-9,9,26,5],[29,-29,5,11],[9,-9,5,26]][f];
  a('thighL',q[0]);a('thighR',q[1]);a('shinL',-q[2]);a('shinR',-q[3]);a('footL',-q[0]+q[2]);a('footR',-q[1]+q[3]);a('upperL',-q[0]*.58);a('upperR',-q[1]*.58);a('lowerL',-10);a('lowerR',-10);a('torso',3);p.torso.rz=(f<2?1:-1)*0.08;
 }else if(state==='Attack'){
  a('torso',[6,-14,3][f]);a('upperR',[-30,72,18][f]);a('lowerR',[45,30,5][f]);a('upperL',[15,-22,4][f]);a('lowerL',[15,26,6][f]);a('thighL',[6,20,7][f]);a('thighR',[-8,-12,-4][f]);a('shinR',[-8,-17,-4][f]);p.torso.rz=[-.14,.23,.02][f];
 }else if(state==='Shoot'){
  a('upperR',[48,73,50][f]);a('lowerR',[30,12,25][f]);a('upperL',[35,51,34][f]);a('lowerL',[26,37,28][f]);a('torso',[-4,9,-1][f]);a('thighR',[-9,-15,-7][f]);a('thighL',[12,17,10][f]);p.upperR.ry=-.06;p.upperL.ry=.17;
 }else if(state==='Charge'){
  a('torso',[3,-9,-23][f]);a('thighL',[7,14,28][f]);a('thighR',[-7,-10,-19][f]);a('shinL',[-12,-22,-29][f]);a('shinR',[-8,-14,-22][f]);a('upperL',[8,31,51][f]);a('upperR',[8,32,55][f]);a('lowerL',[25,43,54][f]);a('lowerR',[25,43,40][f]);p.pelvis.dz=[0,-1,-3][f];
 }else if(state==='Hurt'){
  a('torso',[15,5][f]);a('upperL',[-35,-10][f]);a('upperR',[-24,8][f]);a('lowerL',[15,25][f]);a('lowerR',[20,12][f]);a('thighL',[12,5][f]);a('thighR',[-14,-8][f]);a('shinL',[-15,-4][f]);p.torso.ry=[.11,.03][f];
 }else if(state==='Faint'){
  a('pelvis',[38,88][f]);p.pelvis.dz=[-6,-14][f];a('torso',[12,8][f]);a('upperL',[-26,-20][f]);a('upperR',[-19,25][f]);a('lowerL',[32,14][f]);a('lowerR',[20,24][f]);a('thighL',[15,5][f]);a('thighR',[-17,-6][f]);a('shinL',[-36,-12][f]);a('shinR',[-22,-10][f]);p.torso.ry=[.21,.06][f];
 }return p;
}
const ids=process.argv.slice(2);let folders=fs.readdirSync(path.join(root,'rigs')).filter(x=>x.startsWith('v-')&&(!ids.length||ids.includes(x.slice(2))));
for(let name of folders){let dir=path.join(root,'rigs',name),rig=JSON.parse(fs.readFileSync(path.join(dir,'bake-input.json'))),vols={};
 for(let p of rig.parts){let d=rig.buffers[p.name];let img=k=>d[k]?{width:p.w*p.h,height:p.l,data:new Uint8Array(Buffer.from(d[k],'base64'))}:null;vols[p.name]=decodeStripVolume(img('rgba'),p,{normals:img('normal'),materials:img('materials'),emissive:img('emissive')});}
 let frames=[];for(let n of states)for(let d=0;d<8;d++)for(let f=0;f<N[n];f++)frames.push(render(rig,vols,pose(n,f),d));
 // Additional neutral 3/4 high source pose for portrait, actual same sculpted model.
 frames.push(render(rig,vols,pose('Idle',0),0));
 fs.writeFileSync(path.join(dir,'baked.rgba'),Buffer.concat(frames));console.log('BAKED',name,frames.length,flush());
}
function flush(){return '';}
