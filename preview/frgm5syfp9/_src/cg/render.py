# 専門塾のサイトの冒頭のCG。使い方：python（bpy を入れる）render.py 商 red 出力.png 横 縦 48 0  色は red/violet/blue。字の書体 sans.otf（Noto Sans CJK JP Bold）を同じ所に置く
import bpy,sys,math,time,os
ch,theme,out,W,H,sp,prog=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4]),int(sys.argv[5]),int(sys.argv[6]),float(sys.argv[7])
TH={'red':((1,.022,.075),(.19,.002,.018),(1,.40,.24)),'violet':((.30,.06,1),(.035,.006,.17),(1,.42,.72)),'blue':((.03,.20,1),(.002,.018,.13),(1,.66,.28))}[theme]
glow,deep,warm=TH
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;D=bpy.data
S.render.engine='CYCLES';C=S.cycles;C.device='CPU';C.samples=sp;C.use_adaptive_sampling=True;C.adaptive_threshold=.03;C.use_denoising=True;C.denoiser='OPENIMAGEDENOISE';C.max_bounces=6;C.volume_bounces=0
def mat(n,col,rough=.5,metal=0,em=None,es=0):
    m=D.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if em:b.inputs['Emission Color'].default_value=(*em,1);b.inputs['Emission Strength'].default_value=es
    return m
def obj(o):S.collection.objects.link(o);return o
# 床：みがいた石
bpy.ops.mesh.primitive_plane_add(size=400);f=bpy.context.object;fm=mat('f',tuple(x*.55+.004 for x in deep),.22);f.data.materials.append(fm)
nt=fm.node_tree;n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=1.4;n.inputs['Detail'].default_value=6;r=nt.nodes.new('ShaderNodeMapRange');r.inputs['To Min'].default_value=.13;r.inputs['To Max'].default_value=.34;nt.links.new(n.outputs['Fac'],r.inputs['Value']);nt.links.new(r.outputs['Result'],nt.nodes['Principled BSDF'].inputs['Roughness'])
# 字
cu=D.curves.new('t','FONT');cu.body=ch;cu.font=D.fonts.load(os.path.abspath('sans.otf'));cu.size=21;cu.extrude=1.5;cu.bevel_depth=.045;cu.bevel_resolution=3;cu.align_x='CENTER';cu.resolution_u=16
t=obj(D.objects.new('t',cu));t.rotation_euler=(math.pi/2,0,0);cu.materials.append(mat('t',tuple(x*.5+.01 for x in deep),.34,.35))
bpy.context.view_layer.update();bb=[t.matrix_world@__import__('mathutils').Vector(c) for c in t.bound_box];zz=min(v.z for v in bb);xx=(min(v.x for v in bb)+max(v.x for v in bb))/2;t.location=(-xx,0,-zz);top=max(v.z for v in bb)-zz
# 線
bpy.ops.mesh.primitive_plane_add(size=1,location=(0,-61,.012));l=bpy.context.object;l.scale=(.62,120,1);l.data.materials.append(mat('l',(1,1,1),.4,0,(1,.96,.92),2.6))
# うしろの光：大きな円
bpy.ops.mesh.primitive_circle_add(vertices=256,radius=13,fill_type='NGON',location=(0,14,top*.47),rotation=(math.pi/2,0,0));c=bpy.context.object;m=mat('c',(0,0,0),1,0,warm,3.6);c.data.materials.append(m)
nt=m.node_tree;g=nt.nodes.new('ShaderNodeTexCoord');sx=nt.nodes.new('ShaderNodeSeparateXYZ');rp=nt.nodes.new('ShaderNodeValToRGB');nt.links.new(g.outputs['Generated'],sx.inputs[0]);nt.links.new(sx.outputs['Y'],rp.inputs[0]);e=rp.color_ramp.elements;e[0].color=(*glow,1);e[1].color=(*warm,1);e[0].position=.05;e[1].position=.85;nt.links.new(rp.outputs[0],nt.nodes['Principled BSDF'].inputs['Emission Color'])
def area(loc,rot,size,power,col):
    L=D.lights.new('a','AREA');L.shape='DISK';L.size=size;L.energy=power;L.color=col;o=obj(D.objects.new('a',L));o.location=loc;o.rotation_euler=rot;return o
area((0,9,top*.55),(math.radians(-90),0,0),8,3600,warm)
area((0,-70,30),(math.radians(62),0,0),30,5200,tuple(x*.6+.25 for x in glow))
# 空気
W_=D.worlds.new('w');S.world=W_;W_.use_nodes=True;bg=W_.node_tree.nodes['Background'];bg.inputs[0].default_value=(*deep,1);bg.inputs[1].default_value=.16
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,-10,20));v=bpy.context.object;v.scale=(160,140,41);vm=D.materials.new('v');vm.use_nodes=True;nt=vm.node_tree;nt.nodes.remove(nt.nodes['Principled BSDF']);sc=nt.nodes.new('ShaderNodeVolumeScatter');sc.inputs['Color'].default_value=(*[x*.8+.12 for x in glow],1);sc.inputs['Density'].default_value=.006;sc.inputs['Anisotropy'].default_value=.55;nt.links.new(sc.outputs[0],nt.nodes['Material Output'].inputs['Volume']);v.data.materials.append(vm)
# カメラ
ca=D.cameras.new('c');co=obj(D.objects.new('c',ca));S.camera=co
port=H>W;y0=-50 if not port else -72;y1=-22 if not port else -34
y=y0+(y1-y0)*prog;co.location=(0,y,2.1);ca.sensor_fit='HORIZONTAL' if not port else 'VERTICAL';ca.lens=34 if not port else 36
co.rotation_euler=(math.radians(90),0,0)
if not port:ca.shift_x=-.175;ca.shift_y=.15
else:ca.shift_y=.185
S.render.resolution_x=W;S.render.resolution_y=H;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
S.view_settings.exposure=.25;S.render.image_settings.file_format='PNG';S.render.filepath=os.path.abspath(out);T=time.time();bpy.ops.render.render(write_still=True);print('TIME',round(time.time()-T,1))
