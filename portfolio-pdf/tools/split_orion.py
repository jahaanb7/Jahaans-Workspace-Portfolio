import trimesh, numpy as np, sys
S='/private/tmp/claude-501/-Users-juhi-Claude-Claude/dd2305aa-5bae-4e1f-8d8c-3e6ad818746d/scratchpad/orion-src/CAD/'
O='/private/tmp/claude-501/-Users-juhi-Claude-Claude/dd2305aa-5bae-4e1f-8d8c-3e6ad818746d/scratchpad/pdf-work/render/parts/'
m=trimesh.load(S+'Orion_Master_V0.1.stl')
big=[b for b in m.split(only_watertight=False) if len(b.faces)>300]
rods=[b for b in big if (b.bounds[1][2]-b.bounds[0][2])>600]
rings=[b for b in big if len(b.faces)==2280]
base=[b for b in big if len(b.faces)==2882]
motor=[b for b in big if len(b.faces)==384]
print(len(rods),len(rings),len(base),len(motor))
groups={'rods':trimesh.util.concatenate(rods),
 'ring_upper':[r for r in rings if r.bounds[0][2]>500][0],
 'ring_lower':[r for r in rings if r.bounds[0][2]<500][0],
 'basemount':base[0],'motor':motor[0],
 'nose':trimesh.load(S+'Nose Cone.stl'),'payload':trimesh.load(S+'Airframe/Payload.stl'),
 'tube':trimesh.load(S+'Airframe/Body Tube.stl'),'master':m}
for k,g in groups.items():
    g.export(O+k+'.stl'); print(k, len(g.faces), g.bounds.round(1).tolist())
