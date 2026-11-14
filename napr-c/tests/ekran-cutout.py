"""Exact source cutouts: chroma matte + edge despill, no generated artwork."""
import subprocess,struct,zlib,pathlib,sys
source=sys.argv[1]
w,h=1280,698
rgb=subprocess.check_output(['ffmpeg','-v','error','-i',source,'-f','rawvideo','-pix_fmt','rgb24','-'])
regions={'body':(310,48,595,362),'frown':(79,415,304,610),'tangled':(375,415,599,610),'stars':(678,415,903,610),'smile':(959,415,1222,610)}
def chunk(name,data):
 return struct.pack('!I',len(data))+name+data+struct.pack('!I',zlib.crc32(name+data)&0xffffffff)
for name,(x0,y0,x1,y1) in regions.items():
 rows=[]
 # Detect only the exterior matte, keeping the white eyes and the cactus intact.
 def pixel(x,y):return rgb[(y*w+x)*3:(y*w+x)*3+3]
 def cyan(c):return c[2]-c[0]>30 and c[1]-c[0]>24
 for y in range(y0,y1):
  row=bytearray([0])
  for x in range(x0,x1):
   r,g,b=rgb[(y*w+x)*3:(y*w+x)*3+3]
   # Cyan background is the only material with substantially more blue than red.
   a=max(0,min(1,(r-b+52)/43))
   if a<.12:a=0
   if a>0 and any(cyan(pixel(xx,yy)) for yy in range(max(y0,y-2),min(y1,y+3)) for xx in range(max(x0,x-2),min(x1,x+3))):
    candidates=[]
    for yy in range(max(y0,y-5),min(y1,y+6)):
     for xx in range(max(x0,x-5),min(x1,x+6)):
      c=pixel(xx,yy)
      if c[0]-c[2]>28:candidates.append(((xx-x)**2+(yy-y)**2,c))
    if candidates:
     fg=min(candidates,key=lambda item:item[0])[1]
     bg=(154,211,220)
     diff=[f-b for f,b in zip(fg,bg)]
     a=max(0,min(1,sum((v-b)*d for v,b,d in zip((r,g,b),bg,diff))/sum(d*d for d in diff)))
     if a<.18:a=0
   if a>0:
    # Remove the cyan matte from antialiased boundary pixels.
    c=[max(0,min(255,round((v-(1-a)*bg)/a))) for v,bg in zip((r,g,b),(154,211,220))]
    if a<1:c[2]=min(c[2],c[0])
   else:c=[0,0,0]
   row.extend(c+[round(a*255)])
  rows.append(row)
 # Defringe one source pixel, then smooth alpha with a small Gaussian kernel.
 # Propagate interior colour into the edge instead of retaining JPEG/cyan matte.
 cw,ch=x1-x0,y1-y0
 pixels=[list(row[1:]) for row in rows]
 alpha=[[pixels[y][x*4+3]/255 for x in range(cw)] for y in range(ch)]
 def at(a,x,y):return a[max(0,min(ch-1,y))][max(0,min(cw-1,x))]
 inner=[[min(at(alpha,x+dx,y+dy) for dx,dy in [(0,0),(1,0),(-1,0),(0,1),(0,-1)]) for x in range(cw)] for y in range(ch)]
 matte=inner if name=='body' else alpha
 rows=[]
 for y in range(ch):
  row=bytearray([0])
  for x in range(cw):
   a=sum(at(matte,x+dx,y+dy)*weight for dx,dy,weight in [(0,0,4),(-1,0,2),(1,0,2),(0,-1,2),(0,1,2),(-1,-1,1),(1,-1,1),(-1,1,1),(1,1,1)])/16
   colour=pixels[y][x*4:x*4+3]
   if a>0 and inner[y][x]<.99:
    candidates=[]
    for yy in range(max(0,y-4),min(ch,y+5)):
     for xx in range(max(0,x-4),min(cw,x+5)):
      if inner[yy][xx]>.98:candidates.append(((xx-x)**2+(yy-y)**2,pixels[yy][xx*4:xx*4+3]))
    if candidates:colour=min(candidates,key=lambda c:c[0])[1]
    else:colour=[colour[0],min(colour[1],colour[0]+25),min(colour[2],colour[0])]
   row.extend(colour+[round(a*255)])
  rows.append(row)
 data=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!2I5B',x1-x0,y1-y0,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(rows),9))+chunk(b'IEND',b'')
 pathlib.Path('public/michel/'+name+'.png').write_bytes(data)
 print(name,len(data))
