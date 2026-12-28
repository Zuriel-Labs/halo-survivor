"""Bake approved original V-0025 raster animation sheets, no external assets."""
import json,pathlib,subprocess,tempfile
from PIL import Image
root=pathlib.Path(__file__).resolve().parents[1]
out=root/'assets/halo/flamethrower'
out.mkdir(parents=True,exist_ok=True)
durations=[1,1.09,1.18,1.27,1.36,1.4]
with tempfile.TemporaryDirectory() as temp:
    for index,duration in enumerate(durations):
        raw=pathlib.Path(temp)/'frames.rgba'
        info=json.loads(subprocess.check_output(['node',str(root/'tools/bake-flame-sweep.cjs'),str(duration),str(raw)]))
        w,h,n=info['width'],info['height'],info['count']
        data=raw.read_bytes();assert len(data)==w*h*4*n
        cols=8;rows=(n+cols-1)//cols
        sheet=Image.new('RGBA',(w*cols,h*rows))
        for i in range(n):
            im=Image.frombytes('RGBA',(w,h),data[i*w*h*4:(i+1)*w*h*4])
            sheet.paste(im,((i%cols)*w,(i//cols)*h))
        file=out/f'white-hot-{index}.png';sheet.save(file,optimize=True)
        assert Image.open(file).tobytes()==sheet.tobytes()
        print(index,duration,n,sheet.size,file.stat().st_size)
