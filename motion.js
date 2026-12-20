// A single chess move can move two pieces or capture off the landing square.
export function flights(uci, prior, next, reverse=false){
 if(!uci)return []
 const a=uci.slice(0,2),b=uci.slice(2,4)
 const start=reverse?next:prior,end=reverse?prior:next
 if(!start[a]||!end[b]||start[a][0]!==end[b][0])return []
 const paths=[[a,b]]
 if(start[a][1]==='K'&&a[0]==='e'&&'gc'.includes(b[0])){
  const rank=a[1],short=b[0]==='g'
  paths.push([(short?'h':'a')+rank,(short?'f':'d')+rank])
 }
 return reverse?paths.map(([x,y])=>[y,x]):paths
}
export function duration(settings){
 return settings.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches?
   ({Fast:105,Normal:185,Slow:285}[settings.speed]||185):0
}
export function castleTarget(king,rook){
 if(king[0]!=='e'||rook[1]!==king[1]||!'ah'.includes(rook[0]))return
 return (rook[0]==='h'?'g':'c')+king[1]
}
