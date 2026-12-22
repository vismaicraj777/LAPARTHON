# REALITY.exe — The Escape Protocol

*In a world where anything can be created, can you still recognize the truth?*

## Play

Open **index.html** in a recent browser. If you have the ZIP, extract the whole folder first. Keep `assets` and `data` beside the HTML. There is no executable, install step, API key, or login for offline play. The .exe is part of the story.

Choose **Start mission**, then **Enter simulation**. Pick the glowing Hall of Faces. Choose a case directly or let **Investigate** choose one near your preferred difficulty. The case labels describe the puzzle itself. The difficulty control changes assistance and the evidence you must weigh.

- Click or tap a photo to inspect numbered points. Use play, replay, the timeline, volume and frame buttons on recordings. Video pins pause at useful moments. Look under Research notes for discoveries.
- Open at least two evidence tabs. To count Clues, reveal a clue. Check the records even if the file looks or sounds convincing.
- Choose **Submit decision**, a verdict and the strongest evidence. Advanced mode also asks which detail is weak on its own. The last transmission asks what is still unknown.
- On the keyboard, use Up and Down on the title screen, Tab or Shift+Tab to move, and Enter or Space to activate. Arrow keys adjust sliders. Escape closes dialogs or returns to the map.
- Sound effects and music start after an interaction. The media controls have separate volume. Settings adjust text size and motion. Reduced motion is respected on first launch.
- Every story file advances the mission, including a skip or timeout. The timer is optional, lasts 90 seconds and pauses in dialogs and while the page is hidden.

## What’s in the game

Four zones each contain five cases about images, voice messages, video or news. The fifth zone connects a photo, recording, film and news report about one festival. A final transmission combines those findings. There are **25 story files**, **2 hidden cases**, a daily practice file drawn from the first 20 cases and four possible endings.

The game includes an animated introduction, original artwork, a procedural soundtrack, in-game evidence records, editable notes, three staged hints per file, five zone environments, inventory, seven badges, post-case feedback, replay, a review archive, best scores, streaks and optional timed play.

### Rewards and progress

- A verdict earns 100, 125 or 150 base XP when correct. A missed verdict earns 25 participation XP. Skip or timeout earns 10. The strongest fully supported reasoning earns another 170 XP. Reading every record adds 20. Each unused hint token adds 5. A justified finding of insufficient evidence earns 35 extra XP. Difficulty and streak bonuses reward fully reasoned answers.
- A submitted answer earns a star. A correct verdict adds one, and correct supporting reasoning adds the third. High scores and stars keep their best values. Replaying a solved file cannot farm extra unlocks.
- A full fragment or shard restores a section of the map. Replay a missed verdict to turn its shard into a full fragment. Three files in a zone give a memory crystal. Completing a voice file gives a voice key. Open Hidden files to use these permanent unlocks.
- Each completed zone restores one core. All five open the portal. Revisit it after improving your record or completing both bonus files. The endings recognize careful uncertainty, strong verification, unfinished leads and the hidden archive.
- Daily practice has its own best score. It does not bypass zone locks or affect campaign progress.

### Local saves

Progress, settings, bests and notes stay in this browser on this device. Offline and hosted copies use separate saves. Storage for a local file can depend on the browser and the file path. Opening a different file or deleting browser data can remove access to a save. If storage is blocked, keep the tab open to retain progress. Use **Settings → Restart game** to erase local progress after confirmation.

## Run a local server or publish

The HTML opens directly. For a consistent local web address, open a terminal in this folder with Python 3 installed and run

```sh
python -m http.server 8080 --bind 127.0.0.1
```

Visit [the local game](http://127.0.0.1:8080/). Stop the server with Ctrl+C.

To publish, copy **index.html**, **style.css**, **script.js**, **data/** and **assets/** together to the root of a static host. Keep filenames and capitalization unchanged. No build command is needed. Serve the site over HTTPS with JavaScript, CSS, WOFF2, WAV and MP4 types enabled and byte-range requests for seeking. Open the deployed address and test Start mission and a media file. No server scripts, private data or credentials are required. The optional reference links need internet access.

## Source guide

| Path | Purpose |
| --- | --- |
| index.html, style.css | Application shell, responsive UI, title, animation and motion controls |
| script.js | Navigation, case state, scoring, playback, Web Audio and saves |
| data/challenges.js | Fictional records, scenarios, answers, hints and explanations |
| data/inspection.js | Interactive image coordinates, video marker notes and feedback |
| assets/ | Local icons, backgrounds, six photo exhibits, sound, films and fonts |
| tools/ | Optional voice and film generators, art prompts and browser checks |
| TESTS.md | Test scope, results and limits |

To add a case, follow the `file()` examples. The first reasoning option in the data is the strongest. It is shuffled in play. Use a unique ID and matching media asset. Update the zone ordering, counts and tests if you expand the five-file format.

## Fiction, credits and further reading

All people, locations, events, quotes, searches, records and news items are fictional educational examples. The generated photos, generic synthesized voices and original pixel animations stand in for evidence. “Authentic” describes the evidence inside a story. No real-world media is analyzed. The game is a learning exercise and cannot certify a file as real or fake.

Artwork was made with built-in image generation. See [the art prompts](tools/ART.md). Speech uses generic eSpeak NG voices and original audio processing. The six animations and soundtracks were built procedurally. No voice cloning or private photographs were used. Space Grotesk, Chakra Petch and Orbitron are bundled with their licenses in assets/fonts.

The clues use the following educational references.

- [CISA on inauthentic content](https://www.cisa.gov/sites/default/files/publications/mdm-inauthentic-content-product-english_508.pdf) informed the distinction between edits, generated material and genuine media shared out of context.
- [House of Commons Library on verifying images and video](https://commonslibrary.parliament.uk/research-briefings/cbp-10816/) informed the use of other camera angles, dates, sources, and the limits of metadata.
- [Cyber Security Agency of Singapore on deepfakes](https://www.csa.gov.sg/alerts-and-advisories/advisories/ad-2024-006/) informed the checks for urgent impersonation and separate contact channels.
- [Minnesota State University on lateral reading and SIFT](https://libguides.mnsu.edu/sourcecredibility/lateralreading) and [Princeton’s SIFT guide](https://libguides.princeton.edu/medialiteracy/sift) describe Mike Caulfield’s method of stopping, investigating, finding other coverage and tracing a claim to its source.
- [Google Search Help on image history](https://support.google.com/websearch/answer/14177408?hl=en) informed the simulated search comparisons. The first indexed copy may be later than the original.

