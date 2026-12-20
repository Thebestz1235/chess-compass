// Calendar days keep reviews stable through daylight-saving changes.
export function day(time=Date.now()){
 const d=new Date(time)
 return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000)
}
const intervals=[1,4,10,21,45]
export function migrate(db,pack){
 db.schedule??={}
 for(const p of [...pack,...db.personal]){
  if(db.schedule[p.id])continue
  const old=db.scores[p.id]
  if(old||db.assisted[p.id]||p.custom&&p.missed){
   const stage=old&&!old.assisted&&!db.assisted[p.id]?1:0
   db.schedule[p.id]={stage,due:old?day(old.last)+intervals[stage]:day()}
  }
 }
}
export function reviewSoon(db,p,today=day()){
 db.schedule[p.id]={stage:0,due:today+1}
}
export function schedule(db,p,help,today=day()){
 if(help)return reviewSoon(db,p,today)
 const prev=db.schedule[p.id]
 if(prev&&prev.due>today)return
 const stage=prev?prev.stage+1:1
 db.schedule[p.id]={stage,due:today+intervals[Math.min(stage,intervals.length-1)]}
}
export function due(db,pack,today=day()){
 return [...db.personal,...pack].filter(p=>db.schedule[p.id]?.due<=today)
 .sort((a,b)=>db.schedule[a.id].due-db.schedule[b.id].due||db.schedule[a.id].stage-db.schedule[b.id].stage||(b.gap||0)-(a.gap||0))
}
export function daily(db){
 const now=day()
 if(db.daily?.date!==now)db.daily={date:now,ids:[],reviewed:[],skips:[]}
 return db.daily
}
export function track(db,p,review){
 const d=daily(db)
 d.lastReview=review
 if(!d.ids.includes(p.id))d.ids.push(p.id)
 if(review&&!d.reviewed.includes(p.id))d.reviewed.push(p.id)
}
export function nextDue(db,pack,force=false){
 const d=daily(db)
 if(!force&&(db.order==='Separate'||d.reviewed.length>=5||db.order==='Mixed'&&pack.some(p=>!db.scores[p.id]&&!db.assisted?.[p.id])&&d.lastReview!==false))return
 return due(db,pack).find(p=>!d.skips.includes(p.id))
}
