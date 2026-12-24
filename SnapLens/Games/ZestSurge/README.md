# Zest Surge

Open ZestSurge.esproj in Lens Studio 5.26 with Assets and Packages beside it. If an older editor session is still open, use a fresh extraction of the ZIP to keep any unsaved edits separate. PlayOffline.html is a self-contained touch and mouse version with its own local best.

## Play

Tap Play and swipe through fruit. Orange earns 10, watermelon 20 and kiwi 30. Eight charges unlock a five-second double-points rush. Misses drain one charge. Rapid slices count toward your longest combo. Each bomb explodes and removes one of three hearts, clears the charge and cancels any active rush. The third bomb ends the run. There is no time limit. Tap the speaker to mute or unmute the music and slice effect.

As your score rises, fruit flies faster and the gap between waves shrinks. The pace reaches its maximum at 3,000 points. Restarting restores three lives and the original speed.

## Snapchat scores

Leaderboard on the title and results screens opens the five highest scores and your own best from Snap's Leaderboard Info component. The friends board uses ZestSurgePoints, descending order, and a yearly reset anchored to December 24, 2026. Local best scores persist independently for this game mode. A run submits once on game over in Snapchat. The editor, Camera Kit and offline game skip submissions. Editor preview data can differ from Snapchat.

## Publication checks

- The submission icon is icon.png beside ZestSurge.esproj. If you import it manually, choose that file. The larger IconMaster.png in publishing is source artwork only.
- Save and close the project before replacing media on disk. Run node tools/test.js before uploading to verify the icon dimensions and saved media references.
- The project includes a 320 x 320 PNG icon and an eight-second 1080 x 1920 H.264 gameplay video. The preview uses the soundtrack and hit sounds in Assets/Audio. The first frame and full-resolution artwork are in publishing/PreviewCover.png and publishing/IconMaster.png.
- Suggested description: Swipe through a tropical fruit shower, dodge bombs and beat your friends with three lives. Fill the meter to double your points.
- Suggested tags: fruit, arcade, swipe, highscore, challenge.
- Before submission, check touch, performance, score sync and the leaderboard on a paired phone. Verify the icon and gameplay preview in Project Settings. Use the video as already rendered if replacing it.
- The original artwork and simulation use a rendering helper and shader from the local Lens projects. The Fredoka license is in Assets/Fonts/OFL.txt. See THIRD_PARTY_LICENSES.md for sample notices. Sound generated the audio and ImageGen created the watermelon icon.

## Rebuild and test

Run npm ci in tools. From the project root, node tools/build.js generates the offline version and screenshots. Add --video to regenerate the preview with FFmpeg on PATH or in the FFMPEG environment variable. The renderer preserves icon.png. Use node tools/build.js --sync-media after replacing an exported icon or video independently. Run node tools/test.js to check gameplay, asset references, mock leaderboard callbacks and failure handling. The tests never post to Snapchat.
