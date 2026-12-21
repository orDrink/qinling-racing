"""Package the game icon and the two archive formats without external ZIP tools."""
import sys,os
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
if sys.argv[1]=='icon':
    from PIL import Image,ImageDraw
    im=Image.new('RGB',(512,512),'#101b28')
    d=ImageDraw.Draw(im)
    for y in range(512):d.line((0,y,512,y),fill=(13+y//40,31+y//30,47+y//26))
    d.polygon([(30,330),(184,117),(242,197),(271,158),(434,379),(368,379),(268,246),(244,279),(184,196),(86,330)],fill='#ffc727')
    d.polygon([(281,128),(310,88),(482,330),(427,330)],fill='#ffdf57')
    d.polygon([(152,423),(225,337),(193,315),(208,286),(253,309),(231,325),(282,423)],fill='#f6fcff')
    for y in [365,395,425]:
        d.polygon([(212,y),(220,y),(220,y+12),(210,y+12)],fill='#142635')
    im.save('.build/app.ico',sizes=[(16,16),(32,32),(48,48),(128,128),(256,256)])
    im.save('.build/res/drawable-nodpi/icon.png')
if sys.argv[1]=='win':
    root=Path('.build/windows')
    output=Path(os.environ.get('QINLING_OUTPUT','dist'))
    with ZipFile(output/'Qinling-Windows-x64.zip','w',ZIP_DEFLATED,compresslevel=9) as z:
        for name in sys.argv[2:]:z.write(root/name,name)
    with ZipFile(output/'Qinling-HTML.zip','w',ZIP_DEFLATED,compresslevel=9) as z:
        z.write('index.html','index.html')
if sys.argv[1]=='dex':
    with ZipFile('.build/raw.apk','a',ZIP_DEFLATED) as z:z.write('.build/classes.dex','classes.dex')
