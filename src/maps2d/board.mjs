import {TILE as T,paintScene,sprite,ellipse} from './scenery.mjs'

const same=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y
const xy=p=>[(p.x+.5)*T,(p.y+.5)*T]
export { T }
export function positionOnPath(path,elapsed,speed=3.4){
  let distance=elapsed*speed/1000
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)
    if(distance<length)return {x:a.x+dx*distance/length,y:a.y+dy*distance/length,moving:true,left:dx<0}
    distance-=length
  }
  return path.at(-1)
}
export function prepare(s,img,makeCanvas){
  const margin=Math.max(s.margin||0,2)*T
  const layer=makeCanvas(s.width*T+margin*2,s.depth*T+margin*2)
  const c=layer.getContext('2d')
  c.translate(margin,margin)
  paintScene(c,img,s)
  const lights=[]
  for(const p of s.pieces){
    const kind=p.model||p.kind
    if(!['lamp','torch','candle','forge'].includes(kind))continue
    const [x,y]=xy(p.at)
    lights.push({x,y:y+({lamp:-19,torch:-3,candle:-23,forge:6})[kind],kind})
  }
  const waves=(s.water||[]).filter(p=>!s.pieces.some(b=>b.model==='bridge'&&p.x>=b.at.x&&p.x<b.at.x+(b.w||1)&&p.y>=b.at.y&&p.y<b.at.y+(b.d||1)))
  return {layer,margin,lights,waves}
}
function glow(c,x,y,r,alpha) {
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'rgba(255,196,89,'+alpha+')')
  g.addColorStop(1,'rgba(252,120,25,0)')
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
export function drawWorld(c,s,cache,img,state,actors,time,hover,drag){
  const {margin,layer,lights,waves}=cache
  const night=state.night
  c.imageSmoothingEnabled=false
  c.drawImage(layer,-margin,-margin)
  c.save()
  if(s.indoor){
    c.beginPath()
    c.rect(-8,-T-5,s.width*T+16,s.depth*T+T+15)
    c.clip()
  }
  if(night){
    c.fillStyle=s.indoor?'#211c514a':'#0c18528c'
    c.fillRect(-margin,-margin,layer.width,layer.height)
  }
  for(const p of waves){
    const [x,y]=xy(p)
    c.fillStyle='#d4fff7a3'
    for(let k=0;k<3;k++) c.fillRect(x-19+((time*.009+p.x*29+k*17)%31),y-15+k*14+Math.round(2*Math.sin(time*.002+p.x+k)),8,1.5)
  }
  for(const {x,y,kind} of lights){
    const f=Math.sin(time*.013+x)+Math.sin(time*.007+y)
    if(kind==="lamp" && !night)continue
    glow(c,x,y,(night?78:51)+f*3,night?.62:.32)
    if(kind!=='lamp'){
      ellipse(c,x+f*.55,y,3,5+f,'#ff9124')
      ellipse(c,x,y+1,1.5,3+f/2,'#fffbad')
    }
  }
  if(s.indoor && state.hiQuality){
    for(let i=0;i<22;i++){
      const x=(i*137.1+Math.sin(time*.0007+i)*6)%(s.width*T)
      const y=(i*109+time*.006)%(s.depth*T)
      c.fillStyle='rgba(255,226,164,'+(.25+.24*Math.sin(i+time*.002))+')';c.fillRect(x,y,2,2)
    }
  }
  c.restore()
  for(const p of s.portals){
    const [x,y]=xy(p.at)
    const pulse=Math.sin(time*.003)
    const active=same(hover,p.at)
    glow(c,x,y,24+pulse*3,active?.95:.54)
    ellipse(c,x,y+8,19,7,'#2b173a80')
    c.strokeStyle=active?'#fff8bc':'#ffe085';c.lineWidth=2;c.stroke()
    c.fillStyle='#fff1a4';c.strokeStyle='#52312c'
    const h=y-5+pulse*3
    c.beginPath();c.moveTo(x-7,h-5);c.lineTo(x+7,h-5);c.lineTo(x,h+3);c.closePath();c.fill();c.stroke()
  }
  if(drag?.check){
    c.fillStyle=drag.check.ok?'#4fdbab66':'#ed545488'
    c.fillRect(drag.to.x*T,drag.to.y*T,T,T)
    for(const p of drag.check.path??[])ellipse(c,...xy(p),3,3,'#fff4c6')
  }
  for(const {token:t,pos,portrait} of actors.sort((a,b)=>a.pos.y-b.pos.y)){
    const [x,y]=xy(pos)
    const selected=state.menuTokenId===t.id||drag?.id===t.id||same(t.pos,hover)
    const phase=(time*.005+x*.2)
    const bob=pos.moving?3*Math.abs(Math.sin(time*.016)):Math.round(Math.sin(phase))
    c.save()
    if(t.hidden)c.globalAlpha=.62
    ellipse(c,x,y+16,17,5,'#2b102c80')
    if(selected||t.ownerId){
      c.strokeStyle=selected?'#fff6b9':t.color;c.lineWidth=2;c.stroke()
    }
    c.save();c.translate(x,y+18-bob)
    if(pos.left)c.scale(-1,1)
    if(t.image&&portrait?.naturalWidth){
      const factor=Math.min(46/portrait.naturalWidth,56/portrait.naturalHeight)
      const w=portrait.naturalWidth*factor,h=portrait.naturalHeight*factor
      c.drawImage(portrait,-w/2,-h,w,h)
    }else{
      const id=({elfa:13,mage:14,rogue:15,rogue_hooded:15})[t.model]??12
      sprite(c,img,id,0,0,56,56)
    }
    c.restore()
    c.restore()
  }
  const ruler=state.ruler
  if(ruler?.sceneId===s.id){
    const [x,y]=xy(ruler.to)
    c.strokeStyle='#ffdd73';c.lineWidth=2
    c.beginPath();c.moveTo(...xy(ruler.from));c.lineTo(x,y);c.stroke()
  }
  for(const p of state.pings??[])if(p.sceneId===s.id){
    const age=(time-p.t)/2600
    ellipse(c,(p.x+s.width/2)*T,(p.z+s.depth/2)*T,10+36*(age*3%1),10+36*(age*3%1),'#ffffff20')
    c.strokeStyle=p.color;c.lineWidth=3;c.stroke()
  }
}
