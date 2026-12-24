Candy Catch

Open PerfectDrop.esproj in Lens Studio. Keep the existing Lens identity when updating Candy Catch.
Drag the character to catch candy. Each catch earns one point and plays the bite sound. Three misses end a run.
LeaderboardInfo initializes the CandyCatch board on startup and submits completed runs on Snapchat. Snapchat controls the game action bar. The offline preview has no social data.

Publishing files: icon.png and preview.mp4 are referenced by the project. The preview uses the offline renderer and automated movement. Check the Lens name, media, bite sound and Snapchat action bar on device before manual submission.
Suggested description: Catch the falling candy as it speeds up. How many can you munch before three slip past?

Run node tools/check-inputs.cjs and node tools/check-leaderboard.cjs for local checks. These use simulated device calls.
Run node tools/preview.cjs to rebuild PlayOffline.html. To regenerate the publishing copies, run node tools/publishing.cjs with Playwright, Edge and FFmpeg available. Set CANDY_FFMPEG for a custom executable. Reimport regenerated media in Lens Studio.
