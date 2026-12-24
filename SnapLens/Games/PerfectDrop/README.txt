PERFECT DROP ? CANDY CATCH

Open PerfectDrop.esproj in Lens Studio. Reopen the project to reload the rebuilt scene if an older scene is still open.
Tap LET'S PLAY, then drag left/right to move the character. Each collected candy adds 1 point. Each missed candy costs 1 life. Three misses end the run. Tap PLAY AGAIN to restart.
Fall speed and spawn frequency increase with score, with a maximum speed to keep play manageable. Best score persists locally.

Rendering now uses native scene meshes, a dedicated orthographic camera and a bundled font/material. The old procedural texture renderer was replaced.
PlayOffline.html runs the same game scripts in a browser. Rebuild it with node tools/preview.cjs.

Verified locally: scoring, speed increase, three misses, restart, character bounds and drag input, browser rendering without errors.
Live Lens Studio and phone validation remain pending; Lens Studio MCP tools are unavailable in this chat. Existing publishing icon/video may still show the previous coin game and should be replaced before publishing.
Original assets backed up at ../.checks/perfect-drop/original-before-candy.

Candy eater: each catch animates a bite and plays the Sound-generated Assets/Audio/bite.wav. The copied LeaderboardInfo package supplies the native LeaderboardModule asset. Scores submit at game over; LEADERBOARD opens Snapchat rankings. No sample rankings are displayed. Live score saving/display still need phone verification.
