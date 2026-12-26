"""Draws the "Hai Tac" display face from scratch (no third-party outlines) and writes haitac.woff2.
Caps-only, flared strokes, full Vietnamese coverage. Lowercase code points map to the caps.
Run: python build_font.py   (needs fonttools, brotli, skia-pathops)"""
import math, sys
from pathlib import Path
import pathops
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString

UPM, CAP = 1000, 700
V, VF = 156, 200          # vertical stem: waist, flared end
H, HF = 112, 150          # horizontal stroke: waist, flared end
TILT = 0.045              # cross strokes climb slightly to the right

def flare(t, p=2.7): return abs(2*t-1)**p

def stroke(points, width):
    """Ribbon around a polyline; width(t) is the full width at arc-length fraction t."""
    d = [0]
    for a, b in zip(points, points[1:]): d.append(d[-1] + math.dist(a, b))
    left, right = [], []
    for i, (x, y) in enumerate(points):
        a, b = points[max(0, i-1)], points[min(len(points)-1, i+1)]
        dx, dy = b[0]-a[0], b[1]-a[1]; n = math.hypot(dx, dy) or 1
        w = width(d[i]/d[-1])/2
        left.append((x-dy/n*w, y+dx/n*w)); right.append((x+dy/n*w, y-dx/n*w))
    return [left + right[::-1]]

def line(a, b, n=22): return [(a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n) for i in range(n+1)]
def stem(x, y0=0, y1=CAP, w=V, wf=VF, w1=None):
    e0, e1 = wf, wf if w1 is None else w1
    return stroke(line((x, y0), (x, y1)), lambda t: w + ((e0 if t < .5 else e1)-w)*flare(t))
def diag(a, b, w=V, wf=VF, w1=None):
    e0, e1 = wf, wf if w1 is None else w1
    return stroke(line(a, b), lambda t: w + ((e0 if t < .5 else e1)-w)*flare(t))
def bar(x0, x1, y, w=H, w0=None, w1=HF, tilt=TILT, cut=0):
    """Arm: w0 is the joined end, w1 the free, flared end."""
    w0 = w if w0 is None else w0; m = (x0+x1)/2
    pts = [(x, y+(x-m)*tilt) for x, _ in line((x0, 0), (x1, 0))]
    p = stroke(pts, lambda t: w + ((w0 if t < .5 else w1)-w)*flare(t, 2.2))[0]
    k = len(pts)
    if cut: p = [(x+(cut*(y1-pts[-1][1])/w1 if abs(x-x1) < 14 else 0), y1) for x, y1 in p]
    return [p]
def arc(cx, cy, rx, ry, a0, a1, wv=V, wh=H, w0=None, w1=None, n=60, k=2.25):
    """Superelliptic arc in degrees, vertical stress; optional flared ends."""
    pts = []
    for i in range(n+1):
        a = math.radians(a0+(a1-a0)*i/n); c, s = math.cos(a), math.sin(a)
        pts.append((cx+rx*math.copysign(abs(c)**(2/k), c), cy+ry*math.copysign(abs(s)**(2/k), s)))
    def width(t):
        a = math.radians(a0+(a1-a0)*t); w = wh+(wv-wh)*abs(math.cos(a))**1.5
        if w0 and t < .3: w += (w0-w)*((.3-t)/.3)**1.7
        if w1 and t > .7: w += (w1-w)*((t-.7)/.3)**1.7
        return w
    return stroke(pts, width)
def ring(cx, cy, rx, ry, wv=V, wh=H):
    n, k = 96, 2.2
    def loop(a, b): return [(cx+a*math.copysign(abs(math.cos(q))**(2/k), math.cos(q)), cy+b*math.copysign(abs(math.sin(q))**(2/k), math.sin(q))) for q in (2*math.pi*i/n for i in range(n))]
    return [loop(rx+wv/2, ry+wh/2)], [loop(rx-wv/2, ry-wh/2)]
def curve(ctrl, n=70):
    """Catmull-Rom through control points."""
    c = [ctrl[0]]+ctrl+[ctrl[-1]]; out = []
    seg = len(ctrl)-1; per = n//seg
    for i in range(seg):
        p0, p1, p2, p3 = c[i:i+4]
        for j in range(per+(i == seg-1)):
            t = j/per
            out.append(tuple(.5*((2*b)+(-a+cc)*t+(2*a-5*b+4*cc-d)*t*t+(-a+3*b-3*cc+d)*t**3) for a, b, cc, d in zip(p0, p1, p2, p3)))
    return out
def dot(cx, cy, r): return [[(cx, cy+r*1.12), (cx+r, cy), (cx, cy-r*1.12), (cx-r, cy)]]   # diamond nail head

G = {}   # name -> (contours, holes, advance)
def glyph(name, adv, *shapes, holes=()): G[name] = ([c for s in shapes for c in s], [c for s in holes for c in s], adv)

T = CAP - H/2; B0 = H/2
glyph('A', 720, diag((104, 0), (338, 690), 132, 176, 150), diag((616, 0), (376, 690), 164, 208, 170), bar(170, 560, 214, 100, 100, 100))
glyph('B', 660, stem(150), arc(318, 522, 158, 124, -90, 90, 150, 106), bar(150, 322, 646, 106, 106, 106, 0),
      bar(150, 340, 378, 124, 124, 124, 0), arc(334, 206, 196, 150, -90, 90, 166, 112), bar(150, 338, 56, 112, 112, 112, 0))
glyph('C', 660, arc(372, 350, 256, 296, 47, 313, 168, 112, 168, 150))
glyph('D', 710, stem(150), arc(318, 350, 270, 294, -90, 90, 168, 112), bar(150, 322, 644, 112, 112, 112, 0), bar(150, 322, 56, 112, 112, 112, 0))
G['Dcroat'] = (G['D'][0]+bar(6, 330, 366, 92, 128, 118, .03), [], 716)
glyph('E', 590, stem(150), bar(160, 520, 640, 104, 104, 168, .02, 26), bar(150, 476, 356, 98, 98, 138, .045), bar(160, 540, 58, 110, 110, 182, .01, -30))
glyph('F', 560, stem(150), bar(160, 520, 640, 106, 106, 174, .02, 26), bar(140, 466, 350, 98, 98, 142, .045))
glyph('G', 716, arc(372, 350, 256, 296, 49, 318, 168, 112, 168, 122), stem(584, 20, 356, 146, 190), bar(410, 650, 334, 96, 132, 128, .02))
glyph('H', 730, stem(150), stem(580), bar(150, 580, 356, 102, 102, 102))
glyph('I', 310, stem(155))
glyph('J', 470, stroke(curve([(322, 700), (320, 420), (316, 210), (250, 76), (120, 58), (40, 104)]), lambda t: V+(VF-V)*max(0, 1-t*4)**1.6 - 46*max(0, t-.55)/.45 + 70*max(0, t-.86)/.14))
glyph('K', 690, stem(150), diag((210, 318), (560, 690), 104, 104, 176), diag((288, 380), (600, 6), 160, 130, 208))
glyph('L', 550, stem(150), bar(160, 520, 58, 112, 112, 188, .01, -30))
glyph('M', 880, diag((140, 0), (176, 700), 122, 172, 150), diag((178, 690), (440, 120), 158, 176, 120), diag((702, 690), (440, 120), 118, 150, 110), diag((740, 0), (704, 700), 156, 206, 176))
glyph('N', 750, stem(140, w=124, wf=176), diag((142, 690), (608, 14), 164, 170, 150), stem(612, w=124, wf=176))
o, i = ring(380, 350, 270, 296, 168, 112); glyph('O', 760, o, holes=[i])
glyph('P', 620, stem(150), arc(318, 474, 186, 170, -90, 90, 162, 108), bar(150, 322, 644, 108, 108, 108, 0), bar(150, 322, 304, 108, 108, 108, 0))
glyph('Q', 780, o, stroke(curve([(392, 214), (500, 110), (610, 2), (736, -66)]), lambda t: 96+70*math.sin(math.pi*min(1, t*1.15))*.9), holes=[i])
glyph('R', 680, stem(150), arc(316, 486, 178, 158, -90, 90, 160, 108), bar(150, 320, 644, 108, 108, 108, 0), bar(150, 320, 328, 108, 108, 108, 0), diag((330, 330), (590, 4), 156, 130, 210))
glyph('S', 610, stroke(curve([(520, 566), (424, 636), (296, 648), (178, 604), (142, 500), (208, 412), (328, 362), (436, 300), (476, 196), (420, 92), (288, 50), (160, 66), (66, 144)], 144),
      lambda t: 112+62*math.exp(-((t-.5)/.17)**2)+56*max(0, 1-t/.13)**1.5+56*max(0, (t-.87)/.13)**1.5+20*math.exp(-((t-.27)/.08)**2)+20*math.exp(-((t-.73)/.08)**2)))
glyph('T', 640, stem(322, 0, 660), bar(36, 330, 636, 112, 178, 112, .02), bar(310, 606, 642, 112, 112, 178, .02))
glyph('U', 720, stroke(line((146, 706), (146, 300), 20)+[(361-215*abs(math.cos(a))**.86*(1 if a < math.pi/2 else -1), 300-244*math.sin(a)**.86) for a in (math.pi*q/40 for q in range(1, 40))]+line((576, 300), (576, 706), 20),
      lambda t: 160-34*t-26*math.exp(-((t-.5)/.13)**2)+42*max(0, 1-t/.2)**1.8+56*max(0, (t-.8)/.2)**1.8))
glyph('V', 690, diag((96, 700), (330, 22), 160, 206, 160), diag((598, 700), (362, 22), 126, 176, 140))
glyph('W', 980, diag((92, 700), (276, 22), 152, 200, 142), diag((492, 690), (304, 22), 110, 130, 126), diag((492, 690), (676, 22), 148, 150, 140), diag((890, 700), (704, 22), 116, 172, 126))
glyph('X', 700, diag((104, 700), (590, 0), 164, 212), diag((590, 700), (104, 0), 120, 178))
glyph('Y', 680, stem(340, 0, 340, V, VF, V), diag((86, 700), (330, 300), 152, 204, 140), diag((598, 700), (352, 300), 118, 178, 124))
glyph('Z', 630, bar(66, 556, 640, 112, 176, 112, .02), diag((500, 640), (120, 60), 146, 130), bar(74, 578, 58, 114, 114, 186, .02, -26))
# digits
o, i = ring(330, 350, 222, 296, 164, 112); glyph('zero', 660, o, holes=[i])
glyph('one', 470, stem(268), diag((262, 640), (84, 512), 104, 90, 148), bar(80, 456, 52, 104, 150, 150, 0))
glyph('two', 610, stroke(curve([(78, 540), (138, 622), (262, 652), (398, 618), (456, 512), (420, 396), (300, 254), (120, 82)], 110), lambda t: 116+58*math.exp(-((t-.5)/.17)**2)+56*max(0, 1-t/.14)**1.5), bar(66, 566, 58, 114, 126, 184, .02, -26))
glyph('three', 600, stroke(curve([(84, 586), (190, 646), (312, 648), (424, 594), (436, 480), (366, 396), (238, 372)], 110), lambda t: 112+50*math.exp(-((t-.62)/.17)**2)+50*max(0, 1-t/.15)**1.5),
      stroke(curve([(238, 376), (388, 360), (484, 282), (482, 164), (398, 74), (262, 48), (138, 66), (52, 132)], 120), lambda t: 104+62*math.exp(-((t-.42)/.18)**2)+54*max(0, (t-.86)/.14)**1.5))
glyph('four', 660, stem(448, 0, 700, 150, 192, 160), diag((420, 690), (76, 238), 108, 120, 112), bar(44, 624, 212, 106, 116, 152, 0))
glyph('five', 610, diag((158, 670), (124, 372), 104, 112), bar(116, 520, 640, 110, 110, 172, .03, 22),
      stroke(curve([(126, 382), (240, 430), (380, 414), (478, 324), (482, 196), (402, 88), (268, 50), (146, 68), (58, 132)], 130), lambda t: 106+64*math.exp(-((t-.5)/.18)**2)+54*max(0, (t-.86)/.14)**1.5))
o, i = ring(334, 222, 212, 168, 156, 108); glyph('six', 660, o, stroke(curve([(520, 660), (380, 636), (236, 540), (146, 390), (122, 230)], 90), lambda t: 104+56*t+66*max(0, 1-t/.18)**1.6), holes=[i])
glyph('seven', 580, bar(50, 530, 638, 114, 184, 112, .02), diag((468, 640), (236, 4), 128, 112, 196))
o1, i1 = ring(318, 510, 168, 138, 142, 104); o2, i2 = ring(318, 206, 214, 154, 158, 108); glyph('eight', 636, o1, o2, holes=[i1, i2])
o, i = ring(326, 478, 212, 168, 156, 108); glyph('nine', 660, o, stroke(curve([(140, 40), (280, 64), (424, 160), (514, 310), (538, 470)], 90), lambda t: 104+56*t+66*max(0, 1-t/.18)**1.6), holes=[i])
# punctuation
glyph('period', 270, dot(135, 74, 84)); glyph('comma', 270, dot(140, 74, 84), diag((166, 60), (92, -110), 74, 96, 40))
glyph('colon', 280, dot(140, 92, 80), dot(140, 420, 80))
glyph('exclam', 320, stroke(line((160, 700), (160, 236)), lambda t: 206-110*t), dot(160, 78, 88))
glyph('question', 540, stroke(curve([(66, 560), (136, 638), (262, 654), (392, 610), (430, 496), (366, 398), (276, 330), (258, 234)], 110), lambda t: 116+48*math.exp(-((t-.5)/.17)**2)+50*max(0, 1-t/.15)**1.5), dot(254, 78, 88))
glyph('hyphen', 400, bar(54, 346, 330, 104, 142, 142, .02)); glyph('endash', 560, bar(54, 506, 330, 100, 140, 140, .02))
glyph('slash', 480, diag((60, -40), (420, 740), 104, 142)); glyph('periodcentered', 280, dot(140, 350, 82))
glyph('quotesingle', 220, stroke(line((110, 710), (110, 470)), lambda t: 130-62*t)); glyph('quotedbl', 380, stroke(line((110, 710), (110, 470)), lambda t: 130-62*t), stroke(line((270, 710), (270, 470)), lambda t: 130-62*t))
glyph('parenleft', 370, arc(388, 340, 240, 440, 128, 232, 134, 60, 70, 70)); glyph('parenright', 370, arc(-18, 340, 240, 440, 52, -52, 134, 60, 70, 70))
oa, ia = ring(190, 536, 104, 108, 96, 76); ob, ib = ring(640, 164, 104, 108, 96, 76); glyph('percent', 830, oa, ob, diag((240, -10), (590, 710), 88, 112), holes=[ia, ib])
glyph('plus', 560, bar(60, 500, 330, 110, 140, 140, 0), stem(280, 112, 548, 110, 140)); glyph('multiply', 520, diag((90, 150), (430, 500), 106, 140), diag((90, 500), (430, 150), 106, 140))
glyph('space', 250)
# marks, drawn centred on x=0 and sitting above the cap line
M = {}
M['grave'] = stroke(line((-112, 902), (58, 758)), lambda t: 122-62*t)
M['acute'] = stroke(line((112, 902), (-58, 758)), lambda t: 122-62*t)
M['hook'] = stroke(curve([(-74, 882), (-22, 924), (52, 908), (66, 852), (14, 816), (-2, 758)], 60), lambda t: 62+30*math.exp(-((t-.45)/.2)**2)+18*max(0, 1-t/.2))
M['tilde'] = stroke(curve([(-158, 776), (-112, 852), (-52, 860), (16, 812), (74, 798), (132, 836), (160, 900)], 72), lambda t: 70+34*math.exp(-((t-.5)/.2)**2))
M['circumflex'] = stroke(line((-142, 772), (0, 872), 14)+line((0, 872), (142, 772), 14)[1:], lambda t: 78+16*(1-abs(2*t-1)))
M['breve'] = stroke(curve([(-136, 886), (-100, 806), (0, 774), (100, 806), (136, 886)], 72), lambda t: 72+12*math.sin(math.pi*t))
M['dotbelow'] = dot(0, -128, 78)
M['horn'] = stroke(curve([(-66, 0), (18, 26), (72, 84), (78, 172)], 40), lambda t: 92-10*t+34*max(0, t-.6)/.4)

def shift(c, dx=0, dy=0, s=1): return [[(x*s+dx, y*s+dy) for x, y in p] for p in c]
centre = dict(A=356, E=330, I=155, O=380, U=361, Y=340)
bases = {k: G[k] for k in centre}
o_h = shift(M['horn'], 640, 548); G['Ohorn'] = (G['O'][0]+o_h, G['O'][1], 800)
u_h = shift(M['horn'], 668, 600); G['Uhorn'] = (G['U'][0]+u_h, [], 800)
tones = ['grave', 'acute', 'hook', 'tilde', 'dotbelow']
def add(name, base, *marks):
    c, h, a = G[base]; G[name] = (c+[p for m in marks for p in m], h, a)
hats = {'A': [('circumflex', 'Acirc'), ('breve', 'Abreve')], 'E': [('circumflex', 'Ecirc')], 'O': [('circumflex', 'Ocirc')]}
for k, cx in centre.items():
    for t in tones: add(k+t, k, shift(M[t], cx, 0 if t == 'dotbelow' else 34 if k == 'A' else 12))
for k, hs in hats.items():
    cx = centre[k]
    for mark, name in hs:
        lift = 34 if k == 'A' else 12
        add(name, k, shift(M[mark], cx, lift))
        for t in tones:
            if t == 'dotbelow': add(name+t, name, shift(M[t], cx)); continue
            if mark == 'breve': tone = shift(M[t], cx, lift+(300 if t == 'tilde' else 290 if t != 'hook' else 292), .76); add(name+t, name, tone); continue
            if t == 'tilde': add(name+t, k, shift(M[mark], cx, lift+140, .82), shift(M[t], cx, lift+350, .76)); continue
            # Vietnamese convention: grave, acute and hook sit beside a smaller hat, so capitals stay compact.
            side = -1 if t == 'grave' else 1
            hat = shift(M[mark], cx-side*34, lift+176, .78)
            add(name+t, k, hat, shift(M[t], cx+side*(176 if t != 'hook' else 158), lift+236, .84))
for name, cx in (('Ohorn', 380), ('Uhorn', 361)):
    for t in tones: add(name+t, name, shift(M[t], cx))

def rounded(contour, r=13):
    """Soften sharp corners so cut ends read as carved, not vector-hard."""
    pts = [p for i, p in enumerate(contour) if math.dist(p, contour[i-1]) > .6]
    n = len(pts); out = []
    for i, p in enumerate(pts):
        a, b = pts[i-1], pts[(i+1) % n]
        u, v = (a[0]-p[0], a[1]-p[1]), (b[0]-p[0], b[1]-p[1]); lu, lv = math.hypot(*u), math.hypot(*v)
        turn = math.pi-math.acos(max(-1, min(1, (u[0]*v[0]+u[1]*v[1])/(lu*lv))))
        if turn < .42: out.append(p); continue
        q = min(r, lu*.45, lv*.45)
        s, e = (p[0]+u[0]/lu*q, p[1]+u[1]/lu*q), (p[0]+v[0]/lv*q, p[1]+v[1]/lv*q)
        out += [tuple((1-t)**2*s[k]+2*t*(1-t)*p[k]+t*t*e[k] for k in (0, 1)) for t in (0, .33, .67, 1)]
    return out
def simplify(pts, eps=.55):
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]; L = math.dist(a, b) or 1e-9
    k, d = max(((i, abs((b[0]-a[0])*(a[1]-p[1])-(a[0]-p[0])*(b[1]-a[1]))/L) for i, p in enumerate(pts[1:-1], 1)), key=lambda q: q[1])
    return simplify(pts[:k+1], eps)[:-1]+simplify(pts[k:], eps) if d > eps else [a, b]

def polygons(path):
    out, cur = [], []
    for verb, pts in path.segments:
        if verb == 'moveTo': cur = [pts[0]]
        elif verb == 'lineTo': cur.append(pts[0])
        elif verb in ('closePath', 'endPath'):
            if len(cur) > 2: out.append(cur)
    return out
def make(contours, holes):
    def to_path(cs):
        paths = []
        for c in cs:
            if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(c, c[1:]+c[:1])) < 0: c = c[::-1]
            p = pathops.Path(); pen = p.getPen(); pen.moveTo(c[0]); [pen.lineTo(q) for q in c[1:]]; pen.closePath(); paths.append(p)
        out = pathops.Path(); pathops.union(paths, out.getPen()) if paths else None
        return out
    solid = to_path(contours)
    if holes:
        res = pathops.Path(); pathops.difference([solid], [to_path(holes)], res.getPen()); solid = res
    solid.simplify(fix_winding=True, clockwise=True)
    pen = TTGlyphPen(None)
    for c in polygons(solid):
        area = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(c, c[1:]+c[:1]))/2
        if abs(area) < 120: continue
        c = rounded(c); h = len(c)//2
        c = simplify(c[:h+1])[:-1]+simplify(c[h:]+c[:1])[:-1]
        pen.moveTo(tuple(map(round, c[0]))); [pen.lineTo(tuple(map(round, p))) for p in c[1:]]; pen.closePath()
    return pen.glyph()

cmap = {}
simple = dict(space=' ', period='.', comma=',', colon=':', exclam='!', question='?', hyphen='-', endash='–', slash='/', periodcentered='·', quotesingle="'", quotedbl='"', parenleft='(', parenright=')', percent='%', plus='+', multiply='×',
              zero='0', one='1', two='2', three='3', four='4', five='5', six='6', seven='7', eight='8', nine='9', Dcroat='Đ')
for n, ch in simple.items(): cmap[ord(ch)] = n
for ch in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ': cmap[ord(ch)] = ch
cmap[0x2019] = 'quotesingle'; cmap[0x2014] = 'endash'; cmap[0xA0] = 'space'
row = dict(zip(['A', 'Acirc', 'Abreve', 'E', 'Ecirc', 'I', 'O', 'Ocirc', 'Ohorn', 'U', 'Uhorn', 'Y'],
   ['AÀÁẢÃẠ', 'ÂẦẤẨẪẬ', 'ĂẰẮẲẴẶ', 'EÈÉẺẼẸ', 'ÊỀẾỂỄỆ', 'IÌÍỈĨỊ', 'OÒÓỎÕỌ', 'ÔỒỐỔỖỘ', 'ƠỜỚỞỠỢ', 'UÙÚỦŨỤ', 'ƯỪỨỬỮỰ', 'YỲÝỶỸỴ']))
for base, chars in row.items():
    for ch, t in zip(chars, ['']+tones): cmap[ord(ch)] = base+t
for cp in list(cmap):
    lo = chr(cp).lower()
    if len(lo) == 1: cmap.setdefault(ord(lo), cmap[cp])

order = ['.notdef']+list(G)
glyphs = {'.notdef': make([[(60, 0), (60, 700), (440, 700), (440, 0)]], [[(120, 60), (380, 60), (380, 640), (120, 640)]])}
glyphs.update({n: make(c, h) for n, (c, h, a) in G.items()})
fb = FontBuilder(UPM, isTTF=True); fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics({n: (G[n][2] if n in G else 500, getattr(glyphs[n], 'xMin', 0) or 0) for n in order})
fb.setupHorizontalHeader(ascent=1080, descent=-240)
fb.setupNameTable(dict(familyName='Hai Tac Display', styleName='Regular', uniqueFontIdentifier='HaiTacDisplay-1.0', fullName='Hai Tac Display', psName='HaiTacDisplay-Regular', version='Version 1.0', copyright='Drawn in code for Ban Tau Hai Tac; no third-party outlines.'))
fb.setupOS2(sTypoAscender=1080, sTypoDescender=-240, sTypoLineGap=0, usWinAscent=1130, usWinDescent=240, sCapHeight=CAP, sxHeight=CAP, usWeightClass=400); fb.setupPost()
def cls(*ks): return '['+' '.join(n for n in G if any(n == k or (n.startswith(k) and (n[len(k):] in tones or n[len(k):] in ('circ', 'breve') or any(n == k+h+t for h in ('circ', 'breve') for t in tones))) for k in ks))+']'
A_, O_, U_, Y_, T_ = cls('A'), cls('O'), cls('U'), cls('Y'), 'T'
fea = f"""languagesystem DFLT dflt; languagesystem latn dflt;
@A={A_}; @O={O_}; @Y={Y_}; @R=[C G Q {O_[1:-1]}];
feature kern {{
 pos T @A -84; pos @A T -84; pos [V W] @A -92; pos @A [V W] -92; pos @Y @A -96; pos @A @Y -96; pos T @R -34; pos @R T -26; pos L T -96; pos L @Y -96; pos L [V W] -84;
 pos P @A -92; pos F @A -74; pos @A @R -30; pos @R @A -28; pos K @R -38; pos [V W] @R -34; pos @Y @R -46; pos R [T V W] -18; pos L @R -24; pos @R [V W] -24; pos @R @Y -36; pos D @A -28; pos Dcroat @A -28; pos J @A -26; pos S @A -8; pos X @R -34;
}} kern;"""
addOpenTypeFeaturesFromString(fb.font, fea)
here = Path(__file__).parent; out = here/'haitac.woff2'; fb.font.flavor = 'woff2'; fb.save(out); fb.font.flavor = None; fb.save(sys.argv[1]) if len(sys.argv) > 1 else None
print(len(G), 'glyphs', out.stat().st_size, 'bytes woff2')
