import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {inflateSync} from 'node:zlib';
const root=new URL('../assets/halo/sprites/',import.meta.url), catalog=JSON.parse(readFileSync(new URL('../server/halo-roster-v1.json',import.meta.url)));
const ids=[...new Set([...catalog.profiles.map(p=>p.artKey),...catalog.overcharge.map(p=>p.visual.toLowerCase())])].sort();
const actions=['Idle','Walk','Attack','Shoot','Charge','Hurt','Faint'], columns={Idle:1,Walk:4,Attack:3,Shoot:3,Charge:3,Hurt:2,Faint:2};
const hash=b=>createHash('sha256').update(b).digest('hex');
function png(bytes){
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20),depth=bytes[24],color=bytes[25];
  assert.equal(depth,8);assert.equal(color,6,'must preserve genuine RGBA transparency');assert.equal(bytes[28],0,'non-interlaced');
  const data=[];let n=8;
  while(n+12<=bytes.length){const size=bytes.readUInt32BE(n),tag=bytes.toString('ascii',n+4,n+8);assert.ok(n+12+size<=bytes.length);if(tag==='IDAT')data.push(bytes.subarray(n+8,n+8+size));n+=size+12;if(tag==='IEND')break;}
  const raw=inflateSync(Buffer.concat(data)),stride=w*4;assert.equal(raw.length,(stride+1)*h);
  const pixels=Buffer.alloc(w*h*4),paeth=(a,b,c)=>{const p=a+b-c,x=Math.abs(p-a),y=Math.abs(p-b),z=Math.abs(p-c);return x<=y&&x<=z?a:y<=z?b:c;};
  for(let y=0,i=0;y<h;y++){const f=raw[i++];assert.ok(f<=4);for(let x=0;x<stride;x++){const k=y*stride+x,a=x>=4?pixels[k-4]:0,b=y?pixels[k-stride]:0,c=y&&x>=4?pixels[k-stride-4]:0;pixels[k]=(raw[i++]+[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][f])&255;}}
  return {w,h,pixels};
}
function frame(img,col,row,size=32){const out=Buffer.alloc(size*size*4);let count=0,maxY=-1;
 for(let y=0;y<size;y++){let i=((row*size+y)*img.w+col*size)*4;img.pixels.copy(out,y*size*4,i,i+size*4);for(let x=0;x<size;x++)if(out[(y*size+x)*4+3]){count++;maxY=y;}}
 return {key:hash(out),count,maxY};
}
test('all 63 original art families expose eight-direction anchored animated RGBA sheets and distinct portraits',()=>{
 assert.equal(ids.length,63);const idle=new Set(),portraits=new Set();
 for(const id of ids){
   const base=new URL(id+'/',root),files=readdirSync(base);
   for(const action of actions){
     const b=readFileSync(new URL(action+'.png',base)),img=png(b);assert.equal(img.h,256,id+' '+action+' row count');assert.equal(img.w,columns[action]*32,id+' '+action+' exact native frame count');
     const cols=img.w/32,directions=new Set(),frames=new Set();
     for(let row=0;row<8;row++)for(let col=0;col<cols;col++){const f=frame(img,col,row);assert.ok(f.count>=25,id+' '+action+' blank cell');if(action!=='Faint')assert.ok(f.maxY>=26,id+' '+action+' wrong foot anchor');if(col===0)directions.add(f.key);frames.add(f.key);}
     assert.ok(directions.size>=4,id+' '+action+' direction collapse');if(cols>1)assert.ok(frames.size>directions.size,id+' '+action+' not animated');
     if(action==='Idle'){assert.ok(!idle.has(hash(img.pixels)),id+' duplicate Idle');idle.add(hash(img.pixels));}
   }
   const p=png(readFileSync(new URL('portrait.png',base)));assert.equal(p.w,40,id+' portrait width');assert.equal(p.h,40,id+' portrait height');assert.ok(!portraits.has(hash(p.pixels)),id+' duplicate portrait');portraits.add(hash(p.pixels));
   assert.ok(actions.every(a=>files.includes(a+'.png')));
 }
 assert.equal(idle.size,63);assert.equal(portraits.size,63);
});
