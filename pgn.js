import {Chess} from './rules.js'

export const maxBytes=512*1024
export function readGame(text){
 if(!text.trim())throw Error('Paste a game or choose a PGN file first.')
 if(new Blob([text]).size>maxBytes)throw Error('Choose one game under 512 KB.')
 const source=text.trim().replace(/\r\n?/g,'\n').replace(/^%.*$/gm,'')
 const g=new Chess()
 try{
  // Normalize zero-style castling in the moves, keeping the PGN tags intact.
  g.loadPgn(source.replace(/^(?!\s*\[).*$/gm,s=>s.replace(/\b0-0(?:-0)?\b/g,x=>x.replaceAll('0','O'))),{strict:true})
 }catch(e){
  throw Error(e.message.startsWith('Invalid move in PGN')?'A move is illegal or ambiguous. Check the notation and starting position.':'Couldn’t read the PGN. Use one standard chess game with numbered moves.')
 }
 const tags=g.getHeaders()
 if(tags.Variant&&!/^(standard|normal|chess|classical|from position)$/i.test(tags.Variant))throw Error('Only standard chess games are supported.')
 if(tags.FEN&&tags.SetUp!=='1')throw Error('Include [SetUp "1"] with a custom FEN.')
 const moves=g.history({verbose:true})
 if(!moves.length)throw Error('No moves found. Include the moves after the PGN headers.')
 if(moves.length>400)throw Error('Use a shorter game with at most 400 individual moves.')
 const start=moves[0].before,initial=new Chess(start)
 if(initial.isAttacked(initial.findPiece({type:'k',color:moves[0].color==='w'?'b':'w'})[0],moves[0].color))throw Error('The starting position is invalid.')
 for(const m of moves){
  if(new Chess(m.before).isInsufficientMaterial())throw Error('The game continues after a draw by insufficient material.')
 }
 const forced=g.isCheckmate()?(g.turn()==='w'?'0-1':'1-0'):g.isStalemate()||g.isInsufficientMaterial()?'1/2-1/2':null
 const result=tags.Result||'*'
 const declared=source.match(/^\s*\[Result\s+"([^"]+)"/m)?.[1]
 if(!['*','1-0','0-1','1/2-1/2'].includes(result)||declared&&declared!==result||forced&&result!=='*'&&result!==forced)throw Error('The result conflicts with the game. Check the PGN result and final move.')
 const player=s=>s&&s!=='?'?s.slice(0,48):''
 return {start,moves:moves.map(m=>m.lan),first:moves[0].color,result:forced||result,white:player(tags.White),black:player(tags.Black),preview:moves.slice(0,8).map(m=>m.san).join(' ')}
}
export function forSide(parsed,side,reports){
 if(!['w','b'].includes(side)||parsed.moves.length===1&&parsed.first!==side)throw Error('Choose a color that played a move.')
 const {start,moves,result}=parsed
 const existing=reports.find(r=>r.side===side&&r.start===start&&r.moves.join(' ')===moves.join(' '))
 if(existing)return {existing}
 const reason=result==='*'?'Unfinished':result==='1/2-1/2'?'Draw':(result==='1-0')===(side==='w')?'You win':'You lose'
 return {entry:{imported:true,side,reason,start,moves}}
}
