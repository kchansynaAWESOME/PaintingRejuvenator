# Painting images

The gallery entries in `data/paintings.json` expect these files:

| File | Painting |
|---|---|
| `sunflowers-1888-national-gallery.jpg` | *Sunflowers*, 1888, National Gallery, London |
| `sunflowers-1889-van-gogh-museum.jpg` | *Sunflowers* (repetition), 1889, Van Gogh Museum, Amsterdam |
| `bedroom-1888-van-gogh-museum.jpg` | *The Bedroom*, 1888, Van Gogh Museum, Amsterdam |

The current files are Wikimedia Commons' 1280 px copies (1920 px for *The Bedroom*) of photos taken by the National Gallery and the Van Gogh Museum. Each painting's `source` in `data/paintings.json` links to its Commons page.

If a file is missing, selecting that painting shows the test chart and a notice.

## Where to get them

Van Gogh died in 1890, so the paintings themselves are in the public domain. Good sources for photos:

- **Wikimedia Commons.** Search for the title. Each file page states its licence.
- **The museums' own sites.** The Van Gogh Museum and the National Gallery both offer high-resolution images. Check each site's terms of use.

Put the page you downloaded from in the entry's `source` field in `data/paintings.json`.

## Tips

- Use a photo with neutral, even lighting. The model is tuned to colour, so a warm or cool cast changes the result.
- About 2000 px on the long side is plenty. The site scales images down to 1600 px anyway.
- JPEG is fine. Keep files under a few MB so the site loads quickly on GitHub Pages.

## Masks (optional)

Put masks in `images/paintings/masks/`, at the same aspect ratio as the photo. They are greyscale: white means "this is chrome yellow", black means "leave it alone". Set the entry's `mask` field to the mask's path.
