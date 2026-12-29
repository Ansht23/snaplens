# SnapLens

Snapchat Lens source snapshots, backed up at the owner's request.

All projects live under `SnapLens/Normal` and `SnapLens/Games`. Open each `.esproj` in Lens Studio with its adjacent Assets and Packages folders. Editor caches, local connection credentials, and generated frame sequences are excluded. `SnapLens/backup-manifest.json` records SHA-256 hashes of all copied source files.

These snapshots come from saved local projects. The owner confirmed publication for earlier snapshots. No binary comparison with Snapchat downloads has been performed. Some development preview tools reference adjacent local tools not included in this repository; these are not needed to open the Lens projects.

[Zest Surge](SnapLens/Games/ZestSurge) includes its corrected 320 x 320 icon and gameplay preview. Snapchat publication is unconfirmed.

Original project license notices are retained. Supplied reaction images and third-party characters retain their respective owners' rights; this repository grants no additional rights to those assets.

[Donut Dart](SnapLens/Games/DonutDart) is the standard release. [Orbit Defender](SnapLens/Games/OrbitDefender) is the Lens+ candidate. Both projects include standalone browser demos, preview videos, 320 x 320 icons, tests and submission notes. Live Snapchat verification and submission are pending.

[My Life Partner](SnapLens/Normal/My%20Life%20Partner) is a Cupid-themed lens. Open `WhoWillBeMyLifePartner.esproj` in Lens Studio 5.26 and tap the screen or start recording to spin the eight reels. The folder includes the [icon](SnapLens/Normal/My%20Life%20Partner/icon.png) and [video preview](SnapLens/Normal/My%20Life%20Partner/preview.mp4).

[Javelin Challenge](SnapLens/Games/JavelinChallenge) includes the Lens Studio project, a personal-best challenge, native leaderboard, Lens+ trials, [offline practice](SnapLens/Games/JavelinChallenge/PlayOffline.html) and [gameplay preview](SnapLens/Games/JavelinChallenge/preview.mp4).

[Don't Cut It!](SnapLens/Games/DontCutIt) is a parcel-cutting game with a raccoon, timed rounds, sound effects and a native leaderboard. Open `DontCutIt.esproj` in Lens Studio 5.26. See the [preview](SnapLens/Games/DontCutIt/preview.mp4) and [submission notes](SnapLens/Games/DontCutIt/publishing/Submission.txt). Run `node SnapLens/Games/DontCutIt/tools/test.cjs` for offline gameplay checks.
