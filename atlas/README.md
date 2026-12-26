# Middle-earth Atlas

[Open the atlas](https://lotrmap.gabrielebosoni.com/) · [Open the original map](https://lotrmap.gabrielebosoni.com/original/)

The homepage is `../index.html`. The assets and source tools for it live in this directory. The old `/atlas/` address forwards to the homepage with the same query and fragment. The original Leaflet map lives independently in `../original/`.

## Explore

Select any marker, large region name or building. Hold Shift, Ctrl or Cmd and drag to rotate and tilt. You can also drag with the right mouse button or use two fingers on a touch screen. Press L to discover a place and / to search. The map contains 505 places, of which 457 can be shown on this sheet, 200 timeline events and eight outward journeys. Historical sites, routes and the sizes of buildings and landforms are approximate.

## Maintain

The browser loads the plain HTML, CSS, JS and JSON in this directory directly. Serve the repository over HTTP and open the homepage to test it. Edits to text, styles or script logic need no bundler. Keep the existing artwork keys in the JSON when updating text. For the source notes and editing tools, see [_source](_source/README.md).

The WebP artwork, terrain, elevation and bank tiles under media/ are grouped into ZIP files stored without compression. The image loader in media.js reads the byte ranges listed at the start of that file. All the source images are preserved at full resolution.

To recover the development layout, start in this directory and choose an empty working directory outside the repository. The following example uses a temporary directory, Node.js 22 or later, and Info-ZIP.

```sh
WORK=$(mktemp -d)
mkdir "$WORK/dist"
cp -R _source/cartography _source/editorial _source/verify.mjs "$WORK/"
cp -R fonts vignettes "$WORK/dist/"
cp *.js *.css *.json *.webp *.png *.svg "$WORK/dist/"
cp _source/index.html _source/media.js "$WORK/dist/"
# Unpack the archives referenced by the active atlas only.
node --input-type=module -e '
import {readFileSync} from "node:fs"
import {execFileSync} from "node:child_process"
const index = JSON.parse(readFileSync("media.js","utf8").match(/const ranges=(\{[^\n]+\})\x3b/)[1])
for (const part of new Set(Object.values(index).map(entry => entry[0]))) {
  execFileSync("unzip", ["-qo", "media/"+part, "-d", process.argv[1]])
}
' "$WORK/dist"
cd "$WORK"
node verify.mjs
```

Use `node editorial/pages.mjs release` to prepare a fresh static export after updating the artwork or terrain. Install the exported index at the repository root and the assets in atlas/. Keep the README, source tools, original/ and CNAME in place.

The world, names and stories are from the works of J.R.R. Tolkien. This is an independent fan project by Gabriele Bosoni. Landmark illustrations and card artwork are AI-generated interpretations.
