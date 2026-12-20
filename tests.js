// Test positions live outside the library and its spaced review schedule.
export function status(db,bank){
 const {results=[],active,baseline=0}=db.tests||{}
 const available=bank.filter(p=>!results.some(r=>r.id===p.id))
 const current=available.find(p=>p.id===active?.id)
 const remaining=Math.max(0,5-(db.total-Math.max(baseline,db.testReminder??0)))
 return {results,available,current,remaining,offer:!!available.length&&!remaining}
}
export function startTest(db,bank,pack){
 const {results,available,current}=status(db,bank)
 if(current)return current
 if(!available.length)return
 const recent=db.recent||[]
 const rating=recent.length?recent.reduce((n,r)=>n+r.rating,0)/recent.length:950
 const practiced=new Set(pack.filter(p=>db.scores[p.id]).map(p=>p.motif))
 const cost=p=>Math.abs(p.rating-rating)+(practiced.has(p.motif)?0:210)+
  (results.at(-1)?.topic===p.motif?400:0)+results.filter(r=>r.topic===p.motif).length*120
 const pool=available.map(p=>({p,c:cost(p)+Math.random()*140})).sort((a,b)=>a.c-b.c)
 const pick=pool[0].p
 db.tests={results,baseline:db.tests?.baseline??0,active:{id:pick.id,ply:0}}
 return pick
}
export function finishTest(db,p,outcome,played=''){
 const run=db.tests
 if(run?.active?.id!==p.id)return
 run.results.push({id:p.id,topic:p.motif,outcome,played,at:Date.now()})
 run.baseline=db.total
 delete run.active
}
