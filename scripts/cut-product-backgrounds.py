"""Cuts the white studio background off the product renders:
public/images/products/<sku>.webp -> <sku>-transparent.webp.

Run after replacing a render: python scripts/cut-product-backgrounds.py [sku...]
Needs: pip install "rembg[cpu]==2.0.99" (the model is downloaded on first run).
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from rembg import new_session, remove
from scipy import ndimage

# The light model keeps the front trays, the full one the pale side walls; a
# pixel stays if either of them sees it as part of the panel.
MODELS = ("birefnet-general-lite", "birefnet-general")
DIR = Path(__file__).resolve().parent.parent / "public" / "images" / "products"
# Openings the backdrop shows through (rack-ear slots): enclosed patches this
# white and at least this big are cleared as well.
WHITE = 244
HOLE = 120


def cut(name, sessions):
    picture = Image.open(DIR / f"{name}.webp").convert("RGB")
    cuts = [np.array(remove(picture, session=session)) for session in sessions]
    alpha = np.max([c[..., 3] for c in cuts], axis=0)
    rgba = np.dstack([np.asarray(picture), alpha])
    white = np.asarray(picture).min(axis=2) >= WHITE
    labels, count = ndimage.label(white & (rgba[..., 3] > 0))
    sizes = np.bincount(labels.ravel(), minlength=count + 1)
    holes = (sizes >= HOLE)[labels] & (labels > 0)
    # Soften the rim of a cleared hole by one pixel.
    alpha = rgba[..., 3].astype(float)
    alpha *= 1 - ndimage.gaussian_filter(holes.astype(float), 0.7)
    rgba[..., 3] = np.round(alpha)
    Image.fromarray(rgba).save(DIR / f"{name}-transparent.webp", quality=92, alpha_quality=100, method=6)


names = sys.argv[1:] or sorted(
    f.stem for f in DIR.glob("*.webp") if not f.stem.endswith(("-cutout", "-transparent"))
)
sessions = [new_session(model) for model in MODELS]
for name in names:
    cut(name, sessions)
print(f"cut {len(names)} pictures")
