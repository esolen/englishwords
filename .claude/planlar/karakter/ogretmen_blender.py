import bpy,math,sys,time,random
from mathutils import Vector as V, Matrix
from mathutils.bvhtree import BVHTree
A=dict(a.split('=') for a in sys.argv[1:]); RES=int(A.get('res',420)); SMP=int(A.get('smp',24)); FUR=float(A.get('tuy',0)); OUT=A.get('out','su.png'); KAM=A.get('kam','on')
ORT=dict(sapka=0,sac=1,gozluk='#e6b04a',arac='cubuk',boyun='kravat',palto='#6b2f40',kravat='#e0a52e',yelek='#8a6f55',iris=('#3a2208','#8a4d18','#c98a3a'),kapak=(38,32),kas=(0,.018),agiz='genis',bas=(3,5,9))
TIP=dict(ORT,**{
'1':dict(),
'2':dict(palto='#1f7a80',kravat='#c23a2a',yelek='#d8c39c',arac='kitap',agiz='yan',kas=(-.004,.03),bas=(4,9,10)),
'3':dict(palto='#b98545',boyun='papyon',kravat='#b3261a',yelek='#4d6a4a',agiz='yan',bas=(4,8,6)),
'4':dict(palto=0,kravat='#b3261a',yelek='#7a4a2c',kas=(0,.026),agiz='yan',bas=(4,8,10)),
'5':dict(palto='#7f8b9a',kravat='#1f7a80',yelek='#3b4350',gozluk='#17120f',kose=1,arac='kitap',kurk=('#7d4a2a','#96603a','#553019','#fff1da'),bas=(3,-6,4)),
'6':dict(palto='#4d7a57',boyun='atki',atk='#e0a52e',arac='buyutec',agiz='yan',kas=(0,.03),bas=(4,9,10)),
'7':dict(palto='#e3d2b0',kravat='#2d5f9a',yelek='#8a3040',iris=('#0f2b1c','#2f6b45','#86b86a'),arac='kitap',bas=(3,6,8)),
'8':dict(sapka=1,sac=0,sap='#5a2a36',kur='#e0a52e',agiz='yan',kas=(0,.024),bas=(4,9,10)),
}[A.get('tip','1')])
TT=lambda k,v:TIP.get(k,v)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; col=sc.collection
def link(o): col.objects.link(o); return o
def srgb(h): h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in(0,2,4)]; return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)
def mat(ad,renk,ro=.6,**k):
    m=bpy.data.materials.new(ad); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=srgb(renk); b.inputs['Roughness'].default_value=ro
    for n,v in k.items(): b.inputs[n.replace('_',' ')].default_value=v
    return m
def top(L,sub=3):   # küre listesinden tek parça organik gövde
    vs=[];fs=[]
    for p,r in L:
        r=(r,r,r) if not isinstance(r,tuple) else r
        me=bpy.data.meshes.new('t'); import bmesh; bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1); n=len(vs)
        for v in bm.verts: vs.append((p[0]+v.co.x*r[0],p[1]+v.co.y*r[1],p[2]+v.co.z*r[2]))
        bm.verts.index_update(); fs+=[[v.index+n for v in f.verts] for f in bm.faces]; bm.free()
    return vs,fs
def ara(P,n=6):     # noktalar arası küre zinciri (yumuşak eğri)
    out=[]
    for i in range(len(P)-1):
        p0,p1,p2,p3=[P[max(0,min(len(P)-1,j))] for j in(i-1,i,i+1,i+2)]
        for k in range(n):
            t=k/n; f=lambda a,b,c,d:.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)
            out.append((tuple(f(p0[0][j],p1[0][j],p2[0][j],p3[0][j]) for j in range(3)),f(p0[1],p1[1],p2[1],p3[1])))
    return out+[P[-1]]
def govde(ad,L,vox=.03,smo=12,m=None):
    vs,fs=top(L); me=bpy.data.meshes.new(ad); me.from_pydata(vs,[],fs); o=link(bpy.data.objects.new(ad,me)); bpy.context.view_layer.objects.active=o
    r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=vox; r.use_smooth_shade=True
    s=o.modifiers.new('s','SMOOTH'); s.factor=.5; s.iterations=smo
    dg=bpy.context.evaluated_depsgraph_get(); me2=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me2
    for p in me2.polygons: p.use_smooth=True
    if m: me2.materials.clear(); me2.materials.append(m)
    return o
IM=256; FY=None
def boya(o,fn,ro=.7):  # renk: önden ve arkadan (x,z) izdüşümü iki resim; tüy de aynı rengi UV'den alır
    import numpy as np
    xs=[v.co.x for v in o.data.vertices]; zs=[v.co.z for v in o.data.vertices]; x0,x1,z0,z1=min(xs),max(xs),min(zs),max(zs); r=[]
    for ad,y in(('on',-1),('arka',1)):
        a=np.ones((IM,IM,4),'f4')
        for q in range(IM):
            for p in range(IM): a[q,p]=fn(V((x0+(x1-x0)*(p+.5)/IM,y*.3,z0+(z1-z0)*(q+.5)/IM)),V((0,y,0)))
        im=bpy.data.images.new(ad,IM,IM,float_buffer=True); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(a.ravel()); im.update(); r.append(im)
    u1=o.data.uv_layers.new(name='A'); u2=o.data.uv_layers.new(name='B')
    for l in o.data.loops: v=o.data.vertices[l.vertex_index]; u1.data[l.index].uv=((v.co.x-x0)/(x1-x0),(v.co.z-z0)/(z1-z0)); u2.data[l.index].uv=(max(0,min(1,.5-v.normal.y*1.6)),0)
    m=mat('k_'+o.name,'#ffffff',ro); nt=m.node_tree; T=[]
    for im in r: t=nt.nodes.new('ShaderNodeTexImage'); t.image=im; t.extension='EXTEND'; uv=nt.nodes.new('ShaderNodeUVMap'); uv.uv_map='A'; nt.links.new(uv.outputs[0],t.inputs[0]); T.append(t)
    uv=nt.nodes.new('ShaderNodeUVMap'); uv.uv_map='B'; sp=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uv.outputs[0],sp.inputs[0]); mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; nt.links.new(sp.outputs[0],mx.inputs[0]); nt.links.new(T[1].outputs[0],mx.inputs[6]); nt.links.new(T[0].outputs[0],mx.inputs[7])
    # tüyler arasında hafif ton farkı
    hi=nt.nodes.new('ShaderNodeHairInfo'); rm=nt.nodes.new('ShaderNodeMapRange'); rm.inputs[3].default_value=.72; rm.inputs[4].default_value=1.2; nt.links.new(hi.outputs['Random'],rm.inputs[0]); hs=nt.nodes.new('ShaderNodeHueSaturation'); nt.links.new(rm.outputs[0],hs.inputs['Value']); nt.links.new(mx.outputs[2],hs.inputs['Color']); nt.links.new(hs.outputs[0],nt.nodes['Principled BSDF'].inputs['Base Color'])
    o.data.materials.clear(); o.data.materials.append(m)
def kar(a,b,t): t=max(0,min(1,t)); t=t*t*(3-2*t); return tuple(a[i]+(b[i]-a[i])*t for i in range(4))
def boru(ad,P,r,m,uc=None):
    cu=bpy.data.curves.new(ad,'CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=5; cu.use_fill_caps=True; s=cu.splines.new('BEZIER'); s.bezier_points.add(len(P)-1)
    for i,p in enumerate(P):
        b=s.bezier_points[i]; b.co=p; b.handle_left_type=b.handle_right_type='AUTO'; b.radius=(uc[i] if uc else 1)
    cu.materials.append(m); return link(bpy.data.objects.new(ad,cu))
def kure(ad,p,r,m,rot=(0,0,0)):
    vs,fs=top([((0,0,0),r)],4); me=bpy.data.meshes.new(ad); me.from_pydata(vs,[],fs); [setattr(q,'use_smooth',True) for q in me.polygons]; me.materials.append(m); o=link(bpy.data.objects.new(ad,me)); o.location=p; o.rotation_euler=rot; return o
def tuy(o,uz,n,ch=24,yogun=None):
    if not FUR: return
    if yogun:
        g=o.vertex_groups.new(name='y')
        for v in o.data.vertices: g.add([v.index],yogun(v.co),'REPLACE')
    bpy.context.view_layer.objects.active=o; ps=o.modifiers.new('tuy','PARTICLE_SYSTEM').particle_system; s=ps.settings; s.type='HAIR'; s.count=int(n*FUR); s.hair_length=uz; s.child_type='INTERPOLATED'; s.child_percent=ch; s.rendered_child_count=ch; s.root_radius=.35; s.tip_radius=.05; s.radius_scale=.0075; s.roughness_1=.02; s.roughness_endpoint=.03; s.clump_factor=.25; s.display_step=3; s.render_step=3; s.tangent_factor=0; s.normal_factor=.012; s.object_align_factor=FY or (0,.002,-.009)
    if yogun: ps.vertex_group_density='y'; ps.vertex_group_length='y'
# ---- renkler
KO,KA,KD,KR=[srgb(c) for c in TT('kurk',('#94582f','#ad6c3c','#6b3d20','#fff1da'))]
kurk=None; deri=mat('burun','#1d1210',.25,Coat_Weight=.6); koyu=mat('koyu','#2a1710',.5); sari=mat('altin','#f0b63c',.25,Metallic=.85); tahta=mat('tahta','#6b3a1e',.35,Coat_Weight=.5)
# ---- vücut: ince uzun, S çizgisi
B=ara([((-.05,.02,.62),.36),((-.03,.0,.95),.365),((.02,-.03,1.3),.335),((.04,-.02,1.62),.30),((.03,.0,1.88),.235),((.02,-.02,2.05),.22)],6)
for s in(-1,1): B+=ara([((s*.18-.03,.0,.6),.21),((s*.2-.02,-.01,.35),.155),((s*.2-.02,-.01,.16),.13)],5)
B+=ara([((0,.28,.62),.2),((.28,.62,.34),.17),((.74,.66,.2),.14),((1.08,.6,.42),.105),((1.2,.55,.74),.06)],8)
gv=govde('govde',B,.032,8,kurk)
def kr(co,n):
    on=max(0,-n.y); g=(1-abs(co.x-.02)/.24)*3 if co.y<0 and (.55 if TT('boyun','')=='atki' else 1.4)<co.z<2.2 else -1
    return kar(kar(KA,KO,(1.6-co.z)/1.6),KR,g*on)
boya(gv,kr)
# ---- kafa
KZ=V((.02,-.06,2.34)); H=[((0,.0,.01),(.375,.38,.35)),((0,.02,.08),(.36,.35,.32)),((0,-.24,-.04),(.23,.2,.19))]
for s in(-1,1): H+=[((s*.09,-.42,-.095),(.13,.13,.095)),((s*.23,-.12,-.09),(.15,.18,.15)),((s*.345,.05,.205),(.095,.05,.1))]
H+=[((0,-.33,-.19),(.12,.11,.075)),((0,-.36,.0),(.10,.12,.09))]
kf=govde('kafa',H,.02,7,kurk)
def kk(co,n):
    # açık renk: ağız çevresi, yanak altı, çene
    d=min(1,max(0,(.02-co.z-abs(co.x)*.22)/.07)) if co.y<.12 else 0
    k=kar(KA,KD,(co.z-.12)/.35*.55); k=kar(k,srgb('#c98a72'),1 if abs(co.x)>.33 and co.z>.15 and n.y<-.6 else 0)
    if abs(co.x)<.06 and co.y<-.2 and co.z>.0: d=0
    return kar(k,KR,d)
boya(kf,kk)
KAFA=bpy.data.objects.new('KAFA',None); link(KAFA); KAFA.location=KZ; KAFA.rotation_euler=[math.radians(d) for d in TT('bas',(4,9,10))]; kf.parent=KAFA
bv=BVHTree.FromPolygons([v.co for v in kf.data.vertices],[p.vertices for p in kf.data.polygons])
def yuzey(x,z,dis=.0):
    h=bv.ray_cast(V((x,-2,z)),V((0,1,0))); return V((x,h[0].y-dis,z))
def par(o): o.parent=KAFA; return o
# göz: parlak küre + iris + kapak
gm=bpy.data.materials.new('goz'); gm.use_nodes=True; nt=gm.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.04; b.inputs['Coat Weight'].default_value=1
tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Normal'],sp.inputs[0]); ma=nt.nodes.new('ShaderNodeMath'); ma.operation='MULTIPLY'; ma.inputs[1].default_value=-1; nt.links.new(sp.outputs['Y'],ma.inputs[0]); cr=nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(ma.outputs[0],cr.inputs[0]); e=cr.color_ramp; e.interpolation='LINEAR'
e.elements[0].position=.0; e.elements[0].color=srgb('#fbf6ec'); e.elements[1].position=1; e.elements[1].color=srgb('#050302')
for p,c in((.735,'#fbf6ec'),(.755,TT('iris',('#2a1408',0,0))[0]),(.80,TT('iris',(0,'#7a3f14',0))[1]),(.90,TT('iris',(0,0,'#d08a34'))[2]),(.915,'#050302')): q=e.elements.new(p); q.color=srgb(c)
nt.links.new(cr.outputs[0],b.inputs['Base Color'])
R=.112; GOZ=[]
for s in(-1,1):
    x=s*.162; z=.10; p=yuzey(x,z); c=V((x,p.y+.058,z)); GOZ.append(c); g=par(kure('goz',c,R,gm,(math.radians(-1),0,math.radians(-6+s*3))))
    # kapak: gözün üstünü örten kabuk
    vs=[];fs=[];N=28;M=12; ust=math.radians(A and TT('kapak',(38,30))[0 if s<0 else 1])
    for j in range(M+1):
        for i in range(N+1):
            th=-math.pi/2+math.pi*i/N; ph=ust+(math.pi*.75-ust)*j/M; rr=R*1.1
            vs.append((rr*math.sin(th),-rr*math.cos(th)*math.cos(ph),rr*math.cos(th)*math.sin(ph)))
    fs=[(j*(N+1)+i,j*(N+1)+i+1,(j+1)*(N+1)+i+1,(j+1)*(N+1)+i) for j in range(M) for i in range(N)]
    me=bpy.data.meshes.new('kapak'); me.from_pydata(vs,[],fs); [setattr(q,'use_smooth',True) for q in me.polygons]; me.materials.append(mat('kapak','#6d4127',.6)); o=par(link(bpy.data.objects.new('kapak',me))); o.location=c; o.rotation_euler=(0,math.radians(s*4),math.radians(s*8)); so=o.modifiers.new('k','SOLIDIFY'); so.thickness=.008
    par(boru('kirpik',[c+V((R*1.12*math.sin(t),-R*1.12*math.cos(t)*math.cos(ust)-.003,R*1.12*math.cos(t)*math.sin(ust)+s*.0)) for t in[math.radians(a) for a in range(-80,81,20)]],.0085,koyu,[.3,.8,1,1,1,1,1,.8,.3]))
    # kaş: sağdaki kalkık
    k=TT('kas',(0,.026))[0 if s<0 else 1]; P=[yuzey(s*a,zz+k,.036) for a,zz in((.08,.243),(.135,.262),(.2,.258),(.262,.222))]
    par(boru('kas',P,.025,koyu,[1,1.1,.85,.25]))
par(kure('burun',yuzey(0,-.005,.0)+V((0,.012,.0)),(.072,.05,.048),deri))
# ağız: yandan gülüş
ag=[(-.17,-.075),(-.14,-.115),(-.06,-.146),(0,-.124),(.06,-.146),(.14,-.115),(.17,-.075)] if TT('agiz','')=='genis' else [(-.15,-.092),(-.12,-.122),(-.055,-.146),(0,-.124),(.06,-.15),(.135,-.13),(.185,-.075),(.2,-.045)]
par(boru('agiz',[yuzey(x,z,.004) for x,z in ag],.0105,koyu,[.3]+[1]*(len(ag)-2)+[.3])); par(boru('cizgi',[yuzey(0,z,.006) for z in(-.045,-.09,-.128)],.007,koyu))
random.seed(4)
for s in(-1,1):
    for i,(zz,ac) in enumerate(((-.07,.10),(-.095,.0),(-.12,-.10))):
        p=yuzey(s*.15,zz); par(boru('biyik',[p,p+V((s*.2,-.03,ac*.5)),p+V((s*.40,.05,ac*1.1-.03))],.0032,mat('b','#fff4e0',.4),[1,.8,.1]))
# ---- şapka (fötr)
def sapka(kum,kur):
    N=96; prof=[(.0,.36,0),(.12,.365,0),(.22,.35,0),(.275,.27,0),(.285,.19,0),(.29,.0,0)]
    halka=[(.285,.013),(.29,.0)]; vs=[];fs=[]
    ring=[]
    R0=.40
    L=[('k',.70,.0),('k',.66,.0),('k',.58,.0),('k',.5,.0),('k',.43,.0),('t',R0,.03),('t',.392,.12),('t',.378,.22),('t',.36,.32),('t',.325,.395),('t',.25,.425),('t',.14,.415),('t',.02,.40)]
    for tur,r,h in L:
        for i in range(N):
            a=2*math.pi*i/N; x=math.sin(a)*r*.93; y=-math.cos(a)*r*1.06; z=h
            if tur=='k':
                u=(r-.40)/.30; z=.02-.02*u+u*u*(.17*abs(math.sin(a))**3-.13*max(0,math.cos(a))**2+.06*max(0,-math.cos(a))**2)
            else:
                u=h/.42; z=h+(.05*max(0,-math.cos(a)) -.02*max(0,math.cos(a)))*u - .10*math.exp(-(x/.075)**2)*max(0,u-.55)/.45*(1 if r>.0 else 1)
                f=max(0,math.cos(a)); ez=math.exp(-((abs(math.degrees(math.atan2(x,-y)))-38)/20)**2)*max(0,u-.25)*.16; x*=1-ez; y*=1-ez*.9
            vs.append((x,y,z))
    for j in range(len(L)-1):
        for i in range(N): fs.append((j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i))
    fs.append([(len(L)-1)*N+i for i in range(N)])
    me=bpy.data.meshes.new('sapka'); me.from_pydata(vs,[],fs); [setattr(q,'use_smooth',True) for q in me.polygons]; me.materials.append(kum); o=par(link(bpy.data.objects.new('sapka',me)))
    s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.016; s=o.modifiers.new('d','SUBSURF'); s.levels=s.render_levels=2
    # kurdele
    vs=[];fs=[]
    for h,r in((.035,.408),(.05,.412),(.125,.404),(.14,.397)):
        for i in range(N): a=2*math.pi*i/N; vs.append((math.sin(a)*r*.93,-math.cos(a)*r*1.06,h))
    for j in range(3):
        for i in range(N): fs.append((j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i))
    me=bpy.data.meshes.new('kur'); me.from_pydata(vs,[],fs); [setattr(q,'use_smooth',True) for q in me.polygons]; me.materials.append(kur); k=par(link(bpy.data.objects.new('kur',me))); s=k.modifiers.new('s','SOLIDIFY'); s.thickness=.01
    for q in(o,k): q.location=(0,.07,.268); q.rotation_euler=(math.radians(-15),math.radians(-7),0); q.scale=(.98,.98,1)
kumas=lambda ad,c:mat(ad,c,.85,Sheen_Weight=.4)
if TT('sapka',1): sapka(kumas('fotr',TT('sap','#6a4128')),kumas('kurdele',TT('kur','#b3261a')))
if TT('sac',0):
    sm=mat('sac',TT('kurk',(0,0,'#6b3d20'))[2],.7); y=-1 if TIP['sac']==1 else 1
    KB=lambda x,yy:(lambda h:h[0] if h[0] else V((x,yy,.33)))(bv.ray_cast(V((x,yy,2)),V((0,0,-1))))
    L=[]
    for i in range(7):
        u=(i-3)/3; x=u*.165-.01; H=(.10 if i%2 else .082)*(1-.55*abs(u-.25)); P2=[]
        for yy,h,k,rr in((-.235,.005,0,.016),(-.205,H*.85,.02,.034),(-.09,H,.05,.042),(.07,H*.6,.08,.04),(.23,H*.1,.09,.018)):
            q=KB(x+k,yy); P2.append(((q.x,q.y,q.z+h-.02),rr))
        L+=ara(P2,5)
    sb=par(govde('sacb',L,.010,2)); boya(sb,lambda c,n:tuple(q*.8 for q in KD[:3])+(1,),.5); FY=(.006,.022,.004); tuy(sb,.03,9000,24); FY=None
if TT('gozluk',0):
    gz=mat('cerceve',TIP['gozluk'],.2,Metallic=.9)
    for s in(-1,1):
        c=GOZ[0 if s<0 else 1]+V((0,-.125,-.012)); 
        if TT('kose',0):
            pw=lambda q:math.copysign(abs(q)**.55,q); par(boru('kc',[c+V((.148*pw(math.cos(t)),0,.118*pw(math.sin(t)))) for t in[math.radians(d) for d in range(0,361,12)]],.016,gz))
        else:
            bpy.ops.mesh.primitive_torus_add(location=c,major_radius=.142,minor_radius=.0105,major_segments=64,rotation=(math.radians(90),0,math.radians(s*6))); t=bpy.context.object; t.data.materials.append(gz); [setattr(q,'use_smooth',True) for q in t.data.polygons]; par(t)
        par(boru('sapi',[c+V((s*.14,.01,.03)),c+V((s*.2,.12,.05)),V((s*.36,.05,.14))],.010,gz))
    a,b=GOZ; par(boru('kopru',[a+V((.135,-.125,.02)),(a+b)/2+V((0,-.14,.045)),b+V((-.135,-.125,.02))],.0105,gz))
# ---- kollar
def kolk(L): return ara(L,8)
sag=[((.27,-.02,1.68),.125),((.56,-.02,1.42),.10),((.66,-.32,1.55),.082),((.62,-.52,1.80),.075)]
sol=[((-.22,-.0,1.68),.125),((-.58,.06,1.42),.10),((-.52,-.12,1.14),.082),((-.33,-.27,1.03),.075)]
el=[]
for p in((.61,-.55,1.86),): el+=[(p,(.10,.085,.09))]
E=kolk(sag)+[((.61,-.56,1.87),(.095,.085,.095))]+[((.61+dx,-.645,1.87+dz),(.05,.04,.03)) for dx,dz in((-.02,-.06),(-.02,0),(-.02,.06))]+[((.53,-.6,1.9),(.035,.04,.055))]
F=kolk(sol)+[((-.29,-.3,1.01),(.095,.08,.075))]
for ad,L in(('kol1',E),('kol2',F)):
    o=govde(ad,L,.02,5,kurk); boya(o,lambda co,n:kar(KA,KD,.35)); EL=V((.61,-.58,1.87)) if ad=='kol1' else V((-.31,-.29,1.02)); tuy(o,.0065,9000,20,lambda c,EL=EL:1 if (c-EL).length<.2 else 0)
# ---- palto: vücudun dışına oturan ince, belden oturan kabuk
def palto(m,ast):
  if TT('palto',0):
    N=72; Z=[(.52,.50),(.62,.485),(.8,.455),(1.0,.425),(1.12,.405),(1.3,.41),(1.5,.405),(1.66,.375),(1.78,.32),(1.86,.27)]
    cx=lambda z:-.05+.09*min(1,max(0,(z-.6)/.9)); vs=[];fs=[]
    for z,r in Z:
        ac=math.radians(34 if z<1.1 else 24+max(0,(z-1.3))*62)
        for i in range(N+1):
            a=ac+(2*math.pi-2*ac)*i/N; dal=.018*math.sin(a*7)*max(0,(1.05-z)/.5); vs.append((cx(z)+math.sin(a)*(r+dal)*1.0,.0-math.cos(a)*(r+dal)*.95,z+.03*max(0,math.cos(a))*(z<.55)))
    for j in range(len(Z)-1):
        for i in range(N): fs.append((j*(N+1)+i,j*(N+1)+i+1,(j+1)*(N+1)+i+1,(j+1)*(N+1)+i))
    me=bpy.data.meshes.new('palto'); me.from_pydata(vs,[],fs); [setattr(q,'use_smooth',True) for q in me.polygons]; me.materials.append(m); o=link(bpy.data.objects.new('palto',me)); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.03; s.offset=1; s=o.modifiers.new('d','SUBSURF'); s.levels=s.render_levels=1
    # kalkık yaka
    vs=[];fs=[]; K=[(1.78,.30,0),(1.90,.335,0),(2.03,.40,.02),(2.06,.42,.03)]
    for z,r,_ in K:
        for i in range(N+1): a=math.radians(38)+(2*math.pi-math.radians(76))*i/N; u=max(0,math.cos(a)); vs.append((.03+math.sin(a)*r,-math.cos(a)*r*.95,z-u*.16+.03*max(0,-math.cos(a))))
    for j in range(len(K)-1):
        for i in range(N): fs.append((j*(N+1)+i,j*(N+1)+i+1,(j+1)*(N+1)+i+1,(j+1)*(N+1)+i))
    me=bpy.data.meshes.new('yaka'); me.from_pydata(vs,[],fs); [setattr(q,'use_smooth',True) for q in me.polygons]; me.materials.append(m); o=link(bpy.data.objects.new('yaka',me)); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.025; s=o.modifiers.new('d','SUBSURF'); s.levels=s.render_levels=1
  if 1:
    for ad,L in(('yen1',sag),('yen2',sol)):
        q=ara(L,8); q=[(p,r+.035) for p,r in q[:21]]; govde(ad,q,.022,5,m)
PL=kumas('palto',TT('palto',0) or '#fbf7ee'); palto(PL,kumas('kemer','#7d4a2a'))
# ---- atkı
at=kumas('atki',TT('atk','#b3261a')); ac=kumas('atki2','#fff0d8')
if TT('boyun','atki')=='atki':
    L=[]
    for k,(zz,rr,tt) in enumerate(((1.93,.235,.066),(1.83,.262,.072))):
        L+=[((.03+math.sin(a)*rr,-.01-math.cos(a)*rr*.95,zz-.045*math.cos(a+.35*(k*2-1))),(tt,tt,tt*.8)) for a in[math.radians(d) for d in range(0,360,8)]]
    govde('atki',L,.016,4,at); govde('dugum',[((-.05,-.29,1.80),(.075,.055,.075)),((-.02,-.3,1.77),(.06,.05,.07))],.014,4,at)
def serit(x0,x1,z1,y1,seritler):
    N=26; vs=[];fs=[]
    for i in range(N+1):
        t=i/N; x=x0+(x1-x0)*t+.02*math.sin(t*5); z=1.77+(z1-1.77)*t; y=-.315-(y1)*math.sin(t*2.2)+.012*math.sin(t*9); w=.055+.05*t
        for k in range(9): u=k/8*2-1; vs.append((x+u*w,y+.022*u*u+.006*math.sin(u*6+t*4),z+.01*u))
    for i in range(N):
        for k in range(8): fs.append((i*9+k,i*9+k+1,(i+1)*9+k+1,(i+1)*9+k))
    me=bpy.data.meshes.new('ser'); me.from_pydata(vs,[],fs); me.materials.append(at); me.materials.append(ac)
    for q in me.polygons: q.use_smooth=True; q.material_index=1 if (q.index//8) in seritler else 0
    o=link(bpy.data.objects.new('ser',me)); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.035; m=o.modifiers.new('d','SUBSURF'); m.levels=m.render_levels=2
if TT('boyun','atki')=='atki': serit(-.02,.05,1.20,.07,(17,18,21,22)); serit(-.07,-.12,1.36,.05,(16,17,20,21))
else:
    pass
if TT('boyun','')!='atki':
    beyaz=kumas('gomlek','#fbf7ee'); kr2=kumas('kravat',TIP['kravat'])
    gm2=govde('gomlek',ara([((-.03,.0,.70),.405),((-.03,-.005,.95),.405),((.02,-.03,1.3),.372),((.04,-.02,1.62),.325),((.03,-.0,1.86),.255)],6),.025,6)
    yk,bz,cz=srgb(TIP['yelek']),srgb('#fbf7ee'),tuple(c*.55 for c in srgb(TIP['yelek'])[:3])+(1,)
    def gr(co,n):
        if co.z>1.80: return bz
        if n.y>0: return yk
        a=abs(co.x-.03); v=(co.z-1.22)*.42
        if co.z>1.22 and a<v: return bz
        if co.z>1.22 and a<v+.022: return cz
        if co.z<=1.22 and a<.007: return cz
        return yk
    IM=512; boya(gm2,gr,.85); IM=256
    for z in(1.12,.98,.84): kure('dg',(.055,-.415,z),(.024,.014,.024),sari)
    for s in(-1,1):   # gömlek yakası
        vs=[(.03+s*.01,-.315,1.86),(.03+s*.2,-.2,1.99),(.03+s*.25,-.2,1.88),(.03+s*.13,-.335,1.70)]; me=bpy.data.meshes.new('gy'); me.from_pydata(vs,[],[(0,1,2,3)]); me.materials.append(beyaz); o=link(bpy.data.objects.new('gy',me)); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.025; m=o.modifiers.new('b','BEVEL'); m.width=.01; m.segments=3
    if TIP['boyun']=='kravat':
        vs=[(-.045,-.36,1.82),(.045,-.36,1.82),(.03,-.375,1.73),(-.03,-.375,1.73),(.03,-.38,1.71),(-.03,-.38,1.71),(.075,-.435,1.16),(-.075,-.435,1.16),(0,-.435,1.05)]; vs=[(x+.03,y,z) for x,y,z in vs]
        me=bpy.data.meshes.new('kv'); me.from_pydata(vs,[],[(0,1,2,3),(3,2,4,5),(5,4,6,7),(7,6,8)]); me.materials.append(kr2); o=link(bpy.data.objects.new('kv',me)); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.04; m.offset=0; m=o.modifiers.new('b','BEVEL'); m.width=.012; m.segments=3
    else:
        for q in(-1,1): govde('pap',ara([((.03,-.40,1.79),.035),((.03+q*.09,-.405,1.795),.06),((.03+q*.16,-.39,1.80),.078)],5),.012,4,kr2)
        kure('papo',(.03,-.425,1.79),(.042,.035,.045),kr2)
# ---- büyüteç
def buyutec(o,yon):
    boru('sap',[o-yon*.16,o+yon*.2],.03,tahta); boru('bil',[o+yon*.19,o+yon*.26],.036,sari); c=o+yon*.5
    bpy.ops.mesh.primitive_torus_add(location=c,major_radius=.235,minor_radius=.028,major_segments=64,rotation=(math.radians(90),0,math.radians(8))); t=bpy.context.object; t.data.materials.append(sari); [setattr(q,'use_smooth',True) for q in t.data.polygons]
    pr=mat('parilti','#ffffff',.3,Emission_Strength=1.2); pr.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=(1,1,1,1)
    boru('par',[c+V((.165*math.cos(t),-.01,.165*math.sin(t))) for t in[math.radians(d) for d in(105,122,139,156)]],.013,pr,[.3,1,1,.3])   # cam boş, yalnızca parıltı
EL0=V((.6,-.63,1.87)); ar=TT('arac','buyutec')
if ar=='buyutec': buyutec(EL0,V((.22,-.06,1)).normalized())
elif ar=='cubuk':
    y=V((.30,-.10,1)).normalized(); boru('cubuk',[EL0-y*.28,EL0+y*.3,EL0+y*.95],.021,tahta,[1.25,1,.6]); boru('uc',[EL0+y*.93,EL0+y*1.0],.017,mat('uc','#ffffff',.3)); boru('hal',[EL0-y*.30,EL0-y*.24],.03,sari)
else:
    bpy.ops.mesh.primitive_cube_add(size=1,location=EL0+V((.03,.03,.17)),rotation=(math.radians(-6),math.radians(10),math.radians(-14))); k=bpy.context.object; k.scale=(.36,.085,.5); k.data.materials.append(mat('kapak2','#b3261a',.45)); m=k.modifiers.new('b','BEVEL'); m.width=.012; m.segments=3
    bpy.ops.mesh.primitive_cube_add(size=1,location=EL0+V((.045,.03,.172)),rotation=(math.radians(-6),math.radians(10),math.radians(-14))); k=bpy.context.object; k.scale=(.355,.062,.475); k.data.materials.append(mat('sayfa','#fff6e2',.8))
    bpy.ops.object.text_add(location=EL0+V((.05,-.022,.12)),rotation=(math.radians(84),math.radians(0),math.radians(-14))); tx=bpy.context.object; tx.data.body='A'; tx.data.size=.26; tx.data.align_x='CENTER'; tx.data.extrude=.006; tx.data.materials.append(sari)
for z in(1.18,1.02):
    kure('dugme',(-.265 if TT('palto',0) else -9,-.365,z),(.026,.014,.026),sari)
# ---- botlar
bt=mat('bot','#4a2716',.35,Coat_Weight=.4); tb=mat('taban','#23130b',.6)
for s in(-1,1):
    x=s*.2-.02; k=s*.05; govde('bot',ara([((x,.0,.40),.165),((x,.0,.2),.15),((x,-.0,.12),.14),((x+k,-.16,.10),.125),((x+k*1.7,-.29,.095),.115)],6),.02,5,bt); kure('taban',(x+k*.7,-.13,.03),(.142,.30,.03),tb,(0,0,math.radians(s*14))); boru('kon',[(x+math.sin(a)*.172,-math.cos(a)*.172,.42) for a in[math.radians(d) for d in range(0,361,30)]],.022,mat('kn','#7d4a2a',.5))
tuy(gv,.022,20000,24,lambda c:0 if (c.z<.46 and c.x<.42) or (.62<c.z<1.9 and c.x<.6 and (TT('boyun','')!='atki' or c.y>-.12 or abs(c.x-.02)>.27)) else 1); AG=[yuzey(ag[i][0]+(ag[i+1][0]-ag[i][0])*k/6,ag[i][1]+(ag[i+1][1]-ag[i][1])*k/6) for i in range(len(ag)-1) for k in range(7)]+[yuzey(0,z) for z in(-.05,-.07,-.09,-.11)]; KG2=[yuzey(q*(.08+.03*i),.25) for q in(-1,1) for i in range(7)]
tuy(kf,.013,20000,24,lambda c: 0 if min((c-g).length for g in KG2)<.045 or min((c-g).length for g in GOZ)<.135 or (c-yuzey(0,-.005)).length<.07 or min((c-g).length for g in AG)<.04 else (.42 if c.y<-.3 else 1))
# ---- ışık, kamera
def isik(p,g,b,c,h=(0,0,1.5)):
    l=bpy.data.lights.new('l','AREA'); l.energy=g; l.size=b; l.color=srgb(c)[:3]; o=link(bpy.data.objects.new('l',l)); o.location=p; o.rotation_euler=(V(h)-V(p)).to_track_quat('-Z','Y').to_euler()
isik((-2.6,-3.6,4.2),270,1.8,'#fff0d8'); isik((3.2,-2.6,2.0),80,3,'#cfe2ff'); isik((-.3,-5,1.7),75,1.6,'#fff2dd',(0,0,2.2)); isik((2.2,2.8,3.4),300,1.4,'#ffd9a0'); isik((-2.8,2.2,2.6),240,1.4,'#8fc4ff')
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=srgb('#9db8d6'); w.node_tree.nodes['Background'].inputs[1].default_value=.35
cam=bpy.data.cameras.new('c'); cam.lens=70; co=link(bpy.data.objects.new('c',cam)); hd,ps=((.1,0,1.42),(-.35,-7.6,1.75)) if KAM=='on' else ((.06,0,2.2),(-.2,-3.6,2.25)); co.location=ps; co.rotation_euler=(V(hd)-V(ps)).to_track_quat('-Z','Y').to_euler(); sc.camera=co
r=sc.render; r.engine='CYCLES'; sc.cycles.samples=SMP; sc.cycles.use_denoising=True; r.resolution_x=RES; r.resolution_y=int(RES*1.2) if KAM=='on' else RES; r.film_transparent=True; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - High Contrast'; r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'; r.filepath=OUT; r.threads_mode='FIXED'; r.threads=int(A.get('th',4))
t=time.time(); bpy.ops.render.render(write_still=True); print('sure',round(time.time()-t,1))
