import json, cv2, sys, numpy as np
SC={s['id']:s for s in json.load(open('/tmp/scenes.json'))}
sid=sys.argv[1]; out=sys.argv[2]
sc=SC[sid]; u=sc['art']['url'].split('/cedro/')[-1].split('?')[0]
img=cv2.imread('/home/claude/vtt-rpg/public/cedro/'+u); ih,iw=img.shape[:2]
cx,cy,cw,ch=sc['art']['crop']; img=img[round(cy*ih):round((cy+ch)*ih), round(cx*iw):round((cx+cw)*iw)]
H,W=sc['h'],sc['w']; S=(1400 if len(sys.argv)>4 else 1000)/max(img.shape[:2])
img=cv2.resize(img,(int(img.shape[1]*S),int(img.shape[0]*S)),interpolation=cv2.INTER_CUBIC)
ph,pw=img.shape[:2]; cwp,chp=pw/W,ph/H
bl=set((c['x'],c['y']) for c in sc['blocked']); op=set((c['x'],c['y']) for c in sc['opaque'])
vis=img.copy()
show = len(sys.argv)>3
if show:
  for (x,y) in bl:
    ya,yb,xa,xb=int(y*chp),int((y+1)*chp),int(x*cwp),int((x+1)*cwp)
    col=np.array([0,0,255]) if (x,y) in op else np.array([255,80,0])
    vis[ya:yb,xa:xb]=(vis[ya:yb,xa:xb]*.6+col*.4).astype(np.uint8)
  for w in sc.get('windows',[]):
    cv2.rectangle(vis,(int(w['x']*cwp),int(w['y']*chp)),(int((w['x']+1)*cwp),int((w['y']+1)*chp)),(255,255,0),-1)
  for st in sc.get('seats',[]):
    b=st['box']; cv2.rectangle(vis,(int(b[0]*cwp),int(b[1]*chp)),(int((b[2]+1)*cwp),int((b[3]+1)*chp)),(0,200,0),2)
  for p in sc['portals']:
    x,y=p['at']['x'],p['at']['y']; cv2.circle(vis,(int((x+.5)*cwp),int((y+.5)*chp)),5,(0,255,0) if not p['local'] else (0,255,255),-1)
step = 10 if W>60 else 1
for gx in range(0,W+1,step):
    X=int(gx*cwp); cv2.line(vis,(X,0),(X,ph),(0,220,220) if gx%4==0 or step>1 else (70,110,110),1)
    if gx%2==0: cv2.putText(vis,str(gx),(X+1,10),cv2.FONT_HERSHEY_SIMPLEX,.32,(255,255,255),1)
for gy in range(0,H+1,step):
    Y=int(gy*chp); cv2.line(vis,(0,Y),(pw,Y),(0,220,220) if gy%4==0 or step>1 else (70,110,110),1)
    if gy%2==0: cv2.putText(vis,str(gy),(1,Y-1),cv2.FONT_HERSHEY_SIMPLEX,.32,(255,255,255),1)
cv2.imwrite(out,vis,[cv2.IMWRITE_JPEG_QUALITY,85])
