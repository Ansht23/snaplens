# Street Showdown

A playable Lens Studio draft based on the supplied Snowball Showdown recording: a street duel with plastic balls, drum cover, and an automatic opponent. The scene uses original stylized 2.5D mesh artwork and cartoon characters, rather than the reference game's 3D Bitmoji assets.

## Open

- **Lens Studio:** [StreetShowdown.esproj](StreetShowdown.esproj).
- **Offline game:** [preview.html](preview.html). Open it in Edge or Chrome; mouse and touch work.
- **VS Code:** [StreetShowdown.code-workspace](StreetShowdown.code-workspace) opens this exact folder.

## Play

Tap to start. Drag downward in the play area to set throw power; pull sideways to adjust your aim, then release. The dotted line previews the flight. Aim for the green section of the power meter. Very weak throws hit the drums, and very strong throws overshoot.

Hold **Hide** to duck. Release to stand. You cannot throw while hiding or reloading. The opponent also hides and throws automatically. An **Incoming!** cue warns before their next throw.

Four hits win a round. The first player to win two rounds wins the match. Results show round wins, hits, accuracy, and score. Tap **Play Again** for a rematch. The trophy opens the leaderboard; the in-lens board pauses combat until dismissed. The speaker toggles sound. Your personal best is stored locally.

## Reference observations and assumptions

The supplied 68.9-second video was examined across the whole recording, with closer inspection of throws and the result screens:

- Around 6.7 seconds: title screen, pull-to-throw instruction, hide/dodge instruction, and leaderboard button.
- Around 13.3–20 seconds: round header, separate health bars, pull-down/release prompt, aiming dots, reload state, and opponent cover.
- Around 33.3 and 46.7 seconds: holding Hide protects the player behind cover.
- Around 60–64 seconds: second round win ends the match at 2–0; eight hits, 80% accuracy and 2,400 points appear on the result screen.
- Around 66–68 seconds: the native leaderboard shows a weekly reset.

The game uses an automatic opponent as requested. Four hits per round and two round wins match the observed finish. The source code and exact score formula are unavailable: this draft uses 300 points per hit, which reproduces the shown 2,400-point result for eight hits. Throw thresholds, AI cadence, damage timing, and reload timing are approximations. Wind remains zero, as throughout the inspected clip. The audio track was not analyzed; this draft reuses the local sample's hit/win/loss cues.

## Copied leaderboard asset

`Packages/LeaderboardInfo.lsc` and its metadata are copied unchanged from the imported Lens Studio asset in `MangoMania/Packages`. Its module references are preserved in the scene. Its legacy custom board is named **StreetShowdownWeekly**, but that component no longer receives game scores or displays its sample text.

The game uses `LeaderboardModule.submitScore` and `LeaderboardModule.show` for the same native Snapchat board. It submits once per completed match, waits for acknowledgement before opening a pending trophy request, and reports submission/opening errors and timeouts. Failed uploads can be retried explicitly. Editor and Camera Kit sessions skip uploads. Local best scores survive network errors. The status dialog contains no rankings; all rankings must come from Snapchat. The copied custom board's weekly setting does not configure the native board; the native reset schedule still needs confirmation.

The user confirmed that the game renders in Lens Studio without red errors. Their first iPhone 13 check found that the native leaderboard did not load and the fallback looked like fake stats. The native API alignment and removal of fallback rankings address that report; the updated build still needs an iPhone retest. Local tests use mocked native APIs and do not establish that a score reached Snapchat.

## Connect Codex in this folder

1. Open `StreetShowdown.esproj` in Lens Studio.
2. Select **AI Assistant → AI Model Context Protocol (MCP) → Configure Server** and confirm the server is running.
3. Lens Studio should write this project's `.codex/config.toml` automatically. Do not copy a stale URL or token from another lens.
4. Open `StreetShowdown.code-workspace` in VS Code, trust your own project when prompted, and restart the Codex extension.
5. Ask Codex: **Use Lens Studio MCP to identify the current project and check the Logger. Do not modify anything.**

This chat has no Lens Studio MCP tools. Editor rendering was confirmed by the user; the corrected leaderboard requires a fresh phone check. Publishing media is prepared, but still needs importing through Project Settings. See [PUBLISHING.md](PUBLISHING.md). Nothing has been published by this agent.

## Validation and development

- `node --test tests/*.test.js`: 19 tests covering project assets, match rules, gestures, cover, AI, native submission acknowledgements, failures, retries, and callback timing through mocked APIs.
- `node tools/preview.cjs`: regenerate the offline game from the same Lens scripts and media.
- `node tools/check-browser.cjs`: check mouse controls, hit detection, holding Hide, opponent attacks, leaderboard pause, result/replay, and layout sizes. This uses the existing Playwright installation in the adjacent portfolio project.
- `node tools/prepare-publishing.cjs`: render the icon and gameplay preview, encode H.264/AAC, and validate the resulting media. Requires the existing local FFmpeg installation used by the script.
- [STATUS.json](STATUS.json) records the latest browser check and pending native checks.
- Screenshots: [gameplay](gameplay.png), [aiming](aiming.png), [hiding](hiding.png), [results](result.png).

Game rules are in `Assets/Scripts/Duel.js`; drawing, input, audio and leaderboard integration are in `Assets/Scripts/Game.js`. The copied shader, font and sample audio retain their existing [license notices](THIRD_PARTY_LICENSES.md).
