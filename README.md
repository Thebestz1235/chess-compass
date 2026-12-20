# Chess Compass • GitHub Pages

This is the editable static source of Chess Compass Transfer with the updated study interface, adapted for hosting in a repository subfolder. No build, API keys, ChatGPT toolbar or account service is required.

1. Sign in to GitHub and create an empty public repository named chess-compass for free Pages hosting. Anyone can see the published files.
2. Unzip this bundle. Upload the contents of the folder to the main branch, keeping index.html at the top level. Include all the JS, WASM, JSON, font, CSS, SVG and license files. Include the hidden .nojekyll file if possible. Commit the upload.
3. In Settings → Pages, choose Deploy from a branch, main, / (root), then Save. Once published, open https://YOUR-USERNAME.github.io/chess-compass/ and try Play and Review. For instructions see https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

For local testing run python3 -m http.server 8000 from this folder and visit http://localhost:8000/ in a modern browser. Opening index.html directly can block modules and workers.

## What carries over

Includes the 50 starting puzzles, board, premoves, undo, drawing tools, bot levels, move grading, game reports, mistake puzzles and spaced practice. Elo levels and engine grades are estimates. Stockfish runs in a browser worker. Speed depends on the device.

Players do not need to sign in. The GitHub copy starts fresh. Saves stay in that browser profile on that site and path. They do not sync across devices. Private browsing and clearing site data can erase them. Other projects on the same GitHub Pages origin share browser storage permissions. This bundle includes no personal games or account information.

## Credits

Retain licenses.txt, Stockfish-GPL.txt and the credits in Settings. Puzzle data from https://database.lichess.org/#puzzles (CC0). The bundled Stockfish.js worker and fallback are unmodified. Corresponding engine source and build instructions for version 19.0.2 are available at https://github.com/nmrugg/stockfish.js/tree/v19.0.2

## Study interface

Library, Review and Progress open as full-page views. Choose Board or press Escape to return. Use Show themes to reveal motifs in the library. The information button beside the puzzle number explains its context. Progress groups the original 50 puzzles by phase and practiced skill. Unaided and assisted counts reflect the first solve, and personal game retries stay separate from those totals. The counts do not measure long-term retention.

When updating an existing GitHub Pages copy, keep its origin, repository path and browser profile the same to keep using local progress. Include journal.css alongside style.css.

## Brilliant moves (!!)

This version uses a Chess Compass grading rule. The engine supplies evaluations and candidate moves. Chess Compass decides whether to award !!. Open Review, choose a report, select a Brilliant move, then choose See sacrifice to play a possible acceptance. Best line shows the engine's preferred continuation, which may decline the offer. For saved full games from older versions, select Upgrade this review to reanalyze the game. Reanalysis can change grades and the resulting practice positions.

The detector looks for a rook, bishop, knight or queen offered directly or newly exposed by another move. It uses legal exchanges on the target square and requires a potential material loss of at least two pawn units. It checks the best defense, the acceptance and the gap to another available move. The checks require completed engine iterations at depth 10 or above. Ordinary exchanges, forced single moves and immediate checkmates do not receive !!. An already winning alternative usually rules out !!. An exception allows an offer worth at least a rook that forces mate when the runner-up scores below +6 and shows no forced mate. The rule can miss delayed sacrifices, deeper combinations and close alternatives. Timed searches on different devices may disagree.

## Adaptive practice

Tap the info button below the task to see why a position was chosen. After three results the trainer starts using up to six recent first solves and due reviews to adjust difficulty. Automatic new puzzles stay within 250 puzzle rating points above the first available puzzle in the sequence. This is a pacing rule, not an estimate of your Elo.

After a hint or miss, finish the line and tap Try a different position for another board with the same theme. The trainer prefers unseen boards. If you keep going with Next puzzle, it aims to put two other boards in between before offering the theme again, subject to difficulty and availability. A game retry can suggest a related library exercise when a matching topic exists. The original position comes back for review the next day after a miss or hint.

Open Progress → Skill mastery. Each skill needs unaided solves on two different boards, credit on three separate days, and a successful scheduled review of a board you previously solved unaided. These goals can overlap. Hints and misses put that skill back in review until the affected position is solved unaided when due. Early retries give no new credit. First-solve totals are preserved on an existing installation. Dated skill tracking begins with this edition.

## Import a game

Choose Review → Import PGN. Paste the notation and choose Check game, or open a PGN file for an automatic preview. Choose the color you played and start analysis. The top opportunity and Retry buttons appear if the engine finds clear mistakes. Try the same game as the other color to review that side independently. Importing the same move sequence, starting position and side again opens the existing saved report.

Use one standard chess game at a time, up to 512 KB and 400 individual moves. Use standard algebraic notation. For a custom start include both SetUp and FEN tags. Only the main line is graded. Player names are used in the preview. Original PGN text, names, annotations and side lines are not saved in the report. The browser saves the starting position, moves, side, outcome and analysis locally. Imported reports share the 30-game history limit with computer games. Save your original PGN separately. The date shown is the import date.

Long games can take time, particularly on a phone. Stop analysis keeps the game for a fresh run from Review. A separate unfinished computer game stays available. Imported results are excluded from suggested bot levels. Grades are timed engine estimates and may vary between runs.

## Unseen skill tests

Go to Progress → Start test. You can also take a test when prompted after five more first solves in the library. Choosing Next puzzle postpones the reminder. Each test uses one of 33 additional positions from the same CC0 database, three per skill. They are separate from the library. The trainer favors familiar skills and nearby difficulty. It hides the theme during the test.

Find one to three moves without help. An incorrect legal move or choosing Reveal & end test ends the attempt. Use the move controls to replay the line and Practice this skill to open a related library board. Save for later keeps a test in progress. Resume it from Progress. Finished positions never return as new tests in that saved profile. Results are separate from library mastery and spaced reviews. Once all 33 are used, the test history remains available.

The bundled engine was used to check the lines and compare candidate moves. Scores follow the selected line and accept immediate checkmate. Other playable alternatives may exist. The separate test pool and its answers are part of the static source. The app cannot know which positions you have encountered elsewhere.

When updating the GitHub Pages copy, include pgn.js, tests.js and tests.json with the other files.
