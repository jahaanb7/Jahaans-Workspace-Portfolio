"""Render config for the public ATLAS STEP (cad/RadioTelescope_Master.step, jahaanb7/RadioTelescope-ATLAS).
parts/atlas-ribs.stl and parts/atlas-mount.stl are exported from it with CadQuery (solids 0-17 ribs, 18 base mount)."""
import json, math
R='/private/tmp/claude-501/-Users-juhi-Claude-Claude/dd2305aa-5bae-4e1f-8d8c-3e6ad818746d/scratchpad/pdf-work/render/'
cfg=[{'out':R+'atlas-public.png','width':2800,'height':2000,'fov':24,
 'rootRotation':[-math.pi/2,0,0],
 'camPos':[1500,1250,1900],'target':[0,40,0],'ground':True,'groundY':-4,'shadowOpacity':0.12,'keyPos':[600,1600,900],'shadowExtent':900,
 'parts':[
  {'name':'ribs','file':'atlas-ribs.stl','color':'#c8a477','roughness':0.8,'edges':True,'edgeAngle':35,'edgeOpacity':0.5,'edgeColor':'#4a3a26'},
  {'name':'mount','file':'atlas-mount.stl','color':'#8b939c','roughness':0.5,'edges':True,'edgeAngle':35,'edgeOpacity':0.45},
 ]}]
cfg.append({'out':R+'atlas-mount.png','width':2000,'height':1500,'fov':22,
 'rootRotation':[-math.pi/2,0,0],
 'camPos':[420,520,560],'target':[0,0,0],'ground':True,'groundY':-4,'shadowOpacity':0.12,'keyPos':[300,900,500],'shadowExtent':400,
 'parts':[{'name':'mount','file':'atlas-mount.stl','color':'#8b939c','roughness':0.5,'edges':True,'edgeAngle':35,'edgeOpacity':0.5}]})
json.dump(cfg,open(R+'atlas_cfg.json','w'))
