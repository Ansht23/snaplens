JAVELIN CHALLENGE  /  BEAT YOUR BEST

Open JavelinChallenge.esproj in Lens Studio 5.26. Tap the Preview when the angle
reaches the middle green zone. Tap again near the far right for maximum power.
For a perfect throw, catch both narrow lime zones. Each lasts about 36 ms.
Tempo changes between throws. Two precise taps give 103.23 m at 44.42 degrees.
Set your first mark and beat it. A lime stripe on the field marks your best.
Snap the result card to a friend to challenge them. Tap Leaderboard to open
Snapchat's native rankings, even when you have no free throws left.

In Snapchat the Lens counts a throw on release and refreshes three free throws
at local midnight. Best and quota are device-local. Clearing storage can reset
them. The Lens+ API controls unlimited access. The Leaderboard Module asset
from Packages/LeaderboardInfo.lsc submits the best distance in whole centimetres
to preserve precision (82.41 m = 8241). The native panel handles ranking and
sharing permissions. No friend profiles are requested by the game.

Editor testing
Select Javelin Challenge in the hierarchy and use Editor Mode on Javelin.
0 = accept simulated upgrade after three throws (default)
1 = decline simulated upgrade
2 = unlimited from launch
Restart Preview for a fresh simulation. The editor never processes a purchase.
PlayOffline.html also simulates trials, with independent state and a reset button.

Submission
See publishing/Submission.txt for the listing, assets, settings and QA.
After Snap marks it Exclusive, verify with free and subscribed accounts.
Check the leaderboard with two opted-in Snapchat accounts. The Lens Studio
preview and offline practice do not publish scores or display live rankings.
A standard push to device can show unlimited access to everyone.
https://developers.snap.com/lens-studio/monetization/lens-plus-paywall

Development
Assets/Game.js controls timing, ballistics and score. Assets/Draw.js draws the
stadium, athlete and HUD. Assets/Javelin.js handles Lens rendering, audio,
storage, touch and Lens+. Run node tools/test.cjs from the project directory.
tools/preview.cjs uses @napi-rs/canvas and optionally @ffmpeg-installer/win32-x64
with --video to regenerate the local demonstration.
