"""Read the OSM vector layers needed to paint a neighbourhood map."""
from collections import Counter
from pathlib import Path
import gzip, math, sys
def num(data,i):
    n, shift = 0,0
    while i<len(data):
        byte=data[i]
        n|=(byte&127)<<shift
        i+=1
        if byte<128:return n,i
        shift+=7
    raise ValueError('partial varint')
def fields(data):
    i=0
    while i<len(data):
        key,i=num(data,i)
        w=key&7
        if w==0:v,i=num(data,i)
        else:
            if w==2:n,i=num(data,i)
            elif w==1:n=8
            elif w==5:n=4
            else:raise ValueError('invalid vector tile')
            v=data[i:i+n]
            i+=n
        yield key>>3,v
def packed(data):
    i=0
    while i<len(data):
        v,i=num(data,i)
        yield v
def geom(data,extent):
    it=packed(data)
    xy=[0,0]
    line=[]
    for code in it:
        op=code&7
        if op==7:
            if line:line.append(line[0])
            continue
        if op not in (1,2):raise ValueError(op)
        for _ in range(code>>3):
            if op==1 and line:
                yield line
                line=[]
            for j in [0,1]:
                a=next(it)
                xy[j]+=(a>>1)^-(a&1)
            line.append((xy[0]/extent,xy[1]/extent))
    if line:yield line
def ways(file,layers=None):
    data=file.read_bytes()
    if data[:2]==b'\x1f\x8b':data=gzip.decompress(data)
    for tag,layer in fields(data):
        if tag!=3:continue
        props=list(fields(layer))
        name=next(v.decode() for k,v in props if k==1)
        if layers and name not in layers:continue
        size=next((v for k,v in props if k==5),4096)
        keys=[v.decode() for k,v in props if k==3]
        values=[]
        for k,v in props:
            if k==4:
                t,s=next(fields(v))
                values.append(s.decode() if t==1 else s)
        for k,v in props:
            if k!=2:continue
            feat=dict(fields(v))
            it=packed(feat.get(2,b''))
            attrs={keys[a]:values[b] for a,b in zip(it,it)}
            yield name,attrs,geom(feat[4],size)
def tile(lat,lon,z=13):
    return (lon+180)/360*2**z,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*2**z
def bounds(x,y,z=13):
    return [math.degrees(math.atan(math.sinh(math.pi*(1-2*y/2**z)))),x/2**z*360-180]
