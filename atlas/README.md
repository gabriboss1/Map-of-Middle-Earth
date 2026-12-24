# Middle-earth Atlas

[Open the atlas](https://lotrmap.gabrielebosoni.com/atlas/) · [Open the original map](https://lotrmap.gabrielebosoni.com/)

This folder is the complete, independent atlas. The original site lives one level above it. Changes to the atlas belong inside this directory. The original index, scripts, map assets and CNAME stay in the repository root.

## Explore

Select any marker, large region name or building. Shift-drag to rotate and tilt, or use two fingers on a touch screen. Press L to discover a place and / to search. The map contains 505 places, of which 457 can be shown on this sheet, 200 timeline events and eight outward journeys. Historical sites, routes and the sizes of buildings and landforms are approximate.

## Maintain

The browser loads the plain HTML, CSS, JS and JSON in this directory directly. Serve the repository over HTTP and open /atlas/ to test it. Edits to text, styles or script logic need no bundler. Keep the existing artwork keys in the JSON when updating text. For the source notes and editing tools, see [_source](_source/README.md).

The WebP images under media/ are grouped into ZIP files stored without compression. The image loader in media.js reads the byte ranges listed at the start of that file. All the source images are preserved at full resolution.

To recover the development layout, start in this directory and choose an empty working directory outside the repository. The following example uses a temporary directory, Node.js 22 or later, and Info-ZIP.

```sh
WORK=$(mktemp -d)
mkdir "$WORK/dist"
cp -R _source/cartography _source/editorial _source/verify.mjs "$WORK/"
cp -R fonts vignettes "$WORK/dist/"
cp *.js *.css *.html *.json *.webp *.png *.svg "$WORK/dist/"
cp _source/media.js "$WORK/dist/media.js"
for part in media/*.zip; do unzip -q "$part" -d "$WORK/dist"; done
cd "$WORK"
node verify.mjs
```

Use `node editorial/pages.mjs release` to prepare a fresh static export after updating the artwork or terrain. Keep the README and source tools alongside the export. Never overwrite the original map's files when installing an atlas update.

The world, names and stories are from the works of J.R.R. Tolkien. This is an independent fan project by Gabriele Bosoni. Landmark illustrations and card artwork are AI-generated interpretations.
