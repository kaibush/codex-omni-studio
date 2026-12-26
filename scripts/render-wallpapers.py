"""Bake the Studio day/night wallpapers with Python 3, numpy and Pillow (WebP).
Run from the repo root. Only small SVG overlays animate in the browser.
"""
from base64 import b64encode
from io import BytesIO
from pathlib import Path
import sys
import numpy as np
from PIL import Image

W, H = 1920, 1200
X, Y = np.meshgrid(np.arange(W, dtype='f') / W, np.arange(H, dtype='f') / H)
ART = Path('packages/packager/artwork/illustrations')


def rgb(day, night):
    return np.array(list(bytes.fromhex(night if dark else day)), dtype='f')


def paint(base, tint, amount):
    return base + (tint - base) * np.clip(amount, 0, 1)[..., None]


def bell(x):
    return np.exp(-x * x)


def light(x, y, w, h):
    return bell((X - x) / w) * bell((Y - y) / h)


def wash(base, *lights):
    canvas = np.empty((H, W, 3), 'f')
    canvas[:] = base
    for color, x, y, w, h in lights:
        canvas = paint(canvas, color, light(x, y, w, h))
    return canvas


def noise(w, h):
    field = rng.normal(size=(h, w)).astype('f')
    return np.asarray(Image.fromarray(field).resize((W, H), Image.Resampling.BICUBIC))


def rain():
    img = wash(rgb('dee7ed','28394b'),
               (rgb('789dae','294459'), .06, .24, .36, .63),
               (rgb('f5d9ba','916b5e'), .78, .36, .29, .37),
               (rgb('659497','183237'), .86, .95, .38, .33),
               (rgb('e1eff6','244259'), .51, .5, .27, .5))
    # Out-of-focus light behind a sheet of glass.
    for _ in range(18):
        x, y = rng.uniform(.62, 1.06), rng.uniform(.08, .73)
        radius = rng.uniform(.012, .084)
        glow = bell(np.hypot((X-x)*1.6, Y-y) / radius)
        img = paint(img, rgb('fffbeb','edb682'), np.minimum(.24, glow*.45))
    # Refracted sky, lower caustic and a narrow specular rim for each droplet.
    for _ in range(394):
        x, y = rng.uniform(size=2)
        if rng.random() < .70 * np.exp(-((x-.5)/.175)**4):
            continue
        r = min(28, 2 + rng.exponential(7))
        left, top = int(x*W), int(y*H)
        dx, dy = int(r*2), int(r*2.6)
        area = np.s_[max(0,top-dy):top+dy, max(0,left-dx):left+dx]
        v = (Y[area]-y)*H/(r*rng.uniform(1,1.45))
        u = (X[area]-x)*W/r + .09*v
        dist = np.hypot(u*(1-.12*v), v)
        a = bell((dist-1.04)/.13) * (.25+.25*v)
        lens = paint(img[area], rgb('405f70','0b1724'), a)
        lens = paint(lens, rgb('2b495d','040e15'), .38+.14*u+.17*v)
        lens = paint(lens, rgb('ffffff','98cada'), .87*bell((v-.48)/.49)*bell((u-.2)/.64))
        lens = paint(lens, rgb('ffffff','c1dbf1'), bell((v+.56)/.13)*bell((u+.36)/.27)*1.6 + .46*bell((dist-.93)/.06))
        img[area] = paint(img[area], lens, np.minimum(1, (1.1-dist)*r*.7))
    return img


def wind():
    img = wash(rgb('dfebe6','283c42'),
               (rgb('a3c4c7','3c6471'), .13, .14, .36, .52),
               (rgb('fff8dd','695f42'), .8, .35, .34, .4),
               (rgb('86afa0','1e4442'), .86, .93, .61, .4))
    # Fine fibres follow a continuous flow, fading in and out of focus.
    for i in range(4):
        t = Y - .45 - .095*i + .24*np.sin(X*3.9+2.95+i*.24) + (.37-.16*i)*(X-.5)**2
        lines = np.interp(t, np.linspace(-1,1,3600), rng.normal(size=3600)).astype('f')
        lines *= bell((t-.04)/.075)
        img = paint(img, rgb('437f70','133c35'), bell((t-.08)/.115)*.67)
        img = paint(img, rgb('faffdf','a1c795'), bell(t/.038)*.64 + lines*.12)
        img = paint(img, rgb('e3f4b0','668c72'), bell((t+.02)/.006)*.36)
    return paint(img, rgb('e0f0dc','264a44'), .65*light(.53,.42,.28,.5))


def tide():
    img = wash(rgb('c2e3e3','234956'),
               (rgb('6eaec5','214362'), .18, .84, .51, .57),
               (rgb('f5dbbb','896050'), .86, .18, .41, .34),
               (rgb('d2f2ef','244759'), .49, .31, .44, .45))
    # A shallow wave viewed at grazing incidence, with soft reflected bands.
    w = noise(9, 30)*.012 + noise(23, 82)*.004 + noise(63, 180)*.0015
    for i in range(4):
        t = Y-.45-.14*i-.14*np.sin(4*X+i*.53)-.08*np.sin(7*X+i*.32)+w
        img = paint(img, rgb('388b98','0e273b'), bell((t-.046)/.066)*.53)
        img = paint(img, rgb('ffffff','7dbbc7'), bell(t/.018)*.54 + bell((t+.024)/.005)*.25)
    return img


def wild():
    img = wash(rgb('eadbda','463449'),
               (rgb('c0c9de','313a5c'), .19, .07, .42, .42),
               (rgb('ffefc9','cc7659'), .74, .51, .43, .22),
               (rgb('ffe4cc','423353'), .44, .41, .36, .45))
    for i in range(5):
        crest = .55 + i*.084 + (.065+i*.017)*np.sin(X*(4+i*.51)+i*1.75)
        t = Y-crest
        ridge = paint(rgb('b5827a','593647'), rgb('725d78','1b203b'), .18*i+.28*np.sin(5*X+i))
        ridge = paint(ridge, rgb('ffddae','ad6258'), bell((t+.013)/.112)*(.54+.37*np.cos(X*6+i)))
        img = paint(img, ridge, .53+.5*np.tanh(t/(.009-.0018*i)))
    return img


def mountains(ice=False):
    if ice:
        img = wash(rgb('91b9dc','193053'),
                   (rgb('acede4','33787f'), .3, .05, .37, .53),
                   (rgb('ffe6da','8a7495'), .81, .4, .34, .34),
                   (rgb('dceeff','375476'), .48, .44, .57, .29))
        for i in range(3):
            d = Y-.23-.041*i+.25*np.sin(X*3.7+i*.32-.5)
            img = paint(img, rgb('f2fffe','66bdb4'), .3*bell(d/.052))
    else:
        img = wash(rgb('aec1c7','304258'),
                   (rgb('edc7ac','976f67'), .33, .31, .38, .41),
                   (rgb('fff6df','8b7e72'), .45, .48, .56, .18))
    for i in range(5):
        rough = 0
        for k in range(5):
            count = 13 << k
            rough += np.interp(X[0], np.linspace(0,1,count), rng.normal(size=count)) * (.62**k)
        ridge = (.405+.089*i + .094*np.sin(6*X[0]+i*2) - .024*rough).astype('f')
        if ice:
            ridge += .085 - .29*(2*X[0]-1)**2
        # Soften the contours and let the fog pool along the valley floor.
        kernel = bell(np.arange(-24,25)/(4 if ice else 8))
        kernel /= kernel.sum()
        ridge = np.convolve(np.pad(ridge,24,mode='edge'), kernel, mode='valid').astype('f')
        d = Y-ridge
        if ice:
            facet = np.gradient(ridge)*800
            shade = np.clip(.5+.55*np.tanh(facet),0,1)
            grain = np.interp(X+Y*.17, X[0], shade).astype('f')
            tint = paint(rgb('5787b5','243957'),rgb('f8fcff','7e95b7'),.24*shade + .34*grain+.32*np.sin(20*X+i)+.25)
            mist = rgb('bddcef','3e5f81')
        else:
            tint = rgb('375966','0f2034')
            mist = rgb('f1f3ee','6d7d8d')
        layer = paint(tint, mist, 1-.18*(i+1)*bell((d*.36+Y*.64-.4-.09*i)/.12))
        img = paint(img, layer, .5+.5*np.tanh(d/.0025))
    if not ice:
        return img
    slope = Y-.66+.058*np.sin(5*X+1)
    snow = paint(rgb('fbfdff','728aaf'),rgb('a0c3e1','1c3457'),.13+1.95*slope+.07*noise(10,85))
    img = paint(img, snow, np.clip(slope*540,0,1))
    return img


def glacier_rover():
    # Equally spaced x coordinates make the tread reveal linear. Sample the same
    # cubic for the chassis so the wheels follow both bends on narrow crops.
    route = [(1170, 891), (1030, 858), (890, 906), (750, 815)]
    def pose(i):
        t = i/10
        weights = ((1-t)**3, 3*(1-t)**2*t, 3*(1-t)*t*t, t**3)
        x, y = (sum(w*v for w, v in zip(weights, coords)) for coords in zip(*route))
        return f'translate({x:.0f}px,{y:.1f}px) scale({1.06-.38*t:.2f})'

    frames = [f'{10*i}% {{transform:{pose(i)}}}' for i in range(11)]
    path = 'M%d %d C%d %d %d %d %d %d' % tuple(v for pair in route for v in pair)
    return (Path(__file__).with_name('glacier-rover.svg').read_text()
            .replace('ROUTE_PATH', path).replace('ROUTE_FRAMES', '\n      '.join(frames))
            .replace('REST_POSE', pose(2)))


def orbit():
    img = wash(rgb('c4bfdf','262441'),
               (rgb('fde6db','985e71'), .12,.84,.38,.54),
               (rgb('f7f5fa','35354f'), .48,.47,.41,.53),
               (rgb('889aca','171931'), .9,.2,.47,.57))
    dist = np.hypot((X-.72)*1.6,Y-1.61)-1.063
    img = paint(img, rgb('fff6eb','a794ce'), bell(dist/.105)*.8)
    img = paint(img, rgb('ffffff','fff5ec'), bell(dist/.008)*.95)
    body = paint(rgb('8e8cbd','121429'),rgb('ffdfcd','725881'),light(.39,.47,.31,.29))
    img = paint(img,body,np.clip(-dist*390,0,1))
    return paint(img,rgb('faf9ff','afc2ff'),bell((dist+.03)/.105)*.49)


scenes = dict(rain=rain, wind=wind, tide=tide, wild=wild, rail=mountains,
              glacier=lambda: mountains(True), orbit=orbit)
for name in sys.argv[1:] or scenes:
    frames = []
    for dark in (False, True):
        rng = np.random.default_rng(87)
        pixels = scenes[name]()
        # Keep details within the middle third between both desktop panels.
        # The host composites at 68% over the canvas in vivid mode.
        luminance = pixels.mean(axis=2, keepdims=True)
        pixels += (pixels-luminance)*.23
        if dark:
            pixels *= 1.16
        else:
            pixels = 255 - (255-pixels)*1.22
        veil = light(.50,.43,.23,.41)
        pixels = paint(pixels, rgb('ffffff','151821'), veil*.14)
        pixels += rng.normal(0, .84, (H,W,1)).astype('f')
        output = BytesIO()
        Image.fromarray(pixels.clip(0,255).astype('uint8')).save(output, 'WEBP', quality=89)
        frames.append(b64encode(output.getvalue()).decode())
    # Fragment selection works in SVG image mode without a script or network request.
    # A few short trails on the outside of the glass, only in live mode.
    overlay = glacier_rover() if name == 'glacier' else ''
    if name == 'rain':
        for x, y, delay in [(352, 204, 3), (1380, 615, 8), (1207, 75, 0), (554, 728, 5)]:
            overlay += f'<path class="drop" style="animation-delay:-{delay}s" d="M{x} {y}l-2 56" stroke="url(#trail)" stroke-width="3" stroke-linecap="round"/>'
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">
<style>
.night, .light, .drop {{display:none}}
#night:target ~ .night, #night-live:target ~ .night {{display:block}}
#night:target ~ .day, #night-live:target ~ .day {{display:none}}
@media (prefers-reduced-motion:no-preference) {{
  :target[id$="live"] ~ .light {{display:block; animation: drift 18s steps(90) infinite alternate}}
  :target[id$="live"] ~ .drop {{display:block; animation: fall 11s steps(100) infinite}}
  @keyframes fall {{0%,46% {{opacity:0}} 9% {{opacity:.65;transform:translateY(12px)}} 45%,100% {{opacity:0;transform:translateY(234px)}}}}
  @keyframes drift {{from {{opacity:.035;transform:translateX(-140px)}} to {{opacity:.15;transform:translateX(190px)}}}}
}}
</style>
<defs><linearGradient id="trail" x2="0" y2="1"><stop stop-color="white" stop-opacity="0"/><stop offset="1" stop-color="white"/></linearGradient><radialGradient id="glint"><stop stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient></defs>
<g id="night"/><g id="night-live"/><g id="live"/>
<image class="day" width="{W}" height="{H}" href="data:image/webp;base64,{frames[0]}"/>
<image class="night" width="{W}" height="{H}" href="data:image/webp;base64,{frames[1]}"/>
<ellipse class="light" fill="url(#glint)" cx="1280" cy="610" rx="530" ry="325"/>
{overlay}
</svg>
'''
    filename = 'glacier-route.svg' if name == 'glacier' else name+'-vista.svg'
    (ART / filename).write_text(svg)
    print(name, len(svg), flush=True)
