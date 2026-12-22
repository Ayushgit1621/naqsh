import base64
import io
import numpy as np
from PIL import Image, ImageEnhance, ImageOps

# Dense character ramp ordered from low visual weight (dark) to heavy visual weight (bright).
# No spaces are used so the portrait stays densely packed with zero gaps.
DEFAULT_RAMP = ".,:-~=+*!?#%&$@WM8"


def convert_image_to_code(
    image_source,
    cols=160,
    contrast=1.15,
    saturation=1.15,
    char_aspect=0.55,
    ramp=DEFAULT_RAMP,
):
    """
    Converts an image (file path or bytes) into a dense grid of characters
    with full RGB color data preserved for every single character.
    """
    # 1. Load image and fix phone EXIF rotation
    if isinstance(image_source, (bytes, bytearray)):
        img = Image.open(io.BytesIO(image_source))
    else:
        img = Image.open(image_source)

    img = ImageOps.exif_transpose(img).convert("RGB")

    # 2. Apply contrast and color saturation adjustments
    if contrast != 1.0:
        img = ImageEnhance.Contrast(img).enhance(contrast)
    if saturation != 1.0:
        img = ImageEnhance.Color(img).enhance(saturation)

    # 3. Compute grid dimensions (adjusting for monospace character height/width ratio)
    orig_w, orig_h = img.size
    cols = max(20, min(int(cols), 400))
    rows = max(10, int((orig_h / orig_w) * cols * char_aspect))

    # 4. Resize image cleanly using LANCZOS resampling for sharp details
    resized = img.resize((cols, rows), Image.Resampling.LANCZOS)

    # 5. Convert resized image to a NumPy array of shape (rows, cols, 3)
    pixels = np.asarray(resized, dtype=np.uint8)

    # 6. Compute perceptual brightness (luminance) for each pixel (0 to 255)
    r = pixels[:, :, 0].astype(np.float32)
    g = pixels[:, :, 1].astype(np.float32)
    b = pixels[:, :, 2].astype(np.float32)
    luminance = 0.299 * r + 0.587 * g + 0.114 * b

    # 7. Map luminance values to character indices in the ramp
    ramp_chars = np.array(list(ramp))
    indices = np.clip((luminance / 255.0 * (len(ramp_chars) - 1)).astype(np.int32), 0, len(ramp_chars) - 1)
    char_grid = ramp_chars[indices]

    # 8. Build text lines (for .txt export and rendering)
    lines = ["".join(row) for row in char_grid]

    # 9. Pack raw RGB bytes as base64 for fast transfer to the HTML5 Canvas
    rgb_b64 = base64.b64encode(pixels.tobytes()).decode("ascii")

    return {
        "cols": cols,
        "rows": rows,
        "lines": lines,
        "rgb_b64": rgb_b64,
    }


if __name__ == "__main__":
    # Quick self-test using a generated color gradient (no photo needed yet)
    test_arr = np.zeros((100, 200, 3), dtype=np.uint8)
    test_arr[:, :, 0] = np.linspace(0, 255, 200, dtype=np.uint8)  # Red horizontal gradient
    test_arr[:, :, 2] = np.linspace(255, 0, 100, dtype=np.uint8)[:, None]  # Blue vertical gradient

    buf = io.BytesIO()
    Image.fromarray(test_arr).save(buf, format="PNG")

    result = convert_image_to_code(buf.getvalue(), cols=40)
    print(f"Grid size: {result['cols']} cols x {result['rows']} rows")
    print(f"RGB base64 length: {len(result['rgb_b64'])} chars")
    print("\n--- Text Preview (first 5 rows) ---")
    for line in result["lines"][:5]:
        print(line)
