# Orbit Defender

Open OrbitDefender.esproj in Lens Studio 5.26. For a quick local game, open PlayOffline.html in a browser and use a mouse or touchscreen.

## How to play

Hold on an asteroid to fire. Drag between targets to change direction. Release to stop. The ship defends a 120-degree arc, 60 degrees to either side of straight up. Every collision costs one heart. The third ends the run. Tap Play Again to start a new run.

The pips above each asteroid show its remaining armor. Only the final shot scores. An asteroid keeps its original value as it takes damage.

| Starting armor | Points | With 2x |
| --- | ---: | ---: |
| 1 | 10 | 20 |
| 2 | 20 | 40 |
| 3 | 30 | 60 |

Shoot the floating gold coin for 10 seconds of double points or the green shield for 10 seconds of protection. Shield blocks give no points. Pickups alternate every 11 seconds. If you collect one late, both can be active together. Their countdowns appear on either side of the score.

Waves last 15 seconds. Base speed rises by 8 percentage points every four waves, reaching 132% on wave 17.

**Above 5,000 points**, all asteroids move 20% faster, including those already in flight. The interval between spawns shortens by 10%. Every third spawn brings a second asteroid from the opposite side if there is room. The field holds up to nine asteroids. The increase happens once per run, and starting over restores the original pace.

## Publishing

This is the Lens+ candidate. The project has a dedicated Snapchat leaderboard named OrbitDefenderRocks. The browser demo stores a local best only. Verify touch controls and friend scores on a phone before submission. Lens+ enrollment and approval are still pending.

Suggested description

Three hearts. A meteor storm. Hold to blast the rocks and shoot the gold coin for 10 seconds of double points. How long can you protect your orbit?

## Files

- Assets/Scripts/Rules.js handles aiming, laser collisions, waves, armor, scoring and bonuses.
- Assets/Scripts/Game.js builds the scene, binds touch events, draws the effects and submits the final score.
- icon.png is 320 by 320 pixels. preview.mp4 shows a scripted run rendered from the game code. The publishing folder includes stills.
- Run npm test with Node.js and tar installed to check rules, assets, media references, demo controls and simulated score submission.
- The rendering helpers, shader, Fredoka font and LeaderboardInfo package come from the Mango Mania project. The artwork and synthesized sound cues were created for this game. See THIRD_PARTY_LICENSES.md and Assets/Fonts/OFL.txt.
