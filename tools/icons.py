"""Build the game's 7x7 pictogram font with fontTools."""
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

# Each decimal is one row, high bit on the left.
patterns = {
'★⭐🌟':[8,28,127,62,28,54,34],
'☆':[8,20,119,34,20,42,34],
'🔒🔐':[28,34,34,127,119,119,127],
'👑🗠':[8,73,107,127,62,0,62],
'🔑':[7,5,7,8,48,96,64],
'💰💸🪙🏅🥇🥈🥉':[28,34,73,73,73,34,28],
'👻👹💀':[28,62,127,85,127,127,85],
'🧙':[4,12,28,62,127,42,28],
'🥷':[60,126,127,85,126,63,30],
'🤖':[8,127,65,107,65,93,127],
'👾':[34,20,62,107,127,42,65],
'🐲🐉':[65,99,62,107,62,20,54],
'🐱':[65,99,127,85,127,54,28],
'🧚🪊':[8,93,107,62,107,28,20],
'🔥💥':[8,12,30,94,127,107,54],
'❤💔':[54,127,127,127,62,28,8],
'⚡':[14,28,56,127,14,28,48],
'⚙':[42,62,99,73,99,62,42],
'🏠':[8,28,62,127,54,54,54],
'🎁':[54,42,127,8,119,119,119],
'🏆':[62,127,93,62,8,8,62],
'🔦💡':[28,62,54,28,8,8,8],
'🔔':[8,28,62,62,127,0,8],
'💣':[3,4,62,111,127,127,62],
'❄🌨🧊':[42,28,42,127,42,28,42],
'🧲':[99,0,99,99,99,54,28],
'🛡':[127,119,119,65,54,28,8],
'✅✓':[0,1,3,70,108,56,16],
'⚠':[8,28,54,119,127,119,127],
'🕹':[28,28,8,8,62,127,127],
'🎮':[0,54,127,93,118,99,65],
'🎦':[0,124,123,123,123,124,0],
'🎯📡🧭👁🌀':[28,34,73,85,73,34,28],
'💾':[126,90,127,65,93,93,127],
'🌫':[0,60,0,127,0,30,0],
'🚪':[62,62,62,58,62,62,127],
'📥⬇':[8,8,42,28,8,0,127],
'⬆':[8,28,62,8,8,8,8],
'⬅':[8,24,56,127,56,24,8],
'➡':[8,12,14,127,14,12,8],
'🪵':[127,65,99,85,73,65,127],
'🐌':[0,0,28,43,59,127,0],
'✨🎉🌈🎨🎪😊😤🣺':[8,9,28,127,28,72,8],
'☰':[0,127,0,127,0,127,0],
'▶':[32,48,56,60,56,48,32],
'⏸':[0,54,54,54,54,54,0],
}
font=FontBuilder(900,isTTF=True)
glyphs={'.notdef':TTGlyphPen(None).glyph()}
mapping={}
for i,(chars,rows) in enumerate(patterns.items()):
    pen=TTGlyphPen(None)
    for y,row in enumerate(rows):
        for x in range(7):
            if row & (64>>x):
                a,b=100+x*100,600-y*100
                pen.moveTo((a,b));pen.lineTo((a,b+100))
                pen.lineTo((a+100,b+100));pen.lineTo((a+100,b));pen.closePath()
    name='icon'+str(i)
    glyphs[name]=pen.glyph()
    mapping[0xe000+i]=name
font.setupGlyphOrder(list(glyphs))
font.setupCharacterMap(mapping)
font.setupGlyf(glyphs)
font.setupHorizontalMetrics({name:(900,g.xMin if hasattr(g,'xMin') else 0) for name,g in glyphs.items()})
font.setupHorizontalHeader(ascent=800,descent=-100)
font.setupNameTable({'familyName':'Lab Icons','styleName':'Regular'})
font.setupOS2(sTypoAscender=800,sTypoDescender=-100,usWinAscent=800,usWinDescent=100)
font.setupPost()
font.save('icons.ttf')
