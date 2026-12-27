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
function ev(b){let v=0;b.forEach((p,i)=>{if(!p)return;const s=Math.sign(p),r=i>>3,c=i&7;let x=160;if(Math.abs(p)==1){const adv=s>0?7-r:r;x=100+adv*4+(adv==0?12:0)}if(c>1&&c<6&&r>1&&r<6)x+=6;v+=s*x});return v}
function nega(b,s,d,a,z){const m=moves(b,s);if(!m.length)return-9999-d;if(d<=0&&(!m[0].caps.length||d<-6))return s*ev(b);
 for(const x of m){const v=-nega(apply(b,x),-s,d-1,-z,-a);if(v>a)a=v;if(a>=z)break}return a}
const rank=(b,s,d)=>moves(b,s).map(m=>({m,v:-nega(apply(b,m),-s,d-1,-1e5,1e5)+Math.random()})).sort((a,b)=>b.v-a.v);

const start=()=>Array.from({length:64},(_,i)=>((i>>3)+i)%2?(i<24?-1:i>39?1:0):0);
export{moves,apply,ev,rank,start};
