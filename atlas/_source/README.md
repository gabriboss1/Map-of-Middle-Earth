# Middle-earth Atlas

Gabriele Bosoni’s interactive map of Middle-earth. The site runs as static HTML, CSS and native JavaScript modules. It uses no third-party runtime services. All typefaces are bundled with their licenses.

## Run and check

Run `node verify.mjs` with Node 22 or later. Serve the `dist` directory with a static HTTP server. Opening the HTML directly as a file will not load the JSON and ES modules.

The [atlas](https://lotrmap.gabrielebosoni.com/) is the homepage. Its assets live in `atlas/`. The previous atlas URL forwards bookmarks to the homepage with the query string and fragment intact. The [original map](https://lotrmap.gabrielebosoni.com/original/) has its own files in `original/`. Run `node editorial/pages.mjs <empty-directory>` from here to export the homepage and atlas folder. This requires Info-ZIP. Preserve the existing `original/`, CNAME and all unrelated repository files. The static export keeps the WebP files in plain, uncompressed ZIP archives. `media.js` requests just the required range, with a fallback for static servers that return the entire archive. The packer checks every byte range against its source. Use `dist` as-is for development.

## Edit the atlas

- `dist/places.json` holds 505 places (457 on the map) and 23 original quest and event records. Search indexes names, aliases, optional keywords, descriptions and groups. Measurements use the original 1024 by 768 grid. Coordinates are [northing, easting] from the southwest. Use null and offMap for places that lack a reliable position.
- `dist/history.json` is the timeline in narrative order. Each event needs a unique title, age, display date, place, optional coordinates, description, kind, story and book citation. The timeline resolves each place by name or alias. The time slider advances one entry per step. See editorial/history-sources.md for date conventions.
- `dist/paths.json` holds eight outward journeys in 13 legs. Run `node editorial/paths.mjs dist` after editing stops, roads or rivers. This reads the gazetteer and `cartography/geography.json`, checks route continuity and preserves the exact coordinates of the named stops. See `editorial/route-sources.md` for sources and reconstruction choices.
- `dist/map.js` controls the camera, label positions and collisions. `dist/terrain.js` is the WebGL2 renderer with a software fallback. It samples a height grid using the same projection as the pins and routes.
- To regenerate the relief, run `node build.mjs ../dist` in cartography/ on a system with g++, OpenMP and ImageMagick with WebP support. The landforms are illustrative. Sea level, heights, slope shading, forests, river widths and the nominal scale are approximations. The Third Age coastline remains fixed for the full chronology.
- To reproduce the source gazetteer, run editorial/build_places.py with editorial/original-script.js and the project’s LOTR Places.xlsx as the two arguments in a temporary directory with openpyxl installed. That import was the original starting point. The current master copy is `dist/places.json`, which also includes later additions, corrections and artwork. See [the northern notes](editorial/northern-places.md) and [the southern notes](editorial/southern-places.md) for additional sources. Most unmapped entries refer to a different age or to geography beyond this sheet.

## High-resolution terrain

The renderer starts with a 3,900 × 2,925 relief grid and an overview texture. As the camera approaches, it requests nearby tiles from a 15,600 × 11,700 WebP layer. Each of the 192 color tiles contains a 975 × 975 interior with four pixels of overlap on all sides. The terrain build also requires libwebp.so.7.

At zoom 6 and above, the atlas loads nearby sections of the 7,800 × 5,850 elevation grid from lossless WebP tiles in `dist/relief/`. The close view uses elevations in steps of 1/96 map unit. Bounded cubic interpolation adds intermediate vertices between measurements. The camera, buildings and journeys share the same elevation samples. The relief view supports zoom 104 and the manuscript retains its previous limit. To regenerate just the close relief, run `node build.mjs ../dist --relief-only` from `cartography/`.

The close road textures in `dist/roads.js` use the road lines from `cartography/geography.json`. Update the array in that module if those lines change. The verification script checks the two copies against each other. These ground textures are independent of the selectable journeys in `dist/trails.js`.

In WebGL2 the camera projects a height mesh. A cached framebuffer stores terrain colour, channel type and projected depth. The lighting pass in `sea.js` reconstructs each water sample in world coordinates and animates the surface using local currents. The Canvas2D fallback in software.js projects patches orthographically and overlays simpler animated glints. Both renderers honor reduced motion. The camera defaults to 37 degrees. Rotation keeps a selected, visible place in position. Hold Shift, Ctrl or Cmd while dragging, or drag with the right mouse button. Drag horizontally to rotate and vertically to tilt. The 3D menu has both sliders. Q and E turn by 15 degrees. Two fingers can turn, pan and zoom together. Select the compass to reset north.

`camera.js` projects terrain points and casts a ray onto the height field to hold a point under the cursor. Selecting a pin leaves the camera in place. Search, bookmarked results and random discovery navigate to their destination. Copied place links include any active journey lines and selected legs. `bridges.js` builds nine surface spans and the Bucklebury ferry in model space. The underground bridge in Moria remains a gazetteer entry. Its marker leads to the western entrance. The sizes are exaggerated for legibility.

The 24 transparent overview illustrations in `vignettes/` were generated with AI. The landmark list and alternative names live in `miniatures.js`. The `art` property of each record points to a separate AI-generated illustration in `paintings/`. The 728 images cover all 505 places, 23 original quest records and 200 timeline events. Keep those properties when regenerating data. `verify.mjs` checks the image contents for duplicates. discover.js shuffles mapped places without replacement. Press L for another destination. The relief and artwork are interpretations of the literary setting.

## Visibility and buildings

Quest stops add a temporary path to the paths chosen by the reader. Clearing or switching the quest removes only its own contribution. This state is kept in `dist/journeys.js`. An active marker casts an oval glow on the ground up to the normal zoom threshold for the corresponding 3D model. From there the surface of the model receives the click. Region lettering carries a matching accessible button. Nearby names are spaced using projected bounds and isolated places appear earlier.

Each journey stores an array of underground spans for each leg, using the indices of its surface portals. The renderer leaves those edges underground. For surface tracks, `trails.js` casts a ray toward the viewer through the shared height field. A small elevation tolerance keeps the trail legible in grass and trees. The ridge test is inactive in plan view. Select an individual traveller in Journeys to inspect that route.

Close views of the relief map use a second 3D layer for buildings. The procedural meshes in `towns.js`, `citadels.js` and `architecture.js` include special models and variations on regional styles. The camera projects the vertices at their own elevations. `models.js` uses local depth buffers to resolve walls and slopes and a separate light-space depth map for shadows. It reduces sampling during movement and caches the result once the camera settles. The same models work with WebGL and Canvas terrain. Buildings use individual display scales for legibility. Sampled footings extend into the slope under their walls. The Front Porch represents the surface entrance to Goblin-town. At each angle the layout tests the projected bounds, scales down minor buildings and removes a lower-priority model when necessary. It then reserves these footprints before placing captions. `siting.js` orients ports toward water and locates village buildings on nearby dry banks. Small local offsets do not change the gazetteer coordinates. A selected site has priority, and Layers can disable the geometry. Small settlements come into view at a closer zoom than the major sites.

See [terrain notes](cartography/README.md) for geographical adjustments, assumptions and sources. The relief generator reads `cartography/terraces.json`. Each key is a place name. An entry specifies the radius in map units, elevation and optional east and south offsets. Change the terraces and rebuild the terrain if moving mountain strongholds. All three map layers use the same height source. The manuscript retains its original artwork.

## Review

Check desktop and narrow screens, search for Khazad-dûm without punctuation or accents, save a place, reopen it from the bookmark list, inspect a linked event, play a story, scrub the timeline and select an off-map setting. Test the eight routes, both quests, filters, different tilt settings and the manuscript layer. Bookmarks stay in browser storage on each origin.

Original literary setting and names are from the works of J.R.R. Tolkien. This is an independent fan project.
