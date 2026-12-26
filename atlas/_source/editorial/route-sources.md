# How the journeys were drawn

The eight journeys cover the expeditions in the books, from their departures to their final destinations. The map keeps detours made during a quest, including the retreat from Caradhras, and omits the journeys home. Where the story gives only a direction or a day’s march, the line between stops is an editorial reconstruction. A single line can include a walk, a boat passage, an underground passage or a flight. The route coordinates record positions on the map without assigning a depth to Moria or an altitude to an eagle.

## Crossing the Brandywine

Frodo and Sam cross by **Bucklebury Ferry** on 25 September 3018. Farmer Maggot takes them from Bamfurlong to the ferry lane. The detour through the Old Forest continues to Bree. Strider leads them through the Midgewater Marshes to **Weathertop** on 6 October, then to the Last Bridge on 13 October and the Ford of Bruinen on 20 October.

The four hobbits reach **Brandywine Bridge** on 30 October 3019, after the destruction of the Ring. Their outward route ends at Sammath Naur. The bridge remains on the map and on the journeys of Thorin and Company and Gandalf the Grey.

See *The Fellowship of the Ring* I.3–12, *The Return of the King* VI.8 and Appendix B, “The Tale of Years”. The dates and chapter sequence can be checked against Tolkien Gateway’s [3018](https://tolkiengateway.net/wiki/Third_Age_3018) and [3019](https://tolkiengateway.net/wiki/Third_Age_3019) chronologies, [A Short Cut to Mushrooms](https://tolkiengateway.net/wiki/A_Short_Cut_to_Mushrooms), [A Knife in the Dark](https://tolkiengateway.net/wiki/A_Knife_in_the_Dark), [Flight to the Ford](https://tolkiengateway.net/wiki/Flight_to_the_Ford) and [The Scouring of the Shire](https://tolkiengateway.net/wiki/The_Scouring_of_the_Shire).

## Other route choices

- **Thorin and Company** follow the northern path through Mirkwood. The barrels travel by Forest River to Long Lake. The approach to the secret door goes around the western side of the Mountain. See *The Hobbit* 1–17, especially [Queer Lodgings](https://tolkiengateway.net/wiki/Queer_Lodgings), [Barrels Out of Bond](https://tolkiengateway.net/wiki/Barrels_Out_of_Bond) and [On the Doorstep](https://tolkiengateway.net/wiki/On_the_Doorstep).
- **The Fellowship** turn back below the Redhorn Pass, enter Moria by the Doors of Durin and cross the Bridge of Khazad-dûm. Gandalf falls there. The others take boats from Lórien and carry them past the rapids at Sarn Gebir. See *The Fellowship of the Ring* II.2–10.
- **Frodo and Sam** approach the Black Gate, turn south through Ithilien, pass north of Minas Morgul and enter Mordor by Cirith Ungol. They reach the Cracks of Doom on Mount Doom. See *The Two Towers* IV.1–10 and *The Return of the King* VI.1–3.
- **Merry and Pippin** travel together from the ferry. Their paths branch at Dol Baran. Merry rides with the Rohirrim through Drúadan Forest and Pippin rides with Gandalf. Pippin goes on to the Morannon while Merry stays in Minas Tirith. See *The Two Towers* III.1–11 and *The Return of the King* V.1–10, especially [The Ride of the Rohirrim](https://tolkiengateway.net/wiki/The_Ride_of_the_Rohirrim).
- **Aragorn, Gimli and Legolas** ride through the Paths of the Dead, reach Pelargir and sail up the Anduin. See [The White Rider](https://tolkiengateway.net/wiki/The_White_Rider), [The Road to Isengard](https://tolkiengateway.net/wiki/The_Road_to_Isengard) and [The Passing of the Grey Company](https://tolkiengateway.net/wiki/The_Passing_of_the_Grey_Company).
- **Gandalf** recounts the journey to Isengard, his escape, his search for Frodo and the detour north from Weathertop in *The Fellowship of the Ring* II.2. The two Gandalf journeys meet on Celebdil. His last leg follows the Eagles from the Morannon to Mount Doom to rescue Frodo and Sam. See *The Return of the King* VI.4, [The Field of Cormallen](https://tolkiengateway.net/wiki/The_Field_of_Cormallen).

## Mountain paths and Mirrormere

The named stops and the order of the journeys follow the books. Where the text leaves the precise turns open, the bends are an interpretation of the atlas relief. The High Pass and Dunharrow share their road geometry with the terrain builder. Cross-country approaches, including the attempt on Caradhras, use shorter sections along slopes and shelves.

The Mirrormere label identifies the lake. Its separate `routeCoords` mark the visit on the bank. The route from the Dimrill Gate reaches Durin’s Stone on dry ground before crossing the outflow. See *The Fellowship of the Ring*, II.6.

## Underground passages

The atlas records a passage where a route enters a mountain and reappears at a second point. The entrances and exits below are approximate, especially where there is no separate place pin. Short visits inside a building or a cave use a single location. The quest ends inside Sammath Naur, with no second opening on the outward journey.

- **Thorin and Company** enter the caves of [Goblin-town](https://tolkiengateway.net/wiki/Goblin-town) on the western side of the Misty Mountains and escape through the back door to the east. At Erebor they use the Secret Door and emerge through the [Front Gate](https://tolkiengateway.net/wiki/Front_Gate). See *The Hobbit* 4–6 and 11–13.
- **The Fellowship** enter Moria by the Doors of Durin. Eight leave by the [Dimrill Gate](https://tolkiengateway.net/wiki/Dimrill_Gate). Gandalf’s route stays underground through the [Endless Stair](https://tolkiengateway.net/wiki/Endless_Stair) until he reaches Celebdil. See *The Fellowship of the Ring* II.4–5 and *The Two Towers* III.5.
- **Aragorn, Gimli and Legolas** enter the [Paths of the Dead](https://tolkiengateway.net/wiki/Paths_of_the_Dead) beneath Dwimorberg. The underground section ends in the ravine above the Blackroot Vale, leaving their descent to Erech visible. See *The Return of the King* V.2.
- **Frodo and Sam** approach [Shelob’s Lair](https://tolkiengateway.net/wiki/Shelob%27s_Lair) beyond the stairs. The tunnel ends before Shelob attacks Frodo outside. The later movements of the separated hobbits are condensed into a common route to the tower. See *The Two Towers* IV.8–10 and *The Return of the King* VI.1.

## Rebuilding the data

Run `node editorial/paths.mjs dist` from the project root after rebuilding the gazetteer or editing waterways and roads. The script reads `dist/places.json` and `cartography/geography.json`, then writes `dist/paths.json`. Each journey has parallel arrays of leg names, polylines and stop names. Map positions use the same 1300 × 975 grid as the terrain. The script preserves every named pin, traces mapped roads and rivers on shared stretches and draws curves between cross-country waypoints. It checks stop order, vertex spacing, the destination of each of the 13 legs, leg junctions, the two branches at Dol Baran and the outward crossing at Bucklebury Ferry.

For each leg `j`, `tunnels[j]` lists ordered, disjoint pairs of zero-based point indices `[startIndex, endIndex]` into `lines[j]`. An empty list means the leg has no through passages. Both indices mark surface vertices. Stop drawing at the entrance and resume at the exit, skipping edges `k → k + 1` for `startIndex ≤ k < endIndex`. The generator derives the indices from paired `portal(...)` annotations, checks that each pair encloses its underground waypoint and preserves all interior coordinates.
