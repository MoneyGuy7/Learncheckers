// graphics, bot chat, sounds and effects. Runs in the browser, so it costs no server requests.
import{BOTS}from'./engine.js';
const LOOK={egg:['#fff',0],sam:['#ffb703',1],zoe:['#ff70a6',3],pip:['#ffd166',0],rookie:['#ff8c69',1],mid:['#58cc02',2],nia:['#4cc9f0',3],boss:['#c77dff',4],max:['#adb5bd',5]};
export function face(k,mood=''){const[c,v]=LOOK[k];
 const top=['<path d="M32 2q10 2 2 12" fill="none" stroke="#111" stroke-width="3"/>','<path d="M10 20Q32-4 54 20Z" fill="#c4183c" stroke="#111" stroke-width="3"/>','<circle cx="32" cy="7" r="7" fill="#111"/>','<path d="M12 18l8-14 8 10 8-12 4 12 12-4-2 12Z" fill="#111"/>','<path d="M16 16V3l8 8 8-10 8 10 8-8v13Z" fill="#ffc300" stroke="#111" stroke-width="3"/>','<path d="M14 16h36M22 16V3h20v13" fill="#111" stroke="#111" stroke-width="4"/>'][v];
 const mouth=mood=='sad'?'M22 48q10-9 20 0':mood=='happy'?'M20 42q12 16 24 0Z':'M23 44q10 7 19-1';
 const eyes=v>3?'<path d="M16 29h13M35 29h13" stroke="#111" stroke-width="4"/>':'';
 return`<svg class="face" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="35" r="27" fill="${c}" stroke="#111" stroke-width="3"/>${top}<circle cx="23" cy="32" r="${v?4:6}"/><circle cx="41" cy="32" r="${v?4:6}"/>${eyes}<path d="${mouth}" fill="${mood=='happy'?'#fff':'none'}" stroke="#111" stroke-width="3" stroke-linecap="round"/></svg>`}
// lines: hello | I capture | you capture | I king | you king | I win | you win | chatter
const SAY={egg:['Bloop.','Oh! I got one!','Bye bye, little piece.','I am tall now.','Wow, shiny.','I won by accident!','Yay, you did it!','Hmm, squares.|*wobbles*'],
sam:['Hi friend! Have fun!','Ooh, sorry about that!','Nice grab!','A crown for me!','You earned that one!','Good game, friend!','Amazing, well played!','What a lovely board.|No rush!'],
zoe:['Watch your step...','Fell for it!','Hey, that was MY trick.','Surprise, a king.','Clever.','Trapped you!','You saw through me.','Go on, take it. I dare you.|Hehe.'],
pip:['Hi!! Which way do I go?','Wait, I can take that? YAY!','Hey, I was using that!','I got a hat!','Ooh, fancy hat.','I WON? Is that allowed?','Good game! I almost knew what happened.','I like the green squares.|Is it snack time?'],
rookie:['Let’s goooo!','Yoink! Mine now.','Okay, that was a trap. Rude.','Crowned! Bow down.','Lucky...','Too easy! Rematch?','My finger slipped. All game.','I see a jump! Probably.|No thoughts, just moving.'],
mid:['Good luck. Check for jumps before every move.','That piece had no support.','Nicely spotted!','A king. Watch how I use it.','Great work. Now keep it safe.','Good effort. Open Game review and we’ll learn.','Excellent game. You’re improving.','What can jump you after this?|The center is valuable.'],
nia:['Quick game? I’m already bored.','Loose piece! Zip!','Oh, sneaky.','Zoom. King.','Hmm. Didn’t see that coming.','Speedy win!','You got me. Fair and square.','Tick tock.|I love the middle of the board.'],
boss:['You may begin.','As planned.','A sacrifice. Or so you think.','Naturally.','Enjoy it while it lasts.','The boss remains the boss.','Impressive. Truly.','I’m four moves ahead.|Your back row is looking thin.'],
max:['...','Inevitable.','Noted.','The endgame begins.','Interesting.','Calculated.','You have surpassed the machine.','Hmm.|Every square matters.']};
let ac,pref={mute:0,theme:0};try{Object.assign(pref,JSON.parse(localStorage.kmfx))}catch(e){}
const THEMES=[['Green','#769656','#eeeed2'],['Wood','#8b5a2b','#f0d9b5'],['Ocean','#2b6f95','#dbeef7']];
function apply(){const r=document.documentElement.style;r.setProperty('--sqd',THEMES[pref.theme][1]);r.setProperty('--sql',THEMES[pref.theme][2]);try{localStorage.kmfx=JSON.stringify(pref)}catch(e){}}
apply();
export function prefs(host){host.insertAdjacentHTML('beforeend',`<p><button class="btn" id="snd">Sound: ${pref.mute?'off':'on'}</button><button class="btn" id="thm">Board: ${THEMES[pref.theme][0]}</button></p>`);
 const s=host.querySelector('#snd'),t=host.querySelector('#thm');s.onclick=()=>{pref.mute^=1;apply();s.textContent='Sound: '+(pref.mute?'off':'on')};t.onclick=()=>{pref.theme=(pref.theme+1)%3;apply();t.textContent='Board: '+THEMES[pref.theme][0]}}
function beep(...f){if(pref.mute)return;try{ac??=new AudioContext();ac.resume();f.forEach((hz,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.09;o.type='triangle';o.frequency.value=hz;g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+.12);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.13)})}catch(e){}}
let bubble=null,who=null;
function talk(i,mood){if(!who||!bubble?.isConnected)return;const l=SAY[who][i].split('|');bubble.querySelector('.say').textContent=l[Math.random()*l.length|0];bubble.querySelector('.who').innerHTML=face(who,mood)}
export function frame(G,el){const now=G.b.slice(),key=G.bot||G.vs,fresh=key&&(el.vs!==key||(el.done&&!G.over)),old=fresh?null:el.seen;el.seen=now;el.done=!!G.over;
 if(fresh){el.vs=key;who=G.bot||null;let w=el.parentNode;if(w.className!='stage'){w=document.createElement('div');w.className='stage';el.replaceWith(w);w.append(el)}w.querySelectorAll('.pbar').forEach(x=>x.remove());
  w.insertAdjacentHTML('afterbegin',`<div class="pbar"><span class="who">${who?face(who):'🙂'}</span><div><b></b><div class="say"></div></div><span class="cap"></span></div>`);w.insertAdjacentHTML('beforeend','<div class="pbar"><b>You</b><span class="cap"></span></div>');
  bubble=w.firstElementChild;bubble.querySelector('b').textContent=who?BOTS[who].n:G.vs;talk(0)}
 const bars=el.parentNode.querySelectorAll('.cap');if(bars.length==2){const left=s=>now.filter(p=>p*s>0).length;bars[0].textContent='●'.repeat(Math.max(0,12-left(1)));bars[1].textContent='●'.repeat(Math.max(0,12-left(-1)))}
 if(!old)return;const to=now.findIndex((p,i)=>p&&!old[i]);if(to<0)return;const side=Math.sign(now[to]),from=old.findIndex((p,i)=>p*side>0&&!now[i]);if(from<0)return;
 const took=old.map((p,i)=>p*side<0&&!now[i]?i:-1).filter(i=>i>=0),king=Math.abs(now[to])>Math.abs(old[from]),sq=el.children[to],a=el.children[from];
 sq.firstElementChild?.animate([{translate:`${a.offsetLeft-sq.offsetLeft}px ${a.offsetTop-sq.offsetTop}px`},{translate:'0 0'}],{duration:260,easing:'ease-out'});
 took.forEach(i=>el.children[i].insertAdjacentHTML('beforeend','<span class="poof">💥</span>'));
 beep(...king?[523,659,784]:took.length?[220,150]:[320]);
 if(king)side<0?talk(3,'happy'):talk(4,'sad');else if(took.length)side<0?talk(1,'happy'):talk(2,'sad');else if(side<0&&Math.random()<.25)talk(7)}
export function end(res){talk(res>0?6:res<0?5:7,res>0?'sad':'happy');if(res<=0)return;beep(523,659,784,1047);if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
 for(let i=0;i<70;i++){const d=document.createElement('i');d.className='confetti';d.style.cssText=`left:${Math.random()*100}vw;background:hsl(${i*47},85%,55%)`;document.body.append(d);d.animate([{translate:'0 0'},{translate:`${Math.random()*120-60}px 105vh`,rotate:'720deg'}],1400+Math.random()*1400).onfinish=()=>d.remove()}}
