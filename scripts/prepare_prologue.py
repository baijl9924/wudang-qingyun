#!/usr/bin/env python3
"""Offline camera negatives for 一息入山. Not part of the site build.

python3 scripts/prepare_prologue.py /path/to/wudang_raw_assets
Requires Pillow, NumPy, cwebp and pdftocairo. Camera measurements are in original
JPEG pixels, before scaling. Colour is baked in display sRGB so the first HTML
paint, low-motion fallback and GPU film all share exactly the same print.
"""
from pathlib import Path
from xml.etree import ElementTree
from io import BytesIO
import argparse
import re
import subprocess
import tempfile

import numpy as np
from PIL import Image, ImageCms, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'public/real_v7/prologue_mix'
SOURCES = {
    3: 'p03_chenlian_denglifen.jpg', 4: 'p04_xianshan_panorama_liuguosheng.jpg',
    9: 'p09_yunwai_qingdu_luguoqing.jpg', 10: 'p10_dayue_taihe_lujialiang.jpg',
    29: 'p29_wudang_gongfu_2_yangxiaoning.jpg',
}


def plate(num, xywh, size):
    x, y, w, h = xywh
    with Image.open(RAW / SOURCES[num]) as src:
        assert src.width >= x + w and src.height >= y + h
        pic = src.crop((x, y, x + w, y + h))
        if num == 29:  # Original is Adobe RGB (1998), unlike the other four
            pic = ImageCms.profileToProfile(pic, ImageCms.ImageCmsProfile(BytesIO(src.info['icc_profile'])),
                                            ImageCms.createProfile('sRGB'), outputMode='RGB')
        pic = pic.resize(size, Image.Resampling.LANCZOS)
        return np.asarray(pic, dtype=np.float32) / 255


def write(name, img, q=88, half=False):
    if not isinstance(img, Image.Image):
        img = Image.fromarray(np.round(sat(img) * 255).astype('uint8'))
    if half:
        img = img.resize((img.width // 2, img.height // 2), Image.Resampling.LANCZOS)
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / 'negative.png'
        img.save(src, compress_level=1)
        target = DEST / (name + '.webp')
        subprocess.run(['cwebp', '-quiet', '-m', '6', '-q', str(q), '-sharp_yuv', str(src), '-o', str(target)], check=True)
        print(name, img.size, target.stat().st_size, flush=True)


def grid(size):
    w, h = size
    return (np.arange(w, dtype='f')[None, :] + .5) / w, (np.arange(h, dtype='f')[:, None] + .5) / h


def sat(v):
    return np.clip(v, 0, 1)


def ramp(a, b, v):
    t = sat((v - a) / (b - a))
    return t * t * (3 - 2 * t)


def rgb(hexcode):
    return np.frombuffer(bytes.fromhex(hexcode), dtype=np.uint8).astype('f') / 255


def luma(img):
    return img[..., 0] * .25 + img[..., 1] * .63 + img[..., 2] * .12


def mix(a, b, t):
    if isinstance(a, str): a = rgb(a)
    if isinstance(b, str): b = rgb(b)
    return a + (b - a) * t[..., None]


def light(c, t):
    return rgb(c) * t[..., None]


def blur(plane, radius):
    im = Image.fromarray((sat(plane) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(radius))
    return np.asarray(im, dtype='f') / 255


def curve(v, knots):
    return np.interp(v, *zip(*knots)).astype('f')


def dye(v, knots):
    stops = [(x, rgb(col)) for x, col in knots]
    return np.stack([curve(v, [(x, col[i]) for x, col in stops]) for i in range(3)], axis=-1)


def fractal(size, seed, octaves, base=(6, 4)):
    # Tileable scalar field. No runtime shader loops for turbulence.
    rng = np.random.default_rng(seed)
    w, h = size
    field = np.zeros((h, w), dtype='f')
    for i in range(octaves):
        tile = rng.standard_normal((base[1] * 2**i, base[0] * 2**i), dtype='f')
        pad = Image.fromarray(np.pad(tile, 2, mode='wrap'))
        field += np.array(pad.resize(size, Image.Resampling.BICUBIC, box=(2, 2, pad.width-2, pad.height-2))) * .63**i
    return (field - field.mean()) / field.std()


def field_print(name, img, depth, mist):
    # R: inverse depth (art direction, not surveyed DEM); G: atmospheric
    # transmission mask; B: dark keylines of the print, for grazing light.
    lum = luma(img)
    edge = sat((blur(lum, 3.2) - lum) * 5.7)
    write(name + '-field', np.stack([sat(depth), sat(mist), edge], axis=-1), 76, True)


def vapor():
    size = (1024, 512)
    # The lower bank of 云外清都 only; cross-lap the margins to avoid a seam.
    img = luma(plate(9, (0, 2020, 4480, 980), (1280, 640)))
    for axis, extent in [(0, 128), (1, 256)]:
        img = np.swapaxes(img, 0, axis)
        w = ramp(0, extent, np.arange(extent, dtype='f')[:, None])
        img[:extent] = img[-extent:] * (1-w) + img[:extent] * w
        img = np.swapaxes(img[:-extent], 0, axis)
    turbulence = fractal(size, 1612, 8)
    small = fractal(size, 180, 6, (17, 13))
    write('breath', np.stack([sat((img - .29) * 2.25), .50 + .155*turbulence, .5 + .16*small], axis=-1), 90)
    x,y = grid(size)
    bank = ramp(.35,.755,img + .039*turbulence+.021*small) * ramp(0,.30,y)*(1-ramp(.61,1,y))
    bank = Image.fromarray((sat(bank)*74).astype('uint8')).resize((896,320), Image.Resampling.LANCZOS)
    wisp = Image.new('RGBA', bank.size, '#dff5ff')
    wisp.putalpha(bank)
    write('wisp',wisp,80)


def daybreak(tall):
    crop = (1716, 120, 1728, 3072) if tall else (0, 176, 3840, 2160)
    size = (1152, 2048) if tall else (2560, 1440)
    name = 'tianzhu' + ('-tall' if tall else '')
    photo = plate(10, crop, size)
    x, y = grid(size)
    # Register foreground / middle ridge / horizon against a 1280px contact proof.
    u, v = (x*crop[2]+crop[0])*1280/5507, (y*crop[3]+crop[1])*1280/5507
    lum = luma(photo)
    sky_line = curve(u, [(0,450),(80,390),(190,228),(300,251),(378,231),(430,182),
                         (470,195),(505,156),(562,185),(581,164),(618,184),(660,235),
                         (677,213),(730,270),(795,314),(821,340),(895,391)])
    ridge_line = curve(u, [(0,660),(180,533),(248,427),(307,393),(340,357),(426,380),
                           (509,351),(548,310),(593,256),(616,265),(664,284),(682,317),
                           (750,371),(797,376),(851,410),(895,430)])
    sky = (1-ramp(-22, 64, v-sky_line)) * ramp(.47, .79, lum)
    ridge = ramp(-36, 38, v-ridge_line) * (1-ramp(.20, .49, lum))
    ridge = blur(ridge, 4.5)
    summit = np.exp(-((u-614)/140)**2-((v-307)/115)**2)
    layers = fractal(size, 714, 8, (5, 11))
    wisps = fractal(size, 132, 7, (8, 27))
    # Cool silver shadows. Don't desaturate the actual roofs into the mountain.
    ink = dye(lum, [(0,'041219'),(.096,'091c24'),(.20,'19343f'),(.34,'315564'),(.48,'527987'),
                     (.63,'79959b'),(.76,'98acac'),(.85,'b4bfb4'),(1,'ece1cb')])
    red = ramp(.036,.24,photo[...,0]-photo[...,1])
    ink += (photo - lum[...,None]) * (.31 + .65*red)[...,None]
    ink += light('fb462c', red * .38)
    ink += light('feaf61', summit * ridge * (ramp(.14,.52,lum)*.44 + red*.12))
    # A pale sun behind platinum vapour, soft angled shafts in the saddle.
    sx, sy, radius = (.777,.172,.029) if tall else (.824,.215,.037)
    dx, dy = (x-sx)*size[0]/min(size), (y-sy)*size[1]/min(size)
    dist = np.sqrt(dx*dx+dy*dy)
    halo = np.exp(-dist*2.7)
    haze = np.exp(-(dist*2.1)**2)
    atm = .15 * layers + .054 * wisps
    cloud = ramp(-.42, .36, atm+dy*.28)
    silk = dye(halo + (cloud-.5)*.34 + dy*.44,
               [(-.2,'203a4c'),(.025,'355367'),(.24,'648093'),(.40,'949c9c'),(.57,'dbbea1'),(.76,'f9c788'),(1,'ffe6b3')])
    silk += light('ffdfa0', .225 * np.exp(-dist*10))
    silk = mix(silk,'fffbe7',.98*(1-ramp(radius-.001, radius+.001, dist)))
    peak_behind = ramp(-28, 49, v-sky_line)
    backlight = (1-ridge*.94) * (halo * .31 + haze * .21)
    rays = np.sin(dx*46+dy*25+layers*.62) * .4 + np.sin(dx*98+dy*53) * .09
    ink += light('ffab57', backlight * (1 + rays*ramp(.16,.6,dy)*.36))
    ink += light('eec398', (.15 + layers*.05) * peak_behind * (1-ridge) * halo)
    out = mix(ink, silk, sat(sky*1.16))
    # Low-lying banks of photographic cloud. A second layer moves in front in GL.
    cut = (930, 2020, 1610, 980) if tall else (0, 2020, 4480, 980)
    bank_h = round(size[1]*(.38 if tall else .37))
    bank = luma(plate(9, cut, (size[0], bank_h)))
    bank = np.pad(sat((bank-.294)*2.38), ((size[1]-bank_h,0),(0,0)), mode='edge')
    low = ramp(.65,.985,y + .026*layers+.055*bank)
    fog = mix('183849','b1c1be', bank)
    fog += light('feb274',bank * .31 * x)
    out = mix(out, fog, low*(.20+.48*bank))
    # Negative space for lettering is photographic, never a rectangular scrim.
    if tall:
        shade = .86*ramp(.36,.75, y+.024*layers) + .25*ramp(.73,1,y)
    else:
        shade = (.76-.21*y)*(1-ramp(.08,.64,x+.021*layers)) + .46*ramp(.71,1,y)
    shade += .43*(1-ramp(-.08,.18,y)) + .33*ramp(.49,.805 if tall else .69,np.hypot(x-.51,y-.50))
    out = mix(out,'061724',sat(shade)*.91)
    out += light('8ac1c5',(.03*layers+.009*wisps) * (1-summit) * (1-sky) * (1-shade*.52))
    write(name, out, 90)
    field_print(name, photo, .08 + .23*(1-sky) + .33*ridge + .295*ramp(376,620,v),
                sat(.66*(1-ridge)*(1-sky) + .06 + .88*low)*(1-summit*.93))


def courtyard(num, tall):
    if num == 3:
        crop = (1536, 14, 1557, 2768) if tall else (48, 14, 4928, 2772)
    else:
        crop = (1880, 80, 2160, 3840) if tall else (0, 738, 4864, 2736)
    size = (1008,1792) if tall else (2304,1296)
    name = ('zixiao' if num == 3 else 'sleeve') + ('-tall' if tall else '')
    x, y = grid(size)
    img = plate(num, crop, size)
    lum = luma(img)
    u, v = (crop[0]+x*crop[2])/ (5184 if num==3 else 5906), (crop[1]+y*crop[3])/(2799 if num==3 else 3937)
    out = dye(lum, [(0,'06131b'),(.16,'132832'),(.31,'344850'),(.58,'8a8c87'),(.84,'d7c8af'),(1,'fff5db')])
    vermilion = ramp(.05,.28,img[...,0]-img[...,1])
    out += (img - lum[...,None]) * (.41 + vermilion*.42)[...,None]
    out += light('e75424', vermilion*.185)
    # Variable exposure in sunlit stone, smoke and white silk.
    sun = np.exp(-((u-(.76 if num==3 else .75))/.38)**2-((v-.26)/.52)**2)
    out += light('f9ab62', sun*(lum*.22+.068+.035*fractal(size, 77, 6)))
    shade = .22*(1-ramp(.02,.38,x))+.62*ramp(.62,1,y)+.47*(1-ramp(-.17,.27,y))
    out = mix(out, '061723', sat(shade))
    if num == 3:
        # Black robe over the slow white ranks. Keep the architecture rigid.
        fig = np.exp(-((u-.409)/.089)**4-((v-.665)/.212)**4)
        edge = ramp(.45,.64,v)*ramp(.025,.168,.19-lum)
        depth = .14 + .38*ramp(.40,.88,v) + .50*fig*edge
    else:
        # Diagonal from the forward wrist through the bun to the outstretched arm.
        fig = np.exp(-((u-.485+(v-.51)*.34)/.098)**4 - ((v-.574)/.233)**6)
        depth = .10 + .47*ramp(.29,.86,v) + fig*.44
    write(name, out, 83)
    field_print(name, img, blur(depth, 10), (1-fig)*sun*.6)


def valley():
    size = (2048,1152)
    x,y = grid(size)
    img = plate(4,(0,0,5632,3168),size)
    lum = luma(img)
    sky = dye(lum, [(0,'0c2631'),(.2,'193d49'),(.45,'627f83'),(.7,'a1b4b8'),(.9,'e1dad0'),(1,'f7e6c0')])
    sky += (img-lum[...,None])*.33
    sky += light('fec689', .23*np.exp(-((x-.45)/.35)**2-((y-.43)/.26)**2))
    sky = mix(sky,'55758c',.42*(1-ramp(0,.38,y)))
    # Fold the valley into a mirror. Leave the fold unbroken in the DOM fallback.
    yy = np.minimum(y,1.265-y)
    fold = np.round(sat(yy[:,0]*.997)*(size[1]-1)).astype('i')
    out = mix(sky[fold], '254652', ramp(.63,.96,y)*.68)
    write('mirror', out, 86)


def arch():
    # Gisling, CC BY 3.0. Rectified over the water, not an alpha key of
    # the whole photograph: cut out the three bays AND the trees at the sides.
    src = ROOT / 'public/real_v7/photos/xuanwu_gate.webp'
    img = np.asarray(Image.open(src).crop((220,64,1380,1024)), dtype='f') / 255
    shape = (1160,960)
    x,y = grid(shape)
    mask = Image.new('L', shape)
    draw = ImageDraw.Draw(mask)
    draw.polygon([(286,5),(884,5),(882,74),(858,132),(855,106),(955,111),(964,147),(1027,143),
                  (963,213),(968,221),(1045,219),(1041,278),(1143,268),(1090,331),
                  (1078,345),(1064,356),(1059,395),(1079,403),(1086,414),(1075,476),(1129,949),
                  (48,954),(49,757),(68,751),(98,479),(82,414),(102,397),
                  (110,381),(80,338),(25,292),(25,257),(123,276),(119,221),
                  (193,207),(197,218),(155,147),(226,149),(227,105),(326,121)],fill=255)
    for bay in [[(164,604),(325,604),(316,748),(293,751),(284,953),(129,954),(135,745),(146,740)],
                [(390,554),(420,556),(431,546),(458,550),(498,519),(655,516),(687,550),
                 (722,543),(728,553),(765,554),(771,749),(755,754),(755,860),(761,957),
                 (390,957),(398,764),(380,749)],
                [(823,612),(841,612),(850,601),(1006,600),(1026,750),(1006,751),(1016,957),
                 (856,957),(847,746),(831,746)]]:
        draw.polygon(bay,fill=0)
    for opening in [[(154,605),(160,591),(270,592),(272,600),(310,606)],
                    [(864,591),(995,589),(1003,596),(932,603),(860,600)]]:
        draw.polygon(opening, fill=0)
    alpha = np.asarray(mask, dtype='f')/255
    lum = luma(img)
    sky = ramp(.42,.94,lum)*(1-ramp(.15,.22,img[...,0]-img[...,2]))
    alpha *= 1-sky
    alpha = blur(alpha, .63)
    ink = dye(lum, [(0,'041320'),(.12,'1d2c31'),(.38,'767266'),(.65,'dbb879'),(1,'ffedc3')])
    plaque = ramp(.354,.37,x)*(1-ramp(.623,.644,x))*ramp(.266,.289,y)*(1-ramp(.363,.38,y))
    ink += (img-lum[...,None])*.6
    ink = mix(ink, dye(lum, [(0,'231d1a'),(.28,'57322a'),(.46,'b05737'),(.64,'f6bb72'),(1,'ffda9b')]), plaque*.74)
    ink += light('efc684', np.maximum(0,lum-blur(lum,3))*(.44+plaque*.74))
    # Preserve hue at silhouette edges when filtering straight alpha.
    write('xuanyue', np.concatenate([ink,alpha[...,None]],axis=-1), 90)


def brand():
    # Illustrator page 1, lower-right horizontal mark. Keep the 40 paths,
    # including the original letterforms, no page labels or font dependency.
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp)/'mark.svg'
        subprocess.run(['pdftocairo','-f','1','-l','1','-svg',str(RAW/'01_wudang_vi_logo.ai'),str(src)], check=True)
        paths = ElementTree.parse(src).getroot().findall('{*}path')
        assert len(paths) == 80, 'Check the Illustrator artboard before changing the selection'
        out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="598 519 425 137" fill="#fff9e9">',
               '<title>武当文旅 · Wudang Cultural Tourism</title>']
        for item in paths[40:]:
            d = re.sub(r'\d+\.\d+', lambda m: f'{float(m[0]):.2f}', item.get('d'))
            out.append(f'<path d="{d}"/>')
        (DEST/'wudang.svg').write_text('\n'.join([*out,'</svg>', '']), encoding='utf8')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('raw', type=Path)
    ap.add_argument('--only', choices=['tianzhu','people','mirror','breath','brand','arch'])
    args = ap.parse_args()
    RAW = args.raw
    DEST.mkdir(exist_ok=True, parents=True)
    if args.only in (None, 'brand'): brand()
    if args.only in (None, 'arch'): arch()
    if args.only in (None, 'breath'): vapor()
    if args.only in (None, 'tianzhu'):
        for vertical in (False, True): daybreak(vertical)
    if args.only in (None, 'people'):
        for vertical in (False, True):
            for number in (3,29): courtyard(number, vertical)
    if args.only in (None, 'mirror'): valley()
