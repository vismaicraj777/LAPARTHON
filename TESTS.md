# Game verification

Tested in headless Google Chrome on Windows with a clean browser context. The game was opened from disk and from a local HTTP server. All checks below passed on the final build.

| Area | Checks |
| --- | --- |
| Startup | Timed boot, skip, keyboard menu, guide, about, audio toggles, animation, size, story, hub and first zone |
| Case data | 27 unique IDs, three hints, three evidence choices, source, context and explanation in every file |
| Player decisions | Submission locked until evidence checked, all tabs, every hint on every file, correct, incorrect, justified and unjustified uncertainty, skip and timeout |
| Progress | Four separate campaign runs with correct choices, wrong choices, all skips, and mixed wrong choices and skips. All reached the five-core portal. The final dossier and its four evidence summaries opened successfully. |
| Rewards | All seven badges, best-score improvement, streaks, no duplicate completion on replay, optional files, separate daily score and all four endings |
| Persistence | A reload restored the case, saved text and size. A replay retained earned progress. Confirmed restart cleared the record. |
| Media | Seven WAVs and six MP4s played, paused, replayed, changed volume and sought. Videos stepped in both directions and sought to their clue markers. Both photo pins and video observations appeared in notes. |
| Layout | Checked the menu, map, inventory, records, zones, file screens, decisions and results for horizontal overflow at widths 320, 390, 768, 1024 and 1536 CSS pixels. Inspected screenshots at desktop and phone dimensions. |
| Failure recovery | Intentionally blocked one image, one video and one voice file. Each case remained solvable from text and records. |
| Runtime | No uncaught page exceptions in the final runs. The fault-injection test deliberately generates three failed resource requests. |

The timer test shortened the remaining time to exercise actual expiration. Browser checks used both ordinary clicks and scripted DOM button activation. Test scripts read the answer data to drive complete playthroughs. They do not measure how difficult the puzzles feel to a player.

Testing used Chrome with desktop and mobile-sized viewports. Physical phones, other browser engines, platform-specific fullscreen behavior and assistive technology were not tested. The game keeps text alternatives for media playback differences.

## Repeat the checks

The optional scripts use Node.js, Playwright and Chromium. From the extracted game directory, install the test tools in a development copy, then run

```sh
npm install --no-save playwright
npx playwright install chromium
node tools/play.cjs
```

For the mobile layout and failed-media checks, start the local server as described in the README and run in a second terminal

```sh
node tools/mobile.cjs http://127.0.0.1:8080/
```

Screenshots are written to a local test-output directory. These tools are only needed for development.

