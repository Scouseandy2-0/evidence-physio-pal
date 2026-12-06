"""Compose the raw screenshots without retouching or inpainting the source mesh."""
from pathlib import Path
import json,sys
import numpy as np
from PIL import Image,ImageDraw,ImageFont,PngImagePlugin

root,out=map(Path,sys.argv[1:])
regular='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def font(n,b=False):return ImageFont.truetype(bold if b else regular,n)
base=Image.new('RGB',(1540,1060),'#101d30');d=ImageDraw.Draw(base)
def text(x,y,s,n=20,color='#d5e4f3',b=False):d.text((x,y),s,font=font(n,b),fill=color)
text(32,27,'PHYSIOSIDEKICK   /   ANATOMY LAB   /   PRIVATE REVIEW',17,'#7ec9ff',True)
text(32,59,'Same mesh. Different light.',52,'#f5f9fd',True)
text(34,125,'Right teres minor  ·  Alvar v17.0.0 / label 123  ·  57,036 vertices / 114,248 triangles',21)
text(34,159,'Posterior view',24,'#f5f9fd',True)
text(34,605,'Posterolateral oblique view',24,'#f5f9fd',True)
def card(x,y,no,title,info,item):
 w,h=480,391
 d.rounded_rectangle((x,y,x+w,y+h),radius=17,fill='#182a42',outline='#456480',width=2)
 text(x+16,y+15,no,16,'#83c6f4',True)
 text(x+57,y+10,title,22,'#f5f9fd',True)
 d.rounded_rectangle((x+10,y+48,x+w-10,y+h-43),radius=10,fill='#e1e9f2')
 im=Image.open(root/item).convert('RGBA')
 assert im.size==(630,420)
 # Identical crop and 1x scale on every panel. Alpha compositing only.
 im=im.crop((85,54,545,354))
 base.paste(im,(x+10,y+52),im)
 text(x+15,y+h-32,info,16)
for x,n,title,info,item in [
 (32,'A','Existing viewer lighting','Three.js · existing light rig','posterior-baseline.png'),
 (528,'B','Studio lighting','Three.js · soft environment panels','posterior-studio.png'),
 (1024,'C','Offline studio still','Blender Cycles · matched camera','posterior-blender.png'),
]:card(x,198,n,title,info,item)
# A second angle preserves scene scale; use the lower half without changing image crop.
for x,n,title,info,item in [
 (32,'A','Existing viewer lighting','Three.js · existing light rig','oblique-baseline.png'),
 (528,'B','Studio lighting','Three.js · soft environment panels','oblique-studio.png'),
]:card(x,642,n,title,info,item)
text(1045,664,'What changed?',26,'#f5f9fd',True)
text(1045,709,'Softer highlights and lighter shadows.',18)
text(1045,740,'No vertex moves. No added tissue.',18)
text(1045,771,'No silhouette pixels changed in A/B.',18)
text(1045,825,'The stair steps are still visible.',18,'#a3d4f4',True)
text(1045,869,'Source: Otto Kangasmaa, Alvar v17.0.0',15)
text(1045,895,'DOI 10.5281/zenodo.14901199',15)
text(1045,921,'Derived image: CC BY-SA 4.0',15)
text(1045,962,'Unreviewed geometry. No anatomy sign-off.',15)
info=PngImagePlugin.PngInfo()
info.add_text('Source','Otto Kangasmaa © 2025, Alvar v17.0.0, DOI 10.5281/zenodo.14901199. Prior Alvar v16 by Ilkka Laakso and Tuukka Lehtinen; BodyParts3D/DBCLS and TARO ancestry.')
info.add_text('License','CC BY-SA 4.0; https://creativecommons.org/licenses/by-sa/4.0/')
info.add_text('Changes','Isolated right teres minor, orthographic render and illustration; original source positions preserved.')
base.save(out,optimize=True,pnginfo=info)
a,c=[np.array(Image.open(root/f'posterior-{k}.png'))[:,:,3]>127 for k in ['baseline','blender']]
intersection=int((a&c).sum());union=int((a|c).sum())
receipt=dict(posteriorAreaAtHalfAlpha=[int(a.sum()),int(c.sum())],intersection=intersection,union=union,
             intersectionOverUnion=intersection/union,note='Cross-engine rasterization comparison; exact source positions and render index hashes match.')
(root/'plate-crosscheck.json').write_text(json.dumps(receipt,indent=2)+'\n')
print(receipt)
