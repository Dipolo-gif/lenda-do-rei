"""
Folha de 5 colunas × 4 linhas (frente, esquerda, direita, costas;
colunas: passo A, parado, passo B, sentado, luta) → arquivos do jogo:
  <id>.png        retrato/standee (parado de frente, 360 px de altura)
  <id>-walk.png   4×4 quadros de 160 px de altura (passo A, parado, passo B, parado), corpo ~144 px, pés a 4 px do fundo
  <id>-sit.png    1×4 quadros de 320 px (o dobro), pés a 8 px do fundo
  <id>-fight.png  igual ao sentado
A largura do quadro acompanha o bicho (criatura larga = quadro mais largo).
Uso: python3 make.py folha.png id pasta_saida
"""
import sys
import numpy as np
from PIL import Image

src, ident, out = sys.argv[1], sys.argv[2], sys.argv[3]
im = Image.open(src).convert('RGBA')
a = np.array(im)
a[..., 3][a[..., 3] < 24] = 0  # tira a névoa de alfa quase zero do fundo
im = Image.fromarray(a)
al = a[..., 3]
H, W = al.shape


def split(profile, n, total):
    """n faixas: corta no ponto mais vazio perto de cada divisão igual."""
    cuts = [0]
    for k in range(1, n):
        c = round(total * k / n)
        lo, hi = max(0, c - 30), min(total, c + 30)
        cuts.append(lo + int(np.argmin(profile[lo:hi])))
    cuts.append(total)
    return list(zip(cuts[:-1], cuts[1:]))


rows = split((al > 40).sum(1), 4, H)
cells = {}
for r, (y0, y1) in enumerate(rows):
    band = al[y0:y1]
    for c, (x0, x1) in enumerate(split((band > 40).sum(0), 5, W)):
        sub = al[y0:y1, x0:x1]
        ys, xs = np.where(sub > 0)
        solid = np.where(sub > 100)[0]
        box = (x0 + xs.min(), y0 + ys.min(), x0 + xs.max() + 1, y0 + solid.max() + 1)
        cells[(r, c)] = box


def crop(box):
    return im.crop(box)


def scaled(img, k):
    w, h = max(1, round(img.width * k)), max(1, round(img.height * k))
    return img.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')


hs = lambda b: b[3] - b[1]
ws = lambda b: b[2] - b[0]
walk_cells = [(r, c) for r in range(4) for c in (0, 1, 2)]
k = min(144 / hs(cells[(0, 1)]), 150 / max(hs(cells[x]) for x in walk_cells))

# andar: 4 quadros por direção = passo A, parado, passo B, parado
fw = max(128, int(np.ceil((max(ws(cells[x]) for x in walk_cells) * k + 8) / 8) * 8))
walk = Image.new('RGBA', (fw * 4, 160 * 4))
for r in range(4):
    for i, c in enumerate((0, 1, 2, 1)):
        s = scaled(crop(cells[(r, c)]), k)
        walk.alpha_composite(s, (i * fw + (fw - s.width) // 2, r * 160 + 156 - s.height))
walk.save(f'{out}/{ident}-walk.png', optimize=False)

# sentado e luta: o dobro da resolução, mesma escala
k2 = 2 * k
fw2 = max(256, int(np.ceil((max(ws(cells[(r, c)]) for r in range(4) for c in (3, 4)) * k2 + 16) / 8) * 8))
for c, name in ((3, 'sit'), (4, 'fight')):
    sheet = Image.new('RGBA', (fw2, 320 * 4))
    for r in range(4):
        s = scaled(crop(cells[(r, c)]), k2)
        if s.height > 312:  # não deveria acontecer; se acontecer, cabe no quadro
            s = scaled(crop(cells[(r, c)]), k2 * 312 / s.height)
        sheet.alpha_composite(s, ((fw2 - s.width) // 2, r * 320 + 312 - s.height))
    sheet.save(f'{out}/{ident}-{name}.png', optimize=False)

# retrato / standee
p = crop(cells[(0, 1)])
scaled(p, 360 / p.height).save(f'{out}/{ident}.png', optimize=False)
print(ident, 'k=%.3f' % k, 'walk frame', fw, 'x160', 'sit/fight frame', fw2, 'x320')
