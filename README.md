# Base Layout

Base Layout is a responsive, browser-based 2D strategy game about planning a settlement, managing limited resources, and earning points by placing compatible buildings beside one another.

## Features

- HTML5 Canvas settlement grid with mouse, touch, and keyboard input.
- Eight placeable buildings across residential, resource, production, and defensive categories.
- Resource costs, recurring production, grid occupancy checks, and building placement previews.
- Type-based adjacency bonuses, objective rewards, and a live score HUD.
- Training Base: a relaxed tutorial with no timer or moving blockers.
- Advanced Strategy: a three-minute challenge with moving patrol blockers and a larger set of objectives.
- Pause, resume, restart, level-complete, game-won, and game-over flows.
- Responsive layouts for desktop, tablet, and mobile screens.

## Technologies

- HTML5 and Canvas
- CSS3
- Vanilla JavaScript (ES6+)
- No framework, package manager, build step, or runtime dependency

The interface uses DM Sans and DM Mono from Google Fonts when online, with system font fallbacks.

## Gameplay

Choose a building category and select a building to see its cost and properties. Select a clear grid tile to place it. A successful placement costs resources and adds 10 points; compatible neighboring buildings add adjacency points. Completing an objective awards its points once.

### Levels

**Level 1 — Training Base**

- Learn placement, resource costs, and adjacency bonuses.
- Place a House beside the Command Post, a Farm beside the House, and earn at least 7 adjacency points.
- There is no timer or moving patrol.

**Level 2 — Advanced Strategy**

- Complete the objectives before the three-minute timer expires.
- Place a House beside the starting Farm, a Quarry beside the Watchtower, and a Barracks touching the Quarry.
- Reach at least 12 adjacency points while avoiding impassable terrain and reserved patrol routes.
- Patrol blockers move predictably every eight seconds.

The HUD shows resources, objectives, score, adjacency points, and (in Level 2) remaining time. Pause freezes the timer and simulation. Restart resets the current level.

## Controls

- **Mouse:** Select a building, then click a grid tile to place it.
- **Touch:** Select a building, then tap a grid tile. Swipe horizontally across the mobile board to view the full map.
- **Keyboard:** Use the arrow keys to select a tile and press **Enter** to place the selected building.
- **Pause / Resume:** Stop or continue the current game.
- **Restart:** Start the current level over with its original resources, grid, score, blockers, and timer.
- **Main menu:** Return to level selection and the main menu.

## Run locally

No installation or build is required. Clone the repository and serve the project directory:

```powershell
git clone https://github.com/nivethak2507-commits/BaseLayout.git
cd BaseLayout
python -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in a modern browser. If Python is unavailable, open `index.html` directly; using a local HTTP server is recommended.

## Deploy with GitHub Pages

The project is static and keeps its CSS and JavaScript references relative to `index.html`, so it can be deployed from the repository root without a build step.

1. Push the project files to GitHub.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select the branch to publish and the `/ (root)` folder, then save.
5. Open the Pages URL shown in the repository settings.

## Project files

- `index.html` — Application structure and dialogs.
- `style.css` — Visual design, responsive layouts, and motion preferences.
- `script.js` — Game state, rules, input, Canvas rendering, and HUD updates.
- `assets/` — Static assets (available for future artwork and audio).
