# Street Showdown publishing handoff

The game and publishing media are prepared locally. Hold publication until the corrected Snapchat leaderboard passes the iPhone test below.

## Prepared files

- Icon: [publishing/Street-Showdown-icon.png](publishing/Street-Showdown-icon.png), 320 × 320 PNG.
- Preview: [publishing/Street-Showdown-preview.mp4](publishing/Street-Showdown-preview.mp4), 720 × 1280 H.264/AAC, 9.65 seconds, approximately 450 KB.
- Preview overview: [publishing/preview-contact-sheet.png](publishing/preview-contact-sheet.png).
- Technical media checks: [publishing/media-validation.json](publishing/media-validation.json).

The preview uses the same game scripts and artwork in the offline renderer. It shows actual simulated throws and hiding; it is not a recording from Snapchat or Lens Studio.

## Import in Lens Studio

Open `StreetShowdown.esproj`. In **Project Settings**, import the PNG under **Lens Icon**. Under **Preview**, import the MP4 as **With Lens**, since it already includes the game. Apply and save the project. The current project manifest still has empty icon and preview hashes, so these files are not attached yet.

Lens Studio MCP tools are unavailable in this chat. The project AGENTS.md requires editor operations through those tools and forbids a direct HTTP workaround; these imports therefore need the editor UI.

## iPhone 13 retest

Save/reload the updated scripts and send a fresh version to Snapchat. Finish a match, note the score, and wait for **SCORE SAVED IN SNAPCHAT** on the result screen. Tap the trophy and confirm Snapchat's own leaderboard shows that score. If saving or opening fails, report the displayed message; the complete error is also printed in Logger. There are no fallback rankings in the updated game.

Also confirm aiming, holding/releasing Hide, and Play Again work. The user has confirmed editor rendering without red errors, but these specific phone controls have not yet been confirmed. The native leaderboard reset schedule also remains unverified; the retained legacy component's weekly setting does not establish the native board's schedule.

## Listing text

**Name:** Street Showdown

**Description:** Take on a street rival in a plastic-ball duel! Pull down to aim, release to throw, and hold Hide to duck behind the drums. Win two rounds, beat your best score, and challenge the leaderboard.

**Suggested tags:** game, duel, street, ball, challenge

## Checks completed

19 automated tests pass. Browser checks pass for aiming, collision, reload, hiding, AI attacks, leaderboard pause, results/replay, and responsive layouts, with no browser errors. The preview decodes fully, and the icon and video meet the checked format and dimension requirements. Native leaderboard success remains pending the retest; media imports remain pending. Publish manually only after those remaining checks are complete.
