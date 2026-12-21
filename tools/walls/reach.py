import json
from collections import deque
SC=json.load(open('/tmp/scenes.json'))
for sc in SC:
    if not sc['indoor']: continue
    W,H=sc['w'],sc['h']; bl=set((c['x'],c['y']) for c in sc['blocked'])
    ent=[p['at'] for p in sc['portals'] if not p['local']][0]
    s=(ent['x'],ent['y']); seen={s}; q=deque([s])
    while q:
        x,y=q.popleft()
        for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
            n=(x+dx,y+dy)
            if 0<=n[0]<W and 0<=n[1]<H and n not in seen and n not in bl: seen.add(n); q.append(n)
    free=set((x,y) for x in range(W) for y in range(H) if (x,y) not in bl)
    lost=free-seen; comps=[]
    while lost:
        c=lost.pop(); comp=[c]; q=deque([c])
        while q:
            x,y=q.popleft()
            for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                n=(x+dx,y+dy)
                if n in lost: lost.discard(n); comp.append(n); q.append(n)
        if len(comp)>=6: comps.append((len(comp),min(comp)))
    doors=[p for p in sc['portals'] if p['local']]
    bad=[d['at'] for d in doors if (d['at']['x'],d['at']['y']) not in seen]
    print(sc['id'], 'free',len(free),'reach',len(seen), 'isolated',comps, 'doors fora',len(bad))
