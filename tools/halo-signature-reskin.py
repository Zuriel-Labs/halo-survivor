"""Replace only creature-shaped sprite regions in native baked attack cinematics.

Our generated effect artwork is composited onto the matching original moving
sprite anchors. All untouched warning lines, shockwaves, particle layers, frame
counts, dimensions, origins and timebases remain from the source pack.
"""
import hashlib, io, json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'assets/mega-signatures'; ART=ROOT/'assets/halo/attacks'; DST=ART/'signatures'
DST.mkdir(exist_ok=True)
def image(name):return Image.open(ART/(name+'.png')).convert('RGBA')
def colors(a,palette,tol=9):
    rgb=a[:,:,:3].astype('int16');m=np.zeros(a.shape[:2],dtype=bool)
    for c in palette:m|=(np.abs(rgb-np.array(c)).sum(2)<=tol)&(a[:,:,3]>12)
    return m
def components(mask,dilate):
    labels,n=nd.label(nd.binary_dilation(mask,iterations=dilate))
    for i in range(1,n+1):
        yy,xx=np.where((labels==i)&mask)
        if len(xx):yield (int(xx.min()),int(yy.min()),int(xx.max()+1),int(yy.max()+1),len(xx))
def stamp(frame,art,bbox,alpha=1):
    x0,y0,x1,y1=bbox;w=x1-x0;h=y1-y0
    if w<=0 or h<=0:return
    # Keep sprite within its tracked original silhouette bounds; use exact pixel
    # nearest-neighbour scaling. The original telegraph outside this region stays.
    sprite=art.copy();sprite.thumbnail((w,h),Image.Resampling.NEAREST)
    if sprite.width<w*.7 and sprite.height<h*.7:
        k=min(w/sprite.width,h/sprite.height)
        sprite=sprite.resize((max(1,round(sprite.width*k)),max(1,round(sprite.height*k))),Image.Resampling.NEAREST)
    elif sprite.width<32 and sprite.height<32:
        k=min(w/sprite.width,h/sprite.height)
        sprite=sprite.resize((max(1,round(sprite.width*k)),max(1,round(sprite.height*k))),Image.Resampling.NEAREST)
    if alpha<1:sprite.putalpha(sprite.getchannel('A').point(lambda v:int(v*alpha)))
    frame.alpha_composite(sprite,(x0+(w-sprite.width)//2,y0+(h-sprite.height)//2))
def clamp(bb,im):
    x0,y0,x1,y1=bb;return max(0,x0),max(0,y0),min(im.width,x1),min(im.height,y1)
def replace248(im,i):
    a=np.array(im);m=colors(a,[(36,26,40),(67,53,72),(108,92,116),(26,4,16),(90,14,34),(200,32,42)])
    # Jaw body belongs to substantial components; the scattered warning ellipse
    # is <55 pixels per dash. Join upper/lower pieces when the maw closes.
    cc=[b for b in components(m,3) if b[4]>=105]
    if not cc:return im,0
    # Jaw is a single moving cluster. Most late frames split into two halves.
    best=max(cc,key=lambda b:b[4]);cx=(best[0]+best[2])/2;cy=(best[1]+best[3])/2
    cc=[b for b in cc if abs((b[0]+b[2])/2-cx)<44 and abs((b[1]+b[3])/2-cy)<70]
    x0,y0,x1,y1=clamp((min(b[0] for b in cc)-3,min(b[1] for b in cc)-3,max(b[2] for b in cc)+3,max(b[3] for b in cc)+3),im)
    # Red/white fangs are within that body region. Preserve original outer
    # ring and particles; paint the heavy impact instead of creature jaws.
    if y1-y0<25:y0=max(0,y0-10);y1=min(im.height,y1+12)
    alpha=min(1,max(.08,float(a[y0:y1,x0:x1,3].max())/255))
    # Preserve original gold warning ring pixels within the tracked bounds.
    # Jaw body, tooth whites, and mouth reds are not warm sand/gold.
    crop=a[y0:y1,x0:x1].copy();rgb=crop[:,:,:3].astype('int16')
    keep=(rgb[:,:,0]>=rgb[:,:,1]+6)&(rgb[:,:,1]>=rgb[:,:,2]+6)
    crop[~keep]=0
    im.paste(Image.fromarray(crop,'RGBA'),(x0,y0))
    # Closing frames compress two energy arcs; contact uses the impact burst.
    n='hammer' if i>=24 else 'hardlight'
    stamp(im,image(n),(x0,y0,x1,y1),alpha)
    return im,1
def replace319(im,i):
    a=np.array(im);m=colors(a,[(51,73,122),(5,23,58),(42,6,18),(30,42,72),(51,73,123)])
    # Main jaw plates are dense 42 px components. Blue droplets and shadows
    # are much smaller. Join each upper/lower jaw with a modest vertical dilation.
    cc=[b for b in components(m,3) if b[4]>=160 and 22<=b[2]-b[0]<=65 and 12<=b[3]-b[1]<=70]
    # Include the distinctive exposed mouth when jaw plates merge into the splash.
    red=colors(a,[(42,6,18)],16)
    for b in components(red,2):
        if b[4]<18 or b[2]-b[0]<8:continue
        cx=(b[0]+b[2])/2;cy=(b[1]+b[3])/2
        if not any(x0-8<cx<x1+8 and y0-8<cy<y1+8 for x0,y0,x1,y1,_ in cc):
            cc.append((*clamp((int(cx)-24,int(cy)-18,int(cx)+24,int(cy)+18),im),b[4]))
    done=0
    for x0,y0,x1,y1,n in cc:
        # Keep y range from the original moving effect. The original wake,
        # bubbles, splash rings and cast clock are outside this jaw region.
        x0,y0,x1,y1=clamp((x0-3,y0-3,x1+3,y1+3),im)
        im.paste((0,0,0,0),(x0,y0,x1,y1))
        stamp(im,image('cryo'),(x0,y0,x1,y1),.9);done+=1
    return im,done
def pack(name,fn):
    path=SRC/(name+'-frames.json');old=json.loads(path.read_text());data=(SRC/(name+'-frames.bin')).read_bytes()
    result=bytearray();rows=[];count=0;previews=[]
    for i,(off,n) in enumerate(old['frames']):
        im=Image.open(io.BytesIO(data[off:off+n])).convert('RGBA')
        original_size=im.size;im,c=fn(im,i);count+=c;assert im.size==original_size
        stream=io.BytesIO();im.save(stream,format='PNG',optimize=True);b=stream.getvalue()
        rows.append([len(result),len(b)]);result.extend(b)
        if i in set(range(0,len(old['frames']),max(1,len(old['frames'])//12))) and len(previews)<12:previews.append((i,im.copy()))
    index={**old,'frames':rows,'binBytes':len(result),'binSha256':hashlib.sha256(result).hexdigest()}
    assert {k:v for k,v in index.items() if k not in ('frames','binBytes','binSha256')}=={k:v for k,v in old.items() if k not in ('frames','binBytes','binSha256')}
    (DST/(name+'-frames.bin')).write_bytes(result);(DST/(name+'-frames.json')).write_text(json.dumps(index,separators=(',',':'))+'\n')
    print(name,'frames',len(rows),'replaced sprite regions',count,'bytes',len(result))
    w=max(i.width for _,i in previews);h=max(i.height for _,i in previews)
    can=Image.new('RGB',((w+12)*4,(h+24)*3),'#253139');d=ImageDraw.Draw(can)
    for k,(idx,im) in enumerate(previews):
        x=k%4*(w+12);y=k//4*(h+24);d.text((x,y),str(idx),fill='white');can.paste(im,(x,y+18),im)
    evidence=ROOT.parent/'halo-attack-evidence';evidence.mkdir(exist_ok=True);can.save(evidence/(name+'-reskin.png'))
if __name__=='__main__':
    pack('signature-248-v46',replace248)
    pack('signature-319-v1',replace319)
