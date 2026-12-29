"""Draw the mobile instrument faces at their native pixel scale (Pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw

# Five 48px rows. Rows two and three each contain two square switch faces.
atlas = Image.new("RGBA", (96, 240))
ink = "#020713"
shade = "#091426"
edge = "#283f5a"
light = "#576c81"
glint = "#91a0a9"


def plate(box, cut, fill, top=None, bottom=None):
    """Stepped bevels lit from above, with a dark return on the right."""
    x, y, r, b = box
    path = [(x, y+cut), (x+cut, y), (r-cut, y), (r, y+cut),
            (r, b-cut), (r-cut, b), (x+cut, b), (x, b-cut)]
    draw.polygon(path, fill)
    if top:
        draw.line(path[:3], top)
        draw.line([path[-1], path[0]], top)
    if bottom:
        draw.line(path[3:], bottom)


def bolt(x, y):
    draw.rectangle((x-1, y-1, x+1, y+1), ink)
    draw.point((x, y-1), glint)
    draw.point((x, y), edge)
    draw.point((x-1, y), light)


def switch(wide=False, down=False, counter=False, spent=False):
    global draw
    width = 96 if wide else 48
    panel = Image.new("RGBA", (width, 48))
    draw = ImageDraw.Draw(panel)
    right = width-5
    # The clear margin is still part of the button's hit area.
    plate((3, 4, right+1, 44), 5, ink)
    plate((4, 4, right, 42), 4, edge, light, shade)
    plate((5, 5, right-1, 40), 4, "#172940", "#364f6a", "#101f32")
    draw.line((11, 4, 17, 4), glint)
    draw.line((right-14, 4, right-10, 4), "#738599")
    plate((7, 7, right-3, 39), 3, "#010612", "#050b16", "#44576c")
    if counter:
        plate((8, 8, right-4, 38), 2, "#030c17", "#071521", "#0f2535")
        draw.line((11, 20, right-7, 20), "#173349")
        return panel
    if wide:
        for x in (7, right-3):
            for y in (8, 38):
                bolt(x, y)
        # Recessed brass guard and two worn safety bands.
        plate((10, 6, right-6, 39), 3, "#3b3326", "#a58b60", "#63523a")
        plate((11, 7, right-7, 38), 2, ink)
        for x in (16, 20, right-20, right-16):
            draw.line((x, 6, x+1, 6), "#ddba7d")
    left = 12 if wide else 8
    end = width-left-1
    y = 10 if down else 8
    face = "#271e18" if down else "#0a192a"
    rim = "#b2894b" if down else "#344e67"
    plate((left, y, end, 37), 3, face, rim, "#060e1a")
    plate((left+1, y+1, end-1, 35), 2, face, "#654429" if down else "#152b42", shade)
    if not down:
        for i, tone in enumerate(["#162a40", "#14273b", "#102237", "#0d1d30"]):
            draw.line((left+2, y+2+i, end-2, y+2+i), tone)
    if wide:
        for j in range(3):
            draw.line((end-6, 19+j*4, end-3, 19+j*4), "#030914")
            draw.line((end-6, 20+j*4, end-3, 20+j*4), "#3c4651")
    if wide or spent or down:
        x = left+5 if wide else left+2
        draw.rectangle((x-1, 15, x+2, 30), ink)
        draw.rectangle((x, 16, x+1, 29), "#b85739" if spent else "#ffb53b" if down else "#96622d")
        if down:
            draw.line((x, 17, x, 28), "#fff2ad")
    return panel


atlas.paste(switch(wide=True), (0, 0))
atlas.paste(switch(wide=True, down=True), (0, 48))
atlas.paste(switch(), (0, 96))
atlas.paste(switch(down=True), (48, 96))
atlas.paste(switch(counter=True), (0, 144))
atlas.paste(switch(spent=True), (48, 144))

# Shared plate for the two roof switches. Each half remains a 44px target.
roof = Image.new("RGBA", (96, 48))
draw = ImageDraw.Draw(roof)
plate((4, 7, 91, 40), 5, ink)
plate((5, 8, 90, 38), 4, "#14263c", light, "#081222")
plate((7, 9, 88, 36), 3, "#1c314b", "#253d56", edge)
for x in (10, 85):
    bolt(x, 14)
    bolt(x, 31)
for x in (13, 51):
    plate((x, 11, x+31, 35), 3, ink, "#050e1b", "#43566b")
    plate((x+1, 12, x+30, 33), 2, "#0b1828", edge, shade)
draw.line((47, 11, 47, 35), shade)
draw.line((48, 11, 48, 35), edge)
atlas.paste(roof, (0, 192))
atlas.save(Path(__file__).resolve().parents[2] / "assets/icons/cockpit-switches.png", optimize=True)
