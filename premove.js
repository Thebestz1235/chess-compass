// Candidate squares are speculative. A separate check runs against the actual reply.
export function candidates(game,from){
 const piece=game.get(from)
 if(!piece)return []
 const {type,color}=piece,files='abcdefgh',x=files.indexOf(from[0]),y=+from[1],out=[]
 function at(dx,dy){
  return x+dx>=0&&x+dx<8&&y+dy>=1&&y+dy<=8?files[x+dx]+(y+dy):null
 }
 function add(dx,dy){
  const square=at(dx,dy)
  if(!square||game.get(square)?.color===color)return false
  out.push(square)
  return true
 }
 if(type==='p'){
  const d=color==='w'?1:-1
  add(-1,d);add(1,d)
  if(add(0,d)&&y===(d===1?2:7))add(0,d*2)
 }else if(type==='n'){
  for(const i of [-2,-1,1,2])for(const j of [-1,1])add(i,j*(3-Math.abs(i)))
 }else{
  for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
   if(!dx&&!dy)continue
   if(type==='b'&&(!dx||!dy)||type==='r'&&dx&&dy)continue
   for(let i=1;i<=(type==='k'?1:7);i++)if(!add(dx*i,dy*i))break
  }
  if(type==='k'&&x===4&&y===(color==='w'?1:8)){
   const rights=game.getCastlingRights(color)
   for(const k of ['k','q']){
    const rook=(k==='k'?'h':'a')+y
    const blocked=[...(k==='k'?'fg':'bcd')].some(file=>game.get(file+y)?.color===color)
    if(!blocked&&rights[k]&&game.get(rook)?.type==='r'&&game.get(rook).color===color)
     out.push(rook,(k==='k'?'g':'c')+y)
   }
  }
 }
 return out
}
export function validate(game,side,uci){
 if(!uci||game.turn()!==side||game.isGameOver())return false
 return game.moves({square:uci.slice(0,2),verbose:true}).some(m=>m.lan===uci)
}
