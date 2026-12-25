const M=require('./motor.js'),R=Math.random;
// gerçek kişi motorun varsaydığından farklı davranır: değişken bilgi, farklı tahmin alışkanlığı, kendini yüksek görme
function kisi(L,abarti,tahmin){const s=(R()-.5)*.24;const k=d=>Math.min(.98,Math.max(.03,M.bilir(L,d)+s));let c=L-1+(R()<abarti?1:0)+(R()<abarti*.5?1:0)-(R()<.15?1:0);return{c:Math.max(0,Math.min(5,c)),cev:d=>R()<k(d)?'ok':R()<tahmin?(R()<1/3?'ok':'bad'):'idk'}}
for(const [ad,ab,t] of [['normal',.4,.4],['kendini çok yüksek gören',.8,.4],['hep tahmin eden',.4,.95]])for(const n of [0,5,6,7,8]){const o=[0,0,0,0,0],T=40000;let y=0,a=0;for(let i=0;i<T;i++){const L=1+Math.floor(R()*5),p=kisi(L,ab,t),log=[];for(let j=0;j<n;j++){const d=M.sonraki(p.c,log);log.push({d,r:p.cev(d)})}const S=n?M.karar(M.son(p.c,log)):Math.min(5,p.c+1);if(S===L)o[0]++;if(Math.abs(S-L)<=1)o[1]++;if(S>L)y++;if(S>L+1)a++}
const f=x=>'%'+(100*x/T).toFixed(1);console.log(ad,'| soru',n,'| tam',f(o[0]),'±1',f(o[1]),'| yüksek',f(y),'çok yüksek',f(a))}
