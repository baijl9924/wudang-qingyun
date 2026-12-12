#!/usr/bin/env python3
"""Draw the four-character title from original brush centre lines. Offline only.

Each knot is (x, y, brush pressure in design units). The individual hairs leave
trails on turns and dry out towards the tip, in particular on the final zhi.
No system or third-party font, outlining utility, or online service involved.
"""
from pathlib import Path
import math
import random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SCALE = 4
W, H = 1040, 282
ink = Image.new('L', (W * SCALE, H * SCALE))
draw = ImageDraw.Draw(ink)
random.seed(1612)


def stroke(*knots, dry=.14):
    xy = np.array(knots, dtype='f')
    curve = []
    for i in range(len(knots)-1):
        a,b,c,d = xy[max(i-1,0)], xy[i], xy[i+1], xy[min(len(knots)-1,i+2)]
        t = np.linspace(0, 1, max(12, round(math.dist(b,c)*1.5)), endpoint=False)[:,None]
        curve.append(b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a))))
    x, y, width = np.concatenate(curve).T
    nx, ny = np.gradient(y), -np.gradient(x)
    denom = np.maximum(.01, np.hypot(nx, ny))
    nx, ny = nx / denom, ny / denom
    # Nib leans to the right. Reduce the pressure slightly towards a sharp turn.
    n = np.linspace(0, 1, len(x))
    jitter = np.interp(n, np.linspace(0,1,27), [random.uniform(-.6,.6) for _ in range(27)])
    x = x + (105-y)*.108 + X
    y = y + Y
    width = np.maximum(0,width + jitter)
    for i in range(68):
        r = random.uniform(-.5, .5)
        spread = random.uniform(.92,1.08)
        offset = r * width * spread + random.uniform(-1.15,1.15) + jitter * random.random()
        xx = (x + (nx+.15*ny)*offset + random.uniform(-1.4,1.4))*SCALE
        yy = (y + (ny+.19*nx)*offset + random.uniform(-1.1,1.1))*SCALE
        a = random.uniform(0, .075)
        b = 1-random.random()**1.5 * dry * (.78+abs(r))
        mask = (n>a)&(n<=b)
        alpha = random.randint(190,255) if abs(r) > .43 else random.randint(234,255)
        draw.line(list(zip(xx[mask], yy[mask])), fill=alpha, width=random.randint(1,5))


# 青
X,Y=7,18
stroke((49,51,1),(61,54,10),(92,48,13),(146,33,11),(165,30,17),(181,35,5),(174,36,1))
stroke((59,78,1),(69,80,8),(116,68,11),(150,62,11),(166,64,3),(142,70,1))
stroke((98,5,1),(114,15,19),(119,26,20),(114,57,17),(109,93,10),(113,99,1))
stroke((10,119,1),(27,124,14),(54,114,16),(118,98,11),(197,82,15),(222,87,14),(234,94,2),(201,91,.2),dry=.42)
stroke((75,128,1),(83,139,20),(83,177,17),(74,219,15),(66,231,6),(64,213,.2))
stroke((79,140,4),(121,122,11),(155,111,13),(173,122,22),(170,142,17),(176,210,23),(166,235,19),(158,237,10),(127,205,.2),dry=.17)
stroke((81,165,1),(99,158,8),(132,146,14),(144,147,.5),(128,155,2),(89,185,.2),dry=.15)
stroke((80,193,1),(100,186,8),(130,174,14),(148,175,1),(103,195,.4),dry=.23)
# 云
X,Y=241,9
stroke((54,74,1),(68,75,12),(99,65,16),(145,49,17),(166,49,14),(176,54,4),(145,60,.4),dry=.34)
stroke((7,137,1),(19,143,18),(39,140,20),(96,124,9),(182,101,16),(212,99,21),(232,108,5),(174,109,.3),dry=.52)
stroke((108,121,1),(116,132,19),(100,155,18),(63,197,14),(46,208,21),(51,218,20),(101,201,10),(179,180,3),(195,176,.1),dry=.38)
stroke((138,150,.2),(155,161,9),(184,186,20),(202,212,24),(203,228,6),(183,209,.2),dry=.14)
# 问
X,Y=487,17
stroke((41,21,1),(62,31,17),(78,49,20),(75,60,5),(51,48,.2))
stroke((31,70,1),(44,87,18),(45,142,18),(39,207,22),(32,226,3),(29,201,1),dry=.32)
stroke((93,46,1),(109,48,14),(154,35,11),(191,21,15),(207,29,25),(207,48,19),(201,98,12),(212,201,25),(207,226,24),(198,235,15),(156,198,.2),dry=.19)
stroke((79,106,.1),(94,118,17),(103,161,12),(106,176,4),(97,166,.1))
stroke((96,119,3),(147,96,14),(161,101,19),(155,120,13),(143,147,9),(141,151,1))
stroke((98,164,.2),(115,155,12),(150,145,11),(163,146,5),(121,160,.1),dry=.26)
# 道
X,Y=726,4
stroke((96,35,.2),(119,49,15),(127,64,14),(122,69,4),(106,59,.6))
stroke((190,11,.1),(198,23,20),(183,42,19),(156,70,.5))
stroke((67,97,.1),(79,101,9),(117,92,10),(209,68,17),(231,71,7),(225,74,1),(188,80,.2),dry=.39)
stroke((152,82,.1),(156,94,13),(128,129,.4))
stroke((104,114,.2),(111,126,17),(118,186,17),(116,202,6),(110,186,.3))
stroke((112,126,.5),(158,111,10),(190,103,12),(199,113,21),(197,150,14),(197,186,18),(189,195,7),(174,181,.1))
stroke((116,147,.4),(151,136,10),(171,134,1),(149,141,.5),(120,164,.1))
stroke((119,167,.3),(156,156,11),(174,155,.1),(132,169,.1))
stroke((116,190,.1),(143,181,9),(189,172,10),(181,178,.1))
stroke((10,51,.2),(35,60,15),(48,75,20),(43,86,6),(26,78,.1))
stroke((1,142,.1),(14,146,10),(46,125,14),(55,132,19),(40,163,11),(60,188,14),(44,212,8),(24,218,.1))
stroke((0,226,.1),(12,231,22),(28,219,18),(59,208,11),(99,212,10),(174,235,28),(223,243,22),(269,227,7),(303,207,.2),dry=.35)

# Grain follows the brush coverage instead of covering the negative space.
shape = ink.height, ink.width
rng = np.random.default_rng(72)
alpha = np.asarray(ink, dtype='f')
alpha = np.minimum(255, np.maximum(0, alpha*1.10 + rng.normal(0,16,shape))).astype('uint8') * (alpha>1)
mask = Image.fromarray(alpha).filter(ImageFilter.GaussianBlur(.49*SCALE/4))
mask = mask.resize((round(W*1.5),round(H*1.5)),Image.Resampling.LANCZOS)
im = Image.new('RGBA', mask.size, (255,247,225,255))
im.putalpha(mask)
im.save(Path(__file__).resolve().parents[1]/'public/real_v7/prologue_mix/qingyun.webp',
        method=6,quality=95,alpha_quality=74)
