"""Download and paint a small local OSM vector-tile pyramid for all Hong Kong."""
import argparse
import concurrent.futures
import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.request import Request, urlopen
from mvt import tile

HERE=Path(__file__).resolve().parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--cache',type=Path,default=Path('/tmp/wildhk-ofm-hk'))
parser.add_argument('--output',type=Path,default=HERE.parent.parent/'街區探索'/'basemap')
parser.add_argument('--offline',action='store_true',help='Only use vector tiles already in the cache')
parser.add_argument('--min-zoom',type=int,default=8)
parser.add_argument('--max-zoom',type=int,default=12)
parser.add_argument('--tile-size',type=int,default=512)
args=parser.parse_args()

geojson=json.loads((HERE.parent.parent/'共用'/'hong-kong.geojson').read_text(encoding='utf-8'))
coordinates=[]
def collect(value):
    if isinstance(value,list) and len(value)>=2 and all(isinstance(n,(int,float)) for n in value[:2]):coordinates.append(value)
    elif isinstance(value,list):
        for child in value:collect(child)
    elif isinstance(value,dict):
        for child in value.values():collect(child)
collect(geojson)
if not coordinates:parser.error('香港 GeoJSON 沒有可用的座標範圍')
minlon=min(p[0] for p in coordinates);maxlon=max(p[0] for p in coordinates)
minlat=min(p[1] for p in coordinates);maxlat=max(p[1] for p in coordinates)
midlat=(minlat+maxlat)/2
padlat=5000/111000;padlon=5000/(111000*math.cos(math.radians(midlat)))
minlon-=padlon;maxlon+=padlon;minlat-=padlat;maxlat+=padlat

tiles=[]
for zoom in range(args.min_zoom,args.max_zoom+1):
    x0,y1=tile(minlat,minlon,zoom);x1,y0=tile(maxlat,maxlon,zoom)
    for x in range(math.floor(x0),math.floor(x1)+1):
        for y in range(math.floor(y0),math.floor(y1)+1):tiles.append((zoom,x,y))
if len(tiles)>160:parser.error(f'範圍會下載 {len(tiles)} 塊圖磚，請降低 zoom 上限或提高起始 zoom。')
args.cache.mkdir(parents=True,exist_ok=True);args.output.mkdir(parents=True,exist_ok=True)

def read_url(url):
    request=Request(url,headers={'User-Agent':'WildHongKong-IllustratedAtlas/1.0 (local map asset build)'})
    with urlopen(request,timeout=45) as response:return response.read()

missing=[]
for zoom,x,y in tiles:
    cached=args.cache/f'{zoom}-{x}-{y}.pbf'
    rendered=args.output/str(zoom)/str(x)/f'{y}.webp'
    if rendered.exists() or cached.exists():continue
    if args.offline:parser.error('離線快取缺少 '+cached.name)
    missing.append((zoom,x,y,cached))

template=None
if missing:
    try:template=json.loads(read_url('https://tiles.openfreemap.org/planet'))['tiles'][0]
    except Exception as error:parser.error('無法取得 OpenFreeMap 圖磚位址：'+str(error))
    def fetch(item):
        zoom,x,y,path=item
        data=read_url(template.format(z=zoom,x=x,y=y))
        if not data or data[:1]==b'<':raise RuntimeError(f'無效圖磚 {zoom}/{x}/{y}')
        path.write_bytes(data)
        return zoom,x,y
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        for index,_ in enumerate(pool.map(fetch,missing),1):
            if index%20==0 or index==len(missing):print(f'已下載 {index}/{len(missing)} 塊向量圖磚',flush=True)

script=HERE/'paint_map_tile.py';rasterizer=HERE/'rasterize_map_tiles.mjs';render_count=0
with tempfile.TemporaryDirectory(prefix='wildhk-svg-') as temporary:
    temp_root=Path(temporary);manifest_rows=[]
    for zoom,x,y in tiles:
        cached=args.cache/f'{zoom}-{x}-{y}.pbf'
        rendered=args.output/str(zoom)/str(x)/f'{y}.webp'
        if rendered.exists():continue
        if not cached.exists():parser.error('缺少圖磚快取 '+cached.name)
        vector=temp_root/str(zoom)/str(x)/f'{y}.svg'
        subprocess.run([sys.executable,'-B',str(script),str(cached),str(vector),str(args.tile_size)],check=True)
        manifest_rows.append({'input':str(vector),'output':str(rendered)})
        render_count+=1
        if render_count%20==0 or render_count==len(tiles):print(f'已繪製 {render_count} 塊全港手繪向量底圖',flush=True)
    if manifest_rows:
        manifest_path=temp_root/'tiles.json';manifest_path.write_text(json.dumps(manifest_rows),encoding='utf-8')
        subprocess.run(['node',str(rasterizer),str(manifest_path)],cwd=HERE.parent.parent,check=True)

manifest={'source':'OpenStreetMap vector data via OpenFreeMap','license':'© OpenStreetMap contributors · ODbL','bounds':[minlat,minlon,maxlat,maxlon],'minZoom':args.min_zoom,'maxZoom':args.max_zoom,'tileSize':args.tile_size,'tileCount':len(tiles),'format':'WebP'}
(args.output/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(f'完成全港底圖：{len(tiles)} 塊，z{args.min_zoom}–z{args.max_zoom}，輸出至 {args.output}')
