"""Paint one OpenStreetMap vector tile as a small paper-textured SVG."""
from pathlib import Path
import math
import sys
from mvt import ways

source=Path(sys.argv[1]);target=Path(sys.argv[2]);size=int(sys.argv[3]) if len(sys.argv)>3 else 512
zoom=int(source.stem.split('-')[0])
layers={'landuse','landcover','water','transportation','waterway','park','building'}
groups={}
geometry_tolerance={8:.005,9:.0035,10:.002,11:.001,12:.00065}.get(zoom,.00065)
for layer,tags,lines in ways(source,layers):
    tag=tags.get('class','')
    if layer=='transportation':
        if tags.get('brunnel')=='tunnel' or tag not in {'trunk','motorway','primary','secondary','tertiary','minor','rail'}:continue
        if zoom<=9 and tag in {'tertiary','minor'}:continue
        if zoom==10 and tag=='minor':continue
        if tag=='rail':key='rail'
        elif tag in {'trunk','motorway','primary'}:key='main'
        elif tag=='secondary':key='secondary'
        else:key='street'
    elif layer=='waterway':
        if tag not in {'river','canal','stream'}:continue
        key='stream'
    elif layer=='landuse':
        if tag in {'pitch','cemetery','stadium','recreation_ground'}:key='grass'
        elif tag in {'school','residential','industrial','commercial','retail','university','hospital'}:key='block'
        else:continue
    elif layer=='landcover':key='wood' if tag in {'wood','forest'} else 'grass'
    elif layer=='water' and tag=='swimming_pool':continue
    else:key=layer
    groups.setdefault(key,[]).extend(lines)

def simplify(points,tolerance=geometry_tolerance):
    if len(points)<4:return points
    closed=points[0]==points[-1]
    source=points[:-1] if closed else points
    if len(source)<3:return points
    tol2=tolerance*tolerance;keep={0,len(source)-1};stack=[(0,len(source)-1)]
    while stack:
        first,last=stack.pop();ax,ay=source[first];bx,by=source[last];dx=bx-ax;dy=by-ay;den=dx*dx+dy*dy
        best=tolerance;best_index=None
        for index in range(first+1,last):
            px,py=source[index]
            if den:
                t=max(0,min(1,((px-ax)*dx+(py-ay)*dy)/den));dist=math.hypot(px-(ax+t*dx),py-(ay+t*dy))
            else:dist=math.hypot(px-ax,py-ay)
            if dist>best:best=dist;best_index=index
        if best_index is not None:
            keep.add(best_index);stack.extend(((first,best_index),(best_index,last)))
    result=[source[index] for index in sorted(keep)]
    if closed:result.append(result[0])
    return result

def area_px(points):
    if len(points)<4 or points[0]!=points[-1]:return 0
    coords=[(x*size,y*size) for x,y in points]
    return abs(sum(coords[i][0]*coords[i+1][1]-coords[i+1][0]*coords[i][1] for i in range(len(coords)-1)))/2

def path_data(points):
    if not points:return ''
    commands=[f'M {points[0][0]*size:.0f} {points[0][1]*size:.0f}']
    commands.extend(f'L {x*size:.0f} {y*size:.0f}' for x,y in points[1:])
    if len(points)>2 and points[0]==points[-1]:commands.append('Z')
    return ' '.join(commands)

def shapes(key,fill,stroke='none',width=0):
    out=[]
    min_area={8:90,9:35,10:10,11:3,12:1.1}.get(zoom,1.1)
    for raw in groups.get(key,[]):
        points=simplify(raw)
        if key in {'building','park','wood','grass','block','water'} and area_px(points)<min_area:continue
        d=path_data(points)
        if d:out.append(d)
    if not out:return ''
    return f'<path d="{" ".join(out)}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round" fill-rule="nonzero"/>'

parts=[f'''<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}">
<defs>
  <filter id="paperwash" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".78" numOctaves="2" seed="13"/>
    <feColorMatrix type="saturate" values="0"/>
  </filter>
</defs>
<rect width="100%" height="100%" fill="#f8ebc9"/>
''']
for key,color in [('park','#d1e6aa'),('wood','#b0d393'),('grass','#c4dc96'),('block','#f4dfbb')]:parts.append(shapes(key,color))
parts.append(shapes('building','#e3c9a9','#b89c7d',.8))
parts.append(shapes('water','#97d6e2','#609aa6',1.4))
parts.append(shapes('stream','none','#83b9bd',max(1,size/220)))
for key,outline,inside,w1,w2 in [
    ('street','#ceaf86','#fff9df',max(2,size/100),max(1,size/220)),
    ('secondary','#c7a57d','#fff7df',max(3,size/82),max(1.5,size/180)),
    ('main','#b4936d','#ffefa1',max(4,size/68),max(2,size/135))]:
    parts.append(shapes(key,'none',outline,w1));parts.append(shapes(key,'none',inside,w2))
parts.append(shapes('rail','none','#7c7163',max(2,size/150)));parts.append(shapes('rail','none','#fff9eb',max(1,size/360)))
parts.append('<rect width="100%" height="100%" filter="url(#paperwash)" opacity=".045" style="mix-blend-mode:multiply"/>')
parts.append('</svg>')
target.parent.mkdir(parents=True,exist_ok=True)
target.write_text(''.join(parts),encoding='utf-8')
