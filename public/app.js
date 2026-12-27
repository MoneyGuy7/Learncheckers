import{frame,end,face,prefs}from'./fx.js';
import{moves,apply,ev,rank,start,BOTS}from'./engine.js';
const $=s=>document.querySelector(s),app=$('#app');
let S={xp:0,done:[],hist:[],days:[]};
try{Object.assign(S,JSON.parse(localStorage.kingme||'{}'))}catch(e){}
const save=()=>{try{localStorage.kingme=JSON.stringify(S)}catch(e){}};
const today=()=>new Date().toLocaleDateString('en-CA');
function streak(){let d=new Date(),n=0;const has=()=>S.days.includes(d.toLocaleDateString('en-CA'));if(!has())d.setDate(d.getDate()-1);while(has()){n++;d.setDate(d.getDate()-1)}return n}
function reward(x,id){S.xp+=x;if(S.td?.d!=today())S.td={d:today(),x:0};S.td.x+=x;if(!S.days.includes(today()))S.days.push(today());if(id&&!S.done.includes(id))S.done.push(id);save()}

/* board UI */
let G=null,timer;
const make=list=>{const b=Array(64).fill(0);list.forEach(([r,c,p])=>b[r*8+c]=p);return b};
function draw(){const el=$('#bd');if(!el)return;const opts=G.over?[]:moves(G.b,1).filter(m=>G.sel.every((q,i)=>m.path[i]==q));
 const n=G.sel.length,last=G.sel[n-1];let view=G.b;
 if(n>1){view=G.b.slice();view[last]=view[G.sel[0]];view[G.sel[0]]=0;opts[0].caps.slice(0,n-1).forEach(i=>view[i]=0)}
 el.innerHTML=view.map((p,i)=>{const d=((i>>3)+i)%2,t=n&&opts.some(m=>m.path[n]==i);
  return`<button class="sq ${d?'d':''} ${i==last?'s':''} ${t?'t':''}" data-i="${i}" aria-label="row ${8-(i>>3)} column ${(i&7)+1}${p?(p>0?' your':' bot')+(Math.abs(p)>1?' king':' piece'):''}">${p?`<span class="p ${p<0?'b':''}">${Math.abs(p)>1?'♛':''}</span>`:''}</button>`}).join('');
 el.onclick=e=>{const q=e.target.closest('.sq');if(!q||G.busy||G.over)return;tap(+q.dataset.i,opts)};frame(G,el)}
function tap(i,opts){const n=G.sel.length;
 if(n&&opts.some(m=>m.path[n]==i)){G.sel.push(i);const done=opts.find(m=>m.path[n]==i&&m.path.length==n+1);if(done){G.sel=[];G.play(done)}}
 else if(n<2){G.sel=G.b[i]>0&&moves(G.b,1).some(m=>m.path[0]==i)?[i]:[];if(G.b[i]>0&&!G.sel.length)say(moves(G.b,1)[0].caps.length?'You must jump! Pick a piece that can capture.':'That piece is stuck.')}
 draw()}
const say=t=>{const m=$('#msg');if(m)m.innerHTML=t};

const board=b=>b.map((p,i)=>`<span class="sq ${((i>>3)+i)%2?'d':''}">${p?`<span class="p ${p<0?'b':''}">${Math.abs(p)>1?'♛':''}</span>`:''}</span>`).join('');
/* endless tactics: find positions with one clearly winning move */
function gen(){for(let n=0;n<80;n++){let b=start(),s=1;for(let t=0;t<50;t++){const m=moves(b,s);if(!m.length)break;
 if(s==1&&t>7&&!m[0].caps.length&&m.length>1){const k=rank(b,1,5);if(k[0].v<9000&&k[0].v-ev(b)>70&&k[0].v-k[1].v>70)return{b,best:k[0].m}}
 b=apply(b,Math.random()<.35?m[Math.random()*m.length|0]:rank(b,s,1)[0].m);s=-s}}}
function seeded(seed,fn){const real=Math.random;let a=seed;Math.random=()=>(a=(a*48271)%2147483647)/2147483647;try{return fn()}finally{Math.random=real}}
function puzzle(day){clearTimeout(timer);app.innerHTML=`<h2>${day?'Daily puzzle':'Tactics trainer'}</h2><p>Solved: ${S.p||0}. Find the one move that wins material. You’re red.</p><p id="msg">Building a puzzle…</p><div id="bd"></div><button class="btn" id="hint">Hint</button><button class="btn" id="next">New puzzle</button>`;
 $('#next').onclick=()=>puzzle();if(day)$('#next').textContent='More puzzles';G=null;
 timer=setTimeout(()=>{const z=day?seeded(+day.replaceAll('-',''),gen):gen();if(!z)return puzzle();let missed=0;say('Your move.');
  const show=m=>{G={b:z.b,sel:[],play:x=>{if(x.path+''!=z.best.path+''){addCard(z.b,z.best.path);missed=1;say('<span class="dn">Not the best.</span> Look for a forced jump you can set up.');G.sel=[];return}
    G.b=apply(G.b,x);G.over=true;reward(day&&S.daily!=day?15:5);if(day)S.daily=day;if(!missed)S.p=(S.p||0)+1;save();say('<span class="up">Correct!</span> Watch how it pays off.');let s=-1,n=0;
    const run=()=>{const m=moves(G.b,s);if(!m.length||n++>3)return;G.b=apply(G.b,rank(G.b,s,5)[0].m);s=-s;draw();timer=setTimeout(run,800)};timer=setTimeout(run,800)}};draw()};
  show();$('#hint').onclick=()=>{if(G.over)return;missed=1;G.sel=[z.best.path[0]];draw();say('Move the highlighted piece.')}},50)}

/* matches */
function match(key){const test=key=='place',bk=test?(S.pl?.bot||'mid'):key,bot=BOTS[bk];
 app.innerHTML=`<a class="btn" href="#">Back</a><h2>${test?`Placement game ${(S.pl?.n||0)+1} of 3 vs ${bot.n}`:'You vs '+bot.n}</h2><div class="card"><p id="msg">You’re red and move up. Tap a piece, then a yellow dot.${test?' After 8 moves you can ask for your rating.':''}</p></div><div id="bd"></div><button class="btn" id="new">Restart</button>${test?'<button class="btn" id="rate" hidden>Rate me now</button>':''}`;
 G={b:start(),sel:[],loss:0,count:0,quiet:0,bot:bk};
 const finish=res=>{G.over=true;end(res);if(res>0){(S.beat??={})[bk]=1;save()}let t=res>0?'You win!':res<0?bot.n+' wins.':'It’s a draw.';
  if(test){const P=S.pl||{n:0,sum:0};P.n++;P.sum+=Math.max(150,Math.min(1900,bot.elo+res*250+ev(G.b)/5-(G.loss/Math.max(G.count,1))*2));$('#rate').hidden=true;
   const keys=Object.keys(BOTS),i=keys.indexOf(bk);P.bot=keys[Math.max(0,Math.min(keys.length-1,i+(res>0||(!res&&ev(G.b)>90)?1:-1)))];
   if(P.n<3){S.pl=P;save();t+=` Next opponent: ${BOTS[P.bot].n}. <button class="btn" onclick="dispatchEvent(new Event('hashchange'))">Next game</button>`}
   else{const r=Math.round(P.sum/3);delete S.pl;S.hist.push(r);reward(40,'place');t=`Your rank: <b class="n">${tier(r)} ${r}</b><br><a class="btn" href="#">Start learning</a>`}}
  else{const old=S.hist.at(-1)||600,gain=Math.round(32*((res+1)/2-1/(1+10**((bot.elo-old)/400))));S.hist.push(Math.max(100,old+gain));reward(res>0?25:5);t+=` <span class="${gain<0?'dn':'up'}">${gain>0?'+':''}${gain} rating</span>`}
  say(t);const log=G.log||[];if(log.length){$('#msg').insertAdjacentHTML('beforeend',' <button class="btn" id="an">Game review</button>');$('#an').onclick=()=>analyse(log)}};
 const after=(m,s)=>{const man=Math.abs(G.b[m.path[0]])==1;G.quiet=m.caps.length||man?0:G.quiet+1;G.b=apply(G.b,m);draw();
  if(!moves(G.b,-s).length){finish(s);return true}if(G.quiet>=40){finish(0);return true}};
 const reply=()=>{G.busy=true;say(bot.n+' is thinking…');timer=setTimeout(()=>{const rk=rank(G.b,-1,bot.d);const c=Math.random()<bot.r?rk[Math.random()*rk.length|0]:rk[0];G.busy=false;if(!after(c.m,-1)){say(moves(G.b,1)[0].caps.length?'Your turn. You have a jump!':'Your turn.');draw()}},500)};
 G.play=m=>{const all=moves(G.b,1),before=G.b,quiet=G.quiet;let loss=0;if(all.length>1){const rk=rank(G.b,1,5);loss=rk[0].v-rk.find(x=>x.m.path+''==m.path+'').v;(G.log??=[]).push({b:before,m,best:rk[0].m,loss:Math.min(300,loss)});if(test){G.loss+=Math.min(250,loss);G.count++}}
  G.moved=(G.moved||0)+1;if(after(m,1))return;if(test){if(G.moved>=8)$('#rate').hidden=false}
  else if(loss>70){addCard(before,rank(before,1,6)[0].m.path);G.busy=true;say('<b class="dn">Coach:</b> that move may cost you material or position.<br><button class="btn" id="un">Take it back</button><button class="btn" id="kp">Keep it</button>');
   $('#un').onclick=()=>{G.b=before;G.quiet=quiet;G.busy=false;say('Try another move.');draw()};$('#kp').onclick=reply;return}
  reply()};
 if(!test){app.insertAdjacentHTML('beforeend','<button class="btn" id="hint">Hint</button>');$('#hint').onclick=()=>{if(G.busy||G.over)return;G.sel=[rank(G.b,1,6)[0].m.path[0]];draw();say('Coach suggests the highlighted piece.')}}
 $('#new').onclick=()=>{clearTimeout(timer);match(key)};
 if(test)$('#rate').onclick=()=>{clearTimeout(timer);finish(0);draw()};
 draw()}

/* lessons: q = [question, correct, wrong, wrong, why], b = board puzzle */
const q=(t,a,x,y,w)=>({t,o:[a,x,y],w}),bz=(t,pieces,ok,w)=>({t,pieces,ok,w});
const goal=(f,t)=>m=>m.path[0]==f[0]*8+f[1]&&m.path.at(-1)==t[0]*8+t[1];
const L={
rules:{n:'The rules',c:'#4cc9f0',d:'Board, moves, jumps and kings',s:[
 q('How many pieces does each player start with?','12','16','8','Three rows of four, all on dark squares.'),
 q('How does a normal piece move?','One square diagonally forward','One square straight forward','Any distance diagonally','Pieces stay on the dark squares for the whole game.'),
 q('You can jump an enemy piece. Do you have to?','Yes, jumping is required','No, it’s optional','Only with a king','If you have several jumps, you may choose which one.'),
 q('What happens at the far row?','Your piece becomes a king','Your piece leaves the board','You get an extra turn','Kings move and jump both forward and backward.'),
 q('How do you win?','The other player has no legal move','You reach the far row first','You make three kings','Capturing everything or blocking them in both count.')]},
basics:{n:'Basics',c:'#ff9f1c',d:'Practice on a real board',s:[
 bz('Move your piece one step.',[[5,2,1]],()=>1,'Diagonally forward, one square.'),
 bz('Capture the enemy.',[[5,2,1],[4,3,-1],[5,6,1]],goal([5,2],[3,4]),'Jumps land on the empty square just beyond.'),
 bz('Take two pieces in one turn.',[[7,0,1],[6,1,-1],[4,3,-1]],goal([7,0],[3,4]),'Tap each landing square in order.'),
 bz('Get a king.',[[1,2,1],[2,7,-1]],m=>m.path[1]<8,'Reach the top row and you’re crowned.'),
 bz('Move your king backward.',[[3,4,2],[0,1,-1]],m=>m.path[1]>=32,'Only kings can do this.')]},
tactics:{n:'Tactics',c:'#c77dff',d:'Traps, safety and double jumps',s:[
 bz('Move without giving a piece away.',[[5,0,1],[5,4,1],[3,2,-1]],goal([5,4],[4,5]),'Before every move, check what could jump you next.'),
 bz('Give up one to take two. Find the sacrifice.',[[4,5,1],[4,3,1],[5,6,1],[6,7,1],[2,3,-1],[2,5,-1]],goal([4,5],[3,4]),'Forced jumps let you drag enemies where you want them.'),
 q('You’re one piece ahead. What’s usually smart?','Trade pieces evenly','Avoid every trade','Push one piece alone','Each even trade makes your extra piece matter more.')]},
master:{n:'Get really good',c:'#ff70a6',d:'Strategy, then beat Boss Bea',s:[
 q('Why keep your back row for a while?','It stops enemy pieces becoming kings','Back pieces can’t be captured later','It gives you extra turns','Leave it too long and you run out of moves, though.'),
 q('Which squares give your pieces the most options?','The center','The side edges','The corners','Edge pieces are safe from jumps but only have one way forward.'),
 q('Your lone king faces two kings. Where can it resist longest?','In a double corner','In the middle','Next to the enemy kings','Two squares to shuffle between. Correct play by two kings still beats it, but it takes technique.')]}};
const tip=(t,pieces,info)=>({t,pieces,info});
L.rules.s.unshift(tip('The board',start().map((p,i)=>[i>>3,i&7,p]).filter(x=>x[2]),'Checkers is played on the dark squares only. Each side starts with 12 pieces. You’re red and move up the board.'));
L.basics.s.unshift(tip('Jumping',[[5,2,1],[4,3,-1]],'Jump diagonally over a neighbouring enemy into the empty square behind it. If a jump exists you must take one, and keep jumping while the same piece can.'));
L.tactics.s.unshift(tip('Think one move ahead',[[5,4,1],[3,2,-1]],'Before every move ask: if I land here, can they jump me? Then ask: after their forced jump, can I jump back? That second question is where games are won.'));
L.shapes={n:'Winning shapes',c:'#58cc02',d:'Center, bridge and safe edges',s:[
 tip('Hold the center',[[4,3,1],[4,5,1],[5,2,1],[5,4,1]],'Central pieces can go two ways and support each other. Advance in a tight group, not one brave piece at a time.'),
 tip('The bridge',[[7,2,1],[7,6,1]],'Keeping these two back-row pieces home is a classic defence. It makes it much harder for the enemy to get a king.'),
 tip('Support from behind',[[4,3,1],[5,2,1],[5,4,1]],'A piece with friends on both squares behind it cannot be jumped from the front, because there is nowhere to land.'),
 q('Your piece is on the side edge. Can it be jumped there?','No, there’s no square behind it','Yes, like any other piece','Only by a normal piece','Safe, but it controls less of the board.'),
 q('You’re a piece behind. What should you avoid?','Easy one-for-one trades','Keeping your pieces together','Trying to get a king','Trading makes the other side’s extra piece count for more.')]};
L.endgame={n:'Endgames',c:'#ff5a5f',d:'Use kings to finish the job',s:[
 tip('Activate your king',[[3,4,2],[1,2,-1]],'In the endgame a king belongs near the middle. Use it to chase and trap enemy pieces before they are crowned.'),
 tip('The double corner',[[7,6,2],[6,7,0],[4,5,-2]],'The corner at bottom right has two linked squares. A defending king can shuffle between them and takes real technique to force out.'),
 q('Two kings against one. What’s the plan?','Approach together and force it out of hiding','Keep both on your back row','Offer a trade with both at once','Work as a pair and take away the squares it can escape to.'),
 q('What does “having the move” mean in an endgame?','Timing lets your piece force the enemy to give way','You have more pieces','You moved first in the game','Sometimes being the one who must move is what loses.')]};
const ORDER=['rules','basics','tactics','shapes','endgame','master'];

function lesson(id){const u={...L[id],s:[...L[id].s]};let k=0,hearts=3;
 const step=()=>{clearTimeout(timer);const s=u.s[k];
  if(!s){(S.len??={})[id]=L[id].s.length;reward(20,id);app.innerHTML=`<h1>Nice!</h1><div class="card"><h3>${u.n} complete</h3><p>You earned 20 XP.</p></div>${id=='master'?'<a class="btn" href="#boss">Play Boss Bea</a>':''}<a class="btn" href="#">Back to path</a>`;return}
  app.innerHTML=`<a class="btn" href="#">Quit</a> <b aria-label="${hearts} hearts">${'❤️'.repeat(hearts)}</b><div class="bar"><i style="width:${k/u.s.length*100}%"></i></div><div class="card"><h3>${s.t}</h3><div id="ans"></div><p id="msg"></p></div>${s.pieces?'<div id="bd"></div>':''}<div id="nx"></div>`;
  const right=()=>{say(`<span class="up">Correct!</span> ${s.w}`);$('#nx').innerHTML='<button class="btn">Continue</button>';$('#nx button').onclick=()=>{k++;step()}};
  const wrong=()=>{if(!u.s.slice(k+1).includes(s))u.s.push(s);if(--hearts<1){say('<span class="dn">Out of hearts.</span> <button class="btn" id="re">Try the unit again</button>');$('#re').onclick=()=>lesson(id);if(G)G.over=true;return false}say(`<span class="dn">Not quite.</span> Try again. ${'❤️'.repeat(hearts)}`);return true};
  if(s.info){G=null;$('#bd').innerHTML=board(make(s.pieces));say(s.info);$('#nx').innerHTML='<button class="btn">Got it</button>';$('#nx button').onclick=()=>{k++;step()}}
  else if(s.o){G=null;s.o.map((t,i)=>[Math.random(),t,i]).sort().forEach(([,t,i])=>{const btn=document.createElement('button');btn.className='btn';btn.textContent=t;let used;btn.onclick=()=>{if($('#nx').innerHTML||hearts<1||used)return;used=1;i?wrong():right()};$('#ans').append(btn)})}
  else{const reset=()=>{G={b:make(s.pieces),sel:[],play:m=>{const ok=s.ok(m),orig=G.b;G.b=apply(orig,m);G.busy=true;draw();
      if(!ok){if(wrong())timer=setTimeout(reset,900);return}
      if(s.t.includes('sacrifice')){say('Watch: the enemy has to jump…');timer=setTimeout(()=>{G.b=apply(G.b,moves(G.b,-1)[0]);G.busy=false;say('Now take both!');draw();G.play=x=>{G.b=apply(G.b,x);G.over=true;draw();right()}},900)}else right()}};draw()};reset()}};
 step()}

/* charts */
function chart(vals){const W=340,H=170,lo=Math.min(...vals)-30,hi=Math.max(...vals)+30,x=i=>14+i*(W-28)/Math.max(vals.length-1,1),y=v=>H-12-(v-lo)/(hi-lo)*(H-24);
 app.insertAdjacentHTML('beforeend',`<div class="card"><h3 id="rd"></h3><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Rating history"><polyline fill="none" stroke="#111" stroke-width="4" points="${vals.map((v,i)=>x(i)+','+y(v))}"/><line id="ln" y1="0" y2="${H}" stroke="#111" stroke-dasharray="4"/><circle id="dt" r="8" stroke="#111" stroke-width="3"/></svg><small>Slide across the chart to see each point.</small></div>`);
 const svg=app.querySelector('svg:last-of-type'),show=i=>{const d=i?vals[i]-vals[i-1]:0;$('#rd').innerHTML=`Point ${i+1}: ${vals[i]} <span class="${d<0?'dn':'up'}">${i?(d>0?'+':'')+d:''}</span>`;$('#ln').setAttribute('x1',x(i));$('#ln').setAttribute('x2',x(i));const c=$('#dt');c.setAttribute('cx',x(i));c.setAttribute('cy',y(vals[i]));c.setAttribute('fill',d<0?'#c4183c':'#067a43')};
 svg.onpointerdown=svg.onpointermove=e=>{const r=svg.getBoundingClientRect(),px=(e.clientX-r.left)/r.width*W;show(Math.max(0,Math.min(vals.length-1,Math.round((px-14)/(W-28)*(vals.length-1)))))};
 show(vals.length-1)}

/* courses, review and bots */
S.cards??={};
const tier=r=>r<500?'🪵 Wood':r<800?'🥉 Bronze':r<1100?'🥈 Silver':r<1400?'🥇 Gold':'👑 Master';
function addCard(b,path){S.cards[b.join()+path]??={b,path,box:0,due:0};Object.keys(S.cards).slice(0,-150).forEach(k=>delete S.cards[k]);save()}
const due=()=>Object.values(S.cards||{}).filter(c=>c.due<=Date.now());
const sq=n=>{const r=(n-1)>>2;return 63-(r*8+2*((n-1)%4)+(r%2?0:1))};
const OPEN=[['Old Faithful','11-15 23-19 8-11 22-17',['Step into the center at once. This is the most popular first move.','They meet you in the center.','Fill the gap behind your lead piece so it has support.','They develop toward the side.']],
['Single Corner','11-15 22-18 15x22 25x18 8-11 29-25',['Claim the center.','They offer an exchange.','You must jump. Forced captures drive openings.','They jump back, so material stays even.','Rebuild toward the center with a supported piece.','They bring up their corner reserve.']],
['The Cross','11-15 23-18 8-11 27-23',['Center first.','They cross over to challenge your piece.','Back up your front piece before attacking.','They reinforce in turn.']]];
function openings(){app.innerHTML='<h2>Opening courses</h2><p>Learn each line with guidance, then play it again from memory.</p><div class="grid">'+OPEN.map((o,i)=>`<a class="card" href="#o/${i}">${av(o[0],COL[i])}<h3>${o[0]}</h3><p>${o[1]}</p></a>`).join('')+'</div>'}
function line(i,recall){const[name,text,why]=OPEN[i],steps=text.split(' ').map(m=>m.split(/[-x]/).map(n=>sq(+n)));let k=0,slips=0;
 app.innerHTML=`<a class="btn" href="#open">Back</a><h2>${name}${recall?': from memory':''}</h2><div class="play"><div id="bd"></div><div class="card"><p id="msg"></p><div id="nx"></div></div></div>`;
 G={b:start(),sel:[]};
 const find=side=>moves(G.b,side).find(m=>m.path[0]==steps[k][0]&&m.path.at(-1)==steps[k][1]);
 const ask=()=>{if(k>=steps.length){G.over=true;draw();reward(recall?20:10);say(recall?`Line complete with ${slips} slips. It will come back in your review.`:'Now prove you remember it.');$('#nx').innerHTML=recall?'<a class="btn" href="#open">More openings</a>':'<button class="btn" id="go">Play from memory</button>';if(!recall)$('#go').onclick=()=>line(i,1);return}
  const want=find(1);addCard(G.b,want.path);G.sel=recall?[]:[want.path[0]];say(recall?'Your move. What comes next?':why[k]);draw()};
 G.play=m=>{if(m.path+''!=find(1).path+''){slips++;say('<span class="dn">Not this line.</span> '+why[k]);return}
  G.b=apply(G.b,m);k++;G.busy=true;draw();timer=setTimeout(()=>{if(k<steps.length){G.b=apply(G.b,find(-1));if(!recall)say(why[k]);k++}G.busy=false;draw();timer=setTimeout(ask,recall?0:1400)},600)};
 ask()}
function review(){const list=due();if(!list.length){G=null;app.innerHTML='<h2>All caught up</h2><div class="card">Positions from openings, puzzles and your own mistakes return here just before you’d forget them.</div><a class="btn" href="#bots">Play a game</a>';return}
 const c=list[0];let missed=0;app.innerHTML=`<h2>Review: ${list.length} due</h2><div class="play"><div id="bd"></div><div class="card"><p id="msg">Recall the best move.</p><button class="btn" id="show">Show me</button></div></div>`;
 G={b:c.b,sel:[],play:m=>{if(m.path+''!=c.path+''){missed=1;say('<span class="dn">Try again.</span> Check every jump they would get.');return}
  c.box=missed?0:Math.min(c.box+1,5);c.due=Date.now()+[.007,1,3,7,16,35][c.box]*864e5;G.b=apply(G.b,m);G.over=true;reward(3);draw();say('<span class="up">Correct!</span>');timer=setTimeout(review,900)}};
 $('#show').onclick=()=>{missed=1;G.sel=[c.path[0]];draw()};draw()}
function bots(){app.innerHTML='<h2>Choose your opponent</h2><a class="btn" href="#ranked">Ranked game</a><a class="btn" href="#place">Placement</a><div class="grid">'+Object.entries(BOTS).map(([k,b],i)=>`<a class="card" href="#${k}">${face(k)}<h3>${b.n} ${S.beat?.[k]?'👑':''}</h3><div class="n">${b.elo}</div><p>${b.about}</p></a>`).join('')+'</div>';prefs(app)}

function analyse(log){clearTimeout(timer);G=null;const bad=log.filter(x=>x.loss>40),acc=Math.round(log.reduce((a,x)=>a+Math.exp(-x.loss/120),0)/log.length*100);
 bad.forEach(x=>addCard(x.b,x.best.path));
 app.innerHTML=`<h2>Game review</h2><div class="card"><div class="n">${acc}% accuracy</div><p><span class="up">${log.filter(x=>x.loss<=10).length} best</span>, ${log.filter(x=>x.loss>10&&x.loss<=40).length} good, ${log.filter(x=>x.loss>40&&x.loss<=100).length} mistakes, <span class="dn">${log.filter(x=>x.loss>100).length} blunders</span></p></div>`+bad.sort((a,b)=>b.loss-a.loss).slice(0,4).map(x=>`<div class="card"><h3>${x.loss>100?'Blunder':'Mistake'}</h3><div class="pair"><div>You played<div class="mini">${board(apply(x.b,x.m))}</div></div><div>Better<div class="mini">${board(apply(x.b,x.best))}</div></div></div></div>`).join('')+(bad.length?'<a class="btn" href="#review">Practice these positions</a>':'<div class="card">No real mistakes. Try a stronger bot.</div>')+'<button class="btn" onclick="dispatchEvent(new Event(\'hashchange\'))">Done</button>'}
const DRILL=[['Two kings vs one','Win within 30 moves. Keep your kings together and drive it to the edge.',[[5,2,2],[5,4,2],[2,3,-2]],30],['Three kings vs two','Win within 40 moves. Trade one pair to reach two against one.',[[6,1,2],[6,3,2],[6,5,2],[1,2,-2],[1,4,-2]],40],['Last stand','Survive 15 moves with one king. Use the double corner.',[[7,6,2],[4,3,-2],[4,5,-2]],15,1]];
function drills(){app.innerHTML='<h2>Endgame drills</h2><div class="grid">'+DRILL.map((d,i)=>`<a class="card" href="#d/${i}">${av(d[0],COL[i])}<h3>${d[0]}</h3><p>${d[1]}</p>${S.done.includes('d'+i)?'✅ Done':''}</a>`).join('')+'</div>'}
function drill(i){const[name,goal,pos,limit,hold]=DRILL[i];let left=limit;
 app.innerHTML=`<a class="btn" href="#drill">Back</a><h2>${name}</h2><div class="play"><div id="bd"></div><div class="card"><p>${goal}</p><p id="msg">${limit} moves left.</p><button class="btn" id="re">Restart</button></div></div>`;
 const end=ok=>{G.over=true;draw();if(ok){reward(25,'d'+i);say('<span class="up">Drill complete!</span>')}else say('<span class="dn">Not this time.</span> Restart and try a new plan.')};
 G={b:make(pos),sel:[],play:m=>{G.b=apply(G.b,m);left--;if(!moves(G.b,-1).length)return end(1);G.busy=true;draw();timer=setTimeout(()=>{G.b=apply(G.b,rank(G.b,-1,7)[0].m);G.busy=false;if(!moves(G.b,1).length)return end(0);if(!left)return end(hold);say(left+' moves left.');draw()},400)}};
 $('#re').onclick=()=>{clearTimeout(timer);drill(i)};draw()}

/* online */
let token='';try{token=localStorage.kmtoken||''}catch(e){}
const setToken=t=>{token=t;try{localStorage.kmtoken=t}catch(e){}};
let lb,lbAt=0;
async function api(path,body){if(path=='leaderboard'&&Date.now()-lbAt<6e4)return lb;const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:body&&JSON.stringify(body)});
 const j=await r.json().catch(()=>({error:'The server did not answer. Is the Worker deployed?'}));if(!r.ok){if(r.status==401)setToken('');throw Error(j.error)}if(path=='leaderboard'){lb=j;lbAt=Date.now()}return j}
const av=(n,c='#4cc9f0')=>`<div class="av" style="background:${c}">${n[0].toUpperCase()}</div>`;
const COL=['#4cc9f0','#ff9f1c','#c77dff','#ff70a6','#58cc02'];
let page=0;
function home(){const units=[['place','Placement match','#58cc02','Play a game so we can size up your skill',true],...ORDER.map((id,i)=>[id,L[id].n,L[id].c,L[id].d,S.done.includes(i?ORDER[i-1]:'place')||S.done.includes(id)])];
 app.innerHTML=`<h1>King<br>me!</h1><p>Learn checkers, then climb the leaderboard.</p><p><b>🔥 ${streak()} day streak &nbsp; ⚡ ${S.xp} XP &nbsp; ${S.hist.length?tier(S.hist.at(-1)):'Unranked'}</b></p><div id="lead"></div>
 <div class="card"><h3>Today’s workout: ${S.td?.d==today()?S.td.x:0}/50 XP</h3><div class="bar"><i style="width:${Math.min(100,S.td?.d==today()?S.td.x*2:0)}%"></i></div><a class="btn" href="#review">1. Review (${due().length} due)</a><a class="btn" href="#threats">2. Spot threats</a><a class="btn" href="#puzzles">3. Tactics</a><a class="btn" href="#daily">${S.daily==today()?'✅':'📅'} Daily puzzle</a><a class="btn" href="#rush">⚡ Puzzle rush</a></div><h2>Trophies</h2><p>${[['First win',Object.keys(S.beat||{}).length],['Beat 3 bots',Object.keys(S.beat||{}).length>2],['Beat Master Max',S.beat?.max],['3 day streak',streak()>2],['100 XP',S.xp>=100],['Drill master',S.done.filter(x=>x[0]=='d').length>2]].map(([n,ok])=>`<span class="btn ${ok?'':'lock'}">${ok?'🏆':'🔒'} ${n}</span>`).join('')}</p><h2>Your path</h2><div class="grid">${units.map(([id,t,col,d,open])=>`<a class="card ${open?'':'lock'}" href="#${open?id:''}">${av(t,col)}<h3>${t}</h3><p>${d}</p><b>${S.done.includes(id)?(L[id]&&(S.len?.[id]||0)<L[id].s.length?'🆕 Play again to finish new version':'✅ Done'):open?'Start':'🔒 Finish the step above'}</b></a>`).join('')}</div>
 <h2>Keep it in your head</h2><a class="btn" href="#review">Daily review (${due().length} due)</a><a class="btn" href="#open">Opening courses</a><a class="btn" href="#drill">Endgame drills</a><p><a class="btn" href="/rules">Checkers rules</a><a class="btn" href="/strategy">Strategy guide</a></p>`;
 const n=page;api('leaderboard').then(({top})=>{if(n!=page)return;const p=top[0];$('#lead').innerHTML=`<a class="lead" href="#${p?'p/'+p.name:'ranked'}">${p?av(p.name):''}<div><div>${p?'Current leader':'No leader yet'}</div><div class="n">${p?p.name+' '+p.rating:'Take the top spot'}</div></div></a>`}).catch(()=>{})}
async function leaderboard(){const n=page,{top}=await api('leaderboard');if(n!=page)return;app.innerHTML='<h2>Leaderboard</h2>'+(top.length?`<div class="grid">${top.map((p,i)=>`<a class="card" href="#p/${p.name}">${av(p.name,COL[i%5])}<h3>${i+1}. ${p.name}</h3><div class="n">${p.rating}</div><p>${tier(p.rating)}</p><span class="up">${p.w} won</span> <span class="dn">${p.l} lost</span> ${p.d} drawn</a>`).join('')}</div>`:'<div class="card">No ranked games yet. <a class="btn" href="#ranked">Play the first one</a></div>')}
async function player(name){const n=page,p=await api('player/'+encodeURIComponent(name));if(n!=page)return;app.innerHTML=`<h2>${p.name}</h2>${av(p.name)}<p><span class="up">${p.w} won</span> <span class="dn">${p.l} lost</span> ${p.d} drawn</p>`;chart(p.hist)}
async function account(){const n=page;if(token){const me=await api('me');if(n!=page)return;app.innerHTML=`<h2>${me.name}</h2><div class="card"><div class="n">${me.rating}</div>Ranked rating. Practice rating: ${S.hist.at(-1)||'not set'}</div><button class="btn" id="out">Log out</button>`;
  $('#out').onclick=async()=>{await api('logout',{}).catch(()=>{});setToken('');account()};chart(me.hist);return}
 app.innerHTML=`<h2>Join the leaderboard</h2><div class="card"><label>Username<input id="u" autocomplete="username" maxlength="16"></label><label>Password (8 or more characters)<input id="pw" type="password" autocomplete="current-password"></label><button class="btn" id="up">Sign up</button><button class="btn" id="in">Log in</button><p id="msg"></p></div><p>There’s no password reset, so keep yours safe.</p>`;
 const go=async kind=>{try{const j=await api(kind,{name:$('#u').value.trim(),pass:$('#pw').value});setToken(j.token);location.hash='ranked'}catch(e){say(`<span class="dn">${e.message}</span>`)}};
 $('#up').onclick=()=>go('signup');$('#in').onclick=()=>go('login')}
let sock;
function online(){if(!token){location.hash='account';return}
 app.innerHTML=`<h2>Play online</h2><p id="msg">Connecting…</p><div class="play"><div id="bd"></div><div class="card"><div id="lobby" hidden><button class="btn" data-t="find">Find a player</button><button class="btn" data-t="host">Invite a friend</button><input id="code" placeholder="Friend’s code" maxlength="5"><button class="btn" data-t="join">Join friend</button><h3>Ranked bots</h3>${Object.entries(BOTS).map(([k,b])=>`<button class="btn" data-t="bot" data-bot="${k}">${b.n} ${b.elo}</button>`).join('')}</div><div id="ingame" hidden><button class="btn" data-t="resign">Resign</button><button class="btn" data-t="claim">Claim win (opponent away)</button></div><a class="btn" href="#board">Leaderboard</a></div></div>`;
 const n=page,ws=sock=new WebSocket(location.origin.replace('http','ws')+'/api/ws'),send=o=>ws.readyState==1&&ws.send(JSON.stringify(o));
 const panel=playing=>{$('#lobby').hidden=playing;$('#ingame').hidden=!playing};
 app.onclick=e=>{const t=e.target.dataset.t;if(!t||n!=page)return;if(t=='resign'&&e.target.textContent=='Resign'){e.target.textContent='Tap again to resign';return}send({t,bot:e.target.dataset.bot,code:$('#code').value.trim()})};
 ws.onopen=()=>send({t:'auth',token});
 ws.onclose=()=>{if(n==page)say('Disconnected. <button class="btn" onclick="dispatchEvent(new Event(\'hashchange\'))">Reconnect</button>')};
 ws.onmessage=e=>{if(n!=page)return;const d=JSON.parse(e.data);
  if(d.t=='error')return say(d.error);
  if(d.t=='wait'){say(d.code?`Send your friend this code: <b class="n">${d.code}</b>`:'Waiting for another player. Keep this page open.');return}
  if(d.t=='lobby'){panel(false);return say('Choose how to play.')}
  G={b:d.board,vs:d.vs,bot:Object.keys(BOTS).find(k=>BOTS[k].n==d.vs),sel:[],busy:!d.turn,over:!!d.over,play:m=>{G.busy=true;G.b=apply(G.b,m);draw();send({t:'move',path:m.path})}};draw();panel(!d.over);
  if(d.over){lbAt=0;end(d.over.result);reward(d.over.result>0?25:5);say(`${d.over.result>0?'You win!':d.over.result<0?'You lost.':'Draw.'} ${d.over.delta>0?'+':''}${d.over.delta} → ${d.over.rating}`)}else say(`Against ${d.vs}. ${d.turn?'Your turn.':'Their turn.'}`)}}
function threatPos(){for(let n=0;n<300;n++){let b=start(),s=1;for(let t=0;t<40;t++){const m=moves(b,s);if(!m.length)break;b=apply(b,m[Math.random()*m.length|0]);s=-s;if(s<0&&t>6&&Math.random()<.5){const j=moves(b,-1);if(j[0]?.caps.length)return{b,hit:j.flatMap(x=>x.caps)}}}}}
function rush(){clearTimeout(timer);G=null;let score=0,end=Date.now()+60000,z;
 app.innerHTML=`<h2>Puzzle rush</h2><p>Tap a red piece that Black can capture. Each find scores 1. A wrong tap costs 3 seconds. Best: ${S.rush||0}</p><p class="n" id="msg"></p><div id="bd"></div><a class="btn" href="#">Home</a>`;
 const el=$('#bd'),next=()=>{z=threatPos();el.innerHTML=board(z.b)};
 const tick=()=>{const left=Math.ceil((end-Date.now())/1000);if(left<=0){z=null;const best=score>(S.rush||0);if(best)S.rush=score;reward(score);say(`Time! You scored ${score}${best?', a new best':''}. <button class="btn" id="again">Again</button>`);$('#again').onclick=rush;return}say(`${left}s · ${score} found`);timer=setTimeout(tick,250)};
 el.onclick=e=>{const i=[...el.children].indexOf(e.target.closest('.sq'));if(!z||i<0||z.b[i]<=0)return;if(z.hit.includes(i)){score++;next()}else end-=3000};
 next();tick()}
/* threat vision: see every jump against you */
function threats(){clearTimeout(timer);let b,hit=[];
 for(let tries=0;tries<200&&!hit.length;tries++){b=start();let s=1;for(let t=0;t<40;t++){const m=moves(b,s);if(!m.length)break;b=apply(b,m[Math.random()*m.length|0]);s=-s;if(s<0&&t>6&&Math.random()<.5){const j=moves(b,-1);if(j[0]?.caps.length){hit=[...new Set(j.flatMap(x=>x.caps))];break}}}}
 G=null;let found=new Set,missed=0;
 app.innerHTML=`<h2>Spot the threats</h2><p>Tap every red piece that Black could capture on its next turn, including in a double jump. Seeing this before you move is the fastest way to stop losing pieces.</p><p id="msg">Found 0.</p><div id="bd"></div><button class="btn" id="done">That’s all of them</button><button class="btn" id="next">Next position</button>`;
 const el=$('#bd');el.innerHTML=board(b);$('#next').onclick=threats;let over=0;
 el.onclick=e=>{const q=e.target.closest('.sq'),i=[...el.children].indexOf(q);if(over||!q||b[i]<=0)return;if(hit.includes(i)){found.add(i);q.classList.add('s');say(`Found ${found.size}.`)}else{missed=1;say('That one is safe. Check for an empty square directly behind it.')}};
 $('#done').onclick=()=>{if(over)return;if(found.size<hit.length){missed=1;return say('There’s at least one more.')}over=1;reward(missed?2:6);say('<span class="up">Correct, you saw every threat.</span>')}}
async function route(){clearTimeout(timer);sock?.close();sock=null;app.onclick=null;G=null;page++;const h=location.hash.slice(1);scrollTo(0,0);
 try{if(h=='puzzles')puzzle();else if(BOTS[h]||h=='place')match(h);else if(h=='bots')bots();else if(h=='open')openings();else if(h.startsWith('o/'))line(+h.slice(2),0);else if(h=='review')review();else if(h=='drill')drills();else if(h.startsWith('d/'))drill(+h.slice(2));else if(L[h])lesson(h);else if(h=='board')await leaderboard();else if(h.startsWith('p/'))await player(h.slice(2));else if(h=='account')await account();else if(h=='ranked'||h=='online')online();else if(h=='threats')threats();else if(h=='daily')puzzle(today());else if(h=='rush')rush();else home()}
 catch(e){app.innerHTML=`<div class="card">${e.message} <a class="btn" href="#">Back home</a></div>`}}
onhashchange=route;route();
