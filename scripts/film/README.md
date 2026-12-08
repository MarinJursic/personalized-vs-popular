# The shopping example

The generated [product artwork](products.webp) gives the anonymous items a visual identity for the film. The shirt represents item 23 and the backpack represents item 27. The product types and colors are illustrative. The scene with eleven displays takes its counts from the measured comparison.

## Remake the film

Install the repository’s Node dependencies with `npm ci`. The recorder needs Chrome and FFmpeg. For the narration, install `kokoro-onnx==0.6.1` in a separate Python 3.12 environment. Download `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the [voice model release](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0).

From the repository root, run these commands with the paths to those downloads. Supply `FFMPEG` or `CHROME_PATH` if the recorder needs a custom executable path.

```sh
python scripts/narrate.py /path/to/kokoro-v1.0.onnx /path/to/voices-v1.0.bin /tmp/shop-film-audio
node scripts/record.mjs /tmp/shop-film-audio
```

The recorder checks both recommendations in the offline explorer before rendering the MP4 and the silent WebP preview. The captions follow the timing of the synthesized narration.

<details>
<summary>Product artwork prompt used with ImageGen</summary>

Create one wide 2:1 horizontal TWO-PRODUCT E-COMMERCE CATALOG ASSET, a clean photographic diptych with a truly transparent background. EXACTLY two isolated, completely separate, full products with generous space around each, same scale, no overlap, no props, no words, no logo, no labels, no border and no divider. LEFT HALF ONLY: one rich navy indigo blue cotton short-sleeve crewneck T-shirt, front facing, centered at x=25%, realistic fabric and seams, both sleeves visible, elegant natural shape as a well-styled invisible mannequin flat lay. RIGHT HALF ONLY: one warm burnt-orange rust canvas daypack / school backpack, centered at x=75%, facing forward turned only very slightly to show volume, prominent front zipper pocket, two shoulder straps and top handle, no markings. Each product centered vertically, fills about 72% of its own half's width and 75% of canvas height, leaves a clear empty gap through x=50%. Premium tactile catalog photography, gentle daylight from upper left, consistent soft modeling, crisp product outlines, fine discernible fabric texture. Products must read instantly even displayed at thumbnail size. Transparent outside garments. No lettering anywhere.

</details>
