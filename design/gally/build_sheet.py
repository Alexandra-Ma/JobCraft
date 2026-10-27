"""Assemble les frames peintes de Gally en une planche pour `public/gally/`.

Les trois dossiers n'ont ni la même toile ni la même échelle : chaque série est
mise à l'échelle pour que Gally assise ait partout la même hauteur, centrée sur
sa tête et posée sur le bas de la case.

    python3 design/gally/build_sheet.py
"""

from pathlib import Path

from PIL import Image

HERE = Path(__file__).parent
OUT = HERE.parent.parent / "public" / "gally" / "gally.webp"

# Une case de 216 px, affichée à 108 px (×2 pour les écrans haute densité).
CELL = 216
SEATED_HEIGHT = 180
BOTTOM_MARGIN = 8

# Pour chaque série : la frame où Gally est assise, qui sert d'étalon.
SERIES = {"sleeping": 16, "awakening": 6, "tail": 1}

# Les lignes de la planche : (série, première frame, dernière frame) bout à bout.
ROWS = [
    [("sleeping", 1, 6)],  # endormie : en boule, en boucle
    [("sleeping", 7, 16), ("awakening", 1, 6)],  # réveil : joué une fois
    [("tail", 1, 6)],  # veille : elle agite la queue
]


def frame(series: str, n: int) -> Image.Image:
    return Image.open(HERE / series / f"frame-{n:03d}.png").convert("RGBA")


def head_center_x(image: Image.Image) -> float:
    """Le milieu de la tête : le tiers haut de la silhouette, sans la queue."""
    left, top, right, bottom = image.getbbox()
    head = image.crop((0, top, image.width, top + (bottom - top) // 3))
    h_left, _, h_right, _ = head.getbbox()
    return (h_left + h_right) / 2


def calibrate(series: str) -> tuple[float, float]:
    """L'échelle de la série et l'abscisse de la tête dans l'étalon."""
    seated = frame(series, SERIES[series])
    _, top, _, bottom = seated.getbbox()
    return SEATED_HEIGHT / (bottom - top), head_center_x(seated)


def cell(series: str, n: int, scale: float, center_x: float) -> Image.Image:
    image = frame(series, n)
    size = (round(image.width * scale), round(image.height * scale))
    scaled = image.resize(size, Image.LANCZOS)
    left, top, right, bottom = scaled.getbbox()
    x = round(CELL / 2 - center_x * scale)
    y = CELL - BOTTOM_MARGIN - bottom
    if x + left < 0 or x + right > CELL or y + top < 0:
        raise SystemExit(f"{series} {n} déborde de la case")
    out = Image.new("RGBA", (CELL, CELL))
    out.paste(scaled, (x, y), scaled)
    return out


def main() -> None:
    calibration = {series: calibrate(series) for series in SERIES}
    width = max(sum(last - first + 1 for _, first, last in row) for row in ROWS)
    sheet = Image.new("RGBA", (width * CELL, len(ROWS) * CELL))
    for r, row in enumerate(ROWS):
        c = 0
        for series, first, last in row:
            for n in range(first, last + 1):
                sheet.alpha_composite(cell(series, n, *calibration[series]), (c * CELL, r * CELL))
                c += 1
        print(f"ligne {r} : {c} frames")
    sheet.save(OUT, quality=90, method=6)
    print(f"{OUT} : {sheet.width}×{sheet.height}, {OUT.stat().st_size // 1024} Ko")


if __name__ == "__main__":
    main()
