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
    img = wash(rgb('c6dbe6','131c28'),
               (rgb('759ab1','0c131d'), .06, .20, .38, .58),
               (rgb('6a98a1','10232b'), .84, .94, .44, .38),
               (rgb('f2cfa8','5c3c24'), .80, .44, .30, .40),
               (rgb('e5eff5','1b2939'), .38, .44, .30, .42))
    # Layered optical rain-window bokeh discs; all sparse raindrops live in SVG so static & live stay unified.
    orbs = [
        (.80, .42, .22, rgb('f9dfb9','b87946'), .26 if dark else .42, .08 if dark else .12),
        (.68, .62, .14, rgb('f6cea1','c8864e'), .22 if dark else .34, .10 if dark else .16),
        (.88, .66, .16, rgb('fbe6c7','d8995e'), .24 if dark else .36, .09 if dark else .14),
        (.74, .24, .11, rgb('fff6e6','f2c58f'), .24 if dark else .38, .12 if dark else .18),
        (.92, .30, .13, rgb('f5d2ab','c4844c'), .20 if dark else .30, .08 if dark else .12),
        (.60, .46, .085, rgb('fff8ee','e8b882'), .18 if dark else .28, .09 if dark else .14),
        (.83, .53, .075, rgb('fff7e8','f6cf9b'), .26 if dark else .36, .14 if dark else .20),
        (.65, .33, .060, rgb('e4f1f8','4e7e98'), .20 if dark else .26, .10 if dark else .14),
        (.18, .32, .18, rgb('a6cadc','26455c'), .30 if dark else .30, .10 if dark else .10),
        (.28, .72, .15, rgb('b4d7e3','2a5266'), .28 if dark else .28, .10 if dark else .12),
        (.12, .66, .10, rgb('e8f4f8','44738d'), .22 if dark else .24, .10 if dark else .12),
        (.50, .78, .12, rgb('cce4ec','2c5368'), .22 if dark else .24, .08 if dark else .10),
        (.95, .50, .065, rgb('fff5e4','f2c790'), .22 if dark else .32, .12 if dark else .18),
    ]
    for ox, oy, rad, col, core_a, rim_a in orbs:
        d = np.hypot((X - ox) * 1.6, Y - oy) / rad
        disc = 1.0 / (1.0 + np.exp(np.clip((d - .92) * 5.2, -30, 30)))
        rim = np.exp(-((d - .88) / .22) ** 2)
        img = paint(img, col, disc * core_a + rim * rim_a)
    return img


def rain_overlay():
    drops = [
        (115, 540, 72, 2.3, 2.9, 1.1, 5.2, 0.76), (260, 380, 62, 2.0, 2.6, 3.8, 5.8, 0.64),
        (425, 760, 78, 2.4, 3.0, 2.4, 4.8, 0.80), (595, 440, 58, 1.9, 2.4, 0.6, 6.2, 0.56),
        (770, 840, 68, 2.2, 2.8, 4.3, 5.4, 0.66), (935, 330, 54, 1.8, 2.3, 2.9, 6.4, 0.52),
        (1110, 680, 74, 2.3, 2.9, 0.9, 5.0, 0.68), (1285, 420, 66, 2.1, 2.7, 3.4, 5.6, 0.72),
        (1455, 790, 82, 2.5, 3.1, 1.8, 4.6, 0.82), (1615, 510, 64, 2.1, 2.6, 4.9, 5.9, 0.70),
        (1755, 650, 76, 2.4, 3.0, 2.7, 5.1, 0.78), (1855, 390, 56, 1.9, 2.4, 0.3, 6.0, 0.60),
    ]
    def build(grad_id, bead_id):
        return ''.join(
            f'<g transform="translate({x} 0)" opacity="{op}">'
            f'<g class="drop" style="transform:translateY({ry0}px);animation-delay:-{delay}s;animation-duration:{dur}s">'
            f'<path d="M0 -{tlen} l1.05 {tlen} h-2.1 Z" fill="url(#{grad_id})"/>'
            f'<ellipse cx="0" cy="0" rx="{rx}" ry="{ry}" fill="url(#{bead_id})"/></g></g>'
            for x, ry0, tlen, rx, ry, delay, dur, op in drops
        )
    return f'<g class="fx-day" filter="url(#soft-drop)">{build("trail-day", "bead-day")}</g><g class="fx-night" filter="url(#soft-drop)">{build("trail-night", "bead-night")}</g>'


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
        if name != 'rain':
            pixels += (pixels-luminance)*.23
            if dark:
                pixels *= 1.16
            else:
                pixels = 255 - (255-pixels)*1.22
        veil = light(.50,.43,.23,.41)
        pixels = paint(pixels, rgb('ffffff','151821'), veil*(.09 if name == 'rain' and not dark else .14))
        pixels += rng.normal(0, .55 if name == 'rain' else .84, (H,W,1)).astype('f')
        output = BytesIO()
        Image.fromarray(pixels.clip(0,255).astype('uint8')).save(output, 'WEBP', quality=89)
        frames.append(b64encode(output.getvalue()).decode())
    # Fragment selection works in SVG image mode without a script or network request.
    if name == 'rain':
        svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">
<style>
.night, .light, .fx-night {{display:none}}
#night:target ~ .night, #night-live:target ~ .night {{display:block}}
#night:target ~ .day, #night-live:target ~ .day {{display:none}}
#night:target ~ .fx-day, #night-live:target ~ .fx-day {{display:none}}
#night:target ~ .fx-night, #night-live:target ~ .fx-night {{display:block}}
@media (prefers-reduced-motion:no-preference) {{
  :target[id$="live"] ~ .light {{display:block; animation: drift 18s steps(90) infinite alternate}}
  :target[id$="live"] ~ g .drop {{animation: rainFall 5.4s linear infinite}}
  @keyframes rainFall {{0% {{transform:translateY(-110px)}} 100% {{transform:translateY(1320px)}}}}
  @keyframes drift {{from {{opacity:.03;transform:translateX(-100px)}} to {{opacity:.09;transform:translateX(140px)}}}}
}}
</style>
<defs>
<filter id="soft-drop" x="-60%" y="-20%" width="220%" height="140%"><feGaussianBlur stdDeviation="0.45"/></filter>
<linearGradient id="trail-day" x2="0" y2="1"><stop stop-color="#4e6f84" stop-opacity="0"/><stop offset=".55" stop-color="#4e6f84" stop-opacity=".34"/><stop offset="1" stop-color="#3c5d72" stop-opacity=".72"/></linearGradient>
<linearGradient id="trail-night" x2="0" y2="1"><stop stop-color="#8cb6cc" stop-opacity="0"/><stop offset=".58" stop-color="#8cb6cc" stop-opacity=".28"/><stop offset="1" stop-color="#b8dced" stop-opacity=".66"/></linearGradient>
<radialGradient id="bead-day" cx=".36" cy=".32" r=".66"><stop offset="0" stop-color="#ffffff" stop-opacity=".96"/><stop offset=".54" stop-color="#7c9db0" stop-opacity=".72"/><stop offset="1" stop-color="#3b5c71" stop-opacity=".86"/></radialGradient>
<radialGradient id="bead-night" cx=".38" cy=".34" r=".65"><stop offset="0" stop-color="#edf8ff" stop-opacity=".92"/><stop offset=".60" stop-color="#7faac2" stop-opacity=".60"/><stop offset="1" stop-color="#a2cce0" stop-opacity=".76"/></radialGradient>
<radialGradient id="glint"><stop stop-color="#fff8ec"/><stop offset="1" stop-color="#fff8ec" stop-opacity="0"/></radialGradient>
</defs>
<g id="night"/><g id="night-live"/><g id="live"/>
<image class="day" width="{W}" height="{H}" href="data:image/webp;base64,{frames[0]}"/>
<image class="night" width="{W}" height="{H}" href="data:image/webp;base64,{frames[1]}"/>
<ellipse class="light" fill="url(#glint)" cx="1480" cy="480" rx="480" ry="320"/>
{rain_overlay()}
</svg>
'''
    else:
        overlay = glacier_rover() if name == 'glacier' else ''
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
