#!/usr/bin/env python3
"""Normalize original generated sheet into native 32px RGBA selection sprites.
Keep the immutable source sheet and verify cell alpha boundaries; no imported art."""
import subprocess,struct,zlib,pathlib,hashlib,json
from collections import Counter
from math import ceil
src=pathlib.Path('source-art-sheet.png')
W,H=1774,887
raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(src),'-f','rawvideo','-pix_fmt','rgba','-'])
assert len(raw)==W*H*4
ids=['water-gun','bubble-beam','hydro-pump','aura-sphere','knock-off','dragon-breath','power-gem','flash-cannon']
out=pathlib.Path('normalized-icons');out.mkdir(exist_ok=True)
def chunk(k,d):return struct.pack('>I',len(d))+k+d+struct.pack('>I',zlib.crc32(k+d)&0xffffffff)
receipt=[]
for i,key in enumerate(ids):
 x0,x1=(i%4)*W//4,(i%4+1)*W//4;y0,y1=(i//4)*H//2,(i//4+1)*H//2
 pts=[(x,y) for y in range(y0,y1) for x in range(x0,x1) if raw[(y*W+x)*4+3]>=80]
 assert pts
 a,b,c,d=min(x for x,y in pts),min(y for x,y in pts),max(x for x,y in pts)+1,max(y for x,y in pts)+1
 assert a>x0 and c<x1 and b>y0 and d<y1,(key,a,b,c,d,x0,x1,y0,y1)
 w,h=c-a,d-b;targetW=30;targetH=max(1,round(h*targetW/w));assert targetH<=30
 # Crop in RGBA first; chroma sub-sampling cannot round crop bounds.
 p=subprocess.check_output(['ffmpeg','-v','error','-i',str(src),'-vf',f'format=rgba,crop={w}:{h}:{a}:{b},scale={targetW}:{targetH}:flags=area,format=rgba','-f','rawvideo','-pix_fmt','rgba','-'])
 assert len(p)==targetW*targetH*4
 canvas=bytearray(32*32*4); ox=(32-targetW)//2;oy=(32-targetH)//2
 for y in range(targetH):
  for x in range(targetW):
   r,g,bl,al=p[(y*targetW+x)*4:(y*targetW+x)*4+4]
   if al<100:continue
   # Crisp opaque pixels, modest quantization to suit existing native art;
   # retain exact hue relationships rather than generic flat palette.
   rgb=[min(255,round((255*(v/255)**.84 if v>=18 else v)/8)*8) for v in (r,g,bl)]
   j=((oy+y)*32+ox+x)*4;canvas[j:j+4]=bytes(rgb+[255])
 assert any(canvas[3::4]); scan=b''.join(b'\0'+canvas[y*128:(y+1)*128] for y in range(32))
 png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',32,32,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(scan,9))+chunk(b'IEND',b'')
 (out/(key+'.png')).write_bytes(png)
 receipt.append(dict(key=key,box=[a,b,w,h],target=[targetW,targetH],opaque=sum(v==255 for v in canvas[3::4]),sha256=hashlib.sha256(png).hexdigest()))
print(json.dumps(receipt,indent=2))
