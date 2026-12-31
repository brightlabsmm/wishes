import bpy, math, json
bpy.ops.wm.read_factory_settings(use_empty=True)
verts=[];uv=[];faces=[]
rings=[(-.64,.335),(-.6,.354),(-.49,.38),(-.22,.419),(.1,.441),(.4,.447),(.55,.435),(.61,.412),(.64,.36),(.66,.001)]
for j,(h,r) in enumerate(rings):
 for i in range(65):
  a=i*math.pi/32
  radius=r*(1+.006*math.sin(i*13+j*.72)+.004*math.cos(i*6+j))
  verts.append((radius*math.cos(a),radius*math.sin(a),h))
  uv.extend([i/64,(h+.64)/1.3])
  k=len(verts)-1
  if i and j: faces.extend([[k-66,k-65,k],[k-66,k,k-1]])
mesh=bpy.data.meshes.new("Rice paper");mesh.from_pydata(verts,[],faces);mesh.update()
ob=bpy.data.objects.new('Wish lantern',mesh);bpy.context.collection.objects.link(ob)
layer=mesh.uv_layers.new()
for l in mesh.loops:layer.data[l.index].uv=uv[2*l.vertex_index:2*l.vertex_index+2]
with open('public/lantern.json','w') as f:json.dump(dict(v=[round(c,5) for x,y,z in verts for c in (x,z,-y)],uv=uv,f=sum(faces,[])),f)
