# Painting Rejuvenator

Van Gogh's bright chrome yellow (lead chromate, PbCrO₄) has slowly darkened toward olive brown in paintings such as the *Sunflowers* series and *The Bedroom*. This small static site shows a painting as it looks today next to an estimate of how it looked when it was painted. You can also run the same filter on your own images.

It's a fun approximation, not a conservation reconstruction: see [Limitations](#limitations).

## Quick start

The site is plain HTML, CSS and JavaScript modules. There is no build step and nothing to install.

```powershell
python -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` straight from disk won't work, because browsers block JS modules on `file://`.

Run the tests (Node 20 or newer, no dependencies):

```powershell
npm test
```

The three gallery photos are public domain, from Wikimedia Commons. Each painting's `source` in `data/paintings.json` links to its file page. If a gallery image is missing, the site shows a generated test colour chart instead.

## Deploying to GitHub Pages

1. Push this folder to a GitHub repository.
2. In the repository, open **Settings → Pages**, choose **Deploy from a branch**, then pick `main` and `/ (root)`.
3. The site is published at `https://<user>.github.io/<repo>/`. All paths are relative, so it works from a subfolder.

`.nojekyll` tells Pages to serve the files as they are.

## Project structure

```
index.html                  page layout
css/style.css               styles (neutral greys, so the page doesn't tint how the yellows look)
data/paintings.json         gallery entries: metadata, image path, optional mask, per-painting presets
images/paintings/           painting photos (you add these) and an optional masks/ folder
js/
  main.js                   entry point: state, wiring, loading flow
  image/
    loader.js               file/URL -> ImageData (downscaled to 1600 px), mask loading
    testSwatch.js           generated colour chart for testing without images
  processing/
    client.js               main-thread API; coalesces requests; falls back to the main thread
    worker.js               Web Worker that runs the pipeline off the UI thread
  restoration/              pure functions, no DOM: run in the browser, the worker and Node
    colorspace.js           sRGB <-> CIELAB / LCh, gamut mapping
    math.js                 smoothstep and falloff helpers
    pipeline.js             runs the pigment models over a pixel buffer
    registry.js             list of pigment models, config and preset handling
    models/
      chromeYellow.js       the chrome-yellow darkening model
  ui/
    gallery.js              painting list
    controls.js             sliders, generated from each model's parameters
    compare.js              before/after slider, side by side, "affected areas" map
tests/                      node:test unit tests for the restoration code
```

How data flows:

```
gallery / upload ─► image/loader ─► processing/client ─► worker ─► restoration/pipeline
                                          ▲                               │
ui/controls (settings) ───────────────────┘                               ▼
                                                                  ui/compare (canvases)
```

## How the restoration works

**The chemistry, briefly.** Under light, the chromium in lead chromate is reduced from Cr(VI) to Cr(III) compounds in a very thin surface layer. The pale, sulfate-rich "lemon" chrome yellows Van Gogh liked are the most sensitive. The result is a darker, duller and slightly greener surface. (Monico et al. studied this in samples from Van Gogh's paintings in *Analytical Chemistry*, 2011.)

**The model.** Each pixel is converted to LCh (lightness, chroma, hue), which separates exactly the three things that changed. The chrome-yellow model:

1. **Finds** pixels that look like darkened chrome yellow: a hue in a soft band around ochre-to-olive yellow (88° ± 28°), with enough chroma to not be a grey or dull brown, and not too dark. This gives a weight from 0 to 1 per pixel.
2. **Reverses** the darkening in proportion to that weight. It gives back part of the lost lightness, multiplies chroma, and pulls the hue back toward a fresh chrome yellow.
3. **Converts back** to sRGB. If the brighter colour can't be shown on screen, it lowers chroma until it can, keeping the hue.

For example, with the default settings `#a48a3a` (ochre-brown) becomes `#ddb430`, and `#b9a14a` becomes `#e8c136`. Blues, reds, greens and greys are left untouched, and earth browns barely move.

The defaults were tuned by eye on the London *Sunflowers*. There the petals sit around 70–90° and the pale background around 93°, so the band is wide enough to catch the petals, and the chroma gain is modest so the already-light background doesn't turn neon. Paintings whose photo needs something different get a preset in `data/paintings.json`.

Every parameter is a slider in the sidebar. The **Affected areas** view shows in magenta which pixels the model changed.

## Adding a painting

1. Put the image in `images/paintings/` (see the README there for where to get public-domain photos).
2. Add an entry to `data/paintings.json`:

   | Field | Meaning |
   |---|---|
   | `id` | Unique, URL-safe id |
   | `title`, `artist`, `year`, `collection` | Shown in the gallery and viewer |
   | `image` | Path to the photo |
   | `source` | Where the photo came from (credit) |
   | `mask` | Optional greyscale image: white where the pigment is, black where it isn't. `null` for none |
   | `notes` | A sentence or two shown under the viewer |
   | `presets` | Per-model parameter overrides, e.g. `{ "chrome-yellow": { "lightnessLift": 0.4 } }` |

3. Tune the sliders until it looks right, then copy those values into `presets`.

**Masks** are how this gets more accurate than colour alone. Researchers have made X-ray fluorescence maps that show where chromium is in some of these paintings. A mask traced from such a map tells the model to leave yellow ochres and other non-chrome yellows alone.

## Adding a pigment model

Create `js/restoration/models/<name>.js` that exports an object with:

- `id`, `name`, `pigment`, `description`
- `params`: a list of `{ key, label, min, max, step, default, unit?, help? }`. The UI builds sliders from this list.
- `weight(px, params)`: returns 0..1, how much the pixel `{ L, C, h }` looks like the degraded pigment. It runs on every pixel, so keep it cheap.
- `apply(px, weight, params)`: changes `px` toward the original colour.

Then add it to `MODELS` in `js/restoration/registry.js`. Models run in that order, and each one sees the previous one's output.

## Limitations

- **Colour alone can't identify pigments.** A darkened chrome yellow and a stable yellow ochre can have the same RGB values, so without a mask, ochres get brightened too. The test chart shows this.
- **Darkening isn't uniform.** It depends on the pigment variety, the varnish, and how much light each area received. One global model is an average.
- **Photos differ.** White balance, lighting and the camera all shift colours more than you'd expect. Presets are tuned to one specific photo, not to the painting itself.
- **Other pigments changed too.** In *The Bedroom*, the walls were violet and now look blue because a red lake faded. That needs a separate model (see below).
- **Your own images** go through the same model. Modern yellows didn't age this way, so for them it's just a filter.

## Ideas for next steps

- A **red-lake (geranium lake) fading** model, so the walls in *The Bedroom* turn violet again.
- **Masks from published chromium XRF maps** for the gallery paintings.
- **Speed:** precompute the model as a 3D colour lookup table (as colour-grading tools do). Each update would then cost one table lookup per pixel instead of a full colour conversion. A 1600 px painting currently takes about 2 s per update in the browser, which makes the sliders feel slow.
- A **download** button for the restored image, and a shareable URL with the current settings.
- Calibrate the default parameters against museum-published digital reconstructions.
