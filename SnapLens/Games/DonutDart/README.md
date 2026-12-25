# Donut Dart

Open DonutDart.esproj in Lens Studio 5.26 or play offline in PlayOffline.html. Tap, click or press Space to throw the dart. Tap the speaker to toggle sound.

The stack stays centered. The dart pivots in place as the wooden gap narrows and reopens. Tap when the dotted sight passes through the middle of the gap. Your tap locks the angle and gap width. A closed gap stops the throw, even with perfect aim. Each successive opening gets smaller, so even a slight miss eventually breaks the streak. Each swing lasts 1.6 seconds. One randomly chosen swing in each six-swing cycle shows gold markers. A dead-center gold shot can score 1,000. The other five swings award normal points up to 999. Every donut adds one point. A missed shot automatically resets. A perfect run ends at 1,000.

## Publishing

This is the standard Lens. The Snapchat leaderboard is DonutDartThread. The browser demo stores a local best only. Check touch controls and live friend scores on a phone before submission.

Suggested description

Can you thread 1,000 donuts with one dart? Watch for the gold swing, aim through the gap and tap once.

## Files

- Assets/Scripts/Rules.js controls aim, plank collisions, shrinking openings and streaks.
- Assets/Scripts/Game.js draws the game and handles sound, touch and score submission.
- icon.png is 320 by 320 pixels. preview.mp4 shows a scripted run rendered from the game code. The publishing folder includes stills.
- Run npm test with Node.js and tar installed to check rules, assets, media references and simulated score submission.
- The rendering helpers, shader, Fredoka font and LeaderboardInfo package come from the Mango Mania project. The artwork and synthesized sound cues were created for this game. See THIRD_PARTY_LICENSES.md and Assets/Fonts/OFL.txt.
