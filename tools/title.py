from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
import pathlib
font=TTFont('reference/MaShanZheng-Regular.ttf')
glyphs=font.getGlyphSet()
svg='<svg class="brush" viewBox="0 0 3020 1010" role="img" aria-label="黄沙岭" xmlns="http://www.w3.org/2000/svg">'
for i,char in enumerate('黄沙岭'):
    pen=SVGPathPen(glyphs)
    glyph=glyphs[font.getBestCmap()[ord(char)]]
    glyph.draw(pen)
    scale=1090/font['head'].unitsPerEm
    svg+=f'<path fill="currentColor" stroke="currentColor" stroke-width="9" transform="translate({i*964},900) skewX(-8) scale({scale},-{scale})" d="{pen.getCommands()}"/>'
titles=[svg+'</svg>']
for name in ['老秦岭','北环路','仙娥湖','松朵峰','麻街岭','箭杆岭','牛背梁','木王山','漫川关','天竺山','南秦湖','罗敷峪','文公岭','熊耳山','金丝峡','鸡冠岭','蟒岭','竹林关']:
    svg='<svg hidden class="brush" viewBox="0 0 3020 1010" role="img" aria-label="'+name+'" xmlns="http://www.w3.org/2000/svg">'
    for i,char in enumerate(name):
        pen=SVGPathPen(glyphs)
        glyphs[font.getBestCmap()[ord(char)]].draw(pen)
        svg+=f'<path fill="currentColor" stroke="currentColor" stroke-width="9" transform="translate({i*964},900) skewX(-8) scale({scale},-{scale})" d="{pen.getCommands()}"/>'
    titles.append(svg+'</svg>')
pathlib.Path('src/data/title.svg').write_text(''.join(titles),encoding='utf8')

# Reuse the same brush outlines on the timber gates and stone monuments.
import json
paths={}
for char in dict.fromkeys('木王山国家森林公园秦岭天竺漫川古镇金丝峡新开显神寨广场头黄沙麻街铁锁关花殿文鸡冠二龙水库松朵峰戴云西施坡隧道'):
    pen=SVGPathPen(glyphs)
    glyphs[font.getBestCmap()[ord(char)]].draw(pen)
    paths[char]=pen.getCommands()
pathlib.Path('src/data/inscriptions.json').write_text(json.dumps([font['head'].unitsPerEm,paths],ensure_ascii=False),encoding='utf8')
