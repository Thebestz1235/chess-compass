import {Chess} from './rules.js'
let w=null,ready,chain=Promise.resolve(),fallback=false
const random=arr=>arr[Math.floor(Math.random()*arr.length)]
function init(){
 if(!w)ready=new Promise((resolve,reject)=>{
  const file=fallback?'engine-asm.js':'stockfish-19-lite-single.js'
  const wk=w=new Worker(new URL(file,import.meta.url))
  const fail=()=>{clearTimeout(t);reject(Error('Engine offline'))}
  const t=setTimeout(fail,12000)
  wk.onerror=fail
  wk.onmessage=e=>{if(String(e.data).includes('uciok')){clearTimeout(t);resolve(wk)}}
  wk.postMessage('uci')
 })
 return ready
}
async function search(fen,depth,k,limit,elo){
 const wk=await init()
 return new Promise((resolve,reject)=>{
  // A timed search can stop mid-iteration. Compare only lines from one depth.
  const need=elo?1:Math.min(k,new Chess(fen).moves().length)
  let complete=[],primary
  const depths=new Map()
  const fail=()=>{clearTimeout(timer);reject(Error('No analysis'))}
  const timer=setTimeout(fail,10000)
  wk.onerror=fail
  wk.onmessage=e=>{
   const s=String(e.data)
   const m=s.match(/depth (\d+).*?multipv (\d+) score (cp|mate) (-?\d+).*? pv (.*)/)
   if(m&&!/upperbound|lowerbound/.test(s)){
    const [,d,rank,kind,num,path]=m
    const score=kind==='cp'?+num:Math.sign(+num)*(10000-Math.abs(+num))
    const lines=depths.get(d)||[]
    lines[+rank-1]={depth:+d,score,line:path.trim().split(/\s+/)}
    if(+rank===1)primary=lines[0]
    depths.set(d,lines)
    const top=lines.slice(0,need).filter(Boolean)
    if(top.length===need&&new Set(top.map(v=>v.line[0])).size===need)complete=top
   }
   if(s.startsWith('bestmove')){
    clearTimeout(timer)
    const played=s.split(/\s+/)[1]
    if(elo&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(played)){resolve([{line:[played]}]);return}
    if(!primary||elo)return fail()
    resolve(complete.length?complete:[primary])
   }
  }
  const options=['setoption name UCI_LimitStrength value '+(elo?'true':'false'),'setoption name Skill Level value 20']
  if(elo)options.push('setoption name UCI_Elo value '+elo)
  for(const cmd of [...options,'setoption name MultiPV value '+k,'position fen '+fen,'go depth '+depth+' movetime '+limit])wk.postMessage(cmd)
 })
}
export function evaluate(fen,depth=10,k=2,limit=230,elo=0){
 chain=chain.catch(()=>{}).then(async()=>{
  try{return await search(fen,depth,k,limit,elo)}
  catch(err){
   w?.terminate();w=null
   if(fallback)throw err
   fallback=true
   return search(fen,depth,k,limit,elo)
  }
 })
 return chain
}
export const engineName=()=>fallback?'Stockfish 19 ASM':'Stockfish 19 Lite'
export const presets=[500,1000,1500,2000]
export function strength(n){return presets[n]||Number(n)||1000}
export const eloText=n=>'≈'+strength(n)+' Elo'
export async function opponent(game,level){
 const moves=game.moves({verbose:true}),elo=strength(level)
 // Below the UCI floor, blend the same beginner policy with the floor bot.
 // Raising the target never increases the chance of a beginner move.
 if(elo<1320&&Math.random()<(1320-elo)/820){
  if(Math.random()<.405)return random(moves).lan
  const choices=await evaluate(game.fen(),3,8,200)
  return (Math.random()<.88?random(choices):choices[0]).line[0]
 }
 const target=Math.max(1320,elo)
 const [result]=await evaluate(game.fen(),17,1,Math.round(320+(target-1320)*.42),target)
 if(!moves.some(m=>m.lan===result.line[0]))throw Error('Invalid computer move')
 return result.line[0]
}
export function decode(m){return {from:m.slice(0,2),to:m.slice(2,4),promotion:m[4]||'q'}}

const names={k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'}
export function displayEval(score){
 if(Math.abs(score)===10000)return 'Mate'
 if(Math.abs(score)>9000)return (score<0?'−':'')+'M'+(10000-Math.abs(score))
 if(Math.abs(score)<5)return '0.0'
 return (score>0?'+':'')+(score/100).toFixed(1)
}
function readLine(fen,line){
 const g=new Chess(fen),moves=[]
 for(const u of line.slice(0,6)){
  try{moves.push(g.move(decode(u)))}catch{break}
 }
 return moves
}
function explain(moves,played,replies){
 const [a,b,c]=moves
 if(!a)return ''
 if(a.san.endsWith('#'))return a.san+' is checkmate.'
 if(a.isPromotion())return a.san+' promotes the pawn to a '+names[a.promotion]+'.'
 if(a.captured)return a.san+' takes the '+names[a.captured]+' on '+a.to+(a.san.endsWith('+')?' with check.':'.')
 if(a.isKingsideCastle()||a.isQueensideCastle())return a.san+' castles the king and activates the rook.'
 if(b&&c?.san.endsWith('#'))return 'After '+a.san+' and '+b.san+', '+c.san+' finishes the attack.'
 if(c?.captured)return a.san+' sets up '+c.san+' after '+b.san+', taking the '+names[c.captured]+'.'
 if(a.san.endsWith('+'))return a.san+' forces the king’s side to answer the check.'
 const r=replies[0]
 if(r?.captured&&r.to===played.uci.slice(2,4)&&a.from!==played.uci.slice(0,2)){
  return a.san+' keeps your '+names[r.captured]+' off '+r.to+', where the '+names[r.piece]+' could take it.'
 }
 if(r?.captured&&a.from===r.to)return a.san+' moves the '+names[a.piece]+' away from '+r.to+'.'
 if(r?.san.endsWith('#'))return a.san+' prevents that immediate mate.'
 if(b&&c)return 'After '+a.san+', look for '+c.san+' if the reply is '+b.san+'.'
 return 'Try '+a.san+' and compare the resulting position.'
}
function consequence(played,replies){
 const [r,s,t]=replies
 if(!r)return played+' ends the game.'
 if(r.san.endsWith('#'))return played+' allows immediate checkmate with '+r.san+'.'
 if(t?.san.endsWith('#'))return played+' allows mate after '+[r,s,t].map(m=>m.san).join(' ')+'.'
 if(r.captured&&s?.captured&&s.to===r.to)return played+' allows '+r.san+' '+s.san+'. '+(r.piece===r.captured?'The '+names[r.piece]+'s come off the board.':'The '+names[r.piece]+' takes the '+names[r.captured]+' and is recaptured.')
 if(r.captured)return played+' lets the '+names[r.piece]+' on '+r.from+' take your '+names[r.captured]+' with '+r.san+'.'
 if(t?.captured)return 'After '+played+', '+r.san+' '+s.san+' '+t.san+' takes your '+names[t.captured]+'.'
 return 'After '+played+', look at '+r.san+(r.san.endsWith('+')?', which forces a response.':'.')
}
// Compass scoring uses a bounded change in advantage. The same centipawn
// swing matters more near equality than when the game is already decided.
export const balance=score=>Math.tanh(score/520)
export function grade(before,after,actual,best){
 if(actual===best)return {label:'Best',loss:0,swing:0}
 const loss=Math.max(0,Math.min(1600,before)-Math.max(-1600,after))
 const swing=Math.max(0,(balance(before)-balance(after))*50)
 if(before>9000&&after<=9000)return {label:'Missed mate',loss:Math.max(300,loss),swing:Math.max(12,swing)}
 if(after< -9000&&before>=-9000)return {label:'Blunder',loss:Math.max(300,loss),swing:Math.max(22,swing)}
 const label=swing>=20?'Blunder':swing>=9?'Mistake':swing>=4.3?'Inaccuracy':swing>=1.8?'Good':'Excellent'
 return {loss,swing,label}
}
const value={p:1,n:3,b:3,r:5,q:9,k:99}
// The offer is material that can actually be won on the square.
// Let either player stop exchanging. Use legal captures so pins, checks,
// promotions and newly opened lines are included. Reject uncertain trees.
const material=m=>(value[m.captured]||0)+(m.promotion?value[m.promotion]-1:0)
function recaptures(fen,square,budget){
 if(--budget.left<0)return NaN
 const g=new Chess(fen)
 const occupant=g.get(square)
 if(!occupant||occupant.type==='k'||!g.isAttacked(square,g.turn()))return 0
 let best=0
 for(const m of g.moves({verbose:true})){
  if(m.to!==square||!m.captured)continue
  best=Math.max(best,material(m)-recaptures(m.after,square,budget))
 }
 return best
}
function offers(fen,move){
 if(move.san.endsWith('#')||move.promotion||move.isKingsideCastle()||move.isQueensideCastle())return []
 const g=new Chess(fen),gain=material(move),out=[]
 let before
 for(const take of g.moves({verbose:true})){
  if(!take.captured||!['n','b','r','q'].includes(take.captured)||value[take.captured]-gain<2)continue
  const net=material(take)-gain-recaptures(take.after,take.to,{left:48})
  if(!(net>=2))continue
  if(take.to!==move.to){
   // A piece elsewhere must have become newly vulnerable on this move.
   before??=new Chess(move.before)
   if(before.inCheck())continue
   const prior=before.fen().split(' ')
   prior[1]=g.turn();prior[3]='-'
   const wasLost=recaptures(prior.join(' '),take.to,{left:48})
   if(!Number.isFinite(wasLost)||wasLost>=2)continue
  }
  out.push({take,net})
 }
 return out.sort((x,y)=>y.net-x.net)
}
export function sacrifice(fen,move){return offers(fen,move).length>0}

// Compare the best two moves at a completed depth, then explicitly play
// out an acceptance even when Stockfish prefers declining the sacrifice.
async function confirmOffer(move,choices,root,reply,invalid){
 if(!choices.length||root.line[0]!==move.lan||root.second==null||!reply.line.length)return
 if(!(root.depth>=10&&reply.depth>=10)||root.score< -35||-reply.score< -35)return
 if(root.score-root.second<75)return
 if(root.score>9000&&-reply.score<=9000)return
 const chosen=choices.find(c=>c.take.lan===reply.line[0])||choices[0]
 // An exceptional mating combination can still be outstanding if another
 // move wins more slowly. Exclude second mates and overwhelming alternatives.
 const decisive=chosen.net>=5&&root.score>9000&&root.second<600
 if(root.second>=200&&!decisive)return
 const {take}=chosen
 if(invalid())return
 const accepted=await probe({fen:take.after},true)
 if(invalid()||!accepted.line.length||!(accepted.depth>=10)||accepted.score< -35)return
 if(root.score>9000&&accepted.score<=9000)return
 const line=readLine(take.after,accepted.line)
 if(!line.length)return
 const attack=accepted.score>9000
 const next=line[0],side=move.color==='w'?'White':'Black'
 const result=next.san.endsWith('#')?next.san+' is checkmate.':
  attack?next.san+' starts a forced mate in '+(10000-accepted.score)+'.':
  next.promotion?next.san+' promotes the pawn to a '+names[next.promotion]+'.':
  next.captured?next.san+' takes the '+names[next.captured]+' on '+next.to+'.':
  next.san+' '+(next.san.endsWith('+')?'gives check and ':'')+(accepted.score>=100?'leaves '+side+' ahead.':'keeps '+side+' in the game.')
 return {line:[move.lan,take.lan,...line.map(m=>m.lan)],reason:move.san+' offers the '+names[take.captured]+' on '+take.to+'. After '+take.san+', '+result}
}
async function probe(row,deep=false,k=1){
 const g=new Chess(row.fen)
 if(g.isCheckmate())return {score:-10000,line:[]}
 if(!row.continued&&(g.isDraw()||row.draw))return {score:0,line:[]}
 const [a,b]=await evaluate(row.fen,deep?15:10,k,deep?460:145)
 return {...a,second:b?.score}
}
function concept(best,reply,before,after,recapture){
 if(before>9000)return 'Mating attacks'
 if(after< -9000)return 'King safety'
 if(reply?.captured&&recapture?.captured&&reply.to===recapture.to)return 'Trades'
 if(reply?.san.includes('+'))return 'King safety'
 if(reply?.captured&&reply.captured!=='p')return 'Loose pieces'
 if(best.isPromotion())return 'Promotion'
 if(best.captured)return 'Missed captures'
 if(reply?.captured)return 'Pawn defense'
 return 'Piece placement'
}
function positive(move,r){
 if(r.label==='Brilliant')return r.offer.reason
 if(r.label==='Great')return 'This was the critical move. The next choice drops the evaluation to '+displayEval(r.runner)+'.'
 if(move.san.endsWith('#'))return 'Checkmate. The king has no escape and the check cannot be blocked or captured.'
 if(move.isKingsideCastle()||move.isQueensideCastle())return 'Castling brings the rook into play and moves the king away from the center.'
 if(move.captured)return move.san+' picks up the '+names[move.captured]+' on '+move.to+(move.san.endsWith('+')?' with check.':'.')
 if(move.san.endsWith('+'))return 'Check forces the opponent to respond before continuing their own plan.'
 if('nb'.includes(move.piece)&&'18'.includes(move.from[1])&&move.before.split(' ')[5]<=12)return 'Developing the '+names[move.piece]+' brings another piece into play.'
 if(move.piece==='p'&&['e4','d4','e5','d5'].includes(move.to))return 'The pawn claims space in the center and controls the two diagonals ahead of it.'
 return r.label==='Best'?'This is the engine’s first choice. Step through the line to see the plan.':'This keeps the evaluation close to the strongest continuation.'
}
export function critical(r){return ['Inaccuracy','Mistake','Blunder','Missed mate'].includes(r.label)}
// Extend a personal puzzle only if a second decision has a clear purpose.
async function extend(p,row){
 if(row.pv.length<3)return
 const g=new Chess(p.fen)
 g.move(p.line[0])
 if(g.isGameOver())return
 const defense=await probe({fen:g.fen()},true)
 if(!defense.line.length)return
 g.move(defense.line[0])
 if(g.isGameOver())return
 const next=await probe({fen:g.fen()},true,2)
 if(!next.line.length||next.second==null||next.score-next.second<85||next.score< -100||next.second>9000)return
 p.line.push(defense.line[0],next.line[0])
 p.followScore=next.score
 const line=readLine(p.fen,[...p.line.slice(0,2),...next.line])
 p.example=row.line=line.map(m=>m.san).join(' ')
 row.pv=line.map(m=>m.lan)
 const after=new Chess(p.fen)
 after.move(p.original)
 p.why=row.reason+' '+explain(line,{uci:p.original},readLine(after.fen(),row.refute))
}
export async function analyze(list,color,progress,invalid,live=false){
 const report=[],found=[],quick=[]
 for(let i=0;i<list.length;i++){
  if(invalid())return null
  progress(i,list.length,'Reading the board')
  quick.push(await probe(list[i],false,2))
 }
 for(let i=0;i<list.length-1;i++){
  if(invalid())return null
  const cur=list[i],played=list[i+1],mine=cur.fen.split(' ')[1]===color
  let a=quick[i],reply=quick[i+1]
  if(!a.line.length)continue
  const actual=played.uci,move=new Chess(cur.fen).move(decode(actual))
  let rating=grade(a.score,-reply.score,actual,a.line[0])
  const choices=a.second!=null&&reply.line.length?offers(played.fen,move):[]
  const special=a.second!=null&&(choices.length>0||actual===a.line[0]&&a.score-a.second>=110)
  if((mine&&rating.loss>=35)||special||critical(rating)){
   progress(i,list.length-1,'Checking key moves')
   a=await probe(cur,true,special?2:1);reply=await probe(played,true)
   rating=grade(a.score,-reply.score,actual,a.line[0])
  }
  const moves=readLine(cur.fen,a.line),best=moves[0]
  if(!best)continue
  // The terminal result and a mate distance belong to the position actually displayed.
  const terminal=!reply.line.length
  const after=actual===a.line[0]&&!terminal&&Math.abs(a.score)<9000?a.score:-reply.score
  if(after===10000)rating={label:'Best',loss:0,swing:0}
  if(terminal&&after===0&&actual===a.line[0])a={...a,score:0,second:null}
  const replies=readLine(played.fen,reply.line)
  if(!terminal&&special&&actual===a.line[0]&&a.second!=null&&a.score>=-60&&-reply.score>=-75&&!move.san.endsWith('#')){
   const offer=await confirmOffer(move,choices,a,reply,invalid)
   if(invalid())return null
   if(offer)rating={...rating,label:'Brilliant',offer}
   else if(a.second<220&&a.score-a.second>=140)rating.label='Great'
  }
  const row={i,mine,number:+cur.fen.split(' ')[5],actual:played.san,best:best.san,before:a.score,after,...rating,runner:a.second,
    pv:moves.map(m=>m.lan),line:moves.map(m=>m.san).join(' '),refute:replies.map(m=>m.lan),counter:replies.slice(0,4).map(m=>m.san).join(' ')}
  report.push(row)
  row.reason=critical(row)?consequence(played.san,replies):positive(move,row).replace('you keep',mine?'you keep':'the computer keeps')
  if(!critical(row))continue
  if(row.label==='Missed mate')row.reason=played.san+' misses a forced mate in '+(10000-a.score)+'. '+row.reason
  row.topic=concept(best,replies[0],a.score,after,replies[1])
  if(!mine||live)continue
  const why=row.reason+' '+explain(moves,played,replies)
  found.push({id:'g'+Date.now()+'-'+i,fen:cur.fen,last:cur.uci,side:color,motif:row.topic,phase:'Game review',line:[a.line[0]],hint:'Consider the '+names[best.piece]+' on '+best.from+'.',why,custom:true,missed:true,move:row.number,actual:played.san,gap:rating.swing,score:a.score,actualScore:after,label:rating.label,reply:row.counter,example:row.line,idx:i,original:actual})
 }
 found.sort((a,b)=>b.gap-a.gap)
 const puzzles=found.filter((p,i,arr)=>arr.findIndex(q=>q.fen.split(' ').slice(0,4).join(' ')===p.fen.split(' ').slice(0,4).join(' '))===i)
 for(const [i,p] of puzzles.slice(0,4).entries()){
  if(invalid())return null
  progress(i,Math.min(4,puzzles.length),'Building your puzzles')
  await extend(p,report.find(t=>t.i===p.idx))
 }
 return {report,found:puzzles}
}
export async function extract(...args){return (await analyze(...args))?.found||[]}
