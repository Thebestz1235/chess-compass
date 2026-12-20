# Chess Compass • GitHub Pages

This is the editable static source of Chess Compass v8 with the updated study interface, adapted for hosting in a repository subfolder. No build, API keys, ChatGPT toolbar or account service is required.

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
