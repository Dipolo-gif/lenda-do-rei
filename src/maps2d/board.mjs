import {TILE as T,paintScene,sprite,ellipse} from './scenery.mjs'

// Escala do jogo: 1 casa = 48 px = 1,5 m (a conta da régua) → pessoa de 2 m = 64 px.
const PERSON=64, PERSON_W=54
const NPC_BOX=Math.round(PERSON*128/124) // os bonecos da folha ocupam 124 dos 128 px
// folhas de caminhada das personagens: quadros 128×160, corpo com 148 px, pés a 4 px do fundo
const SHEET_W=128, SHEET_H=160, SHEET_BODY=148, SHEET_FOOT=4
const SIT_W=256, SIT_H=320, SIT_FOOT=8
// quanto o desenho sentado desce (fração da altura do boneco) para o quadril cair no assento
const SIT_LIFT={down:0,left:0,right:0,up:.08}

/**
 * Uma área no mapa. Círculo: centro + raio. Quadrado: de uma casa até outra.
 * Cone: abre como no D&D (largura no fim = comprimento). Linha: 1 casa (1,5 m) de largura.
 */
export function areaPath(c,a){
  const fx=(a.from.x+.5)*T, fy=(a.from.y+.5)*T, tx=(a.to.x+.5)*T, ty=(a.to.y+.5)*T
  const len=Math.hypot(tx-fx,ty-fy)
  c.beginPath()
  if(a.shape==='circle')c.arc(fx,fy,Math.max(len,T*.5),0,Math.PI*2)
  else if(a.shape==='rect'){
    const x0=Math.min(a.from.x,a.to.x)*T,y0=Math.min(a.from.y,a.to.y)*T
    c.rect(x0,y0,(Math.abs(a.to.x-a.from.x)+1)*T,(Math.abs(a.to.y-a.from.y)+1)*T)
  }else{
    const ang=Math.atan2(ty-fy,tx-fx)
    if(a.shape==='cone'){
      const half=Math.atan(.5)
      c.moveTo(fx,fy);c.arc(fx,fy,len,ang-half,ang+half);c.closePath()
    }else{
      const nx=-Math.sin(ang)*T/2,ny=Math.cos(ang)*T/2
      c.moveTo(fx+nx,fy+ny);c.lineTo(tx+nx,ty+ny);c.lineTo(tx-nx,ty-ny);c.lineTo(fx-nx,fy-ny);c.closePath()
    }
  }
}
function drawArea(c,a,color,time,draft){
  areaPath(c,a)
  c.globalAlpha=draft?.32:.22+.04*Math.sin(time*.003)
  c.fillStyle=color;c.fill()
  c.globalAlpha=.9;c.lineWidth=draft?2.5:2;c.setLineDash(draft?[8,6]:[]);c.strokeStyle=color;c.stroke()
  c.setLineDash([]);c.globalAlpha=1
}

/** Brilhos dourados de quando o personagem chega por um portal. */
function sparkles(c,x,y,age,seed,hidden){
  for(let i=0;i<7;i++){
    const a=i/7*Math.PI*2+seed*6, r=10+age*.04
    c.globalAlpha=(1-age/900)*(hidden?.62:1)
    c.fillStyle=i%2?'#fff3a6':'#ffd35a'
    c.fillRect(x+Math.cos(a)*r-1.5,y-22+Math.sin(a)*r*.7-age*.015-1.5,3,3)
  }
}

const same=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y
const xy=p=>[(p.x+.5)*T,(p.y+.5)*T]
export { T }
export function positionOnPath(path,elapsed,speed=3.4){
  let distance=elapsed*speed/1000
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)
    if(distance<length)return {x:a.x+dx*distance/length,y:a.y+dy*distance/length,moving:true,left:dx<0?true:dx>0?false:undefined,dx:dx/length,dy:dy/length}
    distance-=length
  }
  return path.at(-1)
}
/** Número fixo por token, para cada boneco ter o próprio ritmo. */
function seedOf(id){let h=0;for(let i=0;i<id.length;i++)h=(h*31+id.charCodeAt(i))|0;return (h>>>0)%1000/1000}
const smooth=t=>t*t*(3-2*t)
/**
 * Vida dos NPCs parados: alguns dão uns passos para lá e para cá perto do lugar,
 * os guardas e a realeza ficam firmes e só olham para os lados.
 * Só visual: a posição do token na mesa não muda.
 */
export function ambient(t,time){
  const seed=seedOf(t.id)
  if(t.ownerId)return {dx:0,dy:0}
  const firm=/guarda|capit|rei\b|rainha|sentinela/i.test(t.name)
  const cycle=9000+seed*7000, k=((time+seed*cycle)%cycle)/cycle
  if(firm)return {dx:0,dy:0,left:k>.5}
  // ida (k .1→.35), pausa, volta (k .6→.85), pausa
  const reach=.32
  let dx=0,moving=false,left=false
  if(k<.1)dx=0
  else if(k<.35){dx=reach*smooth((k-.1)/.25);moving=true}
  else if(k<.6)dx=reach
  else if(k<.85){dx=reach*(1-smooth((k-.6)/.25));moving=true;left=true}
  if(seed>.5){dx=-dx;left=moving?!left:false}
  return {dx,dy:0,moving,left,stroll:true}
}
/**
 * Desenha o boneco em 3 partes: o corpo e as duas pernas (metades esquerda e direita
 * da parte de baixo). Andando de lado, as pernas balançam alternadas; andando para
 * cima/baixo, sobem alternadas. Funciona com qualquer imagem de corpo inteiro.
 */
// Sentado: o tronco desce e as pernas dobram (encurtam; de lado, os joelhos vão
// para a frente). Funciona com qualquer boneco, sem precisar de desenho próprio.
const SEAT_HIP_SHEET=.62, SEAT_HIP=.68
function sitting(c,src,sx,sy,sw,sh,w,h,y0,dir,k,hip){
  const cut=Math.round(sh*hip), legH=h*(1-hip), drop=legH*.5*k
  const fwd=dir==='right'?1:dir==='left'?-1:0
  const torso=()=>c.drawImage(src,sx,sy,sw,cut,-w/2,y0+drop,w,h*hip+.5)
  const legs=()=>{
    c.save();c.translate(0,y0+h*hip+drop)
    if(fwd)c.transform(1,0,fwd*.85*k,1,0,0)
    c.drawImage(src,sx,sy+cut,sw,sh-cut,-w/2,0,w,legH-drop)
    c.restore()
  }
  // de lado, o quadril fica no assento (o corpo recua); de costas, desce até o assento
  c.save();c.translate(-fwd*w*.14*k,dir==='up'?h*.1*k:0)
  if(dir==='up'){legs();torso()}else{torso();legs()}
  c.restore()
}
function figure(c,src,sx,sy,sw,sh,w,h,g){
  if(g.seated){sitting(c,src,sx,sy,sw,sh,w,h,-h,g.dir,g.seated,SEAT_HIP);return}
  if(!g.moving){c.drawImage(src,sx,sy,sw,sh,-w/2,-h,w,h);return}
  const hip=.72, top=Math.floor(sh*hip), legH=sh-top, half=sw/2, dh=h*(1-hip)
  const amp=g.stroll?.5:1
  for(const side of [0,1]){
    const swing=g.swing*(side?1:-1)
    c.save()
    c.translate(0,-dh)
    if(g.vertical)c.scale(1,1-Math.max(0,swing)*.24*amp)
    else c.transform(1,0,.6*swing*amp,1,0,0)
    c.drawImage(src,sx+side*half,sy+top,half,legH,side?0:-w/2,0,w/2,dh+.5)
    c.restore()
  }
  c.drawImage(src,sx,sy,sw,top,-w/2,-h,w,h*hip+.5)
}
export function prepare(s,img,makeCanvas){
  const margin=Math.max(s.margin||0,2)*T
  // A arte é desenhada direto do WebP, sem reservar uma textura gigante
  // de 5.760 × 3.840 px para cada bairro.
  const art=s.art?new Image():null
  if(art)art.src=s.art.url
  const layer=makeCanvas(art?1:s.width*T+margin*2,art?1:s.depth*T+margin*2)
  const c=layer.getContext('2d')
  c.translate(margin,margin)
  if(!art)paintScene(c,img,s)
  const lights=[]
  for(const p of s.pieces){
    const kind=p.model||p.kind
    if(!['lamp','torch','candle','forge'].includes(kind))continue
    const [x,y]=xy(p.at)
    lights.push({x,y:y+({lamp:-19,torch:-3,candle:-23,forge:6})[kind],kind})
  }
  const waves=(s.water||[]).filter(p=>!s.pieces.some(b=>b.model==='bridge'&&p.x>=b.at.x&&p.x<b.at.x+(b.w||1)&&p.y>=b.at.y&&p.y<b.at.y+(b.d||1)))
  return {layer,margin,lights,waves,art}
}
function glow(c,x,y,r,alpha) {
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'rgba(255,196,89,'+alpha+')')
  g.addColorStop(1,'rgba(252,120,25,0)')
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
export function drawWorld(c,s,cache,img,state,actors,time,hover,drag,reach,sight){
  const {margin,layer,lights,waves,art}=cache
  const night=state.night
  c.imageSmoothingEnabled=false
  if(art){
    c.fillStyle=s.base
    c.fillRect(0,0,s.width*T,s.depth*T)
    if(art.naturalWidth){
      const [x,y,w,h]=s.art.crop
      // As plantas têm textura pintada, não pixels de uma folha de sprites.
      // Filtra a ampliação só no cenário: personagens ainda ficam nítidos.
      c.imageSmoothingEnabled=true
      c.imageSmoothingQuality='high'
      c.drawImage(art,x*art.naturalWidth,y*art.naturalHeight,w*art.naturalWidth,h*art.naturalHeight,0,0,s.width*T,s.depth*T)
      c.imageSmoothingEnabled=false
    }
  }else c.drawImage(layer,-margin,-margin)
  c.save()
  if(s.indoor){
    c.beginPath()
    c.rect(-8,-T-5,s.width*T+16,s.depth*T+T+15)
    c.clip()
  }
  if(night){
    c.fillStyle=s.indoor?'#211c514a':'#0c18528c'
    c.fillRect(-margin,-margin,s.width*T+2*margin,s.depth*T+2*margin)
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
    const locked=state.doors?.[p.doorKey??p.id]==='locked'
    if(p.local){
      c.strokeStyle=locked?'#ec7a68':'#ffe085';c.lineWidth=2.5
      c.strokeRect(x-10,y-9,20,18)
      if(locked){c.fillStyle='#8a3029b0';c.fillRect(x-10,y-9,20,18)}
      else {c.fillStyle='#ffe085a0';c.fillRect(x-2,y-5,4,10)}
      continue
    }
    glow(c,x,y,24+pulse*3,active?.95:.54)
    ellipse(c,x,y+8,19,7,'#2b173a80')
    c.strokeStyle=active?'#fff8bc':'#ffe085';c.lineWidth=2;c.stroke()
    c.fillStyle=locked?'#ef8977':'#fff1a4';c.strokeStyle='#52312c'
    const h=y-5+pulse*3
    c.beginPath();c.moveTo(x-7,h-5);c.lineTo(x+7,h-5);c.lineTo(x,h+3);c.closePath();c.fill();c.stroke()
  }
  // As janelas das plantas têm um indicador discreto; perto delas aparece
  // o botão de espiar já existente no VTT.
  if(s.art&&s.indoor)for(const p of s.pieces){
    if(p.kind!=='wall'||p.variant!=='window')continue
    const [x,y]=xy(p.at)
    c.fillStyle='#7ed8efb0';c.fillRect(x-8,y-9,16,12)
    c.strokeStyle='#e8f8ff';c.lineWidth=1.5;c.strokeRect(x-8,y-9,16,12)
    c.beginPath();c.moveTo(x,y-9);c.lineTo(x,y+3);c.stroke()
  }
  // combate: casas que o personagem da vez ainda alcança
  if(reach?.size){
    const a=.16+.05*Math.sin(time*.004)
    c.fillStyle='rgba(99,212,255,'+a+')'
    for(const k of reach){const i=k.indexOf(',');c.fillRect(+k.slice(0,i)*T+2,+k.slice(i+1)*T+2,T-4,T-4)}
  }
  if(drag?.check){
    c.fillStyle=drag.check.ok?'#4fdbab66':'#ed545488'
    c.fillRect(drag.to.x*T,drag.to.y*T,T,T)
    for(const p of drag.check.path??[])ellipse(c,...xy(p),3,3,'#fff4c6')
  }
  // visão e escuridão: escurece tudo que o personagem não enxerga
  if(sight){
    const m=cache.margin
    c.beginPath()
    c.rect(-m,-m,s.width*T+2*m,s.depth*T+2*m)
    for(const k of sight){const i=k.indexOf(',');c.rect(+k.slice(0,i)*T,+k.slice(i+1)*T,T,T)}
    c.fillStyle=state.night&&!s.indoor?'rgba(4,4,14,.93)':'rgba(10,8,22,.7)'
    c.fill('evenodd')
  }
  // áreas (efeitos, zonas): todo mundo vê, mesmo na escuridão
  for(const a of Object.values(state.areas??{}))if(a.sceneId===s.id)drawArea(c,a,a.color,time)
  if(state.areaDraft?.sceneId===s.id)drawArea(c,state.areaDraft,state.areaColor,time,true)
  const bodyScale=s.art?.actorScale??1
  for(const {token:t,pos,portrait,sheet,sitSheet,fightSheet,combo,comboCols,fighting} of actors.sort((a,b)=>a.pos.y-b.pos.y)){
    const comboSheet=combo?.naturalWidth?combo:null
    const walkSheet=comboSheet||(sheet?.naturalWidth?sheet:null)
    const [x,y]=xy(pos)
    const selected=state.menuTokenId===t.id||drag?.id===t.id||same(t.pos,hover)
    const seed=seedOf(t.id)
    // passos: um "passo" a cada meia volta do seno; NPC passeando anda mais devagar
    const pace=pos.stroll?.009:.016
    const step=time*pace+seed*7
    const swing=Math.sin(step)
    let hop=0,tilt=0,sx=1,sy=1
    if(pos.moving&&walkSheet){
      hop=1.2*Math.abs(swing) // a folha já tem a passada desenhada
    }else if(pos.moving){
      hop=(pos.stroll?1.6:4)*Math.abs(swing)
      tilt=(pos.stroll?.05:.1)*swing
      const land=1-Math.min(1,Math.abs(swing)*3) // perto de 1 quando o pé toca o chão
      sx=1+.06*land;sy=1-.07*land
    }else{
      const breath=Math.sin(time*.0025+seed*9)
      sy=1+.022*breath;sx=1-.012*breath
    }
    // chegou por um portal: pulinho de comemoração
    const arrived=state.arrivals?.[t.id]
    const age=arrived?time-arrived:Infinity
    if(age<1100){
      const j=Math.max(0,Math.sin(Math.min(1,age/550)*Math.PI))
      hop+=12*j
      if(age<550){sy*=1+.08*j;sx*=1-.05*j}
    }
    c.save()
    if(t.hidden)c.globalAlpha=.62
    // sombra encolhe quando o boneco sobe
    const shade=1-Math.min(.35,hop/30)
    const size=t.size??1
    const footScale=Math.sqrt(bodyScale*size)
    ellipse(c,x,y+16,19*shade*footScale,5.5*shade*footScale,'#2b102c80')
    if(selected||(t.ownerId&&!t.prop)){
      ellipse(c,x,y+16,19*footScale,5.5*footScale,'#0000')
      c.strokeStyle=selected?'#fff6b9':t.color;c.lineWidth=2;c.stroke()
    }
    // poeirinha atrás dos pés a cada passo
    if(pos.moving&&!pos.stroll&&!s.indoor){
      const k=((step%Math.PI)+Math.PI)%Math.PI/Math.PI
      const bx=-(pos.dx??(pos.left?-1:1)),by=-(pos.dy??0)
      for(let i=0;i<2;i++){
        const a=(k+i*.5)%1
        c.globalAlpha=(t.hidden?.62:1)*(1-a)*.75
        ellipse(c,x+bx*(6+14*a)+(i?4:-4),y+15+by*(4+8*a)-3*a,2.5+3.5*a,1.8+2.2*a,'#fff8e6')
      }
      c.globalAlpha=t.hidden?.62:1
    }
    // Aumenta toda a figura ancorada nos pés; não desloca as coordenadas
    // do token, doorway, linhas de visão ou a grade multiplayer.
    c.save();c.translate(x,y+18-hop*bodyScale)
    c.scale(bodyScale*size,bodyScale*size)
    c.rotate(tilt)
    if(walkSheet){
      // folha 4×4: linha = direção, coluna = quadro da passada (parado: em pé, quadro 2)
      const row=({down:0,left:1,right:2,up:3})[pos.dir||'down']
      const turn=((step%(2*Math.PI))+2*Math.PI)%(2*Math.PI)
      const col=pos.moving?Math.floor(turn/(2*Math.PI)*4)%4:1
      if(comboSheet){
        // folha gerada no site: 4 linhas × (passo, parado, passo, sentado, luta) ou só os 3 de andar
        const cols=comboCols||5, FW=comboSheet.naturalWidth/cols, FH=comboSheet.naturalHeight/4
        const h=SHEET_H*PERSON/SHEET_BODY, w=FW*h/FH, top=-h+SHEET_FOOT*h/SHEET_H
        const k=[0,1,2,1][col]
        c.scale(sx,sy)
        if(pos.seated&&cols<5)sitting(c,comboSheet,k*FW,row*FH,FW,FH,w,h,top,pos.dir,pos.seated,SEAT_HIP_SHEET)
        else if(pos.seated>=.5)c.drawImage(comboSheet,3*FW,row*FH,FW,FH,-w/2,top+SIT_LIFT[pos.dir||'down']*PERSON,w,h)
        else if(!pos.moving&&!pos.seated&&fighting&&cols>=5)c.drawImage(comboSheet,4*FW,row*FH,FW,FH,-w/2,top,w,h)
        else c.drawImage(comboSheet,k*FW,row*FH,FW,FH,-w/2,top,w,h)
        c.restore()
        if(age<900)sparkles(c,x,y,age,seed,t.hidden)
        c.restore()
        continue
      }
      // a altura do quadro é fixa (160 / 320); a largura vem da folha (bicho largo = quadro largo)
      const FW=walkSheet.naturalWidth/4||SHEET_W
      const h=SHEET_H*PERSON/SHEET_BODY, w=FW*h/SHEET_H
      c.scale(sx,sy)
      if(pos.seated>=.5&&sitSheet?.naturalWidth){
        // desenho próprio de sentado (mesma escala da caminhada, quadros com o dobro de resolução)
        const sr=({down:0,left:1,right:2,up:3})[pos.dir||'down']
        const SW=sitSheet.naturalWidth
        const sh2=SIT_H*PERSON/(SHEET_BODY*2), sw2=SW*sh2/SIT_H
        c.drawImage(sitSheet,0,sr*SIT_H,SW,SIT_H,-sw2/2,-sh2+SIT_FOOT*sh2/SIT_H+SIT_LIFT[pos.dir||'down']*PERSON,sw2,sh2)
      }else if(!pos.moving&&!pos.seated&&fightSheet?.naturalWidth){
        // pose de combate: mesma escala, guarda alta; o respirar já vem do sx/sy
        const fr=({down:0,left:1,right:2,up:3})[pos.dir||'down']
        const SW=fightSheet.naturalWidth
        const fh=SIT_H*PERSON/(SHEET_BODY*2), fw=SW*fh/SIT_H
        c.drawImage(fightSheet,0,fr*SIT_H,SW,SIT_H,-fw/2,-fh+SIT_FOOT*fh/SIT_H,fw,fh)
      }else if(pos.seated)sitting(c,walkSheet,col*FW,row*SHEET_H,FW,SHEET_H,w,h,-h+SHEET_FOOT*h/SHEET_H,pos.dir,pos.seated,SEAT_HIP_SHEET)
      else c.drawImage(walkSheet,col*FW,row*SHEET_H,FW,SHEET_H,-w/2,-h+SHEET_FOOT*h/SHEET_H,w,h)
      c.restore()
      if(age<900)sparkles(c,x,y,age,seed,t.hidden)
      c.restore()
      continue
    }
    c.scale(pos.left?-sx:sx,sy)
    const gait={moving:pos.moving,stroll:pos.stroll,swing,vertical:Math.abs(pos.dy??0)>Math.abs(pos.dx??1),seated:pos.seated}
    if(t.image&&portrait?.naturalWidth){
      const factor=Math.min(PERSON_W/portrait.naturalWidth,PERSON/portrait.naturalHeight)
      const w=portrait.naturalWidth*factor,h=portrait.naturalHeight*factor
      figure(c,portrait,0,0,portrait.naturalWidth,portrait.naturalHeight,w,h,gait)
    }else{
      const id=({elfa:13,mage:14,rogue:15,rogue_hooded:15})[t.model]??12
      figure(c,img,(id%4)*128,(id>>2)*128,128,128,NPC_BOX,NPC_BOX,gait)
    }
    c.restore()
    if(age<900)sparkles(c,x,y,age,seed,t.hidden)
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

