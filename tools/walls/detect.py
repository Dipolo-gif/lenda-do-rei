import json, sys, numpy as np, cv2
SC=json.load(open('/tmp/scenes.json'))
ROOT='/home/claude/vtt-rpg/public/cedro/'
def mask_for(img):
    hsv=cv2.cvtColor(img,cv2.COLOR_BGR2HSV)  # H 0-180
    H,S,V=hsv[...,0].astype(int),hsv[...,1]/255,hsv[...,2]/255
    wallc=(((H<=7)|(H>=170))&(S>.15)&(S<.55)&(V>.12)&(V<.6))
    dark=(V<.13)
    m=(wallc|dark).astype(np.uint8)
    m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    return m
def lines(m,L,T):
    # mantém só traços longos (horizontais/verticais) e grossos
    h=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_RECT,(L,T)))
    v=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_RECT,(T,L)))
    return h|v
def cells(sc, L=None, T=None, thr=.14):
    url=sc['art']['url'].split('/')[-1].split('?')[0]
    img=cv2.imread(ROOT+url)  # webp
    ih,iw=img.shape[:2]
    cx,cy,cw,ch=sc['art']['crop']
    x0,y0,x1,y1=round(cx*iw),round(cy*ih),round((cx+cw)*iw),round((cy+ch)*ih)
    sub=img[y0:y1,x0:x1]
    W,Hh=sc['w'],sc['h']; cpx=(x1-x0)/W
    L=L or max(9,int(cpx*2.2)); T=T or max(2,int(cpx*.12))
    m=lines(mask_for(sub),L,T)
    out=[]
    for gy in range(Hh):
        for gx in range(W):
            a=m[int(gy*(y1-y0)/Hh):int((gy+1)*(y1-y0)/Hh), int(gx*(x1-x0)/W):int((gx+1)*(x1-x0)/W)]
            if a.size and a.mean()>=thr: out.append((gx,gy))
    return sub,m,out,cpx
if __name__=='__main__':
    ids=sys.argv[1:]
    for sc in SC:
        if sc['id'] not in ids: continue
        sub,m,out,cpx=cells(sc)
        vis=sub.copy()
        W,Hh=sc['w'],sc['h']; ph,pw=sub.shape[:2]
        for gx,gy in out:
            xa,ya=int(gx*pw/W),int(gy*ph/Hh); xb,yb=int((gx+1)*pw/W),int((gy+1)*ph/Hh)
            ov=vis[ya:yb,xa:xb]; ov[:]=(ov*.45+np.array([0,0,255])*.55).astype(np.uint8)
        blocked=set(map(tuple,[(c['x'],c['y']) for c in sc['blocked']]))
        print(sc['id'], 'cpx',round(cpx,1),'walls',len(out),'new',len([c for c in out if c not in blocked]))
        s=900/max(pw,ph)
        cv2.imwrite(f'/tmp/walls/{sc["id"]}.jpg',cv2.resize(vis,(int(pw*s),int(ph*s))))
