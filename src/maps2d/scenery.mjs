/** One logical unit per board cell. Static terrain is painted once per scene. */
export const TILE = 48
const T = TILE
const key = p => p.x + ',' + p.y
const seed = (x,y) => {
  let n = Math.imul(x+37, 73856093) ^ Math.imul(y+87, 19349663)
  return () => ((n = Math.imul(n,1664525)+1013904223 | 0) >>> 0) / 4294967296
}
function box(c,x,y,w,h,color) {
  c.fillStyle=color
  c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
}
export function ellipse(c,x,y,w,h,color) {
  c.fillStyle=color
  c.beginPath()
  c.ellipse(x,y,w,h,0,0,Math.PI*2)
  c.fill()
}
export function sprite(c,img,i,x,bottom,w,h=w) {
  c.drawImage(img,(i%4)*128,(i>>2)*128,128,128,Math.round(x-w/2),Math.round(bottom-h),Math.round(w),Math.round(h))
}
function timber(c,x,y,w,h,random,colors) {
  box(c,x,y,w,h,'#673e36')
  box(c,x+1,y+1,w-1,h-1,colors[Math.floor(random()*colors.length)])
  box(c,x+1,y+1,w-1,1,'#ffe9a337')
  box(c,x+1,y+h-1,w-1,1,'#44202e42')
  for(let i=0;i<Math.floor(w/6);i++)
    box(c,x+2+random()*(w-9),y+2+random()*(h-5),2+random()*5,1,i%2?'#41162b20':'#ffd69930')
}
function rug(c,x,y,w,h,color) {
  const gold='#e0b67a'
  for(const [n,tone] of [[0,'#46283a'],[1,gold],[3,color],[6,gold],[7,color]]) box(c,x+n,y+n,w-2*n,h-2*n,tone)
  for(let i=4;i<w-3;i+=5){
    box(c,x+i,y-2,2,2,gold); box(c,x+i,y+h,2,2,gold)
  }
  const cols=Math.max(1,Math.round(w/28)), rows=Math.max(1,Math.round(h/28))
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const a=x+(i+.5)*w/cols, b=y+(j+.5)*h/rows
    for(let k=-4;k<=4;k++){
      const q=8-Math.abs(k)*2
      box(c,a-1+k*2,b-q,2,2,gold); box(c,a-1+k*2,b+q,2,2,gold)
    }
    box(c,a-1,b-2,2,6,gold);box(c,a-3,b,6,2,gold)
  }
}
function tile(c,x,y,type,rand) {
  if(type==='wood'){
    const woods=['#b87251','#c47f5b','#b47556','#bd7a55','#c78461']
    for(let i=0;i<4;i++){
      const u=i%2?16:32
      timber(c,x,y+i*12,u,12,rand,woods);timber(c,x+u,y+i*12,T-u,12,rand,woods)
      box(c,x,y+i*12,1,12,'#c2825c')
    }
  }else if(type==='stone' || type==='path'){
    const stone=type==='stone'
    box(c,x,y,T,T,stone?'#665563':'#aa7852')
    for(let i=0;i<3;i++)for(let j=0;j<2;j++){
      const a=x+j*24,b=y+i*16
      box(c,a+1,b+1,23,15,stone?['#a69994','#95898b','#9b8e8a'][Math.floor(rand()*3)]:['#d3ab78','#dcb67e','#d9b07d'][Math.floor(rand()*3)])
      box(c,a+2,b+1,21,1,'#ffe7ba88')
      box(c,a+1,b+2,1,12,'#fff6d131')
      box(c,a+2,b+15,21,1,'#70443c44')
      box(c,a+3+rand()*12,b+3+rand()*9,2+rand()*4,2,'#5b3f3e22')
    }
  }else if(type==='water'){
    box(c,x,y,T,T,'#388894')
    for(let i=0;i<16;i++) box(c,x+rand()*42,y+rand()*47,rand()*6+1,2,i%3?'#22668755':'#83ddd172')
  }else{
    box(c,x,y,T,T,'#83a554')
    for(let i=0;i<60;i++){
      const a=x+rand()*45,b=y+rand()*45
      box(c,a,b,2+rand()*3,2,['#547d4a77','#a7bf5999','#699145','#bdd46a88'][i%4])
      if(i%9===0) box(c,a+2,b-2,2,3,'#c2d875')
      if(i===2 && rand()<.28){
        box(c,a,b-1,5,2,'#fff5cf');box(c,a+2,b-3,2,5,'#fff5cf');box(c,a+2,b-1,2,2,'#ed9f3c')
      }
    }
  }
}
function room(c,img,s) {
  const w=s.width*T,h=s.depth*T
  const isStone=s.ground.model==='floor_stone'
  const frame=(x,y,a,b)=>{
    box(c,x,y,a,b,'#2b1a27');box(c,x+2,y+2,a-4,b-4,'#85503c')
    box(c,x+3,y+3,a-6,2,'#d29257');box(c,x+3,y+b-5,a-6,2,'#563336')
  }
  for(const p of s.pieces.filter(p=>p.kind==='wall'&&p.side==='n')){
    const x=p.at.x*T
    tile(c,x,-T,isStone?'stone':'wood',seed(x,19))
    box(c,x,-T,T,T,'#39152655')
    frame(x-3,-T,7,T)
    if(p.variant==='shelves')sprite(c,img,7,x+24,2,48)
    if(p.variant==='plain' && (x===0 || x===w-T))sprite(c,img,26,x+24,3,34)
    if(p.variant==='window'||p.variant==='arched'){
      frame(x+8,-45,32,41)
      box(c,x+12,-41,24,31,'#77a9cc')
      box(c,x+12,-38,24,13,'#b4dddc')
      box(c,x+12,-25,24,15,'#f5dda7')
      box(c,x+23,-42,3,33,'#694134');box(c,x+11,-29,26,3,'#694134')
      frame(x+5,-10,38,8)
    }
  }
  frame(-9,-T-6,w+18,9)
  frame(-9,-T,10,h+T+10);frame(w-1,-T,10,h+T+10)
  for(let i=0;i<s.width;i++)if(!s.portals.some(p=>p.at.y===s.depth-1&&p.at.x===i))frame(i*T,h,T,10)
  const shade=c.createLinearGradient(0,0,0,30)
  shade.addColorStop(0,'#2e13257a');shade.addColorStop(1,'#3d152400')
  box(c,0,0,w,30,shade)
  if(!isStone && !s.pieces.some(p=>p.kind==='rug')){
    const tavern=s.pieces.some(p=>p.kind==='counter')
    if(tavern)rug(c,T+4,T*3+14,T*3-8,2*T+24,'#274c70')
    else if(s.pieces.some(p=>p.model==='bed'))rug(c,2*T,1.45*T,3*T,T*2,'#335577')
  }
  for(const p of s.pieces.filter(p=>p.kind==='rug'))rug(c,p.at.x*T+2,p.at.y*T+1,(p.w||1)*T-4,(p.d||1)*T-2,p.color||'#87384a')
  for(const p of s.portals)rug(c,p.at.x*T+3,p.at.y*T+10,42,46,'#9c3541')
}
const catalog=[
  [/^home_a|lumbermill/,0],[/^home_b/,19],[/^tavern|barracks/,1],[/^blacksmith/,2],[/^castle/,3],
  [/^tree_a|^trees/,4],[/^tree_b/,31],[/^market|tent/,5],[/^well/,6],[/^barrel|keg|bucket/,8],
  [/^chest/,9],[/^table/,10],[/^bed/,11],[/church/,16],[/^tower/,17],[/windmill|watermill/,18],
  [/crate|box_|sack|grain/,20],[/chair|stool/,21],[/throne/,22],[/forge/,23],[/anvil/,24],
  [/weaponrack|archery/,25],[/lamp|torch/,27],[/column|pillar/,28],[/rock|mountain|hills|stone_pile/,29],[/wheelbarrow/,30]
]
function furnishing(c,img,p) {
  const m=p.model||p.kind,x=p.at.x*T,y=p.at.y*T,w=(p.w||1)*T,h=(p.d||1)*T
  const mid=x+w/2,bottom=y+h,rand=seed(x,y)
  if(m==='city_wall'||m==='city_gate'){
    for(let a=0;a<w;a+=T)for(let b=0;b<h;b+=T){
      if(m==='city_gate'&&a===T)continue
      tile(c,x+a,y+b,'stone',rand)
      for(let k=0;k<3;k++)box(c,x+a+k*16,y+b,12,7,'#c2ad99')
      box(c,x+a,y+b+T-5,T,5,'#574655')
    }
  }else if(/counter|bench|lumber|bridge|stage|scaffold|pallet/.test(m)){
    const bridge=m==='bridge', bench=m==='bench'
    const height=bench?22:h
    box(c,x+2,y+8,w-4,height,'#40233357')
    for(let j=0;j<height;j+=12)timber(c,x,y+j,w,12,rand,['#965239','#b36b44','#bf8053'])
    if(bridge)for(const a of [x,x+w-5]) box(c,a,y,5,h,'#59352c')
    if(m==='counter'){
      rug(c,x+6,y+6,w-12,26,'#973f3e')
      for(let i=0;i<3;i++){
        box(c,x+16+i*11,y+10,7,12,'#452934');box(c,x+18+i*11,y+5,3,10,'#416545')
        box(c,x+17+i*11,y+15,5,3,'#e8c886')
      }
      sprite(c,img,26,x+w-13,y+17,32)
    }
  }else if(/banner|flag/.test(m)){
    box(c,mid-2,y,4,42,'#60403b');box(c,mid-16,y,32,3,'#efb859')
    box(c,mid-12,y+3,24,30,'#eeb454');box(c,mid-10,y+3,20,27,m.includes('blue')?'#385b85':'#9b2734')
    box(c,mid-3,y+11,6,10,'#ffd782')
  }else if(m==='coins'){
    for(let i=0;i<13;i++){
      const a=mid-12+rand()*24,b=y+13+rand()*22
      ellipse(c,a,b+2,5,3,'#763728')
      ellipse(c,a,b,5,3,'#e69522')
      ellipse(c,a,b-1,4,2,'#ffdb52')
      box(c,a-2,b-2,2,1,'#ffffab')
    }
  }else if(m==='keg'||m==='barrel_stack'){
    for(let i=0;i<w;i+=T)sprite(c,img,8,x+i+T/2,bottom,44)
  }else if(m==='target'||m==='waterlily'){
    for(let j=3;j>0;j--)ellipse(c,mid,y+24,5*j,4*j,m==='waterlily'?(j===3?'#6c9945':'#fcb9c2'):j%2?'#a53734':'#ffe2ac')
  }else if(m==='candle'){
    box(c,mid-2,y+4,5,11,'#fff3be');box(c,mid-4,y+15,9,3,'#a26a42')
  }else{
    const id=catalog.find(([pattern])=>pattern.test(m))?.[1]??20
    let a=w,b=h
    if(/tree|tower|lamp|column|pillar|throne|forge|well/.test(m))b=h*1.26
    // construções crescem para cima (mesmo terreno) para a porta caber uma pessoa de 2 m
    if(/^(home_|tavern|blacksmith|church|barracks|tower_|castle|windmill|watermill|lumbermill)/.test(m)){b=Math.max(b,h)*1.45;a=w*1.08}
    if(m==='torch'){a=29;b=39}
    if(/chair|stool|barrel|crate|bucket|sack/.test(m)) {a*=.82;b*=.82}
    if(m==='table_long'||m==='table_feast'){
      for(let i=0;i<w;i+=T)for(let j=0;j<h;j+=T)sprite(c,img,id,x+i+24,y+j+48,50)
      return
    }
    ellipse(c,mid,bottom-5,w*.43,6,'#29142755')
    sprite(c,img,id,mid,bottom,a,b)
  }
}
export function paintScene(c,img,s) {
  c.imageSmoothingEnabled=false
  const roads=new Set((s.paths||[]).map(key)),water=new Set((s.water||[]).map(key))
  const margin=s.margin||0
  for(let y=-margin;y<s.depth+margin;y++)for(let x=-margin;x<s.width+margin;x++){
    const k=key({x,y}),rand=seed(x,y)
    const kind=s.indoor?(s.ground.model==='floor_stone'?'stone':'wood'):water.has(k)?'water':roads.has(k)?'path':'grass'
    tile(c,x*T,y*T,kind,rand)
    if(kind==='water'&&!water.has(key({x,y:y-1})))box(c,x*T,y*T,T,4,'#245363')
  }
  if(s.indoor)room(c,img,s)
  const pieces=s.pieces.filter(p=>!['wall','rug','blocker'].includes(p.kind))
  const order=p=>p.at.y+(p.d||1)+(p.model==='candle'?.1:0)
  for(const p of pieces.sort((a,b)=>order(a)-order(b)))furnishing(c,img,p)
  if(!s.indoor) {
    const w=s.width*T,h=s.depth*T,r=margin*T
    for(const area of [[-r,-r,w+2*r,r],[-r,h,w+2*r,r],[-r,0,r,h],[w,0,r,h]])box(c,...area,'#0a142773')
  }
}
