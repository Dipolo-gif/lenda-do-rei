import json, cv2, sys, numpy as np
SC={s['id']:s for s in json.load(open('/tmp/scenes.json'))}
sid=sys.argv[1]; region=sys.argv[2] if len(sys.argv)>2 else None
sc=SC[sid]; u=sc['art']['url'].split('/')[-1].split('?')[0]
img=cv2.imread('/home/claude/vtt-rpg/public/cedro/'+u)
H,W=sc['h'],sc['w']; ph,pw=img.shape[:2]; cw,ch=pw/W,ph/H
x0,y0,x1,y1=(0,0,W,H) if not region else map(int,region.split(','))
sub=img[int(y0*ch):int(y1*ch),int(x0*cw):int(x1*cw)].copy()
s=1300/sub.shape[1]
sub=cv2.resize(sub,(1300,int(sub.shape[0]*s)))
step=int(sys.argv[3]) if len(sys.argv)>3 else 5
for gx in range(x0,x1+1):
    if gx%step: continue
    X=int((gx-x0)*cw*s); cv2.line(sub,(X,0),(X,sub.shape[0]),(0,255,255) if gx%10==0 else (0,160,160),1)
    cv2.putText(sub,str(gx),(X+2,12),cv2.FONT_HERSHEY_SIMPLEX,.38,(255,255,255),1)
for gy in range(y0,y1+1):
    if gy%step: continue
    Y=int((gy-y0)*ch*s); cv2.line(sub,(0,Y),(sub.shape[1],Y),(0,255,255) if gy%10==0 else (0,160,160),1)
    cv2.putText(sub,str(gy),(2,Y-2),cv2.FONT_HERSHEY_SIMPLEX,.38,(255,255,255),1)
cv2.imwrite(f'/tmp/walls/grid-{sid}.jpg',sub,[cv2.IMWRITE_JPEG_QUALITY,80])
