/* engine: 1 you, 2 your king, -1 bot, -2 bot king */
const dirs=p=>Math.abs(p)==2?[[1,1],[1,-1],[-1,1],[-1,-1]]:p>0?[[-1,1],[-1,-1]]:[[1,1],[1,-1]];
const on=(r,c)=>r>=0&&r<8&&c>=0&&c<8;
function moves(b,s){const J=[],M=[];
 b.forEach((p,i)=>{if(p*s<=0)return;
  const jump=(bb,at,path,caps)=>{let found=false;const r=at>>3,c=at&7;
   for(const[dr,dc]of dirs(p)){const R=r+2*dr,C=c+2*dc,m=(r+dr)*8+c+dc,t=R*8+C;
    if(!on(R,C)||bb[m]*s>=0||bb[t])continue;found=true;
    const n=bb.slice();n[t]=p;n[at]=0;n[m]=0;
    if(Math.abs(p)==1&&(R==0||R==7))J.push({path:[...path,t],caps:[...caps,m]});else jump(n,t,[...path,t],[...caps,m])}
   if(!found&&caps.length)J.push({path,caps})};
  jump(b,i,[i],[]);
  for(const[dr,dc]of dirs(p)){const R=(i>>3)+dr,C=(i&7)+dc;if(on(R,C)&&!b[R*8+C])M.push({path:[i,R*8+C],caps:[]})}});
 return J.length?J:M}
function apply(b,m){const n=b.slice(),f=m.path[0],t=m.path.at(-1);let p=n[f];n[f]=0;m.caps.forEach(i=>n[i]=0);if(Math.abs(p)==1&&(t>>3)==(p>0?0:7))p*=2;n[t]=p;return n}
function ev(b){let v=0,mat=0,n=0;const men=[0,0],P=[];b.forEach((p,i)=>{if(!p)return;n++;P.push(i);if(Math.abs(p)==1)men[p>0?0:1]++});
 for(const i of P){const p=b[i],s=Math.sign(p),r=i>>3,c=i&7,king=Math.abs(p)>1;let x=king?170:100;mat+=s*x;
  if(!king){const adv=s>0?7-r:r;x+=adv*adv;if(adv==0&&men[s>0?1:0])x+=18}
  if(r>1&&r<6&&c>1&&c<6)x+=king?14:7;else if(c==0||c==7)x-=4;v+=s*x}
 v+=mat*(24-n)/60; // ahead: trade down
 if(n<=8&&mat){const w=Math.sign(mat);for(const i of P)if(b[i]*w>1)v-=w*5*Math.min(...P.filter(j=>b[j]*w<0).map(j=>Math.max(Math.abs((i>>3)-(j>>3)),Math.abs((i&7)-(j&7)))))} // kings hunt
 return v}
function nega(b,s,d,a,z){const m=moves(b,s);if(!m.length)return-9999-d;if(d<=0&&(!m[0].caps.length||d<-6))return s*ev(b);
 for(const x of m){const v=-nega(apply(b,x),-s,d-1,-z,-a);if(v>a)a=v;if(a>=z)break}return a}
const rank=(b,s,d)=>moves(b,s).map(m=>({m,v:-nega(apply(b,m),-s,d-1,-1e5,1e5)+Math.random()})).sort((a,b)=>b.v-a.v);

const start=()=>Array.from({length:64},(_,i)=>((i>>3)+i)%2?(i<24?-1:i>39?1:0):0);
export{moves,apply,ev,rank,start};
export const BOTS={egg:{n:'Egbert',d:1,r:1,elo:100,about:'Level 1. Completely random.'},pip:{n:'Pip',d:1,r:.8,elo:250,about:'Brand new. Moves almost at random.'},rookie:{n:'Rookie Rex',d:1,r:.35,elo:500,about:'Grabs pieces, misses traps.'},sam:{n:'Sunny Sam',d:2,r:.2,elo:700,about:'Cheerful and a bit careless.'},mid:{n:'Coach Mo',d:3,r:.15,elo:850,about:'Sees your simple threats.'},nia:{n:'Nimble Nia',d:4,r:.05,elo:1100,about:'Likes the center and punishes loose pieces.'},zoe:{n:'Tricky Zoe',d:5,r:.02,elo:1250,about:'Loves setting traps.'},boss:{n:'Boss Bea',d:6,r:0,elo:1400,about:'Plans several moves ahead.'},max:{n:'Master Max',d:8,r:0,elo:1700,about:'The toughest one here. Slow and careful.'}};
