// Each first encounter is retained separately from later practice.
export function record(db,p,assisted){
 const old=db.scores[p.id]
 if(!old&&!p.custom)db.total++
 db.scores[p.id]={clean:old?old.clean:!assisted&&!db.assisted?.[p.id],count:(old?.count||0)+1,last:Date.now(),assisted}
 if(p.custom)return
 db.history.push(p.id)
 db.history=db.history.slice(-250)
 db.queue=db.queue.filter(q=>q.topic!==p.motif)
 if(assisted)db.queue.push({topic:p.motif,side:p.side,rating:p.rating,gap:2})
 for(const q of db.queue)if(q.topic!==p.motif)q.gap=Math.max(0,q.gap-1)
}
export function nextIndex(db,pack,cur){
 const pool=pack.filter(p=>p.id!==cur.id&&!db.scores[p.id])
 const skipped=new Set(db.skipped)
 const fresh=pool.filter(p=>!skipped.has(p.id))
 const options=fresh.length?fresh:pool
 for(const q of db.queue){
  if(q.gap)continue
  const cost=p=>Math.abs(p.rating-q.rating)+(p.side===q.side?80:0)+(p.rating>q.rating+250?300:0)
  const choice=options.filter(p=>p.motif===q.topic).sort((a,b)=>cost(a)-cost(b))[0]
  if(choice)return pack.indexOf(choice)
 }
 const available=options.filter(p=>!db.queue.some(q=>q.topic===p.motif))
 const first=available[0]||options[0]
 return first?pack.indexOf(first):(pack.indexOf(cur)+1)%pack.length
}
