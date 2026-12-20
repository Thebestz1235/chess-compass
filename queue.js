import {day} from './repetition.js?v=11'

const key=p=>p.fen.split(' ').slice(0,4).join(' ')
const isDue=(db,p,today)=>db.schedule?.[p.id]?.due<=today
const data=(db,p)=>db.learning?.[p.id]
function evidence(db,p){
 db.learning??={}
 return db.learning[p.id]??={days:[],retained:false,needsReview:false}
}
// Game reports use broader topics. Only suggest a related exercise when
// there's a defensible connection. These suggestions never confer skill credit.
const links={'Mating attacks':['Mate in one','Back rank','King attack'],'King safety':['Defense'],'Piece placement':['Quiet play'],'Promotion':['Promotion']}
function themes(p){return p.custom?links[p.motif]||[]:[p.motif]}
function target(db,p){
 const topics=themes(p)
 if(!topics.length)return
 db.queue=db.queue.filter(q=>q.topic!==p.motif)
 db.queue.push({topic:p.motif,topics,source:p.id,board:key(p),game:p.custom?p.match:null,move:p.move,side:p.side,rating:p.rating,gap:2,between:[]})
}
export function miss(db,p){
 if(!p.custom){
  const e=evidence(db,p)
  e.needsReview=true
  e.retained=false
 }
 target(db,p)
}
function advanceQueue(db,p){
 db.queue=db.queue.filter(q=>{
  if(q.board===key(p)||q.source===p.id)return true
  if((q.topics||[q.topic]).includes(p.motif))return false
  if(q.gap>0){
   q.between??=[]
   if(!q.between.includes(key(p))){q.between.push(key(p));q.gap--}
  }
  return true
 })
}
export function record(db,p,assisted,today=day(),scheduled=false){
 const old=db.scores[p.id],due=scheduled||isDue(db,p,today)
 const fresh=!old&&!db.assisted?.[p.id]
 if(!old&&!p.custom)db.total++
 db.scores[p.id]={clean:old?old.clean:!assisted&&fresh,count:(old?.count||0)+1,last:Date.now(),assisted}
 advanceQueue(db,p)
 if(p.custom){
  if(!old||assisted)target(db,p)
  return
 }
 db.history.push(p.id)
 db.history=db.history.slice(-250)
 const e=evidence(db,p)
 if(assisted)miss(db,p)
 else if(due||fresh){
  if(due&&e.days.some(d=>d<today))e.retained=true
  if(!e.days.includes(today))e.days=[...e.days,today].slice(-3)
  e.needsReview=false
 }
 if(!old||due){
  db.recent=[...(db.recent||[]),{id:p.id,clean:!assisted,rating:p.rating}].slice(-6)
 }
}
export function skill(db,pack,topic,today=day()){
 const members=pack.filter(p=>p.motif===topic)
 const days=new Set(),boards=new Set()
 let retained=false,needs=0,seen=0,due=0,next=Infinity
 for(const p of members){
  const e=data(db,p)
  if(db.scores[p.id]||db.assisted?.[p.id]||e)seen++
  if(isDue(db,p,today))due++
  const when=db.schedule?.[p.id]?.due
  if(when!=null)next=Math.min(next,when)
  if(e?.needsReview||db.assisted?.[p.id])needs++
  if(!e?.days.length)continue
  e.days.forEach(d=>days.add(d))
  boards.add(key(p))
  if(e.retained)retained=true
 }
 const mastered=boards.size>=2&&days.size>=3&&retained&&!needs
 const label=needs?'Needs review':mastered?'Mastered':days.size?'Learning':seen?'Practiced':'New'
 return {topic,seen,needs,retained,mastered,label,days:days.size,boards:boards.size,due,next}
}
export function skills(db,pack,today=day()){
 return [...new Set(pack.map(p=>p.motif))].map(t=>skill(db,pack,t,today))
}
function sortNearby(pool,rating,side){
 const cost=p=>Math.abs(p.rating-rating)+(p.side===side?45:0)+Math.max(0,p.rating-rating-180)
 return [...pool].sort((a,b)=>cost(a)-cost(b))
}
function freshPool(db,pack,today){
 return pack.filter(p=>!db.scores[p.id]&&!db.assisted?.[p.id]&&!isDue(db,p,today))
}
export function different(db,pack,source,today=day()){
 if(!source)return
 const topics=themes(source)
 const matches=pack.filter(p=>topics.includes(p.motif)&&p.id!==source.id&&key(p)!==key(source))
 const rating=source.rating||freshPool(db,pack,today)[0]?.rating||1200
 const fresh=freshPool(db,matches,today)
 const unseen=fresh.filter(p=>!db.skipped.includes(p.id))
 return sortNearby(unseen.length?unseen:fresh,rating,source.side)[0]||
  matches.filter(p=>isDue(db,p,today)).sort((a,b)=>db.schedule[a.id].due-db.schedule[b.id].due)[0]||
  matches.filter(p=>db.scores[p.id]&&!db.assisted?.[p.id]).sort((a,b)=>db.scores[a.id].last-db.scores[b.id].last)[0]
}
// Keep a short window around the earliest uncompleted level. A topic the
// learner missed can jump ahead, but unrelated work stays progressive.
export function recommend(db,pack,cur,today=day()){
 const pool=freshPool(db,pack,today).filter(p=>!cur||p.id!==cur.id&&key(p)!==key(cur))
 const fresh=pool.filter(p=>!db.skipped.includes(p.id))
 const options=fresh.length?fresh:pool
 if(!options.length)return null
 for(const q of db.queue){
  if(q.gap)continue
  const same=options.filter(p=>p.rating<=options[0].rating+250&&p.id!==q.source&&key(p)!==q.board&&(q.topics||[q.topic]).includes(p.motif))
  const p=sortNearby(same,q.rating||options[0].rating,q.side)[0]
  if(p){
   const i=pack.findIndex(t=>t.id===q.source)
   const detail=q.game?'Game '+q.game+', move '+q.move+' suggested this related exercise.':i>=0?'You needed help on puzzle '+String(i+1).padStart(2,'0')+'. This board tests the same idea.':'This is another position from a theme you practiced.'
   return {p,reason:detail+(q.between?.length>=2?' You solved two other boards in between.':''),kind:'Related practice'}
  }
 }
 const free=options.filter(p=>p.rating<=options[0].rating+250&&!db.queue.some(q=>q.gap&&(q.topics||[q.topic]).includes(p.motif)))
 const pool2=(free.length?free:options).slice(0,6).filter(p=>p.rating<=options[0].rating+250)
 const recent=db.recent||[],hits=recent.filter(x=>x.clean).length
 if(recent.length>=3){
  const strong=hits/recent.length>=.8,weak=hits/recent.length<=.5
  const rating=pool2[0].rating+(strong?120:weak?-100:0)
  const cost=(p,i)=>Math.abs(p.rating-rating)+i*22+(cur?.motif===p.motif?80:0)
  const ranked=pool2.map((p,i)=>({p,cost:cost(p,i)})).sort((a,b)=>a.cost-b.cost)
  const pick=ranked[0].p
  if(strong||weak)return {p:pick,kind:strong&&pick.rating>pool2[0].rating?'Challenge':'Practice',reason:hits+' of your last '+recent.length+' first solves and scheduled reviews were unaided. '+(pick.rating>pool2[0].rating&&strong?'You’re trying a harder board within your next set.':weak?'This pick favors a more approachable position near your current level.':'This pick keeps you near your current level.')}
 }
 return {p:pool2[0],kind:'New puzzle',reason:db.queue.some(q=>q.gap)&&free.length?'A different theme gives you some space before the next related puzzle.':'This is the next available puzzle in your training sequence.'}
}
export function nextIndex(db,pack,cur){
 const result=recommend(db,pack,cur)
 return result?pack.indexOf(result.p):-1
}
