import sys; sys.dont_write_bytecode=True
from ogretmen import *
import ogretmen as og, otter2 as o
KOY1='#4a5a6e'   # beyaz gömleğin kenarı: öbür çizgiler kadar belirgin
GUL2='<path d="M172 244h56v16h-56z" fill="#fffdf8"/><path d="M174 247Q200 259 226 247Q226 277 200 277Q174 277 174 247z" fill="#8c2f2b" stroke="#4a2418" stroke-width="3.500" stroke-linejoin="round"/><path d="M184 268q16-11 32 0-5 8.500-16 8.500t-16-8.500z" fill="#ff9d97"/><path d="M177 249Q200 260 223 249l-1 7Q200 266 178 256z" fill="#fff"/>'+ln('M200 238v14','#4a2418',4)
def giysi(c,l,d,p,pd):
    return pth('M100 250h200v170H100z','#fffdf8',KOY1)+pth('M100 380h200v40H100z',p,pd)+pth('M189 296h22l-5 15h-12z','#d9604c','#7d2719',3)+pth('M194 311h12l13 62H181z','#d9604c','#7d2719',3)+ln('M189 338l21-9','#ff9c88',5)+ikiz(pth('M200 368L240 262 300 244V384L216 386 200 398z',c,d)+ln('M209 356L243 268',l,4,.55)+pth('M246 354l24-3 1 7-24 3z',l,d,2.5))+ln('M200 368v28',d,3.5)+''.join(f'<circle cx="207" cy="{y}" r="5" fill="#ffd062" stroke="#a9762a" stroke-width="2"/>' for y in(378,))
def ayak(p,pl,pd,b=('#6b4a30','#a07a58','#352112')):
    return pth('M203 392h58l2 40h-56z',p,pd)+ln('M250 398l2 26',pl,5,.6)+pth('M206 424h50c18 3 32 12 32 25 0 6-4 8-10 8h-64q-9 0-9-9z',b[0],b[2])+pth('M206 447h81q1 11-10 11h-62q-9 0-9-11z',b[2],b[2],2)+ln('M252 433q14 2 22 9',b[1],5,.75)
YAKA2=ikiz(pth('M200 292l42-22 16 20-34 32z','#fffdf8',KOY1))
CUB='<g transform="rotate(16)">'+ln('M0 34V-112','#4a2a14',15)+ln('M0 34V-106','#c07c46',8)+ln('M0-106V-117','#fff',12)+ln('M0 22V34','#ffd062',11)+'</g>'
KH=('#c9a06a','#ecca98','#6b4a22')
def Gn(i,yel,kas=(0,9),goz=('ac','ac'),arac=CUB,sag='yukari',**k):
    c=ciz(i,'findik',sapka=kasket2(i,*Kh),giysi=giysi(*yel,KH[0],KH[2]),yaka=YAKA2,ayak=ayak(*KH),kol_c=('#fffdf8',KOY1,'#dfe8f1'),yuz=GUL+kas2(*kas)+cerceve('yuvarlak',*ALT,w=5,y=195),bak=(0,0),goz_=goz,agiz='yan',kasli=False,egik=-3,arac=arac,sag=sag,**k)
    return c.replace(ESKI,'')
Kv=('#7a4a2c','#b07a52','#3a2012'); Ysl=('#3f7a62','#7fb89c','#173a2c'); Lcv=('#3d6fa8','#86b2dd','#152f50')
eski=V[3][2]
L=[('Önce','Beğendiğiniz 4 numara',eski),('Sonra','Düzeltilmiş hâli',Gn('g1',Kv)),('Yeşil yelek','Aynı düzeltme, yelek öne çıkıyor',Gn('g2',Ysl)),('Mavi yelek','Uygulamanın mavisine yakın',Gn('g3',Lcv))]
if __name__=='__main__':
    sayfa('y1.html','Genç öğretmen: önce ve sonra',L)
