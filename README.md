# MetroWeaver

An interactive metro network designer for a real city area. It shows real neighbourhoods on a 2D map, lets you draw metro lines, rivers and other barriers, calculates trip times and transfers, and can design three lines for you within a track budget. Everything recalculates live when you drag a station or draw a barrier.

Built for the Viva College x edQuest OJT, Track 2 (Logic Build): *Urban transport and graph algorithms*.

**Live demo:** https://metroweaver.vercel.app/

![MetroWeaver screenshot](screenshot.png)

> To show the screenshot, save an image of the running app as `screenshot.png` in the repository root.

## Status

Stage 4 (core build). The main features work. Some data and testing are still to be done (see [Roadmap](#roadmap)).

## Features

- **Map of 22 real neighbourhoods** of the Vasai-Virar area (Maharashtra). Names and positions come from Google Maps. North is up and the Arabian Sea is on the west.
- **Draggable stations.** Stations on a line can be dragged with the mouse. Lines, routes and metrics update at once.
- **Route search.** Choose From and To. The app shows the fastest route, total time, transfers, stations passed and step-by-step directions, and highlights the route on the map.
- **Network metrics panel.** Track cost against a budget (slider, 10 to 80 km), average travel time, average transfers, areas served and unserved areas.
- **Barriers.** Draw a river, highway or railway. Every time a line crosses a barrier, that piece of track costs twice as much. Crossings are marked on the map. A schematic Western Railway through the four real railway stations is preloaded.
- **Auto designer.** One click builds three colour-coded lines within the budget. It avoids costly barrier crossings and never builds the same track segment twice.
- **Layouts A and B.** Save two designs, load them back, compare their metrics side by side and write which one is better and why. Saved in the browser.
- **Sample lines** can be restored at any time.

## Run it

No install, no server, no database.

1. Download or clone this repository.
2. Open `index.html` in a browser (Chrome, Edge or Firefox).

```bash
git clone https://github.com/harxh21/metroweaver.git
cd metroweaver
```

All files must stay in the same folder.

## How to use

1. Press **Auto-design 3 lines**. Three lines appear and the panel shows the score.
2. Move the **budget** slider and design again to see how the network changes.
3. Pick a type under **Barriers**, press **Draw barrier**, click points on the map and press **Done**. Design again to see the designer avoid the barrier.
4. Press **Save as A**, change something, then **Save as B** to compare.
5. Choose **From** and **To** to see a route, or drag a station to see times change.

## How it works

**Graph.** Stations are nodes and track is edges. Each node is a *(station, line)* pair, so a station on two lines becomes two nodes. This lets the app count line changes.

**Edges.** *Ride* edges follow a line and cost `distance / speed`. *Transfer* edges change line at the same station and cost a fixed penalty.

**Routes.** [Dijkstra's algorithm](https://en.wikipedia.org/wiki/Dijkstra%27s_algorithm) finds the smallest total time. The number of transfer edges on the best path is the number of transfers.

**Metrics.** Average time and transfers are averaged over all pairs of served areas. An area is served if it is a station or within 1 km of one. Track cost is the total length of all line segments, with segments that cross a barrier counted twice.

**Auto designer.**
1. Pick a hub: the area with the smallest total distance to all others.
2. Start line 1 at the hub. Start lines 2 and 3 from existing stations so every line connects to the network.
3. Grow the lines greedily, choosing the step that lowers the score most per km of track, while the budget allows. Sharp turns and duplicate segments are not allowed.
4. Improve by removing, adding or replacing end stations while the score keeps getting better.

The score is the average trip time over all pairs of areas. A pair with no metro service counts as 45 minutes (an assumption), so covering more areas lowers the score. The designer is a heuristic: fast and repeatable, but not guaranteed to find the best possible network.

**Dragging.** The x and y of the area change first, then the screen is redrawn, then routes and metrics are recalculated. The data is the source of truth.

## Project structure

| File | Purpose |
|---|---|
| `index.html` | The page and its layout. |
| `data.js` | The 22 areas, the sample lines, barriers and settings. |
| `map.js` | Graph, Dijkstra, metrics, map drawing, dragging, barriers and route search. |
| `designer.js` | The automatic designer. |
| `layouts.js` | Saving, loading and comparing Layout A and B. |

## Data format

```js
{ id: "virar", name: "Virar station", x: 0.49, y: 0.13, isRailway: true }
```

Positions use a 0 to 1 scale (x: 0 = west, 1 = east; y: 0 = north, 1 = south). An optional `population` number on an area makes the metrics and the designer weight that area; without it every area counts equally.

Settings in `data.js`:

```js
settings: { widthKm: 13.9, heightKm: 13.2, speedKmph: 32, transferPenaltyMin: 5, walkRadiusKm: 1, budgetKm: 45, crossingMultiplier: 2 }
```

To use another city, replace the areas, lines and barriers in `data.js` and update the settings.

## Assumptions

These are starting assumptions, not measured facts:

- Average metro speed including stops: **32 km/h**.
- Time lost when changing line: **5 minutes**.
- Walking distance to a station that still counts as served: **1 km**.
- Crossing a barrier makes that track **2x** as expensive.
- A trip with no metro service counts as **45 minutes** in the designer score.
- Mapped area about **13.9 km by 13.2 km**; distances are straight lines, not real track length.

## Data sources

- **Neighbourhood positions:** Google Maps place search, converted to a 0 to 1 scale.
- **Western Railway:** drawn as straight lines between the four real railway stations. It is a schematic, not the exact railway shape.
- **Metro lines:** sample lines, or lines produced by the designer. They are not a real or official plan.
- **Population:** not used yet. Census 2011 has ward-wise population for Vasai-Virar (89 numbered wards, total 12,22,390), but the wards are not named after neighbourhoods and no area-level table is published, so it still has to be matched.

## Known limitations

- Dragging works with the mouse only.
- Some labels overlap lines.
- Times are estimates from distance, a fixed speed and a fixed transfer time, not a real timetable.
- With equal weights the designer leaves out some end areas, and its lines overlap around the central hub.
- Layouts are saved only in the browser where they were made.

## Roadmap

- [x] Map, draggable stations, live recalculation
- [x] Route search with transfers
- [x] Metrics panel and track budget
- [x] Rivers and barriers with crossing cost
- [x] Layout A and B comparison
- [x] Automatic designer
- [ ] Real population per area (Census 2011 ward data matched to areas)
- [ ] Real shape of the railway, creek and highway
- [ ] 10 routes checked by hand, comparison with the real network, user test with 5 classmates
- [ ] Automatic time-of-day theme, touch support, better label placement
- [ ] Final report and demo video

## Author

Harsh Mishra, TY BSc IT, Viva College, Virar (West).
GitHub: [@harxh21](https://github.com/harxh21)
Mentor: Hanish Patil.

## Acknowledgements

Built as part of the Viva College x edQuest OJT. An AI assistant (Claude) helped with code and documentation. The design decisions, testing and review were done by the author.
