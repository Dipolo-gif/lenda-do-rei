import json, numpy as np, cv2, sys
sys.path.insert(0,'/tmp/walls')
from detect import cells, SC
from collections import deque
byart={}
for sc in SC:
    u=sc['art']['url'].split('/')[-1].split('?')[0]
    if u.startswith('house-') and u not in byart: byart[u]=sc
out={}
for u,sc in sorted(byart.items()):
    sub,m,cs,cpx=cells(sc)
    W,H=sc['w'],sc['h']
    g=np.zeros((H,W),np.uint8)
    for x,y in cs: g[y,x]=1
    # tira manchas (móveis vermelhos): componentes pequenos ou "cheios" demais
    n,lab,stats,_=cv2.connectedComponentsWithStats(g,connectivity=4)
    for i in range(1,n):
        x,y,w,h,a=stats[i]
        if a<5 or (min(w,h)>=3 and a/(w*h)>.55 and max(w,h)<10): g[lab==i]=0
    keep=[(int(x),int(y)) for y,x in zip(*np.nonzero(g))]
    out[u.replace('.webp','')]=keep
    base=set((c['x'],c['y']) for c in sc['blocked'])
    base0=set(base)
    start=[p['at'] for p in sc['portals'] if not p['local']][0]
    s0=(start['x'],start['y'])
    import heapq
    def reach(walls):
        blocked=base|walls; seen={s0}; q=deque([s0])
        while q:
            x,y=q.popleft()
            for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                nb=(x+dx,y+dy)
                if 0<=nb[0]<W and 0<=nb[1]<H and nb not in seen and nb not in blocked: seen.add(nb); q.append(nb)
        free=[(x,y) for y in range(H) for x in range(W) if (x,y) not in blocked]
        return blocked,seen,free,[c for c in free if c not in seen]
    walls=set(keep); opened=set()
    for it in range(12):
        blocked,seen,free,lost=reach(walls)
        # componentes isolados (só os grandes: cômodos; bolsões entre móveis ficam)
        L=set(lost); comps=[]
        while L:
            c=L.pop(); comp={c}; q=deque([c])
            while q:
                x,y=q.popleft()
                for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                    nb=(x+dx,y+dy)
                    if nb in L: L.discard(nb); comp.add(nb); q.append(nb)
            comps.append(comp)
        comps=[c for c in comps if len(c)>=12]
        if not comps: break
        lost=max(comps,key=len)
        # cômodo isolado: abre a passagem mais fina (normalmente onde a arte tem a porta)
        dist={c:0 for c in lost}; prev={}; pq=[(0,c) for c in lost]; heapq.heapify(pq); end=None
        while pq:
            d,c=heapq.heappop(pq)
            if d>dist.get(c,1e9): continue
            if c in seen: end=c; break
            for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                nb=(c[0]+dx,c[1]+dy)
                if not(0<=nb[0]<W and 0<=nb[1]<H): continue
                w=0 if nb not in blocked else (5 if nb in walls else 1)
                if d+w<dist.get(nb,1e9): dist[nb]=d+w; prev[nb]=c; heapq.heappush(pq,(d+w,nb))
        if not end: break
        c=end; carved=[]
        while c in prev: 
            if c in walls: walls.discard(c); carved.append(c)
            elif c in base: base.discard(c); opened.add(c); carved.append(c)
            c=prev[c]
        # porta com 2 casas de largura (alarga para o lado da parede)
        if carved:
            xs={c[0] for c in carved}; ys={c[1] for c in carved}
            horiz=len(ys)>=len(xs)  # atravessa na vertical -> parede horizontal -> alarga em x
            for x,y in list(carved):
                nb=(x+1,y) if len(xs)==1 else (x,y+1)
                if nb in walls: walls.discard(nb); carved.append(nb)
        print('  abriu',carved)
    keep=sorted(walls)
    out[u.replace('.webp','')]={'walls':keep,'open':sorted(opened)}
    blocked,seen,free,lost=reach(walls)
    print(u,'walls',len(keep),'free',len(free),'unreachable',len(lost))
    vis=np.zeros((H,W,3),np.uint8)
    for x,y in free: vis[y,x]=(0,160,0) if (x,y) in seen else (0,0,255)
    for x,y in keep: vis[y,x]=(200,200,200)
    cv2.imwrite(f'/tmp/walls/conn-{u}.png',cv2.resize(vis,(W*10,H*10),interpolation=cv2.INTER_NEAREST))
json.dump(out,open('/tmp/walls/house-walls.json','w'))
