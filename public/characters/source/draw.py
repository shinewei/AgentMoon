"""Draw AgentMoon's two original companions. Run with Python 3 (standard library)."""
from html import escape
from pathlib import Path
from math import hypot, sin, cos, radians

ROOT = Path(__file__).resolve().parents[1]
INK = '#282740'
GOLD = '#dca55f'
PALE = '#ffe5a1'
STATES = ('idle', 'working', 'waiting', 'completed', 'failed', 'pet')


def path(d, fill='none', stroke='none', width=1, extra=''):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" {extra}/>'


def ink(d, fill, width=1.5):
    return path(d, fill, INK, width)


def line(d, color=INK, width=1):
    return path(d, 'none', color, width)


def ellipse(x, y, rx, ry, fill, stroke='none', width=1):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{stroke}" stroke-width="{width}"/>'


def group(items, transform='', cls=''):
    return f'<g transform="{transform}" class="{cls}">{items}</g>'


def star(x, y, size, color, tilt=0):
    return group(path('M0 -1 Q.15 -.14 .76 0 Q.1 .12 0 1 Q-.13 .13 -.76 0 Q-.11 -.16 0 -1Z', color), f'translate({x} {y}) rotate({tilt}) scale({size})')


def moon(x, y, size, color):
    return group(path('M4 -8 C-4 -7 -7 1 -1 6 Q3 9 8 6 C1 15 -12 8 -10 -1 Q-8 -9 4 -8Z', color), f'translate({x} {y}) scale({size})')


def gradient(name, stops, reverse=False):
    tags = ''.join(f'<stop offset="{offset}%" stop-color="{color}"/>' for offset,color in stops)
    return f'<linearGradient id="{name}" x1="{1 if reverse else 0}" y1="0" x2="{0 if reverse else 1}" y2="1">{tags}</linearGradient>'


def paint(name):
    return f'url(#{name})'


DEFS = ''.join([
    gradient('skin', [(0,'#ffe5ce'),(48,'#ffdcc4'),(81,'#efb89f'),(100,'#d99289')]),
    gradient('skinShade', [(0,'#dc9b8d'),(100,'#f3b9a2')]),
    gradient('hair', [(0,'#384663'),(28,'#435975'),(47,'#43516d'),(67,'#30334f'),(100,'#202337')]),
    gradient('silk', [(0,'#fff0c9'),(42,'#f8ddad'),(77,'#dfb28e'),(100,'#b88980')]),
    gradient('jade', [(0,'#a0ddd0'),(39,'#6aaeb0'),(79,'#4b768a'),(100,'#36405e')]),
    gradient('night', [(0,'#59637b'),(37,'#444962'),(72,'#34334d'),(100,'#24243b')]),
    gradient('gold', [(0,'#ffebb1'),(33,'#f7ce81'),(67,'#d09a5e'),(100,'#ac6d51')]),
    gradient('coral', [(0,'#f2a087'),(30,'#df7f70'),(80,'#b45662'),(100,'#893d52')]),
    gradient('silver', [(0,'#fff7df'),(35,'#e6e2ca'),(65,'#c9c8bd'),(100,'#8d909d')]),
    gradient('amber', [(0,'#ffe0a1'),(32,'#edba76'),(65,'#d99962'),(100,'#aa6b58')]),
    gradient('plum', [(0,'#706577'),(55,'#4e4c65'),(100,'#32344d')]),
    '<clipPath id="left-leg"><path d="M0 0 H120 V174 L116 208 V240 H0Z"/></clipPath><clipPath id="right-leg"><path d="M120 0 H240 V240 H116 V208 L120 174Z"/></clipPath>',
    '<radialGradient id="shadow"><stop stop-color="#29203b" stop-opacity=".34"/><stop offset=".72" stop-color="#3d3347" stop-opacity=".15"/><stop offset="1" stop-color="#3d3347" stop-opacity="0"/></radialGradient>',
])

# All poses have a complete static frame. Motion is local to the breathing body,
# gaze accessories and airborne effects. SVGs remain usable in raster exporters.
CSS = '''
@keyframes breathe { 50% { transform:translateY(-1.5px) rotate(.45deg) } }
@keyframes trace { 50% { transform:translate(.4px,1.4px) rotate(.9deg) } }
@keyframes ponder { 55% { transform:rotate(-1.2deg) } }
@keyframes lift { 42% { transform:translateY(-3.2px) rotate(-1deg) } }
@keyframes sigh { 60% { transform:translateY(1.5px) rotate(1.1deg) } }
@keyframes cuddle { 50% { transform:rotate(-1.1deg) translateY(-1px) } }
@keyframes drift { 50% { transform:translateY(-2.7px); opacity:.7 } }
@keyframes swing { 50% { transform:rotate(3deg) } }
@media (prefers-reduced-motion:no-preference) {
 .body { transform-origin:120px 217px; animation:breathe 3.8s ease-in-out infinite }
 .working .body { animation:trace 1.7s ease-in-out infinite }
 .waiting .body { animation:ponder 4.1s ease-in-out infinite }
 .completed .body { animation:lift 2.1s ease-in-out infinite }
 .failed .body { animation:sigh 3.9s ease-in-out infinite }
 .pet .body { animation:cuddle 2.8s ease-in-out infinite }
 .motes { animation:drift 2.9s ease-in-out infinite }
 .tassel { transform-box:fill-box; transform-origin:top center; animation:swing 3.2s ease-in-out infinite }
}
'''


def eye(x, y, male, state, far=False):
    # A lash with a thicker outer corner, iris rim, warm reflected light and catchlights.
    mirrored = far
    scale = -.89 if mirrored else 1
    items = ''
    if state in ('completed','pet'):
        items += path('M-8 .5 Q-3 -7 6 -2 Q1 -3 -1 -2 Q-4 -2 -7 2Z', '#373043')
        items += line('M-7 1 l-2 -1 M5 -2 l1 1', '#6a4450', .65)
    else:
        h = .72 if state in ('working','failed') else 1
        lid = 'M-7 -2 Q-.3 -5.8 6.1 -2.3 Q5.2 2.5 .5 3.2 Q-3.8 3.2 -7 -2Z' if male else 'M-7.5 -2 Q-.6 -7.2 6.3 -2.9 Q5.3 3 .6 4 Q-4 4.2 -7.5 -2Z'
        iris = '#689eae' if not male else '#dca164'
        highlight = '#a4dfcf' if not male else '#ffe09e'
        gaze = -1.2 if state=='waiting' else .7 if state=='working' else 0
        items += path(lid,'#fff4e6')
        items += ellipse(gaze,-.5,3.7,3.95 if not male else 3.3,'#37374d')
        items += ellipse(gaze,.1,2.75,3.0 if not male else 2.4,iris)
        items += ellipse(gaze,-1,1.55,2.15,'#353347')
        items += path('M-7.5 -2 Q-.8 -7.6 6.4 -3 Q2 -4 -1.5 -3.5 Q-4.8 -3 -7.1 -.8 L-9.3 -4Z','#302a3c')
        items += ellipse(gaze-1.15,-2.12,1.1,1.2,'#fff8de') + ellipse(gaze+1.35,1.25,.65,.7,highlight)
        items += line('M2 3.4 Q5.1 2.8 5.9 1.3','#ac7471',.55)
        if not male:
            items += line('M-6.4 -2.6 l-2.6 -1.7 M-5 -3.5 l-2 -2','#413046',.8)
        if male: h*=.84
        items = group(items, f'scale(1 {h})')
    brow = {'working':'M-7 -8 Q-2 -9 5 -6.5','waiting':'M-7 -9 Q-2 -13 5 -9','failed':'M-7 -6 Q-1 -7 5 -11','completed':'M-7 -7 Q-.5 -11 5 -8','pet':'M-7 -7 Q-.5 -10 5 -7'}.get(state,'M-7 -8 Q-.5 -11 5 -8')
    items += line(brow, '#64525b' if male else '#595066', 1.65 if male else 1.12)
    return group(items, f'translate({x} {y}) scale({scale} 1)')


def face(male, state):
    outline='M99 49 Q96 51 97.8 61.6 Q93 58 91.6 61 Q91.5 68.9 99.5 72 Q101 82.8 110.6 88.1 L120.4 93 Q124 94.4 129 91.6 L140.1 83.4 Q146.7 78.4 147.2 66 Q153 66.4 153.8 59.7 Q154.2 55 150 56.6 L148 57.5 Q150 34 129.5 33.4 Q108 28.6 99 49Z'
    if male:
        outline=outline.replace('Q101 82.8 110.6 88.1 L120.4 93 Q124 94.4 129 91.6 L140.1 83.4','Q100.4 78.2 104.1 83.8 L115.2 91 L120.6 94.3 Q123.8 95.3 127.4 93.8 L140.8 84')
    s=ink(outline,paint('skin'))
    s += path('M99 49 Q112 34 141 37 L150 47 L148 58.8 Q144 60.1 139 58.8 L136 54.8 Q125 53.7 118 57.9 L118 54.3 Q111 59.3 105 62 L105 57.8 Q101 62 100 66Z','#eab49b')
    s += line('M94.1 62.1 q4.4 0 4.6 5.7 m-2 -2.8 l1.8 2.4 M150.8 58.6 l-1.9 3.9','#b77f7c',.85)
    s += path('M102 74 Q106 77 112 74 Q106 78 102 76Z','#edb7a5') + path('M134 71 Q139 73 144 69.8 Q141 75 134 74Z','#eeb7a5')
    s += eye(110.5,67.3,male,state) + eye(136.4,64.5,male,state,True)
    if male:
        s+=path('M125.1 68.2 Q123.9 72.1 121.7 74.8 L124.8 76.4 L126.8 75.2 Q123.2 75.7 124.6 73.2Z','#dcaa93')
        s+=line('M127.3 86.9 l3.3 -1.3 M103.8 77.6 l2.2 2.1','#d7a48e',.7)
    s += line('M124.4 69.7 q-.6 3.3 -1.8 5 l2.6 .65','#bd827a',.85)
    s += path('M122.4 75 l2.4 -.95 1.1 1.55Z','#f8cfaf')
    mouth={'idle':'M119.6 81.8 Q123 83 128 79.8','working':'M120 81.5 Q124 79.8 127 80','waiting':'M121.2 81.7 Q124 80.4 127.5 81.6','completed':'M118.8 79.8 Q123.2 81.4 129.6 77.8 Q126.7 86.7 122.9 84.7 Q120.5 84 118.8 79.8Z','failed':'M120.2 83.6 Q124 79.5 128.5 81.6','pet':'M119.3 80.5 Q124.1 84.7 129.6 78.8'}[state]
    s += path(mouth,'#ab6163' if state=='completed' else 'none','#995e62',1.12)
    if state=='completed': s+= path('M120.2 80.5 Q124.2 81.2 128.6 79 Q125.5 82.1 121.8 82Z','#fff2dd')
    s += line('M122.6 85.6 l3.2 -.6','#ffe3cc',1)
    if not male:
        s+=ellipse(141.9,73.8,.72,.65,'#986c63')
    else:
        s+=line('M102.5 72.1 l2.6 1.5 m-1.6 -2.2 l1.2 .7 M140.5 70.4 l2.5 -1.5','#d49d8c',.7)
    return s


def long_hair_back():
    s = ink('M100 37 C81 47 93 82 80 102 C71 116 54 120 46 111 Q43 123 53 129 Q38 127 34 116 Q32 139 52 147 Q41 150 31 144 C46 165 72 164 95 147 Q91 163 77 171 C100 170 113 151 119 130 Q124 148 140 153 Q136 143 139 132 C147 151 169 161 191 150 Q177 151 168 142 Q182 146 191 138 C170 136 157 116 159 94 C162 71 166 45 147 32Z',paint('hair'),1.9)
    s += path('M96 51 Q97 97 77 117 Q60 136 46 125 Q58 145 79 133 Q69 151 48 151 Q71 159 91 139 Q105 117 109 78Z','#63768a')
    s += path('M153 62 Q149 100 159 117 Q169 137 184 139 Q167 141 155 129 Q160 143 173 147 Q146 137 144 111Z','#57687e')
    s += line('M91 74 C87 106 74 124 54 124 M95 84 C88 122 74 142 49 141 M148 87 Q149 121 164 131','#92a4aa',.9)
    s += line('M89 115 Q69 151 42 144 M156 104 Q161 126 175 134','#272940',1.4)
    return s


def woman_hair():
    s = ink('M94.2 66 Q83.5 53.9 89.9 39.1 Q92.4 28.8 105.2 24.6 Q119 18.7 127.5 23 Q137.7 20.5 147 28.4 Q157.4 31 159.3 41 Q165 54.4 154.8 70.5 Q152.7 78 155.2 83 Q148.5 80.6 148 70.9 L144.5 75.8 Q146.2 62 141.1 47.4 Q138.2 55.8 132.5 58.6 Q133.6 54.9 131.8 48.2 Q124.3 58.3 115.6 60.8 Q119.8 55.5 120.6 50.9 Q113 58.9 103.4 62.4 L104.6 56.2 Q99.9 61.2 99.6 72.3 Q98.7 81.2 93.4 85.1 Q95.7 77.3 94.2 66Z',paint('hair'),1.8)
    s += path('M92.2 45 Q96.5 28.7 113.6 26.3 Q125.8 24.4 132.3 27.8 Q108 28.4 98.7 47.2 L101.8 36.7Z','#75899b')
    s += path('M104.1 47 Q117.1 27 133 29.3 Q128 31.5 124.3 36 Q114.1 37.7 104.1 47Z','#8396a1')
    s += path('M130.4 34.8 Q137.1 28.4 141.5 31.7 Q147 36.2 147.6 44.8 Q141.3 35.8 138.3 36.7 L137.7 33.6Z','#738697')
    s += line('M91.6 53 Q94.2 40.1 101.5 34.6 M101.2 54.5 Q111.8 39.3 122.6 35 M111 54.2 l7.4 -7.4 M148 41 q6.5 9.3 3.8 22.5','#97a5ac',.73)
    s += line('M94.8 60 Q94 68 96 73 M123 43.5 q-1.8 7.8 -5.8 12 M141.5 36.4 q3.4 6.2 4.4 10.9','#34354b',1.05)
    # Crescent comb with pearl string, folded plum blossom and swinging red cords.
    s += group(ink('M-19 5 L11 -7 L13 -7.3 Q14 -7.5 14 -6.5 L-18 7Z',paint('gold'),.65)+ellipse(13,-7,2.2,2.2,PALE,INK,.6),'translate(101 36)')
    s += moon(95.6,33.8,.95,PALE)
    s += line('M91.4 37.4 Q86.3 44.6 89 50.5 M88.7 38.7 Q82.8 45.3 85.3 53.6',GOLD,.9)
    s += group(ellipse(85.2,53.7,1.65,2.0,'#e6b36d',INK,.55)+path('M85.4 55.3 Q88 60.3 83.1 67.8 L82.6 64.5 L81.8 66.1 Q81.4 59.4 85.4 55.3Z',paint('coral'),INK,.6),'','tassel')
    for a in range(0,360,72):
        s+=group(path('M0 0 Q-3 -1.8 -1.6 -4 Q0 -5.9 1.6 -4.3 Q2.6 -2.5 0 0Z','#e99381','#8b5e69',.55),f'translate(91.6 39) rotate({a})')
    s+=ellipse(91.6,39,1.3,1.3,PALE)
    s+=line('M149.9 68.2 l1.6 8.2',GOLD,.8)+ellipse(151.7,77.7,1.4,2.3,'#a6dad1',INK,.55)
    return s


def man_hair():
    s = ink('M94.4 68 Q89.9 66.7 87.7 62 L90.5 62.1 Q84 55 85.6 46.8 L88.3 48.4 Q84.8 40.6 90.6 33.7 L84.8 35 Q90.8 23 105.7 23.2 Q101 20.7 97.9 21 Q107 15.6 116.6 19.2 Q113.6 14.1 108.1 13.7 Q121.1 12 128.3 19.6 Q134.8 12.2 144.4 14.6 Q138.9 16.4 137.7 20.2 Q152.5 17.7 158.5 24.5 L153.1 24.6 Q162.9 26.7 165.2 34.4 L158.9 32.3 Q164.9 41.5 161.6 53.2 L158.9 51.5 Q160.7 63.2 150.5 69.1 L151.5 62.3 L147.3 66.1 Q148.2 52.7 143.4 47.1 Q141.4 51.4 137 55.7 L137.5 47.1 Q132.2 53.9 124.5 57.7 L126.2 53 Q116.7 59.7 107.6 59.8 Q110.7 56.2 111.9 53.1 Q104.6 58.4 100 59.1 Q98.1 67.1 101.2 73.5 Q97.7 71.8 94.4 68Z',paint('silver'),1.85)
    s += path('M89.1 43.8 Q92.6 31.4 106.2 26.2 L100.7 27.3 Q107.8 23.2 119.1 25.2 Q107.8 29.9 101.3 37.5 L104 32.1Z','#fff2d9')
    s += path('M89.6 51.7 Q103.7 34.2 118.9 31 Q111.8 36 108.8 42.5 Q123.6 30.4 135 29.8 Q121.1 35.7 119.5 43.5 Q113 48.5 109.1 49.3 L111.3 45.8 Q99 52.8 93.7 60.1Z','#b1b2ac')
    s += path('M118 53 Q132.5 41.4 136.4 33.5 Q136.1 42 128.6 49.2 L131.3 48.6 Q125.6 53.2 118 55.8Z','#9298a0')
    s += path('M143.9 31.1 Q155.3 35.3 157.3 47.1 L153.3 43.4 L155.1 52.2 Q152.1 48.6 151.3 45.2 Q146.8 36.3 143.9 31.1Z','#999ca3')
    s += line('M90.5 37.9 q4.6 -6.4 10.9 -7.8 M107.1 40 Q117.6 29.3 126 28.4 M134.4 23 Q141.3 19.8 147.9 22 M146.5 30 q9 3.7 11 9.4','#fff9e7',1.3)
    s += line('M93.8 55.2 q5 -6.6 12.6 -11.2 M115.2 50.1 q8 -5.2 10.6 -9.7 M143 37 l3.3 7.1','#96919a',.78)
    # Small brass navigator's ear cuff and dark sideburn anchor the cropped head.
    s += path('M94.8 58.5 L100 55.3 L99.2 68.1 L101 72.2 Q96.6 70.4 95.6 64.3Z','#596074')
    s += path('M94.6 62.9 Q91.4 61.8 92.2 65.8 Q93 69.7 96.3 68.1 L96.6 66.7 Q93.8 68.1 93.3 65.5 Q92.8 64.1 94.7 64.6Z',PALE,INK,.6)
    return s


def embroidery(x, y, size, rotation=0):
    # Stylized ginkgo fan, printed in broken gold lines on sleeve and skirt.
    motif = path('M0 0 Q-4 -2 -6 -5.3 Q-8.2 -9 -5.3 -9.4 Q-3.6 -13 -1 -10.5 Q.7 -14.7 2.9 -10.5 Q5.7 -12.4 6.7 -8.5 Q8.7 -7.3 6.4 -5 Q3.6 -2.2 0 0Z', '#e8be81')
    motif += line('M0 0 Q-.6 -5.3 -1 -8 M0 0 l3.6 -7.4 M0 0 l-4.3 -6 M0 0 q0 2.9 1.8 4.2','#9d807c',.65)
    return group(motif,f'translate({x} {y}) rotate({rotation}) scale({size})')


def woman_lower(state):
    s = ink('M95 165 L113 168 L110 198 Q110 205 108 214 L97 215 Q95 203 96 192Z',paint('night'))
    s += ink('M130 164 L148 163 L143 192 Q142 203 139 214 L128 213 Q126 205 128 192Z',paint('night'))
    s += path('M100 179 L107 178 L103 212 L98 212Z','#686679')
    for x in (97,128):
        s += group(ink('M1 -6 Q5 -3 12 -6 L13 0 Q17 3 17 6 Q17 9 3 8 Q-8 10 -10 7 Q-11 4 -8 2 L-2 -1Z',paint('night'),1.45)+path('M-9 5 Q-4 7 6 4 Q13 3 15 4 L15 6 Q4 9 -8 7Z','#a88a7c')+path('M-5 1 Q0 .4 1 -2 L6 -.5 Q5 3 1 3.4Z','#d4aa76'),f'translate({x} 213)')
    s = stance(s,state)
    s += ink('M100 135 Q118 130 143 132 Q152 155 170 185 Q156 191 145 186 Q139 194 126 190 Q115 197 98 191 Q86 195 68 188 Q88 165 97 140Z',paint('night'),1.9)
    s += path('M105 139 Q96 162 76 186 Q83 191 90 189 Q101 165 109 140Z','#72748c')
    s += path('M114 138 Q110 169 99 190 Q108 193 113 191 L122 138Z','#515c78')
    s += path('M126 137 Q128 165 124 189 Q135 193 141 187 Q136 167 132 139Z','#596884')
    s += path('M139 138 Q147 164 159 187 L167 185 Q150 157 144 138Z','#384458')
    s += line('M72 185 Q85 190 98 187 Q114 194 126 186 Q138 191 145 183 Q157 189 166 182','#a68e86',1.4)
    s += line('M88 181 Q98 166 106 147 M118 148 l-5 35 M139 155 l6 23','#8a8da2',.7)
    s += ink('M127 132 L141 130 Q145 147 158 159 Q168 169 177 170 L169 176 L175 180 Q153 177 141 161 Q132 150 127 132Z',paint('jade'),1.15)
    s += line('M138 137 Q151 164 169 171','#c1d0b4',1.1)
    s += ink('M110 130 L124 135 Q119 159 109 180 L99 176 L90 178 Q105 149 110 130Z',paint('silk'),1.15)
    s += line('M112 140 Q107 160 99 175',GOLD,1.15)
    s += embroidery(106,169,.67,-9)+embroidery(111.5,159,.36,23)
    s += embroidery(148,182,.67,31)+embroidery(151,174,.43,9)+embroidery(142,179,.35,-37)
    s += line('M144.1 184.3 Q149.9 180 152.6 171.4','#d4aa80',.65)
    return s


def woman_torso():
    s = ink('M99 91 Q107 89 113 86 L116 82 L130 82 L131 90 Q143 91 150 98 L145 116 L140 131 Q121 140 102 134 Q101 119 94 109Z',paint('silk'),1.75)
    s += path('M110.3 88 L116.3 84 L130 84 L131.8 92 L122 105Z',paint('skinShade'),INK,.9)
    s += path('M105 91 L112 86.5 Q115 94 125 101 L119 108 Q110 99 105 91Z',paint('jade'),INK,1.05)
    s += ink('M131 87.3 L138.6 91 Q134.1 106 112.7 128.2 L104 127 Q124 105 131 87.3Z',paint('jade'),1.12)
    s += line('M135.6 91 Q129 106 109.7 126','#f7dfac',1.15)
    s += path('M144 104 Q132 117 123 121 L141 116 L139 128 L129 130 L143 130Z','#cfa68c')
    s += ink('M101.1 126.2 Q118 131.1 140.3 122.2 L141.2 134.9 Q121 143.2 102.5 137.4Z',paint('coral'),1.3)
    s+=line('M103.2 129.9 Q122.5 133.5 139.4 126.9 M104.5 135.6 Q121.5 140.3 140.3 131.6','#f2c38e',1)
    s+=ink('M117.7 133.6 Q108.4 128.4 107.8 131.8 Q107.7 136.5 117.5 135 Q123 141.9 126.4 137.8 Q128.2 135.8 119.3 133.8Z',paint('gold'),.8)
    s+=group(line('M118.5 135.3 Q122.6 145.7 119.1 151.4 M120 135 Q128.2 143 127.6 146.5','#bb695e',1.45)+ellipse(119,152,1.9,2.1,'#efc48b',INK,.6)+path('M119 154 q4.5 5 1.3 9.8 l-1.3 -2 -2.2 1.8 q-1.2 -4.6 2.2 -9.6Z',paint('coral'),INK,.65),'','tassel')
    return s


def scarf_tail(state):
    flowing = 'M135 91 C154 86 173 89 184 79 Q194 70 198 74 Q198 80 194 84 Q201 84 204 80 Q201 95 186 98 C170 101 160 94 150 103 L138 105Z'
    if state=='failed': flowing='M134 91 Q155 84 165 91 Q179 99 191 96 Q187 102 182 104 Q189 108 194 106 Q185 116 173 108 Q157 95 145 107Z'
    s=ink(flowing,paint('coral'),1.6)
    if state!='failed':
        s+=line('M150 94 Q172 88 182 88 Q190 86 194 81','#f4b296',1.15)+line('M163 94 Q181 98 190 90','#a65761',1.65)
    return s


def man_lower(state):
    s = ink('M100 134 Q117 132 143 132 L148 160 Q147 173 145 184 L142 197 L129 198 L123 171 L117 159 Q115 174 111 182 L108 200 L94 200 Q92 188 93 176 L93 156Z',paint('plum'),1.75)
    s+=path('M98 149 Q105 155 110 153 L103 165 L107 167 L99 179 L95 181Z','#80808a')+path('M127 146 Q130 157 138 163 L129 163 L140 180 L144 180 L146 160Z','#34354d')
    s+=line('M100 176 l8 -5 M129 166 l7 7 M97 152 l8 4 M130 145 l9 4','#96909a',.8)
    for x,rot in ((100,5),(138,-4)):
        boot=ink('M-8 -20 Q0 -17.2 9 -21 L8 -12 Q8 1.4 6 8 Q9.5 12.2 8 15 Q3 17 -1 15.8 Q-8 19 -16 17.5 Q-21 17 -19 13.7 Q-18.2 10.6 -9.4 8.9 Q-7.3 5 -7.2 -2Z',paint('night'),1.65)
        boot+=path('M-5 -14 L1 -13 Q-1 -3 0 6 L-5 9Z','#62647a')+path('M-17.2 14.7 Q-7 15.6 -1.7 12.3 L7 12.4 L7 14.3 Q3.6 15.6 -1 14.5 Q-10 18.2 -17.2 16.3Z','#b69277')
        boot+=ink('M-8.8 -20 L8.9 -22 L9 -17.4 L-8.2 -15.1Z',paint('amber'),.85)+line('M-6 -11 L7 -6 M-5.8 -7.7 L6.6 -3.2','#a99586',1.25)
        boot+=ellipse(3,-8,1.45,1.7,PALE,INK,.6)
        s+=group(boot,f'translate({x} 204) rotate({rot})')
    s = stance(s,state)
    # Split uniform tails separate from trousers.
    s+=ink('M98 129 L144 125 Q146 147 158 162 L144 169 Q131 160 123 151 L117 146 Q111 158 100 167 L85 162 Q94 145 98 129Z',paint('night'),1.5)
    s+=line('M88 160 L99 163 Q110 154 115 145 M128 146 Q136 156 145 165 L154 161',GOLD,1.2)
    s+=path('M138 138 L144 137 L151 155Z','#627387')
    return s


def man_torso():
    s = ink('M95 96 Q102 91 114 89 L114 83 L130 82 L132 89 Q144 91 152 99 L146 117 L143 135 Q119 143 98 135 Q99 121 92 107Z',paint('night'),1.9)
    s+=path('M106 105 L120 102 L126 129 L105 132Z','#505970')+line('M119.7 105 L123.2 131 M143.2 113 l-4.7 13.8','#9293a0',.85)
    s+=ink('M99 131 Q119 135 143 126 L144 132 Q121 142 99 137Z','#755761',1.05)
    s+=ink('M119 131.8 L129 129.3 L130 135.6 L120 137.3Z',paint('gold'),.75)+path('M122 133 l5 -1.3 .5 2.2 -5 1.2Z','#615361')
    s+=ink('M97 117 L104 116 L108 133 Q104.1 137.8 98.4 135.4 L94 123Z','#936c62',1.05)
    s+=path('M96 119 l7.8 -1.5 1.5 5.2 -4.6 2.1 -4 -1.2Z',paint('amber'),INK,.65)+ellipse(101.2,123,1,1,PALE)
    s+=ink('M93 93 Q101 92 110 90 Q120 94.5 131.9 90 Q142 92 150 98 L154 111 Q145.4 115.9 138 112.8 L133.2 116.5 Q118 114.9 109 108.7 Q104 115.3 93 118.8 L84.7 115.6 Q89.4 102 93 93Z',paint('amber'),1.6)
    s+=path('M90.4 107 Q103.2 100.9 111.3 99.9 L107.9 107.2 Q100 114.5 88.5 115.6Z','#bf8b69')+path('M114.6 104.3 Q126.3 110.4 137.1 108.7 L133 114.3 Q122 112.8 114.6 108Z','#bd8565')
    s+=line('M87.4 113.6 Q97.9 115.9 108.3 106.9 M111.6 107 Q121.5 113.4 132 114 L136.8 110.4 Q145 113.5 152 109.6','#ffe0a2',1.35)
    s+=line('M104.6 97.6 l-7.7 8.6 M139.6 99.7 l5.5 6.3','#fbe4a6',1)
    s+=ink('M109.3 88.6 L114.2 84.9 Q121.4 89.7 132.1 84.7 L136.6 91.8 L130.9 98.2 L119.3 98.4 L108.4 94.1Z',paint('coral'),1.22)
    s+=path('M111.1 90.3 Q122.6 94.8 134.3 89.6 Q129 96.3 122 96.4Z','#ba6567')+line('M113.6 88.9 Q123.2 91.9 130.5 88.1','#f5b19c',.85)
    s+=ink('M115.3 96.6 Q123.9 99.7 127.2 114.3 L121.6 111.2 L118.3 116 Q119.6 103 111.7 100.8Z',paint('coral'),.95)
    s+=ellipse(109.4,101.9,3.5,3.5,paint('gold'),INK,.8)+star(109.4,101.9,2.8,'#826d71')
    return s


# Elbows and wrists are placed in canvas coordinates. Hands use their own gesture
# drawings, so the action remains legible even in a static system thumbnail.
ARMS = {
 'idle': (((80,125),(62,112),'offer',-15), ((151,125),(143,139),'rest',65)),
 'working': (((78,122),(96,123),'hold',-22), ((160,119),(140,113),'pinch',-25)),
 'waiting': (((89,129),(118,129),'rest',-62), ((154,122),(133,91),'pinch',-57)),
 'completed': (((74,102),(62,84),'open',-122), ((161,94),(173,71),'open',-68)),
 'failed': (((87,125),(84,145),'rest',108), ((154,127),(168,137),'offer',-6)),
 'pet': (((84,126),(105,133),'hold',-32), ((158,118),(136,116),'rest',170)),
}


def segment(a,b,start,end,color,accent):
    dx,dy=b[0]-a[0],b[1]-a[1]
    length=hypot(dx,dy)
    # The local x-axis follows the arm, and the y-axis spans the sleeve opening.
    transform=f'matrix({dx/length:.5f} {dy/length:.5f} {-dy/length:.5f} {dx/length:.5f} {a[0]} {a[1]})'
    d=f'M0 {-start} Q{length*.35} {-start*1.07} {length} {-end} Q{length+1.8} 0 {length} {end} Q{length*.4} {start*.85} 0 {start} Q{-start*.65} 0 0 {-start}Z'
    s=ink(d,color,1.15)
    s+=path(f'M1 {start*.6} Q{length*.6} {end*.6} {length-1} {end*.6} L{length-.5} {end-.5} Q{length*.3} {start} 1 {start-.7}Z',accent)
    return group(s,transform), transform, length


def hand(kind, x,y,ang,flip):
    # Coordinate origin at the wrist, fingertips at positive x.
    drawings={
      'offer':('M-1 -2.3 Q1.6 -2.2 3.8 -3.7 L6 -6.2 Q7.8 -7.7 8.3 -6.4 Q8.5 -5.8 6.8 -3.2 L10.9 -4.1 L14.1 -5.6 Q16 -6.3 15.9 -4.8 L13.5 -2.7 L15.7 -3.4 Q17 -3 15.6 -1.6 L12.4 .6 Q8.4 2.6 4.6 2.8 L-.4 2.5Z','M9.9 -1.6 l3.7 -1.1 M10.6 .3 l3.2 -1.2'),
      'open':('M-1 -2.7 L3.1 -3.6 L4.2 -6.2 L4.4 -9 Q5.3 -10.5 6.3 -8.9 L6.8 -5.1 L11.2 -9 Q13.2 -10.3 13.5 -8.7 L10.2 -5 L14.3 -7.5 Q16.5 -8.4 15.7 -6.5 L12 -3.6 L15.1 -4.7 Q17 -4.9 15.8 -3.2 L12.1 -.8 L14.7 -1.3 Q16.2 -.9 14.8 .2 L10.4 2.4 Q6 3.4 4.1 2.6 L-.6 2.5Z','M5.2 -.2 Q8 -1.2 9.6 -3.6'),
      'rest':('M-1 -2.4 Q2.8 -3.4 6.3 -2.9 L10.4 -2.3 L14.5 -.2 Q16 1.4 14.4 1.5 L10 .4 L13.2 2.5 Q13.5 4 12 3.7 L8.2 2.3 L10.1 4.1 Q10 5.6 8.5 4.7 L5.2 3 L3 2.2 L-.9 2.3Z','M5.2 -.9 Q7.6 -1.1 10 .4 M7.7 1.8 l2.4 1.2'),
      'hold':('M-1 -2.8 L2.5 -3.2 L5 -5.6 Q6.5 -6.9 8.2 -5.8 L11.3 -3.3 Q12.6 -1.2 11.2 -.9 L8.1 -2.5 L9.8 .7 Q9.7 2.2 8.1 2.3 Q6.3 4.3 3.1 2.7 L-.6 2.4Z','M4.7 -2.8 l2.6 2.1 M4.1 -.2 l2.5 1.7'),
      'pinch':('M-.7 -2.5 L2.4 -3.4 L5.3 -6.1 Q6.5 -7.2 8.1 -6.4 L12.7 -4.5 Q13.6 -3.6 12.4 -2.9 L7.2 -4 L6 -2.5 L8.7 -2.2 L11.4 -3 Q13 -2.5 11.1 -1.1 L8.5 .4 L6.5 2.4 L3.2 2.9 L-.6 2.1Z','M3.4 -2.3 l2.6 -.4 M4.9 .6 l2.5 -.5')}
    d,crease=drawings[kind]
    return group(ink(d,paint('skin'),.88)+line(crease,'#c48d7f',.65),f'translate({x} {y}) rotate({ang}) scale(1 {flip})')


def arm(male,state,side):
    elbow,wrist,kind,ang=ARMS[state][side]
    ex,ey=elbow; wx,wy=wrist
    shoulder=(96 if side==0 else 146,101 if side==0 else 99)
    sx,sy=shoulder
    cloth=paint('night' if male else 'silk')
    s,_,_=segment(shoulder,elbow,7.6 if male else 7.8,6.7,cloth,'#434359' if male else '#d8ad94')
    if not male:
        sign=-1 if side==0 else 1
        drape=24 if state in ('completed','idle') else 15
        s+=ink(f'M{ex+sign*4} {ey-3} Q{(wx+ex)/2+sign*2} {(wy+ey)/2-2} {wx} {wy-4} L{wx+sign*4} {wy+5} Q{wx+sign*8} {wy+18} {ex+sign*13} {max(ey,wy)+drape} Q{ex+sign*1.3} {max(ey,wy)+drape-1} {ex-sign*5} {ey+4}Z',cloth,1.3)
        s+=path(f'M{ex+sign*3} {ey+2} Q{wx+sign*1.5} {wy+10} {ex+sign*13} {max(ey,wy)+drape-1} Q{ex+sign*2} {max(ey,wy)+drape-3} {ex-sign*3} {ey+6}Z','#d1a68f')
        s+=line(f'M{ex+sign*10} {max(ey,wy)+drape-3} Q{wx+sign*7} {wy+13} {wx+sign*3} {wy+5}',GOLD,.95)
        s+=embroidery(ex+sign*3,max(ey,wy)+drape-5,.58,sign*29)
    fore,tr,length=segment(elbow,wrist,5.5,4.1 if male else 5.5,paint('plum' if male else 'jade'),'#3d3d55' if male else '#659a9d')
    s+=fore
    bands=ink(f'M{length-4.1} -5 L{length} -5 L{length} 5 L{length-4.1} 5Z',paint('gold'),.65)
    bands+=line(f'M{length*.27} -2.6 l{length*.34} -.2','#8d9d9f' if male else '#cbe4cf',.8)
    if male:
        for off in (.48,.62):
            bands+=line(f'M{length*off} -4.2 l-2.5 8.1','#a88d77',1.1)
    s+=group(bands,tr)
    # Opposing hands use an inward-facing palm. Matching clothing outlines hide seams.
    finger=hand(kind,wx,wy,ang,1 if side==0 or kind in ('offer','open','pinch') else -1)
    return s, finger


def instrument(x,y,size,male,broken=False):
    s=''
    if male:
        s+=ellipse(0,0,13.3,13.3,'#49536a',INK,1.1)+ellipse(0,0,11.5,11.5,'none',GOLD,1.45)+ellipse(0,0,8,8,'none','#81949d',.8)
        for a in range(0,360,30):
            s+=group(line('M0 -12 l0 2.1',PALE,.85),f'rotate({a})')
        s+=group(path('M0 -10 L2.6 -.9 L9 0 L2.4 1.8 L0 10 L-2 2.3 L-8.5 0 L-2.2 -1.7Z',paint('gold'),INK,.6)+path('M0 -9 L0 0 L-2 -1.5Z','#fff4cc'),'rotate(23)')
        s+=ellipse(0,0,1.5,1.5,'#a8d9cb',INK,.6)
    else:
        s+=moon(0,0,1.43,paint('gold'))
        s+=line('M-12 -4 Q-14 7 -4.4 10.8','#fff6d3',1.2)+star(3,-2,6,'#b5dfcb',10)+star(9,-11,2.8,PALE)
        s+=ellipse(-4,15,1.6,1.6,PALE,INK,.6)
    if broken:
        s+=path('M-2 -12 L1 -4 L-2 0 L3 4 L1.5 12 L4.2 3.6 L.2 -.4 L3 -4.5Z','#9b4459')
    return group(s,f'translate({x} {y}) scale({size})')


def folio(male):
    s = ink('M80 113 L98 108 Q109 108.5 117.5 116 L132.8 108 Q139.5 105.8 148.6 106.2 L143 129 Q130.2 128.8 117 137 Q105 129.8 91 132Z',paint('night'),1.55)
    s+=ink('M82.2 110 Q99.3 105 115.9 114.3 L118.3 134 Q104.8 126.2 91.8 128.8Z',paint('silk'),.92)+ink('M115.9 114.3 Q134.2 103.2 146.4 104.2 L140.4 125.6 Q127.1 125.4 118.3 134Z',paint('silk'),.92)
    s+=line('M86.2 112.6 Q101.2 110.1 112.5 116.4 M121 115.4 Q131.7 109.5 141.8 108.5 M92.5 125 Q103 123.8 113 128.3','#b7957b',.7)
    s+=line('M91.5 116.3 l5.1 3.8 3.2 -4.2 6.1 4.7 3 -2.5 M123 122 l4.8 -4.4 4.9 1.1 4.4 -6.5','#9a8077',.75)
    for x,y in ((91.5,116.3),(96.6,120.1),(99.8,115.9),(105.9,120.6),(127.8,117.6),(132.7,118.7),(137.1,112.2)):
        s+=ellipse(x,y,.85,.85,'#716775')
    s+=path('M117 116.3 Q118 126 120.7 136 L123.8 132.4 L125.8 133.2 L120 114.8Z',paint('coral'),INK,.5)
    if male:
        s+=line('M145 113 L125.8 125.4','#42384c',2.1)+line('M144.3 113.4 l-9.7 6.3',GOLD,.8)
    else:
        s+=path('M128.2 122.4 L146.8 101.2 Q149.3 99.5 149.5 101.6 L131 123.9 L126.2 127Z',paint('gold'),INK,.85)+path('M129.8 121.1 l2.9 1.1 -6.5 4.8Z','#363a50')
    return s


def familiar(male):
    # The companions share an observatory cat with contrasting coat colors.
    fur=paint('silver' if not male else 'night')
    s=ink('M124 132 Q139.6 139.2 146 130 Q149 123.5 144 123.2 Q140 123.5 140.4 127.1 Q138 123.6 141.2 120.7 Q146.5 117.4 150 123 Q154.3 132.4 143.6 139.5 Q135.4 143.5 122 139Z',fur,1.1)
    s+=ink('M108.1 127 Q107.3 119.2 114.1 114.9 Q123.7 111.4 131 119.5 Q135.3 124.7 132.7 133.6 Q132.3 137.4 129.2 138 Q125 139 117.2 136.6 Q113.6 140.4 109.3 138.7 Q106.8 137.4 108.2 134.9 Q105.2 132.3 108.1 127Z',fur,1.2)
    s+=ink('M102 114.7 L99.6 103.5 Q99.7 101.6 101.3 102.7 L109.2 107.8 Q114 105.9 118 107.3 L125.1 100.8 Q126 100.4 126.1 102.5 L125.3 113.5 Q128 117.5 125.2 123.1 Q120 129.1 113.1 127.8 Q106.2 129.2 101.3 123.4 Q98.8 119.8 102 114.7Z',fur,1.3)
    s+=path('M102.2 105.6 l4.2 3.3 -3 2.7Z M120.7 108.4 l3.5 -4.6 -.7 7Z','#db9a92')
    s+=line('M104.5 117.8 q2.5 -3.3 5 -.3 M117.1 116.5 q2.6 -3.3 5 -.2','#e6c394' if male else '#514956',1.15)
    s+=path('M111.6 119.4 l3 -.2 -1.2 1.8Z','#ca8982')+line('M113.3 121 q-1.2 2.3 -3.2 1.5 m3.2 -1.5 q1.2 1.7 3.5 .4','#886c76',.65)+star(113.5,111,2.8,PALE)
    s+=line('M106 121 l-7.4 -.9 M106.7 122.8 l-7.3 1.4 M121.2 119.4 l6.7 -1.6 M121 121.3 l7 .5','#a59191',.65)
    s+=line('M108.1 127 Q115.8 130.6 122.2 125.9','#ce847e',1.65)+ellipse(115,130.1,1.75,1.8,PALE,INK,.6)
    return s


def effects(male,state):
    s=''
    if state=='idle':
        s+=instrument(61,91,1.0,male)+star(41,88,3.8,PALE,8)+star(73,78,3, '#b1d7ce',12)
        s+=line('M46 99 Q48 104 54 105','#b7947b',.85)
    elif state=='working':
        s+=star(155,91,3.3,PALE)+star(157.4,98.1,1.5,'#a1c8be')
    elif state=='waiting':
        # A tiny sandglass hangs from a single curved chain to the left.
        glass=ink('M-5.2 -8.4 Q-5.4 -3 .1 -.4 Q-5.3 3 -4.6 8.3 L5.4 8.3 Q5.6 3.2 1.1 -.3 Q6 -4.3 5.3 -8.4Z','#d6e5d8',1)
        glass+=path('M-3.6 -5.6 L3.9 -5.6 Q3 -3.2 .6 -1.6Z M-3.7 7.7 Q-.5 3.9 .6 3.4 Q2.9 5 4.3 7.7Z',paint('amber'))
        glass+=line('M-6.2 -8.4 L6.5 -8.4 M-5.5 8.5 L6.5 8.5','#7c6264',2.2)+ellipse(.6,1.2,.55,.85,GOLD)
        s+=group(glass,'translate(72 83) rotate(-11)')+line('M66 70 Q69.5 63 78 61.5','#c3a282',.8)+star(79.5,61,2.5,PALE)
    elif state=='completed':
        s+=line('M45 80 Q34 72 41 62 M168 56 Q190 52 196 40','#d5ad70',1.15)
        s+=path('M48 70 C41 64 43 57 50 51 Q44 61 50 65Z',paint('gold'))
        for x,y,size,tilt,color in [(51,59,5,-15,PALE),(70,64,3,10,'#a9d5ce'),(37,76,2,10,'#eb9e8b'),(182,43,8,17,PALE),(195,60,4,18,'#8fbcb7'),(163,47,3.5,-8,'#eaa68d'),(187,71,2,10,PALE)]:
            s+=star(x,y,size,color,tilt)
    elif state=='failed':
        s+=instrument(177,120,.82,male,True)+path('M187 124 l5 1.9 -2.1 3.7Z','#dba281',INK,.7)+path('M183.3 132.1 l3.4 .6 -1.5 2.9Z','#c6b1a4',INK,.6)
        s+=line('M177 98 l-1.5 5 M183.5 99 l-2.2 4.2','#cc8b81',1.25)
    else:
        s+=path('M155 94 C151 88 145 93 149.6 98 Q152.4 100.8 155 102.2 Q160.2 96.7 159.3 93.5 Q158.4 89.7 155 94Z','#e5a291','#ad7881',.75)
        s+=star(167,93,2.6,PALE)
    return group(s,'','motes')


HEAD = {'idle':-3,'working':8,'waiting':-9,'completed':-6,'failed':12,'pet':7}
TORSO = {'idle':0,'working':3,'waiting':-2,'completed':-2,'failed':3.5,'pet':-2}
DESCRIPTIONS = {
 'idle':'welcoming a floating instrument into an open palm',
 'working':'leaning over an open star atlas',
 'waiting':'touching the chin beside a drifting hourglass',
 'completed':'throwing both hands into a shower of stars',
 'failed':'examining a cracked instrument with a worried frown',
 'pet':'cradling the observatory cat',
}


def stance(legs,state):
    # Pivot each leg under the costume hem for a genuinely different static stance.
    angles={'completed':(13,-4),'waiting':(-6,1),'working':(3,-3),'failed':(-3,4),'idle':(0,0),'pet':(-4,3)}
    left,right=angles[state]
    return (f'<g transform="rotate({left} 111 166)"><g clip-path="url(#left-leg)">{legs}</g></g>'
           +f'<g transform="rotate({right} 124 166)"><g clip-path="url(#right-leg)">{legs}</g></g>')


def navigator_cape(state):
    # The travelling cloak is cut on a diagonal. Its lining turns up at the windward tip.
    cape=ink('M100 92 Q91 90 85.4 102 C78.3 117 69.8 132.7 59.5 140.7 Q62.1 142.8 68.2 142.7 L60.1 149.8 Q76.3 154.7 94.7 143.8 Q102.2 139.2 106 128.4 L112 102.8Z',paint('amber'),1.55)
    cape+=path('M102.4 100.3 Q97.3 125.4 88.8 137.8 Q77.4 144.4 69.6 146.2 Q78 148.7 93.5 141.8 Q103.5 133 106.5 114Z','#bd8262')
    cape+=line('M63.6 148.2 Q77.7 151.7 91.2 143.3 Q102.4 136.3 105.1 126.2',PALE,1.25)
    cape+=line('M72.7 137.2 l7.3 -2.8 1.9 -5.4 6.4 -.5 4 -7.9','#836e75',.75)
    for x,y,size in ((72.7,137.2,1.7),(80,134.4,2),(81.9,129,1.4),(88.3,128.5,2.2),(92.3,120.6,2)):
        cape+=star(x,y,size,PALE)
    cape+=line('M86 110 Q82.4 120.2 76.8 128.9','#f7d3a0',.95)
    cape+=ink('M60.3 149.6 Q68.7 147.2 76.2 141.3 Q70.8 147.5 70 151.1Z',paint('plum'),.8)
    angle={'completed':8,'failed':-7,'working':-3,'waiting':2,'idle':0,'pet':-2}[state]
    return group(cape, f'rotate({angle} 98 98)')


def silk_train(state):
    silk=ink('M106 134 Q94.1 141.6 84.5 156.9 C75.3 170.5 60.4 178.8 50.1 172.8 Q54.9 181.6 65.4 179.8 L59.3 183.4 Q76.5 184.3 88.5 169.9 Q101.5 150.8 111.9 140.6Z',paint('jade'),1.2)
    silk+=line('M56 176.3 Q68.8 182.4 86.6 163.9 M91.3 157.8 Q99.9 145.6 107 141.3','#c3d3b9',1.05)
    tilt={'completed':12,'waiting':-6,'failed':-11,'working':2,'pet':-3,'idle':0}[state]
    return group(silk,f'rotate({tilt} 107 136)')


def render(name,state):
    male=name=='xingye'
    illustration=''
    if male:
        illustration+=scarf_tail(state)+navigator_cape(state)+man_lower(state)
    else:
        illustration+=long_hair_back()+silk_train(state)+woman_lower(state)
    upper=man_torso() if male else woman_torso()
    head=face(male,state)+(man_hair() if male else woman_hair())
    upper+=group(head,f'rotate({HEAD[state]} 122 90)')
    left,left_hand=arm(male,state,0)
    right,right_hand=arm(male,state,1)
    upper+=left+right
    if state=='working': upper+=folio(male)
    if state=='pet': upper+=familiar(male)
    upper+=left_hand+right_hand
    illustration+=group(upper,f'rotate({TORSO[state]} 119 139)')+effects(male,state)
    title=f'{name.title()} — {state}'
    desc=f'{name.title()}, {DESCRIPTIONS[state]}.'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240" role="img" aria-labelledby="title description" class="{state}">
<title id="title">{escape(title)}</title><desc id="description">{escape(desc)}</desc>
<metadata>Original AgentMoon artwork. MIT License. See characters/LICENSE.txt.</metadata>
<defs>{DEFS}</defs><style>{CSS}</style>
<g stroke-linecap="round" stroke-linejoin="round">{ellipse(121,221,63,6.5,paint('shadow'))}
{group(illustration,'','body')}</g>
</svg>\n'''


if __name__=='__main__':
    for name in ('wangshu','xingye'):
        folder=ROOT/name
        folder.mkdir(exist_ok=True)
        for state in STATES:
            (folder/f'{state}.svg').write_text(render(name,state),encoding='utf-8')
