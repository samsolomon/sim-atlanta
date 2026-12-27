"""Caption matched Chrome captures. No retouching or per-side exposure changes."""
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont

source, dest = map(Path,sys.argv[1:])
dest.mkdir(parents=True,exist_ok=True)
font = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
title, label = [ImageFont.truetype(font,size) for size in (23,18)]


def sheet(file, heading, tier, shots):
    w,h = 800,422
    result = Image.new('RGB',(2*w+4,60+len(shots)*(h+44)),'#15232e')
    draw = ImageDraw.Draw(result)
    draw.text((20,17),'GA 400   /   '+heading,fill='#ffffff',font=title)
    draw.text((2*w-16,17),tier.upper()+'    /    NORTHBOUND',fill='#aac6cf',font=title,anchor='ra')
    for j,(level,view,d,light,caption) in enumerate(shots):
        top = 60+j*(h+44)
        for i,side in enumerate(('before','after')):
            x = (w+4)*i
            name = f'{tier}-{side}-{level}-{view}-{d}-{light}.png'
            im = Image.open(source/name)
            assert im.size==(960,600)
            result.paste(im.crop((80,89,880,511)),(x,top))
            draw.text((x+20,top+h+11),side.upper(),font=label,fill=('#e4c392','#87e4c3')[i])
            draw.text((x+118,top+h+11),f'{caption}    /    {d:,} m',font=label,fill='#ffffff')
    result.save(dest/(file+'.webp'),quality=84,method=6)


for tier in ('high','low'):
    for light in ('day','night'):
        for d in (150,40,1287):
            shots = [('detail',view,d,light,'Looking '+view) for view in ('north','south')]
            sheet(f'{tier}-{light}-{d}',('Daylight' if light=='day' else 'Full night')+'    /    Ground tie',tier,shots)
    sheet(tier+'-swap','Detail to distant cover    /    Daylight',tier,
          [(level,'swap',650,'day',name) for level,name in
           [('detail','Packed approach'),('local','512 px ground paint'),('overview','192 px ground paint'),('fallback','Vertex colours')]])
sheet('vertex','Step 3 sampling    /    Daylight','high',
      [('vertex','swap',650,'day','Vertex detail'),
       ('cover','swap',650,'day','Coarse sampling to split parent')])
sheet('span','Under the raised lanes    /    Daylight','high',
      [('detail','span',105,'day','Looking west across the piers')])
print(sum(p.stat().st_size for p in dest.glob('*.webp')),'bytes')
