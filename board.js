import {flights,duration} from './motion.js'
import {art} from './art.js?v=4'
const board=document.getElementById('board'),files='abcdefgh'
let sqs={},pieces={},ink,flipped=false,drag,selected='',targets=[],marks=[],mode='',settings,actions,last='',flash,focus='e4'
let codes={},orient,anchor='',holdTimer
const green='#12834c',blue='#2469c6',red='#d23836',amber='#d28b00'
const xy=s=>{let x=files.indexOf(s[0]),y=8-Number(s[1]);return flipped?[7-x,7-y]:[x,y]}
const name=(x,y)=>x<0||y<0||x>7||y>7?'':flipped?files[7-x]+(y+1):files[x]+(8-y)
function place(el,s){let [x,y]=xy(s);el.style.left=x*12.5+'%';el.style.top=y*12.5+'%'}
export const piece=(k,cls='headpiece')=>'<svg aria-hidden="true" class="'+cls+'" viewBox="0 0 67 67" stroke-linejoin="round" stroke-linecap="round">'+art[k]+'</svg>'
function squares(){
 board.replaceChildren();sqs={};pieces={};codes={};orient=flipped
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  let s=name(x,y),el=sqs[s]=document.createElement('div')
  el.className='sq'+((x+y)%2?' dark':'')
  el.dataset.square=s;el.tabIndex=s===focus?0:-1;el.setAttribute('role','button')
  el.innerHTML=(x===7?s[1]:'')+(y===7?'<span>'+s[0]+'</span>':'')
  place(el,s);board.append(el)
 }
 board.insertAdjacentHTML('beforeend','<svg aria-hidden="true" id="ink" viewBox="0 0 800 800"></svg>');ink=board.lastElementChild
}
function mark(a,b,color){
 const [x,y]=xy(a),[u,v]=xy(b),angle=Math.atan2(v-y,u-x)*180/Math.PI
 const end=Math.hypot(v-y,u-x)*100-(pieces[b]?34:9)
 const shape=a===b?'<circle r="45" stroke="'+color+'" stroke-width="8" fill="none"/>':
  '<path d="M0 -7H'+(end-31)+'V-19L'+end+' 0L'+(end-31)+' 19V7H0A7 7 0 0 1 0 -7Z"/>'
 return '<g transform="translate('+(100*x+50)+' '+(100*y+50)+') rotate('+angle+')" fill="'+color+'" opacity=".84">'+shape+'</g>'
}
function draw(extra=''){
 ink.innerHTML=marks.map(m=>mark(...m)).join('')+(extra||(anchor?mark(anchor,anchor,blue):''))
}
function resetPen(){
 mode=anchor=''
 board.classList.remove('drawing')
}
function choose(s=''){
 if(selected)sqs[selected]?.classList.remove('sel')
 targets.forEach(t=>sqs[t].classList.remove('dot','capture'))
 board.classList.toggle('planning',!!s&&actions.canQueue())
 selected=s;targets=s?actions.moves(s):[]
 if(s)sqs[s].classList.add('sel')
 if(settings.dots)for(const t of targets)sqs[t].classList.add(pieces[t]?'capture':'dot')
}
function stop(el){
 for(const animation of el.getAnimations())animation.cancel()
}
function glide(el,a,b,ms){
 const [x,y]=xy(a),[u,v]=xy(b)
 const start='translate3d('+((x-u)*100)+'%,'+((y-v)*100)+'%,0)'
 el.animate([{transform:start,zIndex:4},{transform:'translate3d(0,0,0)',zIndex:4}],
   {duration:ms,easing:'cubic-bezier(.55,.04,.32,1)'})
}
function fade(el,ms){
 el.classList.add('leaving')
 const effect=el.animate([{opacity:1},{opacity:0}],{duration:ms,easing:'ease-in'})
 effect.oncancel=effect.onfinish=()=>el.remove()
}
export function render(game,prev,opts){
 const carry=opts.carry&&selected&&opts.mine(selected)&&orient===opts.flip?selected:''
 if(!carry)release()
 settings=opts.settings;actions=opts;flipped=opts.flip
 if(orient!==flipped||!ink)squares()
 choose()
 if(!opts.keep){marks=[];resetPen()}
 const changed={},check=game.inCheck()?game.turn()+'K':''
 for(const row of game.board())for(const p of row)if(p)changed[p.square]=p.color+p.type.toUpperCase()
 const spec=opts.slide
 const ms=spec?duration(settings):0
 const paths=spec?flights(spec.uci||prev,codes,changed,spec.reverse):[]
 const destinations=new Map(paths.map(([a,b])=>[b,a]))
 const moving={}
 // Reuse the actual moving node, including on a drop. Only the rook
 // needs a flight after dragging a king onto the castling destination.
 for(const [a,b] of paths){
  if(codes[a]===changed[b]&&pieces[a]){
   moving[b]=pieces[a];stop(moving[b]);delete pieces[a]
  }
 }
 if(!spec&&!opts.keep)board.querySelectorAll('.leaving').forEach(el=>el.remove())
 for(const [s,el] of Object.entries(sqs)){
  if(codes[s]!==changed[s]){
   const gone=pieces[s]
   if(gone){
    stop(gone)
    if(ms&&!spec.drop&&!paths.some(([a])=>a===s))fade(gone,ms)
    else gone.remove()
    delete pieces[s]
   }
   if(changed[s]){
    if(moving[s])pieces[s]=moving[s]
    else{
     board.insertAdjacentHTML('beforeend',piece(changed[s],'man'))
     pieces[s]=board.lastElementChild
    }
    place(pieces[s],s)
    const a=destinations.get(s)
    if(ms&&a&&(!spec.drop||a!==paths[0][0]))glide(pieces[s],a,s,ms)
    else if(ms&&spec.reverse&&!a)pieces[s].animate([{opacity:0},{opacity:1}],{duration:ms})
   }
  }
  if(codes[s]!==changed[s]||!el.hasAttribute('aria-label')){
   const label=changed[s]?((changed[s][0]==='w'?'white ':'black ')+({P:'pawn',K:'king',N:'knight',B:'bishop',Q:'queen',R:'rook'})[changed[s][1]]):'empty'
   el.setAttribute('aria-label',s+' '+label)
  }
  el.classList.toggle('last',!!prev&&(prev.slice(0,2)===s||prev.slice(2,4)===s))
  el.classList.toggle('check',!!check&&changed[s]===check)
  el.classList.remove('wrong')
 }
 codes=changed;draw();highlight(opts.queued)
 if(carry)choose(carry)
}
export function highlight(uci){
 board.querySelectorAll('.planned').forEach(el=>el.classList.remove('planned'))
 if(uci)for(const s of [uci.slice(0,2),uci.slice(2,4)])sqs[s]?.classList.add('planned')
}
export function marker(s){tool('clear');marks=[[s.slice(0,2),s.slice(2,4),green]];draw()}
export function wrong(s){const el=sqs[s];el.classList.add('wrong');setTimeout(()=>el.classList.remove('wrong'),530)}
export function tool(v){
 if(drag)return
 choose()
 const prev=mode
 resetPen()
 if(v==='clear')marks=[]
 else if(v!==prev)mode=v
 board.classList.toggle('drawing',!!mode)
 draw();actions.tools()
}
export function currentTool(){return mode}
export function pending(){return !!anchor}
function at(e){
 const r=drag.rect
 return name(Math.floor((e.clientX-r.left)*8/r.width),Math.floor((e.clientY-r.top)*8/r.height))
}
function addMark(a,b,color){
 const n=marks.findIndex(m=>m[0]===a&&m[1]===b)
 if(n>=0&&marks[n][2]===color)marks.splice(n,1)
 else if(n>=0)marks[n]=[a,b,color]
 else marks.push([a,b,color])
 resetPen();draw();actions.tools()
}
function annotate(a,b,pen,color){
 if(pen==='arrow'&&!anchor&&a===b){anchor=a;draw();actions.tools();return}
 addMark(anchor||a,pen==='circle'?a:b,color)
}
board.oncontextmenu=e=>e.preventDefault()
board.ondragstart=e=>e.preventDefault()
board.onpointerdown=e=>{
 if(drag||!actions||e.isPrimary===false)return
 e.preventDefault()
 if(actions.cancelQueue()&&e.button===2)return
 board.setPointerCapture(e.pointerId)
 const shortcut=e.button===2||e.ctrlKey||e.shiftKey||e.altKey
 const pen=mode||(shortcut?'quick':'')
 const color=e.shiftKey&&e.ctrlKey?amber:e.shiftKey?red:e.altKey||e.ctrlKey?blue:green
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,prev:selected,rect:board.getBoundingClientRect(),pen,color}
 const d=drag,a=d.a=at(e)
 if(!a){release();return}
 if(pen){choose();draw(mark(anchor||a,a,color));return}
 if(!actions.ready()){release();return}
 actions.wake()
 if(marks.length){marks=[];draw()}
 // Commit the second tap on contact. Waiting for release adds a full tap.
 if(selected&&targets.includes(a)){
  const origin=selected;release();choose();actions.move(origin,a,true);return
 }
 if(!actions.mine(a)&&(e.pointerType==='touch'||e.pointerType==='pen')){
  holdTimer=setTimeout(()=>{
   if(d!==drag||d.moved)return
   d.pen='quick';choose();draw(mark(a,a,color))
  },420)
 }
 if(actions.mine(a)){
  choose(a)
  d.el=pieces[a]
  stop(d.el)
  const [file,rank]=xy(a)
  d.w=d.rect.width/8
  d.ox=d.rect.left+(file+.5)*d.w;d.oy=d.rect.top+(rank+.5)*d.w
  d.touch=e.pointerType==='touch'
  d.el.style.zIndex=5;d.el.style.willChange='transform'
 }
}
board.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const d=drag,b=at(e)
 if(d.pen){
  if(d.to!==b){d.to=b;draw(b?mark(anchor||d.a,d.pen==='circle'?d.a:b,d.color):'')}
  return
 }
 if(!d.moved){
  if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<(e.pointerType==='touch'?3:1))return
  clearTimeout(holdTimer);d.moved=true
  if(d.el){
   d.ghost=d.el.cloneNode(true);d.ghost.removeAttribute('style')
   d.ghost.classList.add('ghost');place(d.ghost,d.a);board.append(d.ghost)
   board.classList.add('holding')
  }
 }
 if(!d.el)return
 d.dx=e.clientX-d.ox;d.dy=e.clientY-d.oy
 if(d.over!==b){
  if(d.over)sqs[d.over].classList.remove('landing')
  d.over=b
  if(targets.includes(b))sqs[b].classList.add('landing')
 }
 // No layout reads in the drag loop. Paint the freshest pointer position.
 if(!d.frame)d.frame=requestAnimationFrame(()=>{
  d.frame=0
  if(d!==drag)return
  d.el.style.transform='translate3d('+d.dx+'px,'+d.dy+'px,0)'+(d.touch?' scale(1.12)':'')
 })
}
function release(){
 clearTimeout(holdTimer)
 const d=drag;drag=null
 if(!d)return
 if(d.frame)cancelAnimationFrame(d.frame)
 if(d.ghost){d.ghost.remove();board.classList.remove('holding')}
 if(d.over)sqs[d.over].classList.remove('landing')
 if(d.el){d.el.style.transform='';d.el.style.zIndex='';d.el.style.willChange=''}
}
board.onpointerup=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const b=at(e),d=drag;release()
 if(d.pen){
  if(b)annotate(d.a,b,d.pen,d.color);else draw()
  return
 }
 if(!b||!actions.ready()){choose();return}
 if(d.el&&b===d.a){choose(d.prev===b&&!d.moved?'':b);return}
 const a=selected,ok=targets.includes(b);choose()
 if(a&&ok)actions.move(a,b,!d.moved)
 else if(d.moved&&d.el&&duration(settings)){
  d.el.animate([{transform:'translate3d('+d.dx+'px,'+d.dy+'px,0)',zIndex:4},{transform:'none',zIndex:4}],{duration:90,easing:'ease-out'})
 }
}
board.onlostpointercapture=board.onpointercancel=e=>{if(drag?.id===e.pointerId){release();choose();draw()}}
window.addEventListener('blur',()=>{if(drag){release();choose();draw()}})
board.onkeydown=e=>{
 let s=e.target.dataset.square;if(!s)return
 if(e.key==='Escape'){choose();return}
 if(e.key.startsWith('Arrow')){
  e.preventDefault();let [x,y]=xy(s)
  let target=name(x+(e.key==='ArrowRight')-(e.key==='ArrowLeft'),y+(e.key==='ArrowDown')-(e.key==='ArrowUp'))
  if(target){sqs[s].tabIndex=-1;sqs[target].tabIndex=0;focus=target;sqs[target].focus()}
 }else if((e.key==='Enter'||e.key===' ')&&actions.ready()){
  e.preventDefault();actions.cancelQueue();if(mode){annotate(s,s,mode,green);return}actions.wake()
  if(targets.includes(s)){let a=selected;choose();actions.move(a,s,true)}
  else if(actions.mine(s))choose(s)
 }
}
