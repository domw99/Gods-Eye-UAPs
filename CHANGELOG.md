# Changelog

What changed in each release of God's Eye // UAP, newest first. This file is generated from [`.github/release-notes/`](.github/release-notes) by `npm run build:changelog`; the same notes are the text of each [GitHub release](https://github.com/domw99/Gods-Eye-UAPs/releases).

## [3.2] — 2026-12-25

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v3.2)

**20 more cases, from 1886 to this month, and a tool that measures distance, direction, height and size on the globe.**

## New cases (320 in all, 64 countries and territories)

- **This month:** Southwest 247's "rather large" object near Chicago Midway, Delta 500's circling lights over Oklahoma, the object that Bangladesh shot down at 22,000 feet, and the "space jellyfish" over Cyprus, Lebanon and Crete (an Israeli rocket test).
- **New files:** the black cylinder an Army helicopter nearly hit by the Sandia Mountains in 2025, from a file released on December 21.
- **Older cases, many from countries that had none:** Maracaibo 1886 and Petare 1954 (Venezuela), Tananarive 1954 (Madagascar), Haneda 1952 (Japan), Cennina 1954 (Italy), the Utah fireball of 1962 and the Las Vegas "crash", HMAS Hobart and the DMZ "helicopters" of 1968 (Vietnam), Imjärvi 1970 (Finland), Officer Maarup 1970 (Denmark), Soesterberg 1979 (Netherlands), the Greifswald lights 1990 and Bremen Airport 2014 (Germany), the Mazsalaca "meteorite" 2009 (Latvia), PIA 304 in 2021 (Pakistan) and the Mukuku ring 2024 (Kenya).
- **Updated:** Washington 1952 and the Navy's Gimbal and GoFast file, with what PURSUE's ninth release (December 11) added.

## Measure

Press <kbd>X</kbd> or the ruler button, then click where the witness stood and where the object was. You get the distance and the direction each way. Enter the angle above the horizon and the apparent width, and it shows how high and how wide the object would have been. It works from the keyboard too, and in all 16 languages.

## Design

- **On a phone,** the bar at the top folds to one row while you read a case, which gives the case the room, and the statistics chart shows every year at once instead of running off the right edge.
- The assessment box has the same colour as the case's status badge and marker.
- The readouts over the globe stay legible on a bright map, long target names end in "…", and the sort box shows its whole choice.

## Fixes

- A link followed in the same moment as closing a dialog is no longer lost.
- Links that had gone dead now point to archived copies.
- CesiumJS 1.148.1 and other library updates, one of which closes a security advisory in DOMPurify.

## [3.1] — 2026-12-08

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v3.1)

**3.1: earthquakes, nuclear sites, military bases and drone no-fly zones around every case, search inside the war.gov files, and a tidier layer list.**

### New context for every case
- **Strong earthquakes near a case on its date:** a check against the USGS catalogue for quakes of magnitude 4 or more within 300 km and two days either side. Each shows how strong, how far, which way and how long before or after. It is context, never an explanation, and the case file says when the catalogue is thin (before 1970).
- **Nuclear sites and military bases:** two new map layers from Wikidata, about 530 nuclear plants, reactors and weapons sites and about 5,700 bases. Every case file names the nearest of each, with distance and direction, and says when the nearest one opened after the case or had closed before it.
- **FAA drone restrictions:** the FAA's 2,297 no-drone zones over U.S. bases and federal sites, as a layer. A U.S. case file says whether the place is inside one today, how far the nearest is, and the FAA's drone ceiling there (asked live). These are today's rules, not the case's.

### Search inside the government files
- The text search now covers the **war.gov UFO files** as well as the journals: 114 documents and 4,133 pages from the first release, with the page and a highlighted passage, linked to the PDF at that page. The text comes from the openly licensed UFOCR dataset; later releases join when it adds them.

### Sightings
- **Two new cases, 300 in all:**
  - Kelly Johnson and a Lockheed test crew in December 1953, from the file the PURSUE office released in November
  - the RAF Lakenheath "drones" of 13 November 2026, which a pilot says were his three light aircraft
- **Updated:**
  - the 2024 UK base drones, now disputed after an IISS study judged a Russian campaign "highly likely"
  - Europe's 2025 airport drones
  - Skinwalker Ranch, with the 2009 visit by military advisers
- **The official catalogue has 177 videos and images:** the three CENTCOM clips of release 08 joined. DVIDS now refuses scripted searches, so the weekly sync also reads a list of known asset ids.

### Easier to use
- **The layer list folds away** (LAYERS · 3 ON, with the active ones as chips), so the cases show first on a laptop and a phone.
- **Counts say what they count:** "records shown", "on the map".
- **Touch screens** say "tap" and "double-tap" instead of "hover" and "double-click", and a tap on a chart shows its numbers.
- **On a phone held sideways,** an open case gets the room the years bar took.

### Fixes
- A link the app rewrites no longer traps the Back button.
- Typing Japanese, Chinese or Korean in the search no longer triggers shortcuts.
- Late answers no longer land in another case.
- Stalled 3D-building and Moon requests now time out.
- **The offline cache** no longer grows with every release; it keeps the previous one, for a tab still open.
- **Static pages:** the sitemap no longer stamps every page with the build date, and the footers are proper landmarks.
- **Translations:** the years bar, About and a few more texts are now translated.

## [3.0] — 2026-11-17

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v3.0)

**3.0: 37 more cases (298 in all, from 55 countries), visible satellite passes for any place, export of the list, and a faster, steadier app.**

### New cases
- **The 2026 government releases:**
  - the black triangle two federal agents watched in June 2026 (PURSUE release 07)
  - the "orbs launching orbs" Western U.S. Event, about 60% of it matched to military flares
  - the "potato" over Cheyenne Mountain (2022)
  - Karaganda airport, four objects near Iran, two over Columbus, and the "diamond" over Greece
  - Skinwalker Ranch, with the 2010 BAASS report released in October
- **Official files:**
  - Project Blue Book: Rogue River 1949, Sioux City 1951, Eagle River's "space pancakes" 1961, and the Edwards theodolite crew of 1957 behind Gordon Cooper's later story
  - GEIPAN (France), unexplained class D: a fireball that stopped a car at Mayet, two lights seen from a yacht off Les Sables-d'Olonne, a grey ball over an airliner at Bellegarde, and a Mirage patrol "followed" near Nancy
  - Pori 1969, the only sighting the Finnish Air Force has acknowledged
- **New countries:**
  - South Korea: Gangwon, 1609, in the Joseon court records
  - Japan: Kōfu 1975, and the Genkai nuclear plant lights of 2025
  - China: Meng Zhaoguo
  - Romania: the Hoia-Baciu photographs
  - Turkey: the Kumburgaz videos
  - Indonesia: the Sleman crop circle
  - Kazakhstan, Ukraine (the Kyiv "phantoms") and Greece
  - Australia: the Min Min light
  - South Africa: Elizabeth Klarer
- **Solved:**
  - the 1995 "alien autopsy" film
  - Hamilton's 1897 airship tall tale
  - the Ariane 6 spiral of August 2025
  - the CRS-35 dawn "jellyfish" of October 2026
- **Also:** United Flight 105 (1947), Cape Girardeau, the Berkshires 1969, John Lennon's 1974 sighting, North Hudson Park and the LAX "jetpack".
- **Corrections in 13 existing cases**, checked against their sources: Valentich's last words, the Belgian wave's report count, Kecksburg, Nimitz, Coyame, American 2292, America West 564, Hessdalen, Allagash, Yukon and others.

### New features
- **Visible satellite passes, next 24 hours:** for any place you search, or Near me, a list of the ISS, the brightest satellites and Starlink trains that will cross its dark sky. Each shows when it appears, how high it climbs and where it goes. These are the most common source of modern reports.
- **Export:** EXPORT above the results downloads the records shown as CSV (ready for Excel) or GeoJSON, in the list's order, with the filters used.
- **A notice when the globe stops drawing:** if the browser takes the graphics back, the app says so and offers a reload that returns to the same case.
- **A "page not found" page** with the ways back, instead of GitHub's.

### Easier to use
- **Keyboard:**
  - The case list and the Moon's list are one Tab stop each, moved through with the arrow keys, Home and End. Before, getting past the list took hundreds of Tab presses.
  - The **?** key opens the shortcuts.
- **Phones:**
  - A search shows its results first.
  - Dialogs keep clear of the notch.
  - The Moon is no longer under its controls.
  - The page no longer jumps while loading.
- **Desktop:**
  - The story card no longer covers the map controls.
  - A case opened from a link scrolls fully into view in the list.
- **Bug fixes:**
  - Slow answers (Near me, the civilian-report count, hover labels) no longer replace what you opened since.
  - Leaving the Moon while it is still loading now works.

### Faster and safer
- **Less code at start-up:** the Moon, Space & Moon and the satellite maths load when first used, and marker drawing is cheaper.
- **Quicker reopening of the installed app:** pages are requested while the offline worker starts.
- **Updates:** CesiumJS 1.147, which stops 3D tilesets reloading the same tiles. Security updates leave `npm audit` at 0. The GitHub Actions are newer.

## [2.11] — 2026-10-25

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v2.11)

**Ten more cases, from the green fireballs over Los Alamos to the drones that closed Europe's airports.** 261 cases in all.

- **Unresolved or disputed:**
  - the green fireballs over New Mexico (1948–51) and the Air Force's Project Twinkle
  - James McDivitt's "white cylinder with an arm" seen from Gemini 4 (1965)
  - the Allagash abductions (1976), with one of the four's 2016 retraction
  - the Yukon "mothership" (1996) and the rocket re-entry offered for it
  - the drones that shut Copenhagen, Oslo, Aalborg, Munich, Brussels and Liège airports in 2025
- **Claims and the story behind them:**
  - the Trinity crash story (1945), first told in 2003
  - Paul Bennewitz, the lights over Kirtland's Manzano area and the disinformation fed to him (1979–88)
- **Solved:**
  - the Betz sphere (1974), a ball check valve
  - the Haiti UFO videos (2007), computer animation
  - the Miami mall "alien" (2024), a teen brawl and a shadow
- Each says what is documented, what is only claimed and the best explanation on offer. As always, the evidence decides the status.

## [2.10] — 2026-10-25

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v2.10)

**The globe starts evenly lit, and Nearby no longer shows France's files far from France.**

- **Lighting starts off.** A first visit opens on the evenly lit globe, and the map name in the corner no longer adds "· OFF". The lighting switch in the top bar (or <kbd>D</kbd>) still turns on *Auto*, *Day* or *Night*, and a choice you make is remembered as before. Returning visitors see a one-line note about it once.
- **Nearby** showed an empty GEIPAN (France) section for any place once the French files had loaded. It now appears only in mainland France or near a GEIPAN record, which covers the overseas territories.

## [2.9] — 2026-10-25

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v2.9)

**A note for phone visitors, and the witness view's badge in every language.**

- **On a phone, the first visit says the app is roomier on a computer.** A small card over the globe: it works on a phone, but the globe, the case files and the tools have much more room on a computer or a tablet. **GOT IT** closes it for good in that browser; it never shows on a computer.
- **The witness view's badge** over the globe is now in the interface language (it was always English), and on a touch screen it no longer mentions keys.

## [2.8] — 2026-10-24

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v2.8)

**A pass over every screen on a phone: more room held sideways, bigger buttons, Back that closes dialogs, and a keyboard that no longer covers the field.**

Tested by tapping through every flow on five phone sizes, upright and sideways, with touch.

- **Held sideways, the top bar keeps to two rows** (88 px instead of 176 px of a 412 px screen), so the case list has 208 px instead of 120. The logo stands in for the name, and the actions scroll in one row.
- **Sideways with a case open, a playing path gets one row at the bottom**, across the width, instead of squeezing between the panels in three rows and running under the top bar.
- **The playback bar upright** keeps ✕ on its first row, beside the slider, with the view buttons below (104 px instead of 146).
- **Bigger touch targets:** buttons in the case file and dialogs (29 → 40 px), filter chips (21 → 33 px, with more space between them), search and form fields (44 px), the playback slider and speed, and the "Filters" and "Show as a table" links.
- **The phone's Back button closes an open dialog** instead of closing the case behind it or leaving the site.
- **The on-screen keyboard** no longer hides the field you are typing in: the panel scrolls it into view.
- **The tour can be stopped from the playback bar** (✕): in watch mode the top bar with its STOP is out of the way, and the tour used to open its next case 18 s later.
- **Witness view on a touch screen** says to tap WITNESS VIEW again to leave, instead of "Press V or Esc".

## [2.7] — 2026-10-24

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v2.7)

**Watching a flight path on a phone: the screen clears down to the globe and a slim playback bar.**

- **Watch mode on phones.** When a flight path starts playing on a phone (portrait or held sideways), the top bar, the case file, the case list, the years bar, the HUD and the view controls step aside, leaving the globe and one slim bar: play/pause, the position slider, speed, chase cam, witness view, **DETAILS** and stop. DETAILS brings the panels back without stopping the path (the case file opens folded down, so the bar stays in reach), and tapping it again clears them. Before, in portrait the case file covered the whole globe and hid the playback bar; held sideways, three panels covered most of the screen.
- **Journal pages for the new cases.** The MUFON Journal and the research archives (APRO, NICAP, CUFOS) were matched again against all 251 cases: **119** case files now list MUFON Journal pages that discuss them, and **132** list research-archive pages.

## [2.6] — 2026-10-24

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v2.6)

**God's Eye // UAP 2.6: 77 more cases from around the world, 251 in all, in 45 countries and territories.**

Four researchers worked a region each, checked every case against its primary sources (Blue Book files, government archives, AARO and congressional releases, embassy cables, air-force rulings) and gave each the status its evidence supports. Many are explained or identified: re-entering rockets, launch plumes, balloons, Venus, meteors and hoaxes.

**United States (21)**: Blue Book's Long Beach F-86s (1951), Mitchel AFB (1952), the Salem Coast Guard photo and the Florida scoutmaster (1952), the cutter Sebago (1957), Captain Killian (1959), Redmond (1959), the Arrey theodolite (1949) and Carson Sink B-25 (1952), Farmington (1950), the 1965 Midwest wave, Malmstrom (1975), Lake Michigan (1994), America West 564 (1995), the 2018 FAA tapes; solved: the Aztec hoax (1948), the 2010 "mystery missile" contrail, the 2015 Trident test, the Long March 7 (2016) and Falcon 9 (2021) re-entries, and the Navy image shown to Congress that was drones (2022).

**Europe and the former Soviet Union (18)**: Tunguska (1908), the Sheerness airship (1912), Fátima (1917), the MoD's Flying Saucer Working Party on Farnborough (1950), the Portuguese F-84s (1957), the Solway Firth "spaceman" (1964), Ummo (1967), the 1967 saucer hoax, Billy Meier, four GEIPAN files (Gujan-Mestras, Pranles, Guipavas, Trancrainville), the Minsk Aeroflot crew (1984), the KGB's Kapustin Yar package (1989), Pereslavl-Zalessky (1990), the first crop circles' confession (1991) and Howden Moor (1997).

**Latin America (19)**: Barra da Tijuca (1952), Gravataí (1954), Trancas (1963), the lead masks (1966), Corporal Valdés (1977), Bermejo (1978), VASP 169 (1982), the Río de la Plata pilots (2005), Chile's El Bosque (2010), Santiago (2012) and Collahuasi (2013) files, Uruguay's CRIDOVNI rulings (2010, 2021), the Porto Alegre pilots (2022), the Chinese balloon over Colombia (2023), the "Nazca mummies" (2023), Espora (2023), the Long March plume the Argentine Air Force identified (2024) and Campo Largo (2026).

**Canada, Asia, Oceania, Africa and the Middle East (19)**: the 1909 New Zealand airship and 1914 South African monoplane scares, the Nowra Sea Fury (1954), CFS Falconbridge (1975), the Moroccan re-entry cables (1976), Kuwait's oil fields (1978), the 1981 China spiral, the McRoberts photo, Harbour Mille (2010), the Falcon 9 spirals over Australia (2010) and New Zealand (2022), the Temple Mount hoax (2011), Chelyabinsk (2013), the Naga fireballs, Jeffreys Bay (2016), the Long March 5B over Sarawak (2022), and AARO's Gulf of Oman (2021), UAE and Syria (2024) releases.

## [2.5] — 2026-10-24

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v2.5)

**God's Eye // UAP 2.5: 13 new cases, a faster globe, phone layouts that fit a finger, and ideas from the other God's Eye projects.**

**13 new cases (174 in all)**, each with the status its official file or best explanation supports:
- **Ellsworth AFB, 1953**: a Blue Book radar-visual case with an F-84 chase (disputed).
- **The Zond IV re-entry, 1968**: the "craft with windows" that was Soviet debris (identified), with an approximate path.
- **Jimmy Carter at Leary, 1969**: Venus is the leading explanation (disputed).
- **Cergy-Pontoise, 1979**: the French "abduction" GEIPAN filed as a hoax (explained).
- **The Proton re-entry over France, 1990**: a rocket stage, GEIPAN class A (identified), with an approximate path.
- **The Ladakh "drones", 2012**: Jupiter and Venus, per Indian astronomers (explained).
- **The Iridium-4 launch over Los Angeles, 2017** (identified), with an approximate path.
- **AARO's Southeast Asia triangles (2017)** and **Eglin balloon (2023)** resolutions (identified, explained).
- **The Sendai balloon, 2020**: Japan's Ministry of Defense presumes a Chinese reconnaissance balloon (identified).
- **The FBI's north-eastern orb files, 2021**: four videos from the 2026 DVIDS release (unassessed).
- **The Las Vegas backyard call, 2023**: NASA says the flash was a meteor (disputed).
- **The Yemen Hellfire video, 2024**: shown at the House Oversight hearing (unresolved, unverified).

**Faster**
- **The globe starts without waiting for the imagery's service description**, and terrain is requested before the viewer is built: the loading screen cleared about 40% sooner in local tests.
- **Markers and labels keep their GPU buffers when they change.** With every layer on, a search uploads about 3 MB instead of 35, and a zoom from 3,000 km to street level about a fifth as much.
- **A still globe redraws every 2 s** instead of twice a second, and Cesium's built-in star field is no longer downloaded (NASA's sky replaces it).
- **Repeat visits** no longer rewrite Cesium and the data in the offline cache.

**Phones and the interface**
- Buttons sized for a finger (44 px) on touch screens; the welcome card and the view controls fit a phone held sideways; the map-data credit can be tapped again; side-by-side form fields line up; the journal search box has proper padding; in Arabic the welcome heading no longer runs under its close button.

**From the other God's Eye projects**
- <kbd>O</kbd> from far out **turns the Earth on its axis** (one turn in 90 s) instead of spinning the picture.
- **Place search gives up on a stalled lookup** after 6 s and says so; typed coordinates still work.
- The MCP `search_cases` tool can **count its matches** by status, category, country, decade, evidence or shape.

**Behind it**
- CI's browser jobs run on Ubuntu 24.04: GitHub moved `ubuntu-latest` to 26, where Playwright cannot install its browser.

## [2.4] — 2026-10-20

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v2.4)

**Faster map tiles when you zoom in.**

- **More tiles at once.** Imagery, terrain and 3D tiles come from servers that carry many requests on one connection, but the app asked for only six at a time, so a zoomed-in view waited on its own queue. It now asks for eighteen.
- **Coarser tiles while you move, the finest when you stop.** During a zoom, pan or turn the app asks for fewer, larger tiles, so the queue holds only what the settled view needs; a third of a second after the motion stops it asks for the full detail. A still view and a flight-path playback are unchanged.
- **A head start on the map servers.** The page opens its connections to the imagery and terrain servers while the app is still loading.

## [2.3] — 2026-10-18

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v2.3)

**Three loose ends from the 2.2 audit, closed.**

- **The years bar works from the keyboard.** Focus it and use the arrow keys to move the range, <kbd>Shift</kbd> + arrows for its later end, <kbd>Alt</kbd> + arrows for its earlier end, <kbd>PageUp</kbd> and <kbd>PageDown</kbd> for ten years, <kbd>Home</kbd> and <kbd>End</kbd> for the ends of the record, and <kbd>Esc</kbd> to clear. A screen reader hears it as a slider with its range.
- **Two open tabs no longer overwrite each other's sighting log.** A save now starts from what the browser holds, so an entry added or deleted in another tab is kept, and a tab shows the other's changes as they happen. A log entry whose title is not text no longer stops the app when it is opened.
- **Blue Book files named "N-Carolina", "S-Carolina" or "East of South Carolina"** are placed in the Carolinas, not in the town of Carolina in Puerto Rico (eight files: Greenville, Clemson, Sullivan's Island, Fort Bragg, Pope AFB, Winston-Salem and two states).

## [2.2] — 2026-10-18

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v2.2)

**A bug-fix release: five parallel audits of the 2.0 additions, the map maths, the interface, the data and docs, and the services, with about 25 fixes, each with a test.**

**Layout**
- **The map controls fit.** With the compass and tilt, the column of buttons was too tall for a short window or a phone: it ran under the top bar at 1024×420 and covered the case sheet on a phone. It now lays out in a row where there is not room for a column.
- In Russian the "Results" label and the random button broke in the middle of a word; the sort box now shrinks instead.

**The checks**
- **The sighting checker's note about geomagnetic activity** was wrongly tied to the new fireball line, so it showed for 1932–1987 even when Kp was used. It is now decided in one tested place.
- **Fireballs** are only checked from 15 April 1988, when NASA's record begins (a case in January 1988 used to say "none found" for a time the record does not cover).
- The MCP `fireballs_near` tool read a time with no zone in the server's own time zone although it says UTC; it now reads it as UTC. Its instructions name every status, including *unassessed*.

**Maps and geometry**
- **The antimeridian:** Moon report pins either side of ±180° were never grouped, and the 3D-buildings layer asked for tile columns that do not exist next to the line and never loaded the tiles across it.
- `?view=10,,500` put the camera on the equator: a blank part of a view link is now read as missing, not as 0.

**Language**
- The tilt button, the HUD's target line, the tour and witness-view buttons, and the On this day heading did not follow a change of language. "Surface" and "unlimited" in airspace heights were never translated.

**Services**
- Each deploy emptied the cache of satellite element sets; only the old page and file caches are cleaned now.
- The OCR text, journal page text and satellite requests had no time limit and could leave "Loading…" up for ever; the unpacked-issue cache is capped at four issues instead of growing without end.
- The compass or tilt during a running zoom no longer starts a second animation loop.

**Docs**
- The README's diagram drew two build scripts as one box; the shortcut table lacked **B** and **P**; CONTRIBUTING listed a case status that does not exist; the search-engine workflow used the default address instead of the deployed one.

**Not fixed** (needs a decision or a data rebuild): six Blue Book files named "N Carolina" or "S Carolina" are placed in Puerto Rico's Carolina; the year range can only be set by dragging; the sighting log of two open tabs overwrite each other.

## [2.1] — 2026-10-13

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v2.1)

**A small follow-up to 2.0: a clear message when the globe cannot start, and the browser tests get the time they need in CI.**

- **No WebGL, no endless spinner.** On a browser or device where WebGL is turned off or not supported, the loading screen used to keep turning for ever. It now says what is wrong and what to try (another browser, or hardware acceleration), in all 15 languages.
- **CI:** the browser tests now take about 40 minutes, so the job's limit is 70 minutes instead of 30.
- Everything from 2.0 stays: NASA's fireballs on the globe and in every case and sighting check, the compass and tilt, and the two MCP tools.

## [2.0] — 2026-10-11

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v2.0)

**God's Eye // UAP 2.0: NASA's bright fireballs on the globe and in every sighting check, a compass and tilt for the view, and two more tools for AI assistants.**

**Fireballs**
- **A new layer** with the 888 bright meteors that U.S. government sensors have recorded since 1988 (NASA's Center for Near Earth Object Studies, public domain), drawn as comets sized by their energy. Click one for its time, place, energy (as tons or kilotons of TNT), height and speed. The years bar filters them. Chelyabinsk, 15 February 2013, is the big one: about 440 kt.
- **Every case since 1988** now has a *Bright fireballs nearby* section: any fireball in the record within 600 km and 3 hours (12 hours when the case's time of day is approximate), with how long before or after, how far and in which direction. A fireball outshines the Moon for a few seconds and is a familiar cause of "a light that crossed the sky and went out". None of the 46 cases since 1988 has one, and the section says so; it also says the record holds only the bigger events, so an empty answer does not rule one out.
- **What did I see?** adds the fireball as a candidate: strong for a fast light seen minutes from one, weak for a light that stood still.
- The data is built into the app (NASA's API does not allow requests from a web page), refreshed monthly by the same workflow as the Kp index, and works offline.

**The view**
- **A compass** that turns with the view, and **north up** (button or <kbd>B</kbd>) that turns it back by the short way, about the middle of the screen.
- **Tilt** (button or <kbd>P</kbd>) leans the view 45° to see the ground from an angle, and brings it back to straight down. High above the Earth there is nothing to lean over, so it asks you to zoom in first.

**For AI assistants**
- The MCP server has two more tools: `fireballs_near` (the record near a place and time) and `globe_link` (a link that opens the globe on a case or a place with layers on, with the case's page and an embed address). `?layers=fireballs` works in any link.

**Behind it**
- Looked at the other God's Eye projects again: upstream's changes since 1.9 are mostly live feeds, API keys and voice, which this keyless static app does not take. What fitted was the tilt and north-up control, and its way of handing a view to an assistant as a link. YOGART, a UAP research map, supplied the fireball idea.
- 1,118 unit tests and the browser tests, with new ones for the layer, the case section, the checker, the compass and the two tools; 40 new texts in all 15 languages.

## [1.9] — 2026-10-07

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v1.9)

**A bug-fix release: eight parallel audits of the data, the interface, the map layers, the services, the build and the translations, and about 150 fixes, each with a test.**

**The case files**
- **Times and timelines corrected.** Los Angeles 1942 (the shooting began at 02:15, not 03:15), Coyne 1973 (take-off at 22:30), the Washington 1952 timeline (the F-94s arrived on 26 July) and the year of Ängelholm's memorial.
- **Impossible flight-path speeds fixed** for the Chiles-Whitted DC-3, the Nash-Fortenberry DC-4 and the Fort Monmouth T-33; two tracks that ran past their case's end time; and **21 points that sat underneath the terrain** (Mantell, Kecksburg, Minot, Loring and others) now sit at their ground height.
- **Shape and region lookups:** "atmospheric" matched "spher", which made the 2023 MQ-9 South Asia case a sphere; "Indo-Pacific" resolved to the mid-Pacific; "West Virginia" to Virginia.
- **Nuremberg 1561 and Basel 1566** are marked as having no exact time. The docs said 36 cases were; it is 54, and a test now keeps the number honest.
- **New data-wide tests:** valid dates and UTC offsets, ids against years, unique track ids, no duplicate sources, heights above sea level, physically plausible speeds.
- **Privacy:** the MUFON Journal and research-archive quotes sometimes carried members' e-mail addresses and phone numbers. They are removed in the builders and from the data we ship (42 quotes).

**Checks and services**
- **Weather** for a sighting at 12:10 used the 13:00 reading; sightings in the first hours of 1940 asked the archive for a date it does not have.
- **Launches:** a pad with no coordinates was placed at 0°, 0° and scored as if it were there.
- **Military airspace** stopped at 72°N, but twelve bundled areas reach 82°N.
- **MGRS:** squares of 100 km, 10 km and 1 km near the south edge of a latitude band decoded 2,000 km north (found by fuzzing 40,000 round trips against the reference library); so did references in zone 31 near 56°N; 32X, 34X and 36X do not exist and now say so. `geo:0,0?q=…` links read the place in `q`.
- **No live request waited for ever**: weather, launches, Wikipedia and earthquakes now give up after 20 seconds and say so.
- Wikipedia credits showed `&amp;`; searching the word "constructor" in the journals crashed; "œ" and "æ" now fold in GEIPAN searches.
- **WHAT DID I SEE?** was English in every language (its form, its match labels and every reason sentence); it is now translated, with "an extreme storm" instead of "a extreme storm".

**Language**
- A slow dictionary download could overwrite a newer choice (switch to German then English and end up in German). The newest choice now wins.
- A text that read "constructor" turned into JavaScript source in other languages; `?lang=pt-BR` and `es_MX` are read as Portuguese and Spanish.
- About 270 texts that were English in every language are translated (the statistics dialog, filter chips, the Blue Book, GEIPAN, MUFON, NUFORC and sighting pages, About, the sky chart, story captions), 113 wrong or awkward translations are corrected, 21 unused ones are gone, upper case follows each language's own rules (Turkish OTOMATİK), and Arabic sentences that open with a Latin name read in the right direction.
- Text no longer overflows in 11 languages (GEIPAN labels, the journal-search button, German compounds). An open case is rewritten when you switch language.

**The map and the layers**
- At the end of a flight path the play button stayed on pause; 3D buildings sat on "loading…" and never retried a failed tile; a second 3D tileset could be left that nothing removed; a failed map style fell back to the wrong style; a repeated key in the sighting log stopped every marker drawing; a damaged satellite element set put a NaN point on the globe and stopped rendering; tilting up with Shift+arrows ran past the horizon.
- The witness view went to NaN when the witness and the object coincide (the end of Kinross); `?view=0,0,1e300` stopped the app starting.
- The camera readout ran under the map controls and the playback bar (the MGRS line made it taller); on a phone the records-per-year chart was unreadable and now scrolls; the top bar fades at its edge to show there is more to swipe to.

**The interface**
- **Bad addresses and saved data:** `#/near/1.2.3,4.5.6` left the globe blank for good; a saved sighting with no date stopped the app starting; stored stars that were not a list became a set of letters; `?layers=constructor` and saved lighting modes are checked properly.
- **Races:** a layer switched off while it loaded still drew its line on the years bar; RESET ALL left a place lookup running; a slow satellite check wrote into the next case; a cancelled voice showed the next story caption twice; the MAP dialog reopened after being closed during a slow request.
- **Keyboard and screen readers:** filter chips, layer switches, the star button and map choices keep the focus when they redraw; pictures in a case file open from the keyboard; scrollable boxes can be focused; the play buttons say whether they are playing; closing the Moon case returns to its row; faded panels in clean view can no longer be tabbed to; a held key no longer flickers the toggles; Esc in the search box clears the words before it closes the case.
- **Contrast and layout:** dim text on the panels measured 3.1:1 and is lifted; long unbroken text (a URL in a logged sighting) no longer widens the dossier; long searched-for names wrap.
- A failed archive load fails quietly and the layer says "offline" instead of "loading…"; the embed's "Open full app" link carries the place when middle-clicked.

**The build and the data pipeline**
- **Open data** now says when a time of day is approximate (`timeApproximate` in the JSON, CSV and GeoJSON); CSV cells that start with `=`, `+`, `-` or `@` are quoted so a spreadsheet will not run them; the open-data page scrolls and is focusable on a phone.
- A DVIDS outage could write an empty catalogue, and the Kp and airfield builders wrote an error page over their data; both now check first. The scripts ran as silent no-ops through a symlinked checkout; a `SITE_URL` without a trailing slash built broken addresses; the changelog left an uncommitted release "undated".
- **Workflows:** the weekly link check ignored a failing media check; new share cards were committed but not published; a branch name was pasted into a shell script. The three labels the issue forms and Dependabot use now exist.
- **MCP server:** it lost queued answers when its input closed, answered empty batches with silence and bad arguments with everything, and echoed odd request ids; all of those now follow JSON-RPC.

**Tests:** 159 new unit tests (1,100 in all) and 32 new browser tests (88 in all, desktop and phone).

## [1.8] — 2026-10-06

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v1.8)

**Check a sighting against the aurora and the nearest airfield, search by coordinates, embed any case on your own site, browse the cases by country and date, and ask an AI assistant about them.**

**New ways to check a case**
- **Geomagnetic activity**, for every case since 1932: the Kp index for the three hours of the case (GFZ Potsdam, 277,000 values built into the app), NOAA's storm scale, and whether an aurora could have been seen from there, which needs a dark sky and a latitude the auroral oval reaches at that Kp. Aurora at low latitudes is a classic cause of strange lights.
- **Nearest airfields**: the closest airports and military fields (about 11,000, from OurAirports) with the distance and direction. Aircraft on approach, with landing lights that seem to hang still, are a common cause of reports near airfields. The list is of airfields as they are today, and says so.
- **WHAT DID I SEE?** now ranks both: *Aircraft from Minot Air Force Base* for a steady, blinking light near it, and *Aurora (Kp 8-)* for a still, coloured glow there at midnight on 14 March 1989, the night of the great storm.
- **Near me and place search** show a **radar scope**: you at the centre, north up, rings at 50, 100 and 250 km, and every record as a blip at its bearing and distance. The blips are links.

**Finding and sharing**
- **Search by coordinates.** `33.3943, -104.5230`, `33.39°N 104.52°W`, `33°23'39"N 104°31'23"W`, a military grid reference (`13S ES 44360 95102`), or a pasted Google Maps, OpenStreetMap, Apple Maps or `geo:` link is a place at once, with no lookup. The HUD now shows the **MGRS** grid under the camera. Down and Up move through the results from the keyboard, and Enter goes to the first.
- **On this day**: when a case happened on today's date, in any year, a block above the list says so and opens it.
- **Embed any case.** ⇪ SHARE on a computer now gives an `<iframe>` code. `?embed=1` shows only the globe and the case file, with an *Open full app* link.
- **App shortcuts.** Press and hold the installed app's icon: a random case, WHAT DID I SEE?, the official files and the Moon. Links can use `?open=explain`, `files`, `stats`, `space`, `log`, `about`, `tour` or `random`.
- **Browse pages** by country, decade, status, kind of encounter, evidence and shape (60 pages), linked from every case page and listed in the sitemap, so people searching for "unresolved UFO cases" or "UFO cases from France" can land on them.
- **`robots.txt`, `llms.txt` and `llms-full.txt`**, so crawlers and AI assistants have a description of the site and every case as plain text.
- **For AI assistants: an MCP server.** `npm run mcp` starts a local Model Context Protocol server (no network, no dependencies) with tools to search the cases, read one, find the cases near a place and list a date's. See [docs/MCP.md](https://github.com/domw99/Gods-Eye-UAPs/blob/HEAD/docs/MCP.md).

**For people who work on it**
- [`AGENTS.md`](https://github.com/domw99/Gods-Eye-UAPs/blob/HEAD/AGENTS.md) (commands, layout, conventions, the release checklist and the things that have bitten before; `CLAUDE.md` points to it), [`CONTRIBUTING.md`](https://github.com/domw99/Gods-Eye-UAPs/blob/HEAD/CONTRIBUTING.md) with how to write a case, `SECURITY.md`, `CODE_OF_CONDUCT.md` and `docs/KNOWN-ISSUES.md`.
- [`DATA_SOURCES.md`](https://github.com/domw99/Gods-Eye-UAPs/blob/HEAD/DATA_SOURCES.md): every dataset and live service, its terms and when it is called. `THIRD_PARTY_NOTICES.md`: the 37 libraries that ship, with their licences. `CHANGELOG.md`, generated from these notes.
- Bug report and feature forms, a pull request template, CODEOWNERS, Dependabot, CodeQL, and CI that stops runs a newer push has replaced.
- `npm run i18n:add` adds interface strings to all 15 language files in one go and checks every language and placeholder. Tests now fail when the notices or the changelog are stale.

**Fixes**
- The count of countries was 34, which counted the two cases whose position is only a region (Reaper drones over the Middle East and South Asia). It is **33 countries and territories**, here, on the pages and in the open data.
- Everything new is translated into all 15 languages, with 114 new unit tests and 9 new browser tests.

## [1.7] — 2026-10-06

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v1.7)

**Easier to find and easier to share: every case file can be found in search engines, shared in one click, and downloaded as open data.**

**Share in one click**

**⇪ SHARE** on any case still makes its card: an image of the globe at the case, with its status and evidence score. On a phone it opens the phone's share sheet. On a computer it now opens a share dialog with:
- the card;
- one-click posts to **X, Reddit, Bluesky, Facebook, WhatsApp, Telegram, LinkedIn and email**, with the case's title and link filled in;
- the link to copy, and the image to save.

**About** (<kbd>?</kbd>) has the same links for sharing the app itself. Everything is translated into all 15 languages.

**Open data**

All 161 case files can be downloaded from the new [open data page](https://domw99.github.io/Gods-Eye-UAPs/open-data/), free under the MIT licence:
- [`cases.json`](https://domw99.github.io/Gods-Eye-UAPs/open-data/cases.json): every field, including the 70 reconstructed flight paths and what each is based on.
- [`cases.csv`](https://domw99.github.io/Gods-Eye-UAPs/open-data/cases.csv): one row per case, for spreadsheets.
- [`cases.geojson`](https://domw99.github.io/Gods-Eye-UAPs/open-data/cases.geojson): a point per case and a 3D line per flight path, for GIS tools and web maps.

The page describes the data in the schema.org Dataset format, so dataset search engines can list it.

**Found by search engines**
- **Case pages can now be indexed.** Every case page used to send its visitor straight on to the globe, so search engines took all 161 for redirects to the front page and indexed none of them. Now only links shared from the app go straight to the globe; they end in `#globe`, and links shared before this release open the case page, one click from the globe. Anyone arriving from a search reads the case page: its summary, explanation, sources and similar cases, with **Open on the 3D globe** at the top.
- **A list of all case files** ([`case/`](https://domw99.github.io/Gods-Eye-UAPs/case/)), by decade, that works without a 3D globe. It's linked from the case list's small print and from About.
- **Structured data** on the front page (the site, the app and the dataset) and on every case page (the article, with the place, date and sources, and its breadcrumb). The sitemap now lists the new pages, and each deploy still sends it to Bing and the other IndexNow engines.
- **Wayback Machine copies:** after each deploy, the Internet Archive is asked to keep a copy of the front page, the case list and the open data page.

**Fixes**
- The card on each case page was squashed sideways; it keeps its shape now.
- The small print on the case pages was below the contrast that screen accessibility asks for.
- On a slow connection, the service worker could show the app at a case page's address. Only the app itself now falls back to the copy it keeps.

## [1.6] — 2026-10-06

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v1.6)

**The Moon gets map symbols of its own, like the Earth's layers. This release also fixes a round of bugs and translates the labels that were still in English.**

**Symbols on the Moon**

Every place on the Moon map now has a symbol in the same style as the Earth's archives: a dark backdrop, a glowing outline and a colour for each kind of place. The same symbols appear on the globe, in the list of places and in the layer switches. The pins in the Space & Moon dialog match them.

- **A flag** for each of the six crewed Apollo landings.
- **A lander** for each of the 18 robotic landings.
- **A starburst** where Luna 2 struck in 1959. It used to be called a landing site; it now reads IMPACT SITE, and the Apollo sites read CREWED LANDING.
- **Waves** for the seas, **rings** for the great basins, a **rim and central peak** for the craters, and **peaks** for the mountains and valleys.
- **A glowing numbered ring** for each lunar report.

Symbols come and go with their names as you zoom. The landing sites and reports show from afar and shrink as you back away, so the whole Moon stays readable on a phone. Apollo 12 and Surveyor 3, and Apollo 11 and Surveyor 5, would sit on top of each other from afar, so they are drawn apart there and return to their true places as you close in.

**Fixes on the Moon map**
- **Reports at the same place stand side by side.** Aristarchus has three (2, 4 and 5), and their pins used to sit on top of each other, so report 5's pin there could not be seen.
- **Symbols at the rim are drawn whole.** The edge of the globe no longer cuts them in half.
- **Places past the rim are hidden completely.** Before, half a name could poke out into space, such as a lone "Mare" beside the Moon.
- **The search box's hint fits.** It no longer ends in a cut-off "(".

**Other fixes**
- **Translations:**
  - About 60 labels that were still in English in the other 15 languages are now translated, including:
    - the hover labels on the globe (groups of markers, Blue Book, GEIPAN, MUFON, satellites, airspace, earthquakes and launch sites)
    - the airspace rows
    - the journal-search notes
    - the Blue Book and civilian report titles
    - the satellite sky-check line
    - the image viewer
    - the map's data attribution box
    - the screen-reader labels of the sky chart and statistics
  - Counts take the right plural form in every language.
- **Loading:**
  - A layer that fails to load no longer stops the other layers from loading.
  - Switching the earthquake layer quickly on and off fetches the feed only once.
- **Near me** keeps its place name when you add the civilian reports. It used to read the name back from the page title, which broke in other languages.
- **On the Moon,** <kbd>M</kbd> opens the map settings, as the MAP button does.
- **Screen readers:** the case panel's collapse button says whether the panel is open.

## [1.5] — 2026-10-06

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v1.5)

**Thirteen more case files, 161 in all, from the 1913 Great Meteor Procession to the 2024 drones over the U.S. air bases in England.**

**New cases**

Each has its sources, a timeline and a status that says what is documented, what is only claimed and what explanation is on offer. Seven come with a reconstructed path, marked as approximate.

- **The Great Meteor Procession, 1913.** Forty to sixty slow fireballs crossed Canada, the northeastern United States and Bermuda on one path. *Explained:* a small, short-lived natural satellite breaking up (Clarence Chant). Its path is drawn from Saskatchewan to Bermuda.
- **Clyde Tombaugh's sighting, Las Cruces, 1949.** The man who found Pluto saw six to eight rectangles of light. *Disputed:* he later thought a reflection from an inversion layer most likely.
- **Kirtland Air Force Base, 1957.** Two tower controllers saw an egg-shaped object, and approach radar tracked a target for about 20 minutes. *Explained* by Project Blue Book and the Condon Report as a light aircraft.
- **Deception Island, Antarctica, July 1965.** Argentine, Chilean and British stations saw a coloured, manoeuvring light, and the Argentine Navy issued a statement. *Unresolved.* It is the first case in Antarctica, so cases now come from 33 countries and territories.
- **The Paulding Light, Michigan.** *Explained:* headlights on U.S. 45, shown by Michigan Tech students with a telescope in 2010.
- **Wurtsmith Air Force Base, 1975.** A low "helicopter" over the weapons storage area and a KC-135 tanker crew that chased an object over Lake Huron. *Unresolved.*
- **Four airliners:** Alitalia over Kent (1991), Air France 3532 (1994, a French government file), British Airways 5061 near Manchester (1995) and Aerolíneas Argentinas 674 at Bariloche, the night the city lost its lights (1995). All *unresolved*.
- **Three drone waves:** north-eastern Colorado (2019–20, *disputed*), Langley Air Force Base (2023) and the U.S. bases in England (2024), both *unresolved*.

**Also new**
- **Journal pages for the new cases.** The MUFON journal now discusses 92 of the 161 cases, and the APRO, NICAP and CUFOS archives 98. Matching is sharper too: a case can name the phrase the journals use for it, so "Deception Island" no longer matches every *Messengers of Deception*.
- **Share cards for every new case,** with the satellite view behind the path. A new **Share cards** workflow (`cards.yml`) draws cards on GitHub and commits them, so adding a case no longer needs a local browser.
- **A "what's new" note** for returning visitors, once, for this version (translated into all 15 languages).

This release also carries the Moon beside the Earth (**EARTH | MOON** in the top bar), described in the 1.4 notes.

## [1.4] — 2026-10-06

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v1.4)

**The Moon beside the Earth, in the same layout, links to Space & Moon reports, and a sweep for bugs.**

▶ [Watch what's new in 1.3 and 1.4 (34 s)](https://github.com/domw99/Gods-Eye-UAPs/releases/download/v1.4/whats-new-1.4.mp4)

**New**
- **The Moon, beside the Earth.** **EARTH | MOON** at the left of the top bar (or <kbd>U</kbd>) switches between the two worlds. It also opens from the Moon tab of Space & Moon, or with a link such as `#/moon/apollo-17`. The Moon is a globe on its own ellipsoid that turns and zooms like the Earth, from the whole Moon down to about a kilometre above the surface, and it is laid out like the Earth: the same top bar, a list of places on the left with search, layers and sorting, a dossier on the right, the HUD, and the zoom and reset controls.
  - **NASA's pictures:** the Lunar Reconnaissance Orbiter Camera mosaic at 100 metres to the pixel, from NASA Moon Trek. The **Relief** layer lays the laser altimeter's colour-coded heights over it. A low-resolution copy ships with the app, so the Moon still turns offline.
  - **Layers:** lunar reports, landing sites, seas and basins, craters, and mountains and valleys, each on or off on the globe and in the list. There are **89 named places**, labelled as you zoom in, and **25 landing and impact sites**, from Luna 2 and the Surveyors through Apollo 11 to 17 and Chang'e 3 to 6 to Chandrayaan-3, SLIM and IM-1, each with its date and landing time.
  - **The lunar reports as numbered pins**, the same as in Space & Moon. They include the far-side one the photograph couldn't show (Giordano Bruno, for Gervase of Canterbury in 1178). Each place and report opens a dossier: for a report, its assessment, summary, NASA files and sources.
  - **Lit by the Sun of the moment.** With the lighting on **AUTO**, a landing site is lit as the Sun stood at the landing (Apollo 11 touched down with the Sun 10.7° up, and the dossier says so). A report with a known night is lit for that night. **DAY**, **NIGHT** (earthshine) and **OFF** work as on the Earth.
  - **The sensor looks** (NVG, FLIR, Ironbow, CRT, Noir, Snow) work on the Moon too.
  - Arrow keys turn the Moon, <kbd>+</kbd> <kbd>−</kbd> zoom, <kbd>0</kbd> or <kbd>R</kbd> resets, <kbd>N</kbd> hides the names, <kbd>[</kbd> <kbd>]</kbd> step through the list, and <kbd>Esc</kbd> closes the dossier, then returns to the Earth. On a phone the list is a bottom sheet that folds away, as on the Earth.
  - The Earth stops drawing while the Moon is showing, and the Moon's video memory is released when you switch back.
- **Links to Space & Moon.** `#/space`, `#/space/<tab>` and `#/space/<report>` open the dialog on that tab, scrolled to the report. **⧉ COPY LINK** on a card copies it.
- **A "what's new" note** for returning visitors, once, for this version (translated into all 15 languages).

**Faster to open on a slow connection**
- The installed app and the website now show the copy they saved after five seconds without an answer from the network, and save the late answer for next time.

**Fixed**
- **A link with a stray `%` in it** (a cut-off or hand-typed address such as `#/case/%`) stopped the app from starting. It now opens the app, and the part it can't read is left as it is.
- A damaged entry in the saved sighting log no longer discards the whole log.

## [1.3] — 2026-10-06

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v1.3)

**Space & Moon, ten more cases, and a pass for the keyboard and screen readers.**

**New**
- **Space & Moon** (**SPACE & MOON** in the top bar, or <kbd>K</kbd>). Reports from beyond the atmosphere, with what was reported, what is documented and the best explanation for each:
  - **In orbit:** the Mercury "fireflies", Gemini 4, Gemini 7's "bogey", Apollo 11 and 17, the Apollo "light flashes", STS-48 and STS-75.
  - **The Moon:** Gervase of Canterbury (1178), Herschel (1787), Kozyrev at Alphonsus (1958), Greenacre and Barr at Aristarchus (1963), the Apollo crews' flashes and NASA's brightest recorded impact flash (2013), on a photograph of the near side with numbered pins.
  - **Deep space:** the "Face on Mars", the "Wow!" signal, 'Oumuamua and 3I/ATLAS.
  - The NASA files from the 2026 PURSUE releases (Mercury, the Apollo debriefings, Cooper's 1962 interview) are listed with the reports they bear on, and open in the app.
- **10 more cases (148 in all, 33 countries),** to widen the map beyond North America and the Cold War: the Wonsan and Sunchon B-29s (1952), Quarouble (1954), the Vilas-Boas claim (1957), Coyame (1974), Cussac (1967), the Broad Haven schoolchildren (1977), Zanfretta (1978), Ilkley Moor (1987), the airline sightings over Ireland (2018) and American 2292 (2021).
- **Source links for the 12 cases that had none,** and a share card for every case, so a pasted link previews the right picture for all 148.
- **Similar cases** at the end of each case file.
- **`?lang=` links:** add `?lang=es`, `?lang=ja` and so on to open the app in a language.
- **Journal coverage refreshed:** 87 of the 148 cases now list MUFON journal pages that discuss them, and 92 list pages from the APRO, NICAP and CUFOS archives.

**Layers**
- Live satellites, rocket launches, military airspace and 3D buildings now have symbols of their own in the layer list (a satellite, a rocket, an airspace cylinder, a tower) instead of a plain dot.
- The MUFON files row showed "485 issues" until it loaded, and then the number of places. It now shows the number of mapped places from the start, like the other archive layers.

**Keyboard and screen readers**
- A skip link, labelled regions for the globe, the readout and the map controls, and a navigation group that was marked with the wrong role.
- Dialogs keep the keyboard inside them and make the page behind inert. Opening a case from the list with Enter moves the focus into it, and Escape returns it to the row.
- The loading screen's small print is readable, and the faded loading screen is hidden from screen readers.
- The browser tests now run an automated accessibility check (axe) on the start screen, a case file and the dialogs.

**Fixed**
- Case links for the 22 newest cases previewed the default image on X, Reddit and Discord. They now have their own cards.

## [1.2] — 2026-10-06

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v1.2)

**Every language, a one-tap install, and 12 more cases.**

**New**
- **16 languages.** English, Español, Français, Deutsch, Português, Italiano, Nederlands, Polski, Türkçe, Русский, العربية (right to left), हिन्दी, Bahasa Indonesia, 日本語, 한국어 and 中文. Pick one from the top bar, or let the app follow your browser. Buttons, filters, panel headings, the sky, weather and launch lines and the messages are translated; case texts and archive quotations stay as published.
- **Save it as an app.** On a phone, **⤓ INSTALL APP** installs it in one tap where the browser allows it, and otherwise shows the steps for your browser. It opens full screen, respects the notch and home bar, and keeps working offline for what you have already looked at.
- **Day / night / off in the top bar.** A four-button lighting switch (auto, day, night, off) next to the sensor modes: no trip into settings.
- **Hide the years bar** (**HIDE**, or <kbd>Y</kbd>) and bring it back with **▲ YEARS**. The panels grow into the space and the choice is remembered.
- **A symbol for every layer.** Blue Book is a file, GEIPAN a shield, MUFON a hexagon, the research archives an open book, civilian reports a spark, in the same style as the case rings and official diamonds, in the map and in the layer list.
- **Earthquakes layer** (USGS, last 24 hours), sized and coloured by magnitude, with a file for each quake. Strong quakes are sometimes reported as booms or odd lights.
- **Noir and Snow sensor looks** (keys <kbd>6</kbd> and <kbd>7</kbd>), after the original God's Eye View. <kbd>`</kbd> shows the frame rate.
- **12 more cases (138 in all):** the Delphos ring (1971), Pascagoula (1973), the Coyne helicopter (1973), Loring AFB (1975), La Joya, Peru (1980), Boianai, Papua (1959), Dalnegorsk "Height 611" (1986), the Knowles family at Mundrabilla (1988), the Mexico City eclipse videos (1991), Chile's 2014 Navy helicopter video, the Ubatuba magnesium (1957) and Maury Island (1947).

**Changed**
- 3D buildings are off by default. Turn them on under **MAP**, in the layer list, or with **Fly to ground view**.

**Fixed**
- The map controls (zoom, reset) slid to the middle when a case file opened and did not return when it closed. They now follow the dossier at every window size, and the same fix covers the top bar growing and shrinking with the window.
- Grouped markers no longer blink or jump while the globe turns.
- Safe-area gaps on phones with a notch; a more compact phone top bar.

A 23-second video of what is new, `whats-new-1.2.mp4`, is attached.

## [1.1] — 2026-10-06

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v1.1)

**Sharper, smoother, and a real sky.**

A 21-second video of what's new, `whats-new-1.1.mp4`, is attached below.

**Looks better**
- **The stars are real:** NASA's Deep Star Maps 2020 behind the globe, 1.7 billion stars from Hipparcos, Tycho and Gaia in their true positions.
- **Sharp at any zoom:** still views render at your screen's full resolution, and imagery loads finer tiles.
- **Sharp sensor modes:** NVG, FLIR, Ironbow and CRT no longer blur the picture, so labels stay readable. The thermal modes show a cold-to-hot scale.
- **Night lighting** with NASA's city lights, and brighter moonlit coasts.

**New**
- **That day from orbit:** for cases since 2000, NASA's satellite picture of the whole Earth that day, clouds and all, laid over the globe. For example, O'Hare 2006 under the overcast the witnesses described.
- **Map styles:** Satellite, Dark, Streets or Topographic, and place names and borders over the satellite map.
- **Lighting:** Auto (the moment of the case), Day, Night or Off. Press <kbd>D</kbd> to cycle.
- **Clean view** (<kbd>F</kbd>), **slow orbit** (<kbd>O</kbd>), and **arrow keys** to fly (<kbd>Shift</kbd> to turn and tilt).
- **Star cases** to keep your own list, a **⚄ Random** case button, and a short start card for first-time visitors.

**Smoother**
- Zooming out stays centred and levels the view, so the globe ends up in the middle.
- Hovering no longer re-renders the scene on every mouse move. Fast devices never resize the canvas, and the first hover no longer stalls. In a profile of typical use, time lost to long tasks fell by about two thirds.
- Phones load a lighter copy of the star sky, a quarter of the memory.
- If your system asks for reduced motion, the camera cuts instead of flying and the sensor grain holds still.

**Fixes**
- Quotes and page text from the scanned journals and Blue Book files no longer show the OCR's line-break mark mid-word ("Switzer¬ land"), and the journal search now finds words the scans had split across two lines.
- Deleting a logged sighting asks on the button itself instead of in a browser pop-up.

## [1.0] — 2026-10-06

[Release page](https://github.com/domw99/Gods-Eye-UAPs/releases/tag/v1.0)

**Every well-documented UFO/UAP encounter on a 3D globe, with the evidence.**

It runs in the browser with nothing to install, no sign-up and no API keys. It can also be installed as an app.

**What's in 1.0**

- **126 curated cases** from 1561 to 2024. Each one has:
  - a flight path you can replay, and the basis for it (radar, official report, witness reports or approximate);
  - the official or best-supported explanation shown first, including for the cases that were solved;
  - a 0–10 evidence score.
- **The files, on the map:**
  - 174 official U.S. releases (AARO / PURSUE footage via DVIDS);
  - 10,096 Project Blue Book files;
  - all 2,768 cases from France's GEIPAN, with its A–D findings;
  - 485 MUFON Journal issues;
  - 872 issues of the APRO, NICAP and CUFOS journals and the MUFON chapter newsletters.
- **22,000 journal pages** searchable by word, in the browser.
- **Checks for each case:** the sky at that moment (planets, bright stars, satellites), the weather, military airspace and rocket launches. "What did I see?" ranks likely explanations for your own sighting.
- **Ways to view it:** witness view, and Normal / NVG / FLIR / Ironbow / CRT sensor modes. Story mode for each case, and a guided tour.
- **Statistics, "Near me"** and an optional grouping of nearby markers.
- **Share cards:** each case link now previews that case on X, Reddit and Discord.

Corrections are welcome: every case has a "suggest a correction" link.

It is a UAP edition of Bilawal Sidhu's open-source [God's Eye View](https://github.com/bilawalsidhu/gods-eye-view) (MIT).
