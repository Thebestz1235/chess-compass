import {strength,eloText,displayEval,critical,balance} from './analysis.js?v=12'
const date=t=>new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'})
export const gameTitle=r=>'Game '+r.match+' · '+(r.side==='w'?'White':'Black')+(r.imported?' · PGN':' vs '+eloText(r.level))
export const grades={
 Brilliant:['!!','#54dbcb','A standout sacrifice. Stockfish checks the best defense and what happens if the opponent takes the offered piece.'],
 Great:['!','#80baff','A critical choice that clearly outperforms the next option.'],
 Best:['★','#a8db88','Stockfish’s first choice.'],
 Excellent:['✓','#91cba4','Very close to the strongest continuation.'],
 Good:['✓','#afbe9f','A small drop in the evaluation. The position stays competitive relative to the best line.'],
 Inaccuracy:['?!','#f3cc70','Some advantage slipped away.'],
 Mistake:['?','#f7a366','A meaningful drop in your position.'],
 'Missed mate':['×','#f58d9d','You had a forced checkmate and lost the opportunity.'],
 Blunder:['??','#ff8277','A large swing or a newly forced mate against you.']
}
export function badge(label){
 const [symbol,tint]=grades[label]||grades.Good
 return '<span class="stamp" style="--tint:'+tint+'" aria-label="'+label+'" title="'+label+'">'+symbol+'</span>'
}
export function accuracy(rows){
 if(!rows.length)return '—'
 const sum=rows.reduce((n,t)=>n+Math.exp(-.048*(t.swing??Math.max(0,50*(balance(t.before)-balance(t.after))))),0)
 return (sum*100/rows.length).toFixed(1)
}
export function chart(r,at=-1){
 const rows=r.rows
 if(!rows.length)return ''
 const ys=rows.map(t=>38-34*Math.tanh(t.after*(t.mine?1:-1)/360))
 ys.unshift(38-34*Math.tanh(rows[0].before*(rows[0].mine?1:-1)/360))
 const dx=396/(ys.length-1),points=ys.map((y,i)=>(2+dx*i).toFixed(1)+','+y.toFixed(1)).join(' ')
 const markers=rows.map((t,i)=>t.mine&&(critical(t)||['Great','Brilliant'].includes(t.label))?'<circle cx="'+(2+dx*(i+1))+'" cy="'+ys[i+1]+'" r="4.5" stroke="#242321" stroke-width="1.5" fill="'+grades[t.label][1]+'"/>':'').join('')
 const cursor=at<0?'':'<path d="M'+(2+dx*(at+1))+' 0v76" stroke="#fff"/><circle cx="'+(2+dx*(at+1))+'" cy="'+ys[at+1]+'" r="4" fill="white"/>'
 return '<div class="trend"><div class="bar"><span>You</span><span>Advantage by move</span></div><svg viewBox="0 0 400 76" preserveAspectRatio="none" aria-hidden="true"><path fill="#efc58e18" d="M2,38 L'+points+' L398,38Z"/><path stroke="#80776c" stroke-dasharray="4 4" d="M0 38H400"/><polyline stroke="#efc58e" fill="none" stroke-linejoin="round" stroke-width="2" points="'+points+'"/>'+markers+cursor+'</svg><input aria-label="Go to move on evaluation graph" type="range" min="0" max="'+(rows.length-1)+'" value="'+(at<0?rows.length-1:at)+'"><div class="bar"><span>'+(r.imported?'Opponent':'Stockfish')+'</span><span>Tap to explore</span></div></div>'
}
export function summary(r,puzzles){
 const mine=r.rows.filter(t=>t.mine),theirs=r.rows.filter(t=>!t.mine)
 const first=puzzles[0]
 const brilliants=mine.filter(t=>t.label==='Brilliant')
 const misses=mine.filter(t=>t.label==='Blunder')
 const worst=misses.sort((a,b)=>(b.swing??b.loss)-(a.swing??a.loss))[0]
 const feature=worst||brilliants[0]||mine.find(t=>t.i===first?.idx)||mine[0]
 const tally=Object.keys(grades).map(l=>{
  const a=mine.filter(t=>t.label===l),b=theirs.filter(t=>t.label===l)
  if(!a.length&&!b.length)return ''
  return '<button class="tally" data-do="jump-'+(a[0]||b[0]).i+'"><b>'+a.length+'</b><span>'+badge(l)+l+'</span><b>'+b.length+'</b></button>'
 }).join('')
 const headline=first?'Move '+first.move+' was your biggest opportunity.':mine.length?'No clear misses. Explore your strongest moves.':'Play a move to get a personal score.'
 return '<div class="resultLine">'+gameTitle(r)+' · '+date(r.date)+'</div>'+
 '<div class="comparison"><b>'+accuracy(mine)+'</b><span>Accuracy</span><b>'+accuracy(theirs)+'</b><small>You</small><small>'+r.reason+'</small><small>'+(r.imported?'Opponent':'Stockfish')+'</small></div>'+
 (feature?'<button class="gradeStrip" data-do="jump-'+feature.i+'">'+badge(feature.label)+'<span><b>'+(feature.label==='Brilliant'?brilliants.length+' brilliant move'+(brilliants.length===1?'':'s'):misses.length+' blunder'+(misses.length===1?'':'s'))+' by you</b><small>Move '+feature.number+' · '+feature.actual+' · '+feature.label+'</small></span><strong>View ›</strong></button>':'<p class="lead">'+headline+'</p>')+
 chart(r)+
 '<div class="reviewActions"><button class="primary" data-do="jump-'+(feature?.i??0)+'">Review moves</button>'+
 (first?'<button class="outline" data-do="drill-'+r.match+'">Retry '+puzzles.length+' puzzle'+(puzzles.length===1?'':'s')+'</button>':'')+'</div>'+
 '<div class="tallies">'+tally+'</div><button class="how" data-do="grades">How did I score?</button>'
}
export function reportRow(r){
 return '<button class="item" data-do="report-'+r.match+'"><span>'+gameTitle(r)+'<span class="tiny">'+date(r.date)+' · '+r.reason+(r.rows&&r.rows.some(t=>t.mine)?' · '+accuracy(r.rows.filter(t=>t.mine))+'%':'')+'</span></span><span class="amber">'+(r.rows?r.count+' puzzle'+(r.count===1?'':'s'):'Retry analysis')+'</span></button>'
}
export function comment(r,row){
 const who=row.mine?'You':r.imported?'Opponent':'Stockfish'
 const why=row.reason||grades[row.label][2]
 return '<div class="verdict">'+badge(row.label)+'<div><div class="tiny">'+who+' played '+row.number+(row.mine===(r.side==='w')?'. ':'... ')+row.actual+'</div><strong style="color:'+grades[row.label][1]+'">'+row.label+'</strong></div>'+
 '<b>'+displayEval(row.before)+' → '+displayEval(row.after)+'</b></div>'+
 '<p class="coachText">'+(row.mine?why:why.replaceAll('your ','its ').replaceAll('You ','It '))+'</p>'
}
export function weakness(reports){
 const seen={}
 for(const r of reports.slice(0,10))for(const t of r.rows||[]){
  if(t.mine&&t.topic)seen[t.topic]=(seen[t.topic]||0)+1
 }
 return Object.entries(seen).sort((a,b)=>b[1]-a[1])[0]
}
export function suggested(reports,level){
 const games=reports.filter(r=>!r.imported&&r.reason!=='Game finished'&&strength(r.level)===level&&r.rows?.length>=12).slice(0,3)
 if(games.length<3)return level
 const score=games.reduce((n,g)=>n+(g.reason==='You win'?1:g.reason==='Draw'?.5:0),0)
 return Math.min(2500,Math.max(500,level+(score>=2.5?100:score<=.5?-100:0)))
}
