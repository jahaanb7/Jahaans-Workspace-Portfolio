"""Instance the OFL variable fonts in fonts/ into the static weights the stylesheet uses."""
import os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','fonts'); os.makedirs(D+'/static',exist_ok=True)
def inst(src,out,loc):
    f=TTFont(os.path.join(D,src)); axes={a.axisTag for a in f['fvar'].axes}
    instancer.instantiateVariableFont(f,{k:v for k,v in loc.items() if k in axes},inplace=True)
    f.save(os.path.join(D,'static',out))
for w in [400,500,600]: inst('Inter.ttf',f'Inter-{w}.ttf',{'wght':w,'opsz':14})
for w in [400,500]: inst('JetBrainsMono.ttf',f'JetBrainsMono-{w}.ttf',{'wght':w})
# Fraunces: display cut for big titles, text cut for small headings, italic for subtitles
inst('Fraunces.ttf','Fraunces-Display.ttf',{'wght':380,'opsz':96,'SOFT':60,'WONK':0})
inst('Fraunces.ttf','Fraunces-Text.ttf',{'wght':500,'opsz':24,'SOFT':50,'WONK':0})
inst('Fraunces-Italic.ttf','Fraunces-Italic.ttf',{'wght':360,'opsz':36,'SOFT':80,'WONK':0})
# A4 portrait revision: bold cuts for the name and the section-bar titles
inst('Fraunces.ttf','Fraunces-Bold-Display.ttf',{'wght':760,'opsz':120,'SOFT':0,'WONK':0})
inst('Fraunces.ttf','Fraunces-Bold-Text.ttf',{'wght':700,'opsz':18,'SOFT':0,'WONK':0})
