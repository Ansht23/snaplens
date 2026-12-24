# Mango Mania

Open [preview.html](preview.html) in a browser for an offline game, or open [MangoMania.esproj](MangoMania.esproj) in Lens Studio 5.26. [Gameplay frames](gameplay.png) show aiming, a miss, a running chain and a win.

## How to play

Wait until the knife tip is just above the tray, level with the lower part of a mango. Tap once to throw. Your throw stays at that height while the view pulls back and the mangoes get smaller. Each sliced mango adds one point. The chain speeds up and then slows for the final ten.

A high or low miss ends the chain. A new attempt starts automatically after 1.2 seconds. Slice 1,000 mangoes to win, then tap **Play Again**. Tap the speaker to toggle sound.

The game saves your personal best locally. The world goal is a fixed 1,000. The browser and Lens Studio have separate saves.

## Snapchat leaderboard

Each throw scores the number of mangoes sliced before a miss or the 1,000-mango finish.

The imported `Packages/LeaderboardInfo.lsc` component fills the Friends line with the top score and your leaderboard score. A dash means that score is unavailable. The board uses descending scores and the package's yearly reset setting. Your local best is independent.

In Snapchat, each completed game passes its score to `submitScoreAsync`, including zero. The board name is `MangoManiaSlices`. Lens Studio Preview uses sample standings and logs the final score locally. The editor, Camera Kit and offline browser preview skip score submission. The browser has no friends data.

## Development

- `Assets/Scripts/Harvest.js` defines the aiming motion, timing, collision checks and scoring. The timing curve and hit limits were estimated from the supplied recording.
- `Assets/Scripts/Game.js` draws the orchard, fruit, knife, effects and controls with runtime meshes. It handles touch, audio and local storage.
- Run `npm.cmd test` from this folder to check the serialized assets and game rules.
- Run `node tools/preview.js` after changes to regenerate the standalone browser preview. It uses the same gameplay and artwork code with a Canvas renderer. Local Lens Studio Preview results are in `STATUS.json`. Physical device testing remains pending.

This local project reuses the cricket project's rendering helpers, shader, audio cues and Fredoka font. License details are in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) and [Assets/Fonts/OFL.txt](Assets/Fonts/OFL.txt).
