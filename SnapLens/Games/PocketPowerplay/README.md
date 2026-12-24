# Gully Cricket

Open `preview.html` in a browser to play the street cricket revision offline. Open `PocketPowerplay.esproj` in Lens Studio 5.26 for native preview. Both use the same gameplay scripts. The browser simulates the Lens rendering and input APIs.

The local tests cover 6,000 seeded matches and both toss orders. Both orders also finished in Lens Studio Preview. See `STATUS.json` for results. Device checks are pending.

Run `node tools/preview.js` to refresh the offline preview after script changes. Avoid `tools/build.js` because it regenerates asset IDs and scene connections.

## Game

Choose a difficulty and the toss decides who bats first. Bat by tapping as the ball enters the gold brackets. A centered strike earns six and a slightly earlier or later perfect shot earns four. When bowling, tap as the gold marker crosses the center of the green ring. Your timing sets the line, length and pace. Both innings last up to 12 legal deliveries or ten wickets. A successful chase stops immediately.

Wides add one run and repeat the ball. No-balls add one plus any bat runs, repeat the ball and award a free hit. Wides retain a pending free hit. The arcade rules omit run-outs, byes, leg-byes, fielding control and player rosters; dismissals are timing-based bowled/caught outcomes. The speaker near the upper right toggles sound.

## Snapchat leaderboard

One leaderboard covers all three difficulties. Your score is your own batting total when the match ends, whichever side bats first. Per-difficulty personal bests remain saved locally.

The imported `Packages/LeaderboardInfo.lsc` component fills the Friends line with the top score and your leaderboard score. A dash means that score is unavailable. The board uses descending scores and the package's yearly reset setting. Your local best is independent.

In Snapchat, each completed game passes its score to `submitScoreAsync`, including zero. The board name is `GullyCricketRuns`. Lens Studio Preview uses sample standings and logs the final score locally. The editor, Camera Kit and offline browser preview skip score submission. The browser has no friends data.

## Files

- `Assets/Scripts/Cricket.js`: scoring, timing, AI and delivery variation.
- `Assets/Scripts/Game.js`: native meshes, characters, menus, input, audio, animation and match flow.
- `Assets/Scene.scene`: connected native scene.
- `Assets/Materials`: bundled shader and material for the lane, players and interface.
- `Assets/Fonts`: Fredoka with SIL Open Font License.
- `Assets/Audio`: original synthesized mono PCM sound effects.
- `publishing`: original 320px icon and draft listing.
- `tests`: scoring invariants, statistical balance checks, asset integrity and mocked-host flow tests.
- `reference`: official Snap examples used to preserve real file formats; not part of runtime.

## Validation commands

`node --test tests/cricket.test.js tests/runtime.test.js tests/assets.test.js`

The runtime tests use host doubles and cannot establish native API compatibility, render quality, audio output, frame rate or phone safe areas. Check both toss orders, visibility and timing in Lens Studio Preview.

## Publishing

Submit all seven only after checks and rights confirmation. Corner image rights are unconfirmed. No new upload or submission. The prior submission recorded in `STATUS.json` is historical.

## Sources and licenses

Official project serialization and shader: https://github.com/Snapchat/Spectacles-Sample/tree/main/Crop (license retained in THIRD_PARTY_LICENSES.md).

Font: https://github.com/google/fonts/tree/main/ofl/fredoka (license in Assets/Fonts/OFL.txt).

Native API references: https://docs.lensstudio.com/api/lens-scripting/MeshBuilder , https://docs.lensstudio.com/api/lens-scripting/Text , https://docs.lensstudio.com/api/lens-scripting/Camera , https://docs.lensstudio.com/api/lens-scripting/AudioComponent .

Publishing: https://docs.lensstudio.com/publish/submit-and-review/submitting-your-lens .

All game logic, scene artwork and synthesized audio in this project were created for this task. No team logos or player likenesses are included. The game delegates the leaderboard to Snapchat. Personal bests and package score state are stored locally. No third-party tracking is used.
