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
# Rack-ear slots show the backdrop through the metal and are cleared too: small,
# compact, pure white patches only, so the long highlights on the rails stay.
WHITE = 244
HOLE_SIZE = (60, 1500)
HOLE_MAX_ASPECT = 2.6
HOLE_MIN_FILL = 0.6


def fill_gaps(alpha):
    """A large gap fully enclosed by the panel is a mistake of the models in
    the clear front tray, not an opening: make it solid again."""
    clear = alpha < 128
    labels, _ = ndimage.label(clear)
    outside = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]])))
    sizes = np.bincount(labels.ravel())
    for index in range(1, len(sizes)):
        if index not in outside and sizes[index] > HOLE_SIZE[1]:
            alpha[ndimage.binary_dilation(labels == index, iterations=2)] = 255
    return alpha


def cut(name, sessions):
    picture = Image.open(DIR / f"{name}.webp").convert("RGB")
    cuts = [np.array(remove(picture, session=session)) for session in sessions]
    alpha = np.max([c[..., 3] for c in cuts], axis=0)
    rgba = np.dstack([np.asarray(picture), fill_gaps(alpha)])
    white = np.asarray(picture).min(axis=2) >= WHITE
    labels, _ = ndimage.label(white & (rgba[..., 3] > 0))
    holes = np.zeros_like(white)
    for index, box in enumerate(ndimage.find_objects(labels), start=1):
        patch = labels[box] == index
        height, width = patch.shape
        if (HOLE_SIZE[0] <= patch.sum() <= HOLE_SIZE[1]
                and max(height, width) <= HOLE_MAX_ASPECT * min(height, width)
                and patch.mean() >= HOLE_MIN_FILL):
            holes[box] |= patch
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
