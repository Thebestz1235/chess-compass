import {gameTitle,summary,reportRow,grades,badge,comment,chart,weakness,suggested} from './report.js?v=12'
import {candidates,validate} from './premove.js?v=8'
import {duration,castleTarget} from './motion.js'
import {Chess} from './rules.js'
import {icons} from './icons.js'
import * as board from './board.js?v=4'
import {record,miss,skills,skill,recommend,different} from './queue.js?v=11'
import {opponent,strength,eloText,presets,decode,analyze,evaluate,displayEval,critical} from './analysis.js?v=12'
import {day,migrate,daily,due,nextDue,track,schedule,reviewSoon} from './repetition.js?v=11'
import {readGame,forSide,maxBytes} from './pgn.js?v=12'
import {status,startTest,finishTest} from './tests.js?v=12'
let bank=[]
try{bank=await (await fetch(new URL('./tests.json?v=12',import.meta.url))).json()}catch{}
const $=id=>document.getElementById(id),dialog=$('modal'),side=$('side')
const pack=await (await fetch(new URL('./pack.json?v=8',import.meta.url))).json()
// Old builds can still be open in other tabs. They must not replace new reports.
const storagePath=new URL('.',import.meta.url).pathname,legacyKey=storagePath+'chess-compass-50-v1',key=storagePath+'chess-compass-50-v2'
let baseline=null
let saved={}
try{baseline=localStorage.getItem(key);saved=JSON.parse(baseline||localStorage.getItem(legacyKey))||{}}catch{}
const db=Object.assign({liveGrades:true,auto:'Off',order:'Mixed',reports:[],schedule:{},scores:{},total:0,history:[],queue:[],skipped:[],stars:[],colors:'Walnut',sound:true,dots:true,motion:true,premove:true,speed:"Normal",index:0,personal:[],level:1,color:'w',assisted:{},matches:0},saved)
const levels=['Beginner','Club','Challenger','Expert'],themes={Walnut:['#efdab6','#b58963'],Sage:['#edeed3','#7c9d79'],Ocean:['#deebef','#7795aa']}
migrate(db,pack)
const eloName=n=>levels[strength(n)<800?0:strength(n)<1300?1:strength(n)<1800?2:3]
const tier=i=>['Foundations','Developing','Intermediate','Advanced','Expert'][Math.min(4,Math.floor(i/10))]
const num=n=>String(n).padStart(2,'0')
const ico=(name)=>'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>'
const button=(action,label,icon='',cls='',disabled=false)=>'<button data-do="'+action+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+(icon?ico(icon):'')+label+'</button>'
const icon=(action,label,name,active=false,disabled=false)=>'<button data-do="'+action+'" aria-label="'+label+'" title="'+label+'" class="icon '+(active?'marked':'')+'" '+(disabled?'disabled':'')+'>'+ico(name)+'</button>'
const mainBtn=(a,t,i,d)=>button(a,t,i,'primary',d),secondary=(a,t,i,d)=>button(a,t,i,'outline',d)
const smallBtn=(a,t)=>button(a,t,'','textbtn')
const clr=c=>c==='w'?'White':'Black'
let game,puzzle,base,states=[],pos=0,fenView,flip=false,ply=0,mode='puzzle',assisted=false,hint=0,mistakes=0,done=false,report='',tone='',busy=false,epoch=0,ending=false,elapsedTimer,toastTimer,reviewTab='Game',filter='All',audio,botSide='w',level=1,problem='',reviewProgress='',lastBatch=[],gameEnd='',chosenSide='w',chosenLevel=1,storeProblem=false
let queued='',activeReport=null,analysisPly=0,branch=false,reviewSet=[],sourceReport=0,autoTimer=0,reviewingDue=false
const byId=id=>[...pack,...db.personal].find(p=>p.id===id)
const byMatch=id=>db.reports.find(r=>r.match===Number(id))
const positions=r=>db.personal.filter(p=>p.match===r.match&&!p.earlier).sort((a,b)=>b.gap-a.gap)
function stopAuto(){
 clearTimeout(autoTimer);autoTimer=0
 side.querySelector('.countdown')?.remove()
}
function startAuto(){
 if(!puzzle.custom&&status(db,bank).offer||db.auto==='Off'||(assisted&&db.auto!=='Always')||!hasNext()||dialog.open||document.hidden)return
 const id=epoch
 const hold=document.createElement('button')
 hold.className='countdown';hold.dataset.do='hold'
 hold.innerHTML='Next in a moment · Pause<i></i>'
 side.querySelector('.actions').append(hold)
 autoTimer=setTimeout(()=>{
  if(id===epoch&&done&&isLive()&&!dialog.open&&!document.hidden)advance()
 },2400)
}
let assignment=null
function dueChoice(p){
 const s=db.schedule[p.id],late=day()-s.due
 const ago=late>0?' It’s '+late+' day'+(late===1?'':'s')+' overdue.':' It’s due today.'
 const note=p.custom?'From Game '+p.match+', move '+p.move+'.':s.stage?'You solved this before. Try it from memory.':'A miss or hint put this board back in your review list.'
 return {p,kind:'Daily review',reason:note+ago}
}
function nextChoice(cur){
 const dueNow=nextDue(db,pack)
 return dueNow?dueChoice(dueNow):recommend(db,pack,cur)
}
function hasNext(){return reviewSet.length>0||!sourceReport&&(!puzzle.custom||reviewingDue)&&!!nextChoice(puzzle)}
function homePuzzle(initial=false){
 const current=pack[db.index]||pack[0]
 const dueNow=nextDue(db,pack)
 const choice=dueNow?dueChoice(dueNow):!db.scores[current.id]&&!db.skipped.includes(current.id)&&!db.assisted[current.id]?{p:current,...(db.pathChoice?.id===current.id?db.pathChoice:{kind:'New puzzle',reason:'This is your current position in the library.'})}:recommend(db,pack,null)
 openChoice(choice||{p:current,kind:'Practice',reason:'No fresh boards are available right now. Check Progress for your review dates.'},initial)
}
function openChoice(choice,initial=false){
 if(!choice){progress();return}
 openPuzzle(choice.p,false,[],0,initial,choice)
}
function advance(){
 stopAuto()
 if(mode==='puzzle'&&status(db,bank).offer){db.testReminder=db.total;save()}
 if(reviewSet.length){const [id,...rest]=reviewSet;openPuzzle(byId(id),false,rest,sourceReport);return}
 if(sourceReport){showReport(sourceReport);return}
 if(puzzle.custom&&!reviewingDue){if(byMatch(puzzle.match))showReport(puzzle.match);else review();return}
 openChoice(nextChoice(puzzle))
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAuto()})
$('board').addEventListener('pointerdown',stopAuto,true)
function drill(items,source=0){
 if(items.length)openPuzzle(items[0],false,items.slice(1).map(p=>p.id),source)
}
let playTimer=0,watching=false,labScore=null,labLine='',labId=0
function halt(){
 clearTimeout(playTimer);watching=false
}
function showReport(id){
 const r=byMatch(id)
 if(!r)return review()
 if(!r.rows){panel('Game saved','<p>'+gameTitle(r)+'</p><p>Analysis was interrupted. Your moves are saved.</p><div class="actions">'+mainBtn('reanalyze-'+id,'Run analysis','refresh-ccw')+'</div>');return}
 inspect(r,r.moves.length-1,'overview')
}
function restore(r){
 game=new Chess(r.start);states=[{fen:game.fen()}];pos=0
 r.moves.forEach(m=>append(m))
}
function inspect(r,i,variation=false){
 if(!r?.rows)return
 halt();stopAuto();queued='';epoch++;dialog.close();document.body.classList.remove('focus')
 const same=mode==='analysis'&&activeReport===r
 activeReport=r;mode='analysis';busy=ending=false;done=true;branch=variation
 if(!same)flip=r.side==='b'
 message()
 restore(r)
 analysisPly=Math.min(Math.max(0,i),states.length-2)
 const row=r.rows.find(t=>t.i===analysisPly)
 if(branch&&branch!=='overview'){
  const start=states[analysisPly]
  game=new Chess(start.fen);states=[{fen:start.fen,uci:start.uci}];pos=0
  const path=branch==='explore'?[]:branch==='offer'?row.offer.line:branch==='reply'?[r.moves[analysisPly],...(row?.refute||[])]:row?.pv||[]
  for(const u of path)append(u)
  pos=0
  if(branch==='explore'){labScore=row.before*(game.turn()==='w'?1:-1);labLine='Play either side to test a variation.'}
  else watching=true
 }else pos=analysisPly+1
 header();paint();side.scrollTop=0
 if(!same||variation==='overview'||innerWidth<=850)window.scrollTo(0,0)
 if(watching)runLine()
}
function runLine(){
 const token=epoch
 playTimer=setTimeout(()=>{
  if(token!==epoch||!watching||dialog.open||document.hidden){halt();if(mode==='analysis')sidebar();return}
  if(pos<states.length-1){
   pos++
   if(pos===states.length-1)halt()
   paint({uci:states[pos].uci})
   if(watching)runLine()
  }
 },pos===0?510:1050)
}
function pauseLine(){
 if(watching)halt()
 else{if(isLive()){pos=0;paint()}watching=true;runLine()}
 sidebar()
}
async function explore(u,slide){
 game=new Chess(states[pos].fen);states.length=pos+1
 tick(!!append(u).captured);paint({drop:!slide})
 await checkLab()
}
async function checkLab(){
 const token=++labId,id=epoch,g=new Chess(states[pos].fen),sign=g.turn()==='w'?1:-1
 labLine='Evaluating…';labScore=null;sidebar()
 try{
  if(g.isGameOver()){labScore=g.isCheckmate()?-10000*sign:0;labLine=g.isCheckmate()?'Checkmate':'Draw'}
  else{
   const a=(await evaluate(g.fen(),13,1,340))[0]
   if(id!==epoch||token!==labId)return
   labScore=a.score*sign
   labLine=clr(g.turn())+' · '+a.line.slice(0,5).map(m=>g.move(decode(m)).san).join('  ')
  }
 }catch{if(id!==epoch||token!==labId)return;labLine='Evaluation unavailable. Try another move.'}
 sidebar()
}
function undoTurn(){
 if(mode!=='game'||done||ending)return
 const index=states.findLastIndex(t=>t.color===botSide)
 if(index<1)return
 ++epoch;queued='';busy=false;problem='';message('Move taken back.')
 const single=index===states.length-1,uci=states[index].uci
 while(states.length>index){game.undo();states.pop()}
 pos=states.length-1;persistGame();paint(single?{uci,reverse:true}:false);gradeLast()
}
function analysisPanel(){
 const r=activeReport,overview=branch==='overview',lab=branch==='explore'
 if(!branch)analysisPly=Math.max(0,pos-1)
 const at=analysisPly,row=r.rows.find(t=>t.i===at),p=r.fragment||positions(r).find(t=>t.idx===at)
 const keys=r.rows.filter(t=>t.mine&&(critical(t)||['Great','Brilliant'].includes(t.label)))
 const next=keys.find(t=>t.i>at)
 const white=!!row&&row.mine===(r.side==='w')
 const replay=branch&&!overview&&!lab
 if(replay&&pos>0&&!states[pos].checking&&states[pos].evaluation==null&&!fenView.isGameOver()){
  const snap=states[pos],id=epoch,sign=fenView.turn()==='w'?1:-1
  snap.checking=true
  evaluate(snap.fen,13,1,300).then(([a])=>{
   snap.evaluation=a.score*sign
  }).catch(()=>{snap.evaluation='—'}).finally(()=>{
   if(id===epoch&&states[pos]===snap)sidebar()
  })
 }
 const score=lab?labScore:fenView.isCheckmate()?(fenView.turn()==='w'?-10000:10000):fenView.isDraw()||states[pos].draw?0:replay&&pos>0?states[pos].evaluation:!row?0:(pos===0?row.before:row.after)*(white?1:-1)
 const rail=$('meter')
 rail.hidden=false
 rail.className=flip?'reversed':''
 const shown=score==null?'…':score==='—'?score:displayEval(score)
 rail.style.setProperty('--fill',50+48*Math.tanh((Number(score)||0)/480)+'%')
 rail.title='White evaluation '+shown
 rail.setAttribute('aria-label',rail.title)
 rail.innerHTML='<i></i><b>'+shown+'</b>'
 $('board').querySelector('.moveBadge')?.remove()
 if(row&&!branch&&pos>0){
  const square=$('board').querySelector('[data-square="'+states[pos].uci.slice(2,4)+'"]')
  square?.insertAdjacentHTML('beforeend','<i class="moveBadge">'+badge(row.label)+'</i>')
 }
 side.className='inspecting'
 const back=r.fragment?smallBtn('review','My games'):smallBtn('report-'+r.match,'Overview')
 const top='<div class="bar"><h2>'+(overview?'Game review':lab?'Analysis board':branch?(branch==='offer'?'The sacrifice':branch==='reply'?'What went wrong':'Best line'):'Move review')+'</h2>'+(overview?smallBtn('review','My games'):back)+'</div>'
 if(overview){
  side.innerHTML=top+summary(r,positions(r))+(r.analysisVersion!==10?button('reanalyze-'+r.match,'Upgrade this review','refresh-ccw','outline wide upgrade'):'')+button('play',r.imported?'Play computer':'Play again','swords','outline wide')
  return
 }
 if(!row){side.innerHTML=top+'<p>No moves recorded.</p>';return}
 const title=lab?'White evaluation · '+shown:'Move '+pos+' of '+(states.length-1)
 const other=r.fragment?previousPositions().filter(t=>t.match===r.match&&t.id!==p.id&&t.archiveRow):[]
 const options=r.fragment?mainBtn('personal-'+p.id,'Retry move','rotate-ccw')+(other.length?secondary('savedMove-'+other[0].id,'Move '+other[0].move,'chevron-right'):''):(p?mainBtn('personal-'+p.id,'Retry move','rotate-ccw'):'')+(next?secondary('jump-'+next.i,'Next key move','chevron-right'):pos<states.length-1?secondary('see-'+(pos+1),'Continue','chevron-right'):secondary('report-'+r.match,'Finish review','check'))
 if(branch){
  side.innerHTML=top+'<div class="reviewNav"><b>'+title+'</b>'+(lab?smallBtn('lab','Reset'):button('pause',watching?'Pause':isLive()?'Replay':'Play',watching?'clock-3':'play'))+'</div>'+
    historyUI()+'<p class="coachText">'+(lab?labLine:branch==='offer'||branch==='reply'?row.reason:'Stockfish prefers '+row.best+'. Follow the sequence on the board.')+'</p>'+
    '<div class="reviewActions">'+mainBtn('jump-'+at,'Back to move','rotate-ccw')+(lab?'':secondary('lab','Try a line','swords'))+'</div>'
 }else{
  side.innerHTML=top+(pos?comment(r,row):'<p class="coachText">Starting position · '+clr(fenView.turn())+' to move</p>')+
   '<div class="reviewActions">'+options+'</div>'+
   '<div class="lineTools">'+(row.offer?button('offer','See sacrifice'):'')+(row.refute?.length&&critical(row)?button('refute','Show threat'):'')+button('branch','Best line')+button('lab','Try a line')+'</div>'+
   (r.fragment?'<p class="tiny archiveNote">Game '+r.match+' · Saved position only</p>':chart(r,pos-1))+historyUI()+'<button class="how" data-do="grades">What do the grades mean?</button>'
 }
 const list=side.querySelector('.record'),active=list?.querySelector('.live')
 if(active)list.scrollTop=active.offsetTop-list.clientHeight+active.offsetHeight+4
}
function explainGrades(){
 panel('Compass grades','<p>Find the turn. Play it better.</p><p>Stockfish checks both sides. The score next to a move is from the mover’s perspective. The board meter always shows White’s evaluation.</p>'+
 Object.entries(grades).map(([l,[,,detail]])=>'<div class="gradeDef">'+badge(l)+'<div><b>'+l+'</b><p>'+detail+'</p></div></div>').join('')+
 '<p class="tiny">Compass accuracy averages a score from 0 to 100 for each move. Losing the same amount matters more in a close game. Short engine searches can miss ideas. These grades are our estimates.</p>')
}
function lastGraded(){
 return mode==='game'&&db.liveGrades&&!ending&&!done?states.slice(0,pos+1).findLast(t=>t.color===botSide):null
}
function renderGrade(){
 const t=lastGraded()
 if(mode!=='game')return
 $('board').querySelector('.moveBadge')?.remove()
 if(!t?.label)return
 const square=t.uci.slice(2,4)
 if(fenView.get(square)?.color!==botSide)return
 $('board').querySelector('[data-square="'+square+'"]')?.insertAdjacentHTML('beforeend','<i class="moveBadge">'+badge(t.label)+'</i>')
}
function liveFeedback(){
 if(mode!=='game'||done||ending)return ''
 const t=lastGraded()
 const detail=t?.label?badge(t.label)+'<b style="color:'+grades[t.label][1]+'">'+t.label+'</b> · '+t.san:t?.failed?'See grades after the game':t?'Checking '+t.san+'…':'Move grades on'
 return '<div class="liveFeedback"><div role="status">'+(db.liveGrades?detail:'Grades after game')+'</div>'+button('gradeSwitch',db.liveGrades?'Hide grades':'Live grades')+'</div>'
}
async function gradeLast(){
 const id=epoch,index=states.findLastIndex(t=>t.color===botSide),t=states[index]
 if(!db.liveGrades||index<1||mode!=='game'||done||ending||t.label||t.pending)return
 const stale=()=>id!==epoch||mode!=='game'||!db.liveGrades||states[index]!==t
 t.pending=true
 try{
  const result=await analyze([states[index-1],t],botSide,()=>{},stale,true)
  if(stale())return
  if(result?.report[0])t.label=result.report[0].label
  else t.failed=true
 }catch{t.failed=true}
 finally{t.pending=false}
 if(stale())return
 if(t.label)persistGame()
 // Keep the board selection and any premove intact while the grade arrives.
 const card=side.querySelector('.liveFeedback')
 if(card)card.outerHTML=liveFeedback()
 const target=side.querySelector('[data-do="see-'+index+'"] .san')?.parentElement
 if(t.label&&target&&!target.querySelector('.stamp'))target.insertAdjacentHTML('beforeend',badge(t.label))
 renderGrade()
}
function previousPositions(){
 return db.personal.filter(p=>p.earlier||!byMatch(p.match)).sort((a,b)=>b.match-a.match||a.move-b.move)
}
function archivedItem(p){
 const t=p.archiveRow
 const description=pendingOld.has(p.id)?'Checking…':t?badge(t.label)+' '+t.label:'Grade move'
 return '<button class="item archived" data-do="archived-'+p.id+'"><span>Game '+p.match+' · Move '+p.move+'<small class="tiny">'+clr(p.side)+' played '+p.actual+'</small></span><span>'+description+'</span></button>'
}
const pendingOld=new Map()
function recover(p){
 if(p.archiveRow&&p.archiveVersion===10)return Promise.resolve()
 if(pendingOld.has(p.id))return pendingOld.get(p.id)
 const task=(async()=>{
  const g=new Chess(p.fen),m=g.move(p.actual)
  const result=await analyze([{fen:p.fen},{fen:g.fen(),san:m.san,uci:m.lan,color:p.side}],p.side,()=>{},()=>false)
  const row=result?.report[0]
  if(!row)throw Error('No evaluation')
  p.archiveRow=row;p.archiveMove=m.lan;p.archiveVersion=10;delete p.ungraded
  const retry=result.found[0]
  if(retry){
   for(const field of ['motif','gap','score','actualScore','followScore','original','line','hint','example','why','label','reply'])p[field]=retry[field]
  }
  save()
 })().catch(()=>{p.ungraded=true}).finally(()=>{
  pendingOld.delete(p.id)
  const old=dialog.querySelector('[data-do="archived-'+p.id+'"]')
  if(old)old.outerHTML=archivedItem(p)
 })
 pendingOld.set(p.id,task)
 return task
}
async function inspectOld(p){
 if(!p)return
 const id=epoch
 await recover(p)
 if(epoch!==id||!dialog.open||!dialog.querySelector('[data-do="archived-'+p.id+'"]'))return
 if(!p.archiveRow){panel('Move unavailable','<p>Stockfish couldn’t grade this position. The puzzle is still saved.</p>'+mainBtn('personal-'+p.id,'Open puzzle','puzzle'));return}
 inspect({match:p.match,fragment:p,side:p.side,start:p.fen,moves:[p.archiveMove],rows:[p.archiveRow]},0)
}

function canQueue(){
 return mode==='game'&&db.premove&&busy&&!ending&&!done&&!dialog.open&&isLive()&&game.turn()!==botSide
}
function cancelQueue(){
 if(!queued)return false
 queued='';board.highlight('');tools();sidebar()
 return true
}
function setQueue(a,b){
 const promote=game.get(a).type==='p'&&'18'.includes(b[1])
 queued=a+b+(promote?'q':'')
 board.highlight(queued);tools();sidebar()
}
function toast(str){$('toast').textContent=str;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),2100)}
function save(){
 try{
  if(localStorage.getItem(key)!==baseline){
   toast('Another tab has newer progress. Reload this tab to continue saving.')
   return
  }
  const next=JSON.stringify(db)
  localStorage.setItem(key,next);baseline=next
 }catch{if(!storeProblem)toast('Progress is available for this session only.');storeProblem=true}
}
function wake(){if(!db.sound)return;try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume()}catch{}}
function tick(capture=false){
 if(!audio||!db.sound)return
 const t=audio.currentTime
 for(const [hz,vol] of [[capture?285:382,.11],[capture?625:743,.05],[1100,.022]]){
 const o=audio.createOscillator(),gain=audio.createGain();o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*.65,t+.055)
 gain.gain.setValueAtTime(vol,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.085)
 o.connect(gain).connect(audio.destination);o.start(t);o.stop(t+.092)
 }
}
function theme(){const [a,b]=themes[db.colors];document.documentElement.style.setProperty('--cream',a);document.documentElement.style.setProperty('--wood',b)}
function navigation(active){
 const links=[['train','Puzzles','puzzle'],['picker','Library','layout-grid'],['play','Play','swords'],['review','Review','book-open'],['progress','Progress','chart-column']]
 return links.map(([a,l,i])=>button(a,l,i,active===a?'current':'').replace('<button ',active===a?'<button aria-current="page" ':'<button ')).join('')
}
function header(){
 $('nav').innerHTML=navigation(mode==='test'?'progress':mode==='puzzle'?'train':mode==='personal'||mode==='analysis'?'review':'play')
 $('account').innerHTML=icon('sound',db.sound?'Mute sounds':'Enable sounds',db.sound?'volume-2':'volume-x')+icon('settings','Settings','settings')
}
function tools(){
 if(queued){
  $('tools').innerHTML='<div class="queued" role="status">Premove · '+queued.slice(0,2)+' – '+queued.slice(2,4)+(queued[4]?' = Q':'')+'</div><span class="grow"></span>'+button('cancelqueue','Cancel','x')
  return
 }
 const t=board.currentTool()
 const tip=t==='circle'?'Tap a square':board.pending()?'Tap the end square':'Drag or tap two squares'
 const controls=button('arrow','Arrow','move-up-right')+button('circle','Circle','circle')+button('clear','Clear','eraser')+'<span class="grow"></span>'+icon('flip','Flip board','refresh-ccw')+icon('focus','Toggle board focus',document.body.classList.contains('focus')?'minimize':'maximize')
 $('tools').innerHTML=t?'<div class="drawingTip" role="status">'+ico(t==='circle'?'circle':'move-up-right')+tip+'</div><span class="grow"></span>'+button(t,'Cancel','x'):controls
}
function panel(title,content){
 if(watching){halt();sidebar()}
 stopAuto()
 cancelQueue()
 const section={'Puzzle library':'picker','Review':'review','Your progress':'progress'}[title]
 const repeat=dialog.open&&dialog.querySelector('h2')?.textContent===title
 const focus=repeat&&document.activeElement?.dataset.do,scroll=repeat?dialog.scrollTop:0
 dialog.className=section?'page '+section:title.startsWith('Play ')?'pairing':''
 const close=icon('close','Close','x')
 const mast='<header><div class="top">'+document.querySelector('header .brand').outerHTML+'<nav aria-label="Sections">'+navigation(section)+'</nav>'+button('close','Board','chevron-left','boardBack')+'</div></header>'
 const heading='<div class="bar heading"><h2 id="dialogTitle" tabindex="-1">'+title+'</h2>'+(section?'':close)+'</div>'
 dialog.innerHTML=section?mast+'<article>'+heading+content+'</article>':heading+content
 for(const option of dialog.querySelectorAll('.choices button,.levels button'))option.setAttribute('aria-pressed',option.classList.contains('active'))
 if(!dialog.open)dialog.showModal()
 const target=focus&&dialog.querySelector('[data-do="'+focus+'"]:enabled')
 ;(target||dialog.querySelector('h2')).focus({preventScroll:true})
 dialog.scrollTop=scroll
}

function message(str='',type=''){report=str;tone=type}
function append(m){
 const before=game.fen(),x=game.move(typeof m==='string'&&/^[a-h][1-8][a-h][1-8][qbrn]?$/.test(m)?decode(m):m)
 states.push({fen:game.fen(),uci:x.lan,san:x.san,number:before.split(' ')[5],color:x.color,draw:game.isThreefoldRepetition()})
 pos=states.length-1
 return x
}
function openPuzzle(p,practice=false,rest=[],source=0,initial=false,choice=null){
 if(!p)return
 stopAuto();reviewSet=rest;sourceReport=source
 reviewingDue=!!(db.schedule[p.id]?.due<=day())
 const origin=reviewingDue?dueChoice(p):choice||{kind:p.custom?'Game retry':db.scores[p.id]?'Practice':'Library',reason:p.custom?'You played '+p.actual+' on move '+p.move+' of Game '+p.match+'. Find a better continuation.':db.scores[p.id]?'You already solved this board. An early retry is practice only.':'You opened this position from the puzzle library.'}
 assignment={id:p.id,kind:origin.kind,reason:origin.reason,early:!reviewingDue&&!!db.scores[p.id]}
 if(!p.custom)db.pathChoice=assignment
 queued='';epoch++;busy=false;ending=false;dialog.close();document.body.classList.remove('focus')
 mode=p.custom?'personal':'puzzle';puzzle=p.custom?{...p}:p;done=false;ply=hint=mistakes=0
 assisted=(!reviewingDue&&!!db.assisted[p.id])||(!db.scores[p.id]&&practice)
 flip=p.side==='b';message()
 if(!p.custom)db.index=pack.indexOf(p)
 game=p.id==='04J3X'?new Chess():new Chess(p.pre||p.fen)
 pos=0;states=[{fen:game.fen(),uci:p.custom?p.last:''}]
 if(p.id==='04J3X')'e4 c5 Nc3 Nc6 Nf3 d6 Bb5 Qb6 Nd5 Qxb5'.split(' ').forEach(m=>append(m))
 else if(p.pre)append(p.last)
 base=pos;db.skipped=db.skipped.filter(id=>id!==p.id);if(!initial)save()
 header();paint();window.scrollTo(0,0)
}
function isLive(){return pos===states.length-1}
function ready(){if(mode==='analysis')return branch==='explore'&&!dialog.open&&!fenView.isGameOver();return !busy&&!done&&!ending&&isLive()&&!dialog.open&&(mode!=='game'||game.turn()===botSide)}
function paint(slide=false,keep=false){
 if(mode!=='analysis'){halt();$('meter').hidden=true;$('board').querySelector('.moveBadge')?.remove()}
 const snapshot=states[pos];fenView=isLive()?game:new Chess(snapshot.fen)
 const squares=new Map()
 board.render(fenView,snapshot.uci,{settings:db,flip,slide,keep,wake,tools,ready:()=>ready()||canQueue(),canQueue,cancelQueue,queued,
  carry:slide?.carry,
  mine:s=>fenView.get(s)?.color===(mode==='game'?botSide:fenView.turn()),
  moves:s=>{
   if(canQueue())return candidates(game,s)
   if(!squares.has(s)){
    const list=fenView.moves({square:s,verbose:true})
    const targets=list.map(m=>m.to)
    for(const m of list){
     if(m.isKingsideCastle())targets.push('h'+s[1])
     if(m.isQueensideCastle())targets.push('a'+s[1])
    }
    squares.set(s,[...new Set(targets)])
   }
   return squares.get(s)
  },
  move:(a,b,animated)=>{
   if(fenView.get(a)?.type==='k'&&fenView.get(b)?.color===fenView.get(a)?.color)b=castleTarget(a,b)
   if(!b)return
   if(canQueue()){setQueue(a,b);return}
   if(fenView.get(a)?.type==='p'&&'18'.includes(b[1])){
    promotion={a,b,animated};panel('Promote pawn','<div class="promote">'+['Q','R','B','N'].map(t=>button('promote-'+t,board.piece(fenView.turn()+t))).join('')+'</div>')
   }else submit(a+b,animated)
  }})
 tools();sidebar()
}
let promotion
function historyUI(){
 const rows=[]
 for(let i=1;i<states.length;i++){
  const s=states[i];let row=rows.at(-1)
  if(!row||row.n!==s.number){row={n:s.number};rows.push(row)}
  const grade=mode==='analysis'&&!branch?activeReport.rows[i-1]?.label:mode==='game'&&db.liveGrades?s.label:null
  row[s.color]=button('see-'+i,'<span class="san">'+s.san+'</span>'+(grade?badge(grade):''),'',pos===i?'live':'',busy)
 }
 const html=rows.map(r=>'<div><span>'+r.n+'.</span>'+(r.w||'<span>…</span>')+(r.b||'')+'</div>').join('')
 return '<div class="moves"><div class="notation"><span>#</span><span>White</span><span>Black</span></div><div class="record">'+(html||'<div style="display:block;padding:9px 14px;height:auto" class="tiny">No moves yet</div>')+'</div><div class="controls">'+
 icon('see-0','First position','chevron-first',false,busy||!pos)+icon('see-'+(pos-1),'Previous move','chevron-left',false,busy||!pos)+icon('see-'+(pos+1),'Next move','chevron-right',false,busy||isLive())+icon('see-'+(states.length-1),'Latest position','chevron-last',false,busy||isLive())+'</div></div>'
}
function sidebar(){
 if(mode==='test'){testPanel();return}
 if(mode==='analysis'){analysisPanel();return}
 side.classList.remove('inspecting');renderGrade()
 const live=isLive(),isGame=mode==='game',i=db.index,p=puzzle,me=fenView.turn(),personal=mode==='personal'
 let actions='',label='',right='',title=clr(me)+' to move',text=report,head=board.piece(me+'K','turnIcon '+me)
 if(isGame){
  label=(ending||done)&&activeReport?.imported?'PGN · '+clr(botSide):'Stockfish <span class="tiny">· '+eloText(level)+'</span>';right=ending||done?'':button('enablepre','Premoves <i></i>','','preToggle '+(db.premove?'on':''))
  text=problem||reviewProgress||report||(game.inCheck()?'Your king is in check.':'Playing as '+clr(botSide))
  if(busy&&!ending){
   title='Computer thinking'
   if(db.premove)text=queued?'Premove queued':'Queue your next move.'
  }
  if(ending||done){
   title=gameEnd;head=ico('flag')
   if(ending){
    title='Analyzing game';text=reviewProgress||'Saving moves…'
    if(activeReport?.imported)actions=secondary('stopImport','Stop analysis','x')
   }
   if(!ending&&activeReport)actions=mainBtn('report-'+activeReport.match,activeReport.rows?'Game report':'Retry analysis','chart-column')+secondary('setup','New game','swords')
  }else{
   if(problem)actions+=mainBtn('retrybot','Retry computer','refresh-ccw')
   actions+='<div class="shortrow takeback">'+secondary('undo','Undo','rotate-ccw',!states.some(t=>t.color===botSide))+mainBtn('end','Finish & review','flag',states.length<2)+'</div>'
  }
 }else{
  const fav=db.stars.includes(p.id)
  label=personal?'From your games':'Puzzle '+num(i+1)+' <span class="tiny">of 50</span>'
  if(reviewingDue&&!sourceReport)label='Daily review <span class="tiny">· '+(personal?'Game '+p.match:'Puzzle '+num(i+1))+'</span>'
  right=icon('star',fav?'Remove bookmark':'Bookmark puzzle',fav?'bookmark-check':'bookmark',fav)+icon('picker','Browse all 50 puzzles','layout-grid')
  if(!text)text=personal?'Game '+p.match+' · Move '+p.move+' · '+(p.line.length>1?'Find two moves.':'Find a stronger move.'):'Find the best move.'
  if(done){
   head=ico('circle-check');title=assisted?'Practice complete':'Puzzle solved'
   actions=mainBtn('next',reviewSet.length?'Next review':sourceReport?'Back to report':personal&&!reviewingDue?'Back to review':!hasNext()?'View progress':'Next puzzle',personal?'book-open':'puzzle')+
   '<div class="shortrow">'+secondary('again','Retry','rotate-ccw')+(game.isGameOver()?'':secondary('continue','Play on','swords'))+'</div>'
  }else{
   actions=mainBtn('hint',['Hint','More help','Show move'][hint],'lightbulb',busy)+secondary(sourceReport&&!reviewSet.length?'report-'+sourceReport:personal&&!reviewingDue&&!reviewSet.length?'review':'skip',sourceReport&&!reviewSet.length?'Back to report':personal&&!reviewingDue&&!reviewSet.length?'Back to review':'Skip',personal?'book-open':'skip-forward',busy)
   if(!busy&&(mistakes||hint))actions+=smallBtn('again','Restart puzzle')
  }
 }
 if(!isGame&&live&&done&&!reviewSet.length&&different(db,pack,p)){
  actions+=button('similar-'+p.id,'Try a different position','layers','study')
 }
 if(!isGame&&live&&done&&!personal&&!reviewSet.length&&status(db,bank).offer){
  actions+=button('test',db.tests?.active?'Resume skill test':'Try an unseen skill test','target','outline testOffer')
 }
 if(personal&&live&&(done||mistakes)&&byMatch(p.match)?.rows){
  actions+=button('study-'+p.match+'-'+p.idx,'Play through best line','play','study')
 }
 if(!live){head=ico('clock-3');title='Move history';text='Return to the latest position to continue.';actions=mainBtn('live','Latest position','clock-3')}
 const training=!isGame&&live
 const stepCount=training?Math.ceil(p.line.length/2):0
 const step=training?Math.min(stepCount,Math.floor(ply/2)+1):0
 const feedback=training?(done?'complete':tone==='notice'?'retry':hint&&tone==='good'?'hint':tone==='good'?'correct':''):''
 const signal={retry:'Try again',hint:'Hint',correct:'Correct',complete:p.motif}[feedback]
 const detail=training?'<div class="lesson">'+(personal?'Game '+p.match:p.phase+' · '+tier(i))+'<span>'+(done?'Finished':'Move '+step+' of '+stepCount)+'</span></div>':''
 let why=''
 if(training&&!done){
  const title=['Related practice','Challenge','Practice'].includes(assignment.kind)?assignment.kind:'Why this puzzle?'
  why=button('why',title,'info','whyLink')
 }
 if(training&&done){
  const when=db.schedule[p.id].due-day()
  const result=p.custom?'Game practice':assignment.early&&!assisted?'Practice only':skill(db,pack,p.motif).label
  why='<div class="evidence">'+result+' · Review '+(when<=0?'due':when===1?'tomorrow':'in '+when+' days')+'</div>'
 }
 const feedbackText=signal?'<strong class="signal">'+signal+'</strong>':''
 side.innerHTML='<div class="bar"><div class="eyebrow">'+label+'</div><div class="group">'+right+'</div></div>'+
 '<div class="turnBlock '+feedback+'">'+detail+'<div class="flex '+(done&&live?'good':'')+'">'+head+'<h1>'+title+'</h1></div><p class="blurb" role="status">'+feedbackText+(feedback==='retry'?text.replace(/^Try again\. /,''):text)+'</p>'+why+'</div>'+liveFeedback()+historyUI()+'<div class="actions">'+actions+'</div>'
 side.classList.toggle('playing',isGame&&!done);side.classList.toggle('reviewing',!live);side.classList.toggle('complete',done&&live)
 side.querySelector('.preToggle')?.setAttribute('aria-pressed',String(db.premove))
 if(live&&!isGame&&!done&&!busy&&!mistakes&&!hint){
  const dueNow=due(db,pack),today=daily(db)
  const tag=dueNow.length?dueNow.length+' due':'Today · '+today.ids.length+' solved'
  side.insertAdjacentHTML('beforeend','<div class="dailyBar">'+button('practice',tag,'list-clock')+button('auto','Auto-next '+(db.auto==='Off'?'off':'on'),'','autoBtn'+(db.auto==='Off'?' off':''))+'</div>')
 }
 const list=side.querySelector('.record'),active=list.querySelector('.live')
 if(active)list.scrollTop=active.offsetTop-list.clientHeight+active.offsetHeight+4
}
function help(){miss(db,puzzle);reviewSoon(db,puzzle);assisted=true;db.assisted[puzzle.id]=true;save()}
function clue(){
 const u=puzzle.line[ply],s=u.slice(0,2),a=new Chess(game.fen()).move(decode(u))
 const role=({b:'bishop',n:'knight',p:'pawn',r:'rook',q:'queen',k:'king'})[a.piece]
 return [ply===0?puzzle.hint:a.san.includes('+')||a.san.includes('#')?'Look for a forcing check.':a.captured?'Which capture would improve your position?':'Look for a move that improves your position without a check.',
 'Look at the '+role+' on '+s+'.','Play '+a.san+'.']
}
function demonstrate(){
 help();const hints=clue();message(hints[hint],'good')
 if(hint===2)board.marker(puzzle.line[ply]);else hint++
 sidebar()
}
async function submit(u,slide){
 if(!ready())return
 if(mode==='analysis'){explore(u,slide);return}
 if(mode==='test'){moveCheck(u,slide);return}
 if(mode==='game'){
  tick(!!append(u).captured);message();persistGame();paint({drop:!slide});reply();gradeLast();return
 }
 const p=puzzle,judge=new Chess(game.fen()),trial=judge.move(decode(u)),mate=judge.isCheckmate(),step=ply/2
 let alternate=false,replyMove='',triedScore
 if(p.custom&&u!==p.line[ply]&&!mate&&(ply>0||u!==p.original)&&Number.isFinite(p.score)){
  const id=epoch
  busy=true;message('Checking your move…');sidebar()
  try{
   const answer=judge.isDraw()?{score:0,line:[]}:(await evaluate(judge.fen(),13,1,320))[0]
   if(id!==epoch)return
   triedScore=-answer.score
   alternate=-answer.score>=(ply?p.followScore:p.score)-30&&(ply>0||-answer.score>p.actualScore)
   if(answer.line.length)replyMove=new Chess(judge.fen()).move(decode(answer.line[0])).san
  }catch{
   if(id!==epoch)return
   busy=false;message('Could not verify that move. Try again.','notice');sidebar();return
  }
  busy=false
 }
 if(u!==p.line[ply]&&!mate&&!alternate){
  help();mistakes++;board.wrong(u.slice(2,4))
  const response=p.miss?.[step]?.[u]
  let prefix='Try again. '
  if(response)prefix='After '+trial.san+', '+clr(judge.turn())+' can play '+judge.move(decode(response)).san+'. '
  const feedback=step===0&&p.id==='04J3X'?(u==='d5f6'?'Three pieces can take the knight on f6. Look for a check that also attacks the queen.':trial.san.includes('+')?p.tips[0]:'That gives the queen time to escape. Can you attack her while forcing the king to move?'):p.tips?.[step]||clue()[0]
  message(prefix+feedback,'notice');sidebar()
  if(p.custom&&p.example){
   const reply=replyMove?'After '+trial.san+', '+clr(judge.turn())+' can play '+replyMove+'. ':''
   const target=ply?p.followScore:p.score
   const improved=!ply&&p.actualScore< -9000&&triedScore>=-9000
   const detail=improved?trial.san+' avoids the forced mate. ':ply?'Check the follow-up. ':''
   const scores=triedScore==null?p.why+' ':'Your evaluation is '+displayEval(triedScore)+'. The best line gives '+displayEval(target)+'. '
   message(detail+reply+scores+'Best line · '+p.example,'notice');sidebar()
  }else if(p.custom)checkAlternative(u,trial,judge,epoch,mistakes)
  return
 }
 const m=append(u);tick(!!m.captured);ply++;hint=0
 if(ply===p.line.length||mate||alternate){
  document.body.classList.remove('focus');done=true;busy=false;record(db,p,assisted,day(),reviewingDue);delete db.assisted[p.id];track(db,p,reviewingDue);schedule(db,p,assisted);save()
  message((p.custom&&u!==p.line[ply-1]?trial.san+' also works. ':'')+p.why+(p.custom&&p.example?' Best line · '+p.example:p.custom?' You originally played '+p.actual+'.':''));paint({drop:!slide});startAuto();return
 }
 busy=true;message('Watch the reply.','good');paint({drop:!slide})
 const token=epoch
 setTimeout(()=>{
  if(epoch!==token)return
  let z=append(p.line[ply++]);tick(!!z.captured);busy=false;message('Your turn. Find the next move.');paint({})
 },Math.max(150,duration(db)+65))
}
async function checkAlternative(u,trial,g,id,n){
 try{
  const a=(await evaluate(g.fen(),11,1))[0]
  if(id!==epoch||done||mistakes!==n||hint)return
  const back=g.move(decode(a.line[0]))
  message('After '+trial.san+', '+clr(back.color)+' can play '+back.san+'. '+puzzle.hint,'notice');sidebar()
 }catch{}
}
function skip(){
 const p=puzzle
 if(reviewingDue||reviewSet.length){
  if(!daily(db).skips.includes(p.id))daily(db).skips.push(p.id)
  daily(db).lastReview=true
 }else{
  daily(db).lastReview=false
  if(!db.skipped.includes(p.id))db.skipped.push(p.id)
 }
 save()
 if(reviewSet.length){advance();return}
 const next=nextChoice(p)
 if(next&&db.skipped.includes(next.p.id))db.skipped=[]
 openChoice(next)
}
let reveal=false
function explainChoice(){
 const p=puzzle,old=db.scores[p.id]
 const history=old?'You solved this '+old.count+' time'+(old.count===1?'':'s')+'. Your first solve was '+(old.clean?'unaided.':'assisted.'):db.assisted[p.id]?'You used help or missed a move on this board.':'You haven’t solved this position yet.'
 panel('Why this puzzle?', '<p class="whyText"></p><div class="box">'+history+'</div><div class="actions">'+mainBtn('returnBoard','Back to board','chevron-left')+'</div>')
 dialog.querySelector('.whyText').textContent=assignment.reason
}
function similar(id){
 const source=byId(id)||bank.find(p=>p.id===id),p=different(db,pack,source)
 if(!p){toast('No other position is available for this theme.');return}
 const origin=bank.includes(source)?'the skill from your last test':source.custom?'a related idea from Game '+source.match+', move '+source.move:'the same pattern as puzzle '+num(pack.indexOf(source)+1)
 openChoice({p,kind:'Related practice',reason:'You chose another board to practice '+origin+'.'+(db.scores[p.id]?' You’ve practiced this one before.':'')})
}

function counts(items){
 const solved=items.filter(p=>db.scores[p.id]),clean=solved.filter(p=>db.scores[p.id].clean).length
 return {total:items.length,solved:solved.length,clean,help:solved.length-clean}
}
function trackRow(label,items){
 const n=counts(items)
 return '<div class="phase"><div class="bar"><b>'+label+'</b><span>'+n.solved+' / '+n.total+' solved</span></div><div class="track"><i style="width:'+100*n.clean/n.total+'%"></i><i style="width:'+100*n.help/n.total+'%"></i></div><div class="tiny">'+n.clean+' unaided · '+n.help+' assisted</div></div>'
}
function picker(){
 const arr=pack.map((p,j)=>({...p,j})).filter(p=>filter==='All'||p.phase===filter)
 const n=counts(arr)
 let html='<div class="shelf">'+choice(['All','Opening','Middlegame','Endgame'],filter,'filter')+button('motifs',reveal?'Hide themes':'Show themes','eye','reveal')+'</div>'
 html+='<p class="tiny">'+n.solved+' of '+n.total+' solved · '+n.clean+' unaided · '+n.help+' assisted</p>'
 for(let k=0;k<5;k++){
  const part=arr.filter(p=>Math.floor(p.j/10)===k)
  if(!part.length)continue
  html+='<section><div class="bar"><h3><em>'+num(k+1)+'</em> '+tier(k*10)+'</h3><span class="tiny">'+counts(part).solved+' / '+part.length+' solved</span></div><div class="cards">'+part.map(p=>{
   const score=db.scores[p.id],status=score?score.clean?'Unaided':'Assisted':db.assisted[p.id]?'Started':'Unsolved'
   const moves=(p.line.length+1)/2,selected=p.j===db.index
   return button('puzzle-'+p.j,'<strong>'+num(p.j+1)+'</strong><small>'+moves+' move'+(moves===1?'':'s')+'</small><small class="status">'+status+'</small>'+(selected?'<span class="currentTile">Selected</span>':'')+(reveal?'<small>'+p.motif+'</small>':'')+(db.stars.includes(p.id)?ico('bookmark'):'') , '',(selected?'selected ':'')+(score?score.clean?'done':'assisted':''))
  }).join('')+'</div></section>'
 }
 panel('Puzzle library',html)
}

function choice(items,val,key){return '<div class="choices">'+items.map((t,i)=>button(key+'-'+i,t,'',t===val?'active':'')).join('')+'</div>'}
function seek(to){
 stopAuto();halt()
 if(busy||to<0||to>=states.length||to===pos)return
 if(mode==='analysis'&&branch==='overview'){inspect(activeReport,Math.max(0,to-1));return}
 const from=pos
 pos=to
 const step=Math.abs(to-from)===1
 paint(step?{uci:states[Math.max(from,to)].uci,reverse:to<from}:false)
 if(mode==='analysis'&&branch==='explore')checkLab()
}
function lead(){
 const amount=due(db,pack).length,n=Math.min(5,amount),d=daily(db)
 const action=amount?mainBtn('due','Review '+n+' position'+(n===1?'':'s'),'play'):mode==='puzzle'&&!done?mainBtn('returnBoard','Resume puzzle','play'):mainBtn('picker','Browse library','layout-grid')
 return '<div class="today"><div><h3>'+(amount?amount+' due today':'No reviews due')+'</h3><p>'+d.ids.length+' solved today · '+d.reviewed.length+' reviewed</p></div>'+action+'</div>'
}
function skillCard(t){
 const members=pack.filter(p=>p.motif===t.topic)
 const current=mode==='puzzle'&&puzzle?.motif===t.topic?puzzle:members.filter(p=>db.assisted[p.id]||db.scores[p.id]).sort((a,b)=>(db.scores[b.id]?.last||0)-(db.scores[a.id]?.last||0))[0]
 const next=members.filter(p=>db.schedule[p.id]?.due<=day()).sort((a,b)=>db.schedule[a.id].due-db.schedule[b.id].due)[0]
 const fresh=current&&different(db,pack,current)
 const n=t.next-day()
 const status=t.due?t.due+' due now':Number.isFinite(n)?n===1?'Review tomorrow':'Review in '+n+' days':''
 const action=next?button('puzzle-'+pack.indexOf(next),'Review now','list-clock','reveal'):fresh?button('similar-'+current.id,db.scores[fresh.id]?'Practice another':'Try another','layers','reveal'):''
 const totals=counts(members)
 const evidence=[['Boards',t.boards,2],['Days',t.days,3],['Recall',+t.retained,1]]
 return '<div class="skillCard"><div class="bar"><b>'+t.topic+'</b><span class="stage '+(t.mastered?'earned':t.needs?'revisit':'')+'">'+t.label+'</span></div><div class="tiny">'+totals.solved+' of '+totals.total+' solved · '+totals.clean+' unaided · '+totals.help+' assisted</div><div class="proof">'+evidence.map(([label,num,total])=>'<div><span>'+label+'</span> '+Math.min(total,num)+'/'+total+'<div class="track"><i style="width:'+Math.min(100,100*num/total)+'%"></i></div></div>').join('')+'</div><div class="bar"><span class="tiny">'+status+'</span>'+action+'</div></div>'
}
function importPanel(){
 panel('Import a game','<p>Paste a single game or open a PGN file. Analysis runs on this device.</p>'+
 '<label class="fileLabel">Open PGN file<input type="file" id="pgnFile" accept=".pgn,.txt,application/x-chess-pgn,text/plain"></label>'+
 '<label for="pgnText" class="tiny">Game notation</label><textarea id="pgnText" spellcheck="false" autocorrect="off" autocapitalize="off" placeholder="1. e4 e5 2. Nf3 Nc6 …"></textarea>'+
 '<div id="pgnError" role="alert"></div><div id="previewGame"></div>'+
 '<div class="actions">'+mainBtn('previewGame','Check game','book-open')+secondary('review','Back to review','chevron-left')+'</div>')
 const input=$('pgnText'),file=$('pgnFile')
 input.oninput=()=>{file.value='';clearPreview()}
 file.onchange=async()=>{
  const f=file.files[0]
  if(!f)return
  clearPreview();input.value=''
  if(f.size>maxBytes){$('pgnError').textContent='Choose one game under 512 KB.';return}
  try{
   const text=await f.text()
   if(input.isConnected&&f===file.files[0]){input.value=text;previewGame()}
  }catch{if(input.isConnected)$('pgnError').textContent='Couldn’t read this file. Try pasting the game.'}
 }
}
function clearPreview(){
 $('previewGame').replaceChildren();$('pgnError').textContent=''
 dialog.querySelector('[data-do="previewGame"]').hidden=false
}
function previewGame(){
 clearPreview()
 let parsed
 try{parsed=readGame($('pgnText').value)}
 catch(err){$('pgnError').textContent=err.message;return}
 const preview=$('previewGame')
 dialog.querySelector('[data-do="previewGame"]').hidden=true
 preview.innerHTML='<p class="tiny"></p><p class="sample"></p><h3>Which color did you play?</h3><div class="shortrow sides"></div><div id="pgnStart"></div>'
 preview.firstChild.textContent=parsed.moves.length+' individual moves · '+(parsed.result==='*'?'No result':parsed.result)
 preview.querySelector('.sample').textContent=parsed.preview+(parsed.moves.length>8?' …':'')
 for(const c of ['w','b']){
  const b=document.createElement('button')
  b.className='outline';b.setAttribute('aria-pressed','false')
  b.innerHTML=board.piece(c+'K','turnIcon '+c)+'<span></span>'
  b.lastChild.textContent=clr(c)
  const name=c==='w'?parsed.white:parsed.black
  if(name){const tag=document.createElement('small');tag.textContent=name;b.lastChild.append(tag)}
  b.disabled=parsed.moves.length===1&&c!==parsed.first
  preview.querySelector('.sides').append(b)
  b.onclick=()=>{
   for(const other of preview.querySelectorAll('.sides button'))other.setAttribute('aria-pressed',String(b===other))
   const {existing,entry}=forSide(parsed,c,db.reports)
   const start=$('pgnStart')
   start.innerHTML=existing?'<p class="tiny">Already saved as Game '+existing.match+'.</p>'+mainBtn('report-'+existing.match,'Open saved game','book-open'):
    '<p class="tiny">Only your mistakes will become puzzles. Keep this tab open during analysis.</p>'+mainBtn('analyzePgn','Analyze as '+clr(c),'chart-column')
   if(entry)start.querySelector('button').onclick=event=>{
    event.stopPropagation()
    if(ending)return
    restore(entry);botSide=entry.side;flip=botSide==='b';mode='game';header()
    finish(entry.reason,null,entry)
   }
   start.scrollIntoView({block:'nearest'})
  }
 }
 preview.scrollIntoView({block:'nearest'})
}
function testCard(){
 if(!bank.length)return '<div class="box"><h3>Skill tests unavailable</h3><p>Check that tests.json is installed and reload.</p></div>'
 const {current,results,available,remaining}=status(db,bank)
 const won=results.filter(r=>r.outcome==='Passed').length
 const note=current?'Resume your unfinished test.':!available.length?'All test positions completed.':!remaining?'Your next test is ready.':'Next reminder after '+remaining+' more library solve'+(remaining===1?'':'s')+'.'
 const recent=results.slice().reverse().map(r=>'<div class="testRow"><span>'+r.topic+'</span><b class="'+(r.outcome==='Passed'?'pass':'')+'">'+r.outcome+'</b></div>').join('')
 return '<div class="box checkCard"><div class="bar"><h3>Unseen skill test</h3><b>'+(results.length?won+' / '+results.length+' passed':'Not started')+'</b></div><p>One new board. Solve the full line without hints. A miss or reveal ends the test.</p><p class="tiny">'+note+'</p>'+
 (available.length?mainBtn('test',current?'Resume test':'Start test','target'):'')+
 (recent?'<details class="rules"><summary>Test history · '+results.length+' of '+bank.length+'</summary>'+recent+'</details>':'')+'</div>'
}
function startCheck(){
 if(mode==='test'&&busy){dialog.close();return}
 const p=startTest(db,bank,pack)
 if(!p)return progress()
 stopAuto();halt();epoch++;reviewSet=[];sourceReport=0;queued='';busy=done=ending=false
 dialog.close();document.body.classList.remove('focus')
 mode='test';puzzle=p;flip=p.side==='b';message();testResult=null
 game=new Chess(p.fen);pos=base=0;states=[{fen:p.fen,uci:p.last}]
 ply=db.tests.active.ply
 for(let j=0;j<ply;j++)append(p.line[j])
 save();header();paint();window.scrollTo(0,0)
}
let testResult=null
function endCheck(outcome,played=''){
 if(mode!=='test'||done||busy)return
 finishTest(db,puzzle,outcome,played);save()
 testResult={outcome,played};done=true
 const at=pos
 if(outcome!=='Passed'){
  for(const u of puzzle.line.slice(ply))append(u)
  pos=at
 }
 paint(outcome==='Passed'?{}:false)
}
function moveCheck(u,slide){
 const m=new Chess(game.fen()).move(decode(u))
 if(u!==puzzle.line[ply]&&!m.san.endsWith('#')){
  endCheck('Missed',m.san);board.wrong(u.slice(2,4));return
 }
 tick(!!append(u).captured);ply++
 if(ply===puzzle.line.length||m.san.endsWith('#')){endCheck('Passed');return}
 busy=true;paint({drop:!slide})
 const id=epoch
 setTimeout(()=>{
  if(epoch!==id)return
  tick(!!append(puzzle.line[ply++]).captured)
  db.tests.active.ply=ply;save();busy=false;paint({})
 },Math.max(150,duration(db)+65))
}
function testPanel(){
 side.className=done?'complete':''
 const pass=testResult?.outcome==='Passed'
 const title=done?pass?'Passed unaided':testResult.outcome==='Revealed'?'Line revealed':'You played '+testResult.played:busy?'Watch the reply':clr(game.turn())+' to move'
 const sub=done?puzzle.motif:'Move '+Math.min(Math.ceil(puzzle.line.length/2),1+Math.floor(ply/2))+' of '+Math.ceil(puzzle.line.length/2)
 const text=done?puzzle.why:!isLive()?'Return to the latest position to continue.':'Find the best line. Your first attempt counts.'
 const line=done?'<div class="testLine">'+(testResult.outcome==='Missed'?'Missed · ':'')+'Best line · '+puzzle.san.join(' ')+'</div>':''
 const actions=done?(!isLive()?mainBtn('see-'+(pos+1),'Step through line','chevron-right'):secondary('see-0','Replay line','rotate-ccw'))+(different(db,pack,puzzle)?secondary('similar-'+puzzle.id,'Practice this skill','layers'):'')+smallBtn('progress','See results'):
 !isLive()?mainBtn('live','Latest position','clock-3'):secondary('revealTest','Reveal & end test','eye',busy)+smallBtn('train','Save for later')
 side.innerHTML='<div class="bar"><div class="eyebrow">Skill test</div><span class="tiny">'+sub+'</span></div><div class="turnBlock '+(pass?'complete':done?'retry':'')+'"><h1>'+title+'</h1><p class="blurb" role="status">'+text+'</p>'+line+'</div>'+historyUI()+'<div class="actions">'+actions+'</div>'
}

function progress(){
 const n=counts(pack),phases=['Opening','Middlegame','Endgame']
 const all=skills(db,pack)
 const practiced=all.filter(t=>t.seen).sort((a,b)=>b.due-a.due||b.needs-a.needs||Number(a.mastered)-Number(b.mastered))
 const overall='<div class="stats">'+[[n.solved+' / '+n.total,'Solved'],[n.clean,'Unaided'],[n.help,'Assisted']].map(([v,l])=>'<div><b>'+v+'</b><span>'+l+'</span></div>').join('')+'</div>'
 const rules='<details class="rules"><summary>How mastery works</summary><p>Solve at least two different boards in a skill and earn unaided credit on three separate days. Recall means solving a previously unaided board again when its review is due.</p><p>Only first solves and due reviews count. A hint or miss puts the skill back in review until you solve that position unaided when due. Early retries are practice.</p><p>First-solve totals keep your earlier results. Skill evidence starts with this update. Game retries are tracked separately.</p></details>'
 const mastery='<section><div class="bar"><h3>Skill mastery</h3><span class="stage earned">'+practiced.filter(t=>t.mastered).length+' / '+all.length+' mastered</span></div>'+rules+(practiced.map(skillCard).join('')||'<p>Finish a puzzle to start tracking its skill.</p>')+'</section>'
 panel('Your progress',lead()+'<div class="columns"><section>'+testCard()+'<h3>Puzzle library</h3>'+overall+'<p class="tiny">Your first solve sets the result. A hint or a missed move counts as assisted.</p>'+phases.map(t=>trackRow(t,pack.filter(p=>p.phase===t))).join('')+'<div class="box"><h3>From your games</h3><p>'+db.reports.filter(r=>r.rows).length+' saved reports · '+db.personal.length+' practice positions</p>'+button('review','View games','book-open','reveal')+'</div></section>'+mastery+'</div><p class="foot">Saved in this browser on this device.</p>')
}

function review(){
 const tags=['Game','Assisted','Saved'],today=daily(db)
 const readyNow=due(db,pack),catalog=[...db.personal,...pack]
 const future=catalog.filter(p=>db.schedule[p.id]?.due>day()).sort((a,b)=>db.schedule[a.id].due-db.schedule[b.id].due)
 const puzzleRow=p=>{
  const i=pack.indexOf(p),when=db.schedule[p.id]?.due-day()
  const time=!Number.isFinite(when)?'':when<=0?'Due':when===1?'Tomorrow':'In '+when+' days'
  return button(p.custom?'personal-'+p.id:'puzzle-'+i,'<span>'+(p.custom?'Game '+p.match+' · Move '+p.move:'Puzzle '+num(i+1))+'<span class="tiny">'+(p.custom?clr(p.side)+' to move':p.phase+' · '+tier(i))+'</span></span><small>'+time+'</small>','','item')
 }
 let html=(reviewTab==='Game'&&readyNow.length?lead():'')+choice(['My games','Daily review','Saved'],['My games','Daily review','Saved'][tags.indexOf(reviewTab)],'tab')
 if(reviewTab==='Game'){
  html+=button('import','Import PGN','book-open','outline importLink')
  if(db.game?.moves?.length&&!ending)html+='<div class="box"><h3>Unfinished game</h3><p>'+clr(db.game.side)+' · '+eloText(db.game.level)+'</p><div class="actions">'+mainBtn('resume','Resume','play')+secondary('endSaved','Finish & review','flag')+'</div></div>'
  const latest=db.reports[0]
  if(latest){
   const count=latest.rows?.filter(t=>t.mine&&t.label==='Blunder').length
   const retries=positions(latest),first=retries[0]
   html+='<div class="box latest"><div><span class="tiny">'+gameTitle(latest)+'</span><h3>'+(latest.rows?(count===0?'No blunders by you':count+' blunder'+(count===1?'':'s')+' by you'):'Analysis pending')+'</h3>'+(first?'<p>Biggest opportunity · Move '+first.move+' ('+first.actual+')</p>':'')+'</div><div class="reportLinks">'+(first?mainBtn('drill-'+latest.match,'Retry '+retries.length+' position'+(retries.length===1?'':'s'),'rotate-ccw'):'')+(first?secondary:mainBtn)('report-'+latest.match,latest.rows?'View move grades':'Continue analysis','chart-column')+'</div></div>'
  }

  const focus=weakness(db.reports)
  const example=focus&&db.personal.find(p=>p.motif===focus[0])
  if(example&&focus[1]>=2){
   const related=different(db,pack,example)
   html+='<div class="box"><h3>'+focus[0]+'</h3><p>'+focus[1]+' chances to improve across your last '+Math.min(10,db.reports.length)+' games.</p>'+(related?button('similar-'+example.id,'Try a different position','layers','outline wide'):'')+button('weak','Revisit game positions','rotate-ccw','reveal')+'</div>'
  }
  const old=previousPositions()
  if(db.reports.length>1)html+='<h3 class="section">Past games</h3>'+db.reports.slice(1).map(reportRow).join('')
  if(old.length){
   if(!ending&&mode!=='game')old.filter(t=>t.match===old[0].match&&!t.ungraded).slice(0,5).forEach(recover)
   html+='<h3 class="section">Saved move grades</h3><p class="tiny">Only these positions were saved from earlier games. Tap a move to see its grade and replay it.</p>'+old.map(archivedItem).join('')
  }
  if(!db.reports.length&&!old.length&&!db.game?.moves?.length)html+='<div class="box"><h3>Live move grades</h3><p>Play against Stockfish to see each move graded. Choose Finish &amp; review to see your blunders and try them again.</p><p class="tiny">Games are saved in the browser where you played.</p></div>'
 }else if(reviewTab==='Assisted'){
  html+='<div class="box"><h3>'+(readyNow.length?readyNow.length+' due today':'All caught up')+'</h3><p>'+today.reviewed.length+' reviewed today · '+today.ids.length+' total solved today</p>'+
   (readyNow.length?mainBtn('due','Start '+Math.min(5,readyNow.length)+' review'+(readyNow.length===1?'':'s'),'play'):'')+'</div>'+
   '<p class="tiny">A miss or hint brings a position back tomorrow. Clean reviews return after 4, 10, 21 and 45 days.</p>'+readyNow.map(puzzleRow).join('')
  if(future.length)html+='<h3 class="section">Coming up</h3>'+future.map(puzzleRow).join('')
 }else{
  const items=catalog.filter(p=>db.stars.includes(p.id))
  html+=items.map(puzzleRow).join('')||'<div class="box">Bookmark a puzzle to save it here.</div>'
 }
 panel('Review',html+'<div class="actions">'+(reviewTab==='Game'?(db.reports.length||readyNow.length||db.game?.moves?.length?secondary:mainBtn)('play','Play computer','swords'):secondary('picker','Browse puzzles','layout-grid'))+'</div>')
}
function settings(){
 panel('Settings','<h3>Auto-next puzzle</h3>'+choice(['Clean solves','Always','Off'],db.auto==='Clean'?'Clean solves':db.auto,'advance')+
 '<h3>Daily practice</h3>'+choice(['Reviews first','Mixed','Separate'],db.order,'order')+
 '<p class="tiny">'+(db.order==='Mixed'?'Alternate new puzzles with up to five due reviews each day.':db.order==='Separate'?'Open Daily review when you want to revisit puzzles.':'Start with up to five due reviews before new puzzles.')+'</p>'+
 '<h3>Board color</h3>'+choice(Object.keys(themes),db.colors,'theme')+
 '<h3>Move animation</h3>'+choice(['Off','Fast','Normal','Slow'],db.motion?db.speed:'Off','speed')+
 [['liveGrades','Live move grades','See a quick grade after each move against the computer. Game review checks it again.'],['premove','Premoves','Queue one move while the computer thinks. Pawns promote to queens.'],['dots','Legal moves','Show dots and capture rings.'],['sound','Move sounds','Play a soft click for each move.']].map(([k,n,d])=>'<div class="summary"><div><b>'+n+'</b><div class="tiny">'+d+'</div></div><button class="toggle '+(db[k]?'active':'')+'" role="switch" aria-checked="'+db[k]+'" aria-label="'+n+'" data-do="toggle-'+k+'"></button></div>').join('')+
 '<details><summary>Board controls</summary><p class="tiny">Tap Arrow, then tap two squares or drag between them. Tap Circle to mark a square. You can also hold an empty square on touchscreens or right-click on desktop, then drag for an arrow. Shift draws red, Alt draws blue. Repeat a mark to erase it. To castle, move the king two squares or select the king and its rook.</p></details><div class="actions">'+secondary('about','About','info')+mainBtn('close','Done','check')+'</div>')
}
function about(){
 panel('Chess Compass','<p>50 practice positions and 33 independent tests from the <a href="https://database.lichess.org/#puzzles" target="_blank" rel="noopener">Lichess open database</a> (CC0). Puzzles take one to six moves. Each reply shows one possible defense. Missed ideas can reappear on a new board after two other solves.</p><p>Game review looks for clear turning points. Both sides are scored from the perspective of the player moving. Short searches can miss alternatives. Personal puzzles include a second decision when the engine finds a clear follow-up.</p><p>Your progress, earlier puzzle saves and the latest 30 game reports stay in this browser. Stockfish’s lowest target is 1320. Below that, Chess Compass mixes in easier moves. All levels are estimates. Winning here does not establish your rating on another site.</p><p class="tiny">Chess rules by chess.js. Icons by Lucide. DM Sans typeface. <a href="licenses.txt" target="_blank">Licenses</a>.</p><p class="tiny">Computer play and review use Stockfish.js 19.0.2, a separate worker. <a href="Stockfish-GPL.txt" target="_blank">GPL v3</a> · <a href="https://github.com/nmrugg/stockfish.js/tree/v19.0.2" target="_blank" rel="noopener">Corresponding source and build instructions</a>.</p><div class="actions">'+mainBtn('settings','Back to settings','settings')+'</div>')
}
let fromPosition=false
function setup(reset=true,from=false){
 if(reset){chosenSide=db.color;chosenLevel=strength(db.level);fromPosition=from}
 const ongoing=db.game&&!fromPosition
 const pick=suggested(db.reports,strength(db.level))
 panel(fromPosition?'Play this position':'Play computer',
 (ongoing?'<div class="box"><h3>Game in progress</h3><p>'+eloName(db.game.level)+' · '+eloText(db.game.level)+' · '+clr(db.game.side)+'</p>'+mainBtn('resume','Resume game','play')+'</div>':'')+
 (ongoing?'':'<p>Play a game, then practice the moves you missed.</p>')+(pick!==chosenLevel&&pick!==strength(db.level)?button('suggest','Based on your last 3 results · Try '+eloText(pick),'target','outline wide'):'')+'<div class="levels">'+levels.map((l,i)=>button('level-'+i,board.piece('w'+['P','N','R','Q'][i],'levelPiece')+'<span>'+l+'<small>'+eloText(i)+'</small></span>','',chosenLevel===presets[i]?'active':'')).join('')+'</div>'+
 '<div class="eloPicker">'+icon('elo-down','Lower Elo','chevron-left',false,chosenLevel<=500)+'<b>'+eloName(chosenLevel)+' · '+eloText(chosenLevel)+'</b>'+icon('elo-up','Raise Elo','chevron-right',false,chosenLevel>=2500)+'</div>'+
 '<p class="tiny eloNote">'+(chosenLevel<1320?'Simulated strength below 1320. Elo is an estimate.':'Estimated Stockfish target. Strength varies by device and time per move.')+'</p><h3>Play as</h3>'+
 choice(['White','Random','Black'],{w:'White',r:'Random',b:'Black'}[chosenSide],'color')+
 '<div class="actions">'+(ongoing?secondary:mainBtn)('begin',db.game?'Replace current game':'Start game','swords')+'</div>')
}
function persistGame(){db.game={fen:states[0].fen,moves:states.slice(1).map(s=>s.uci),side:botSide,level,gradeVersion:10,grades:states.slice(1).map(s=>s.label||null)};save()}
function begin(resume,toReview=false){
 stopAuto();activeReport=null;reviewSet=[]
 const info=resume?db.game:null
 botSide=info?.side||(chosenSide==='r'?Math.random()<.5?'w':'b':chosenSide)
 level=info?.level??chosenLevel
 if(!resume){db.color=chosenSide;db.level=chosenLevel}
 const position=info?.fen||(fromPosition?game.fen():undefined)
 queued='';epoch++;mode='game';message();busy=done=ending=false;problem=reviewProgress=gameEnd='';lastBatch=[]
 game=new Chess(position);flip=botSide==='b';states=[{fen:game.fen()}];pos=0
 info?.moves.forEach((u,i)=>{
  append(u)
  const label=info.grades?.[i]
  if((label!=='Brilliant'||info.gradeVersion===10)&&Object.hasOwn(grades,label)&&states[pos].color===botSide)states[pos].label=label
 })
 dialog.close();header();persistGame();paint();if(toReview)finish('Game finished');else {reply();gradeLast()}
}
async function reply(){
 if(game.isGameOver()){
  finish(game.isCheckmate()?(game.turn()===botSide?'Computer wins':'You win'):'Draw')
  return
 }
 if(game.turn()===botSide)return
 busy=true;problem='';sidebar();const id=epoch
 try{
  const [move]=await Promise.all([opponent(game,level),new Promise(r=>setTimeout(r,db.premove?({Slow:1350,Fast:550,Normal:900}[db.speed]||900):Math.max(140,duration(db)+45)))])
  if(id!==epoch)return
  const m=append(move);tick(!!m.captured);persistGame()
  const over=game.isGameOver()
  if(over)queued=''
  busy=!!queued
  paint({carry:!over&&!busy})
  if(over){reply();return}
  if(!queued)return
  const pending=queued
  // Let the opponent land before executing a recapture on that square.
  await new Promise(resolve=>setTimeout(resolve,duration(db)))
  if(id!==epoch)return
  busy=false
  const play=queued===pending&&db.premove&&!dialog.open&&isLive()
  queued='';board.highlight('')
  if(play&&validate(game,botSide,pending)){submit(pending,true);return}
  if(play)toast('Premove canceled · no longer legal')
  tools();sidebar()
 }catch{
  if(id!==epoch)return
  cancelQueue();busy=false;problem='The engine could not load. Retry to continue.';sidebar()
 }
}
async function finish(reason,retry=null,imported=null){
 document.body.classList.remove('focus');queued='';const id=++epoch;ending=busy=true;done=false;gameEnd=reason;problem='';pos=states.length-1;message()
 dialog.close()
 const entry=retry||(imported?{...imported,match:++db.matches,date:Date.now()}:{match:++db.matches,date:Date.now(),side:botSide,level,reason,start:states[0].fen,moves:states.slice(1).map(s=>s.uci)})
 activeReport=entry
 if(!retry){
  db.reports.unshift(entry)
  const expired=new Set(db.reports.splice(30).map(r=>r.match))
  db.personal=db.personal.filter(p=>!expired.has(p.match)||db.stars.includes(p.id))
  if(!imported)delete db.game
 }
 save();paint()
 try{
  if(game.isDraw())states.at(-1).draw=true
  // A PGN may continue after a claimable draw. Keep one grade per played move.
  if(entry.imported)for(const state of states.slice(0,-1))state.continued=true
  const result=await analyze(states,botSide,(j,n,label)=>{if(id!==epoch)return;reviewProgress=label+' · '+(j+1)+' of '+n;sidebar()},()=>id!==epoch)
  if(id!==epoch||!result)return
  if(entry.imported&&result.report.length!==entry.moves.length)throw Error('Incomplete analysis')
  const old=positions(entry)
  lastBatch=result.found.map(p=>({...p,id:old.find(t=>t.idx===p.idx)?.id||p.id,match:entry.match}))
  if(old.length){
   const renewed=new Set(lastBatch.map(t=>t.id))
   db.personal=db.personal.filter(t=>!renewed.has(t.id))
   for(const t of old)if(!renewed.has(t.id))t.earlier=true
  }
  if(entry.imported)for(const row of result.report)if(!row.mine)row.reason=row.reason.replaceAll('the computer','your opponent')
  entry.analysisVersion=10;entry.rows=result.report;entry.count=lastBatch.length
  db.personal=[...lastBatch,...db.personal]
  for(const p of lastBatch)db.schedule[p.id]??={stage:0,due:day()}
  save()
  message(lastBatch.length?lastBatch.length+' personal puzzle'+(lastBatch.length===1?'':'s')+' ready.':'No clear mistakes found. Replay your game in the report.')
 }catch(err){
  if(id!==epoch)return
  message('Your game is saved. Retry analysis from Review.')
 }
 ending=busy=false;done=true;reviewProgress='';paint()
 showReport(entry.match)
}
function switchTrain(){
 if(mode==='puzzle'){dialog.close();return}
 if(ending){toast('Finishing game review…');return}
 homePuzzle()
}
document.addEventListener('click',e=>{
 const elem=e.target.closest('[data-do]');if(!elem||elem.disabled)return
 stopAuto()
 const [a,...parts]=elem.dataset.do.split('-'),x=parts.join('-')
 if(ending&&!['stopImport','sound','flip','focus','clear','circle','arrow','close'].includes(a)){toast('Finishing game review…');return}
 switch(a){
 case 'stopImport':
  if(ending&&activeReport?.imported){
   ++epoch;ending=busy=false;done=true;reviewProgress='';message('Analysis stopped. Run it again from Review.');paint();reviewTab='Game';review()
  }
  break
 case 'import':importPanel();break
 case 'previewGame':previewGame();break
 case 'test':startCheck();break
 case 'revealTest':endCheck('Revealed');break
 case 'gradeSwitch':db.liveGrades=!db.liveGrades;save();sidebar();gradeLast();break
 case 'archived':inspectOld(byId(x));break
 case 'savedMove':{
  const p=byId(x),id=epoch
  if(p)recover(p).then(()=>{
   if(id!==epoch||dialog.open||!p.archiveRow)return
   inspect({match:p.match,fragment:p,side:p.side,start:p.fen,moves:[p.archiveMove],rows:[p.archiveRow]},0)
  })
  break
 }
 case 'undo':undoTurn();break
 case 'similar':similar(x);break
 case 'weak':drill(db.personal.filter(p=>p.motif===weakness(db.reports)?.[0]).slice(0,5));break
 case 'suggest':chosenLevel=suggested(db.reports,strength(db.level));setup(false);break
 case 'enablepre':db.premove=!db.premove;cancelQueue();save();paint(false,true);toast(db.premove?'Premoves on':'Premoves off');break
 case 'cancelqueue':cancelQueue();break
 case 'train':if(dialog.open)dialog.close();switchTrain();break
 case 'close':dialog.close();break
 case 'play':case 'setup':setup();break
 case 'elo':chosenLevel=Math.max(500,Math.min(2500,chosenLevel+(x==='up'?100:-100)));setup(false);break
 case 'level':chosenLevel=presets[+x];setup(false);break
 case 'color':chosenSide=['w','r','b'][x];setup(false);break
 case 'begin':begin(false);break
 case 'resume':begin(true);break
 case 'retrybot':reply();break
 case 'end':panel('Finish this game?','<p>Analyze the position before each of your moves. Only clear opportunities will become puzzles.</p><div class="actions">'+mainBtn('finish','Finish & review','flag')+secondary('close','Keep playing','play')+'</div>');break
 case 'finish':finish('Game finished');break
 case 'progress':progress();break
 case 'review':reviewTab='Game';review();break
 case 'tab':reviewTab=['Game','Assisted','Saved'][+x];review();break
 case 'picker':filter='All';reveal=false;picker();break
 case 'motifs':reveal=!reveal;picker();break
 case 'why':explainChoice();break
 case 'returnBoard':dialog.close();break
 case 'filter':filter=['All','Opening','Middlegame','Endgame'][+x];picker();break
 case 'puzzle':openPuzzle(pack[+x]);break
 case 'personal':{const p=db.personal.find(p=>p.id===x);openPuzzle(p,false,[],byMatch(p?.match)?.match);break}
 case 'star':{const id=puzzle.id,on=db.stars.includes(id);db.stars=on?db.stars.filter(x=>x!==id):[...db.stars,id];save();sidebar();toast(on?'Bookmark removed':'Saved to Review');break}
 case 'next':advance();break
 case 'hold':stopAuto();break
 case 'auto':db.auto=db.auto==='Off'?'Clean':'Off';save();sidebar();toast(db.auto==='Off'?'Auto-next off':'Auto-next on for clean solves');break
 case 'practice':reviewTab='Assisted';review();break
 case 'due':drill(due(db,pack).slice(0,5));break
 case 'drill':drill(positions(byMatch(x)),+x);break
 case 'report':showReport(x);break
 case 'study':inspect(byMatch(parts[0]),+parts[1],'best');break
 case 'jump':inspect(activeReport,+x);break
 case 'grades':explainGrades();break
 case 'pause':pauseLine();break
 case 'lab':inspect(activeReport,analysisPly,'explore');break
 case 'branch':inspect(activeReport,analysisPly,'best');break
 case 'offer':inspect(activeReport,analysisPly,'offer');break
 case 'refute':inspect(activeReport,analysisPly,'reply');break
 case 'reanalyze':{const r=byMatch(x);restore(r);level=r.level;botSide=r.side;flip=botSide==='b';mode='game';header();finish(r.reason,r);break}
 case 'endSaved':panel('Finish this game?','<p>Save this game and analyze your moves.</p><div class="actions">'+mainBtn('resumeReview','Finish & review','flag')+secondary('review','Go back','book-open')+'</div>');break
 case 'resumeReview':begin(true,true);break
 case 'order':db.order=['Reviews first','Mixed','Separate'][+x];save();sidebar();settings();break
 case 'advance':db.auto=['Clean','Always','Off'][+x];save();sidebar();settings();break
 case 'again':openPuzzle(puzzle,true,reviewSet,sourceReport);break
 case 'skip':skip();break
 case 'continue':setup(true,true);break
 case 'hint':demonstrate();break
 case 'arrow':case 'circle':case 'clear':board.tool(a);break
 case 'flip':flip=!flip;paint(false,true);break
 case 'focus':document.body.classList.toggle('focus');tools();break
 case 'live':seek(states.length-1);break
 case 'see':seek(+x);break
 case 'promote':dialog.close();submit(promotion.a+promotion.b+x.toLowerCase(),promotion.animated);break
 case 'sound':db.sound=!db.sound;wake();tick();save();header();toast(db.sound?'Sound on':'Sound off');break
 case 'settings':settings();break
 case 'about':about();break
 case 'speed':db.motion=+x!==0;db.speed=['Normal','Fast','Normal','Slow'][+x];save();settings();break
 case 'theme':db.colors=Object.keys(themes)[+x];theme();save();settings();break
 case 'toggle':db[x]=!db[x];save();header();settings();paint(false,true);if(x==='liveGrades')gradeLast();break
 }
})
dialog.addEventListener('close',()=>{if(!dialog.open)dialog.className=''})
dialog.addEventListener('click',e=>{if(e.target===dialog){let r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}})
side.addEventListener('change',e=>{
 if(mode==='analysis'&&e.target.matches('.trend input'))inspect(activeReport,+e.target.value)
})
side.addEventListener('click',e=>{
 if(mode==='analysis'&&e.target.matches('.trend input')&&e.target.isConnected)inspect(activeReport,+e.target.value)
})
document.addEventListener('keydown',e=>{
 if(dialog.open)return
 if(e.target.matches('input'))return
 if(!e.target.closest('[data-square]')&&['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();seek(pos+(e.key==='ArrowRight'?1:-1))}
 if(e.key==='Escape'){if(cancelQueue())return;document.body.classList.remove('focus');board.tool('clear')}
})
theme();homePuzzle(true)
if(new URLSearchParams(location.search).has('review')){
 if(db.reports.length&&!db.game?.moves?.length)showReport(db.reports[0].match)
 else review()
}
