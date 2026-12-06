# Gridworks — Interactive Pathfinding & Maze Laboratory

Gridworks is a standalone, browser-based laboratory for exploring and analyzing pathfinding and maze generation algorithms in real time. Built with vanilla HTML5 Canvas, modern CSS, and ES6+ JavaScript, it emphasizes algorithmic correctness, deterministic performance benchmarking, and a responsive developer-grade interface.

---

## Quick Start

Gridworks has **no external dependencies, frameworks, build steps, or backend servers**.

To run the application:
1. Clone or download this repository.
2. Open `index.html` directly in any modern web browser (Chrome, Edge, Firefox, Safari).

```bash
# Example: Using standard browser launch
start index.html       # Windows
open index.html        # macOS
xdg-open index.html    # Linux
```

---

## Architecture & Code Organization

The application is structured into modular single-responsibility units:

```text
Gridworks/
├── index.html          # Application layout, UI controls, modals, and canvas viewport
├── css/
│   └── style.css       # Dark developer-tool UI, theme tokens, layout, and component styling
├── js/
│   ├── algorithms.js   # MinHeap, pathfinding algorithms, generators, and benchmark solvers
│   ├── grid.js         # Grid state, cell models, coordinate transformations, and canvas drawing
│   ├── maze.js         # Maze generation algorithms (Recursive Backtracking, Prim's, Random)
│   ├── visualizer.js   # Animation loop, step-by-step playback, speed calibration, and state machine
│   └── main.js         # Event orchestration, mouse/touch painting, keyboard shortcuts, and modals
└── README.md           # Documentation and architecture guide
```

### Module Responsibilities

1. **`js/algorithms.js`**:
   - **`MinHeap`**: An array-backed binary min-heap supporting logarithmic insertions and deletions (`O(log N)`). Used as the priority queue for Dijkstra's Algorithm and A*.
   - **Generators (`*Generator`)**: ES6 generator functions (`bfsGenerator`, `dfsGenerator`, `dijkstraGenerator`, `astarGenerator`) that yield discrete execution events (`visit`, `frontier`, `path`, `notFound`). This separates algorithm execution logic from the visualization and rendering layers.
   - **Synchronous Solvers (`solveBFS`, `solveDFS`, `solveDijkstra`, `solveAStar`)**: Standalone, non-yielding implementations used for raw microsecond benchmarking (`performance.now()`) in Comparison Mode.

2. **`js/grid.js`**:
   - **`Grid`**: Maintains the discrete 2D cell matrix (`rows` × `cols`), tracking cell types (`empty`, `wall`, `start`, `dest`, `weight`), weights, and visualization flags (`visited`, `frontier`, `path`).
   - **High-DPI Canvas Rendering**: Dynamically scales for `devicePixelRatio` to guarantee razor-sharp borders and typography on Retina and 4K displays.
   - **Coordinate Mapping**: Converts client pixel clicks to grid coordinates (`getCellFromPixel`).

3. **`js/maze.js`**:
   - **Recursive Backtracking**: A randomized depth-first search maze generator carving passages at distance 2. Produces perfect, winding mazes.
   - **Randomized Prim's**: Minimum spanning tree maze generator expanding from a frontier set. Produces compact, branched mazes.
   - **Random Maze**: Configurable density obstacle scatter (15% to 50%) that guarantees passage viability around Start and Destination nodes.
   - **Terminal Connectivity**: Automatically ensures that Start and Destination terminals are never trapped inside walls.

4. **`js/visualizer.js`**:
   - **State Machine**: Transitions through `IDLE`, `RUNNING`, `PAUSED`, `PATH_ANIMATING`, `FINISHED`, and `NO_PATH`.
   - **Dynamic Speed Calibration**: Smoothly scales from single-step throttled delays up to 500 steps per frame for near-instant rendering.
   - **Progressive Illumination**: Draws the final shortest or optimal path sequentially once the goal is reached.

5. **`js/main.js`**:
   - Manages UI events, mouse drag painting, drag-and-drop relocation of Start/Destination nodes, touch support, modal dialogs, and keyboard shortcuts.
   - Saves preferences (`speed`, `algorithm`, `density`) to `localStorage`.

---

## Implemented Algorithms

| Algorithm | Optimality / Shortest Path | Weighted Terrain Support | Time Complexity | Auxiliary Space |
| :--- | :--- | :--- | :--- | :--- |
| **A\* Search** | **Optimal** (lowest cost) | **Yes** | $O((V + E) \log V)$ | $O(V)$ |
| **Dijkstra** | **Optimal** (lowest cost) | **Yes** | $O((V + E) \log V)$ | $O(V)$ |
| **BFS** | **Shortest** (unweighted) | **No** (treats edges as 1) | $O(V + E)$ | $O(V)$ |
| **DFS** | **Not Shortest** (exploratory) | **No** | $O(V + E)$ | $O(V)$ |

### Movement & Cost Model
- **Grid Connectivity**: Strict 4-directional cardinal movement (`Up`, `Right`, `Down`, `Left`). Diagonal moves are disallowed.
- **Normal Cell Movement**: Cost = `1`.
- **Weighted Cell Movement**: Cost = `5` (configurable).
- **A\* Heuristic**: Manhattan distance $h(r, c) = |r - r_{\text{dest}}| + |c - c_{\text{dest}}|$. Because the minimum step cost across all cells is $\ge 1$, this heuristic is **admissible** and **consistent**, guaranteeing that A\* produces an optimal path. A tie-breaker on $h(n)$ is included to minimize expanded nodes in open terrain.

---

## Controls & Keyboard Shortcuts

| Shortcut | Action | Description |
| :---: | :--- | :--- |
| <kbd>Space</kbd> | **Start / Pause / Resume** | Toggles algorithm execution or resumes paused state. |
| <kbd>Esc</kbd> | **Stop** | Halts active visualization or dismisses open modals. |
| <kbd>C</kbd> | **Clear Path** | Clears visited and path highlights; keeps walls and weights. |
| <kbd>R</kbd> | **Reset Grid** | Restores default start/destination and clears all walls. |
| <kbd>W</kbd> | **Wall Tool** | Sets editing tool to paint obstacle walls. |
| <kbd>E</kbd> | **Eraser Tool** | Sets editing tool to clear obstacles. |
| <kbd>T</kbd> | **Weight Tool** | Sets editing tool to paint 5x weighted terrain. |
| <kbd>S</kbd> | **Start Tool** | Sets editing tool to place the Start node. |
| <kbd>D</kbd> | **Destination Tool** | Sets editing tool to place the Destination node. |
| <kbd>1</kbd> | **Select A\*** | Selects A\* Search algorithm. |
| <kbd>2</kbd> | **Select Dijkstra** | Selects Dijkstra's Algorithm. |
| <kbd>3</kbd> | **Select BFS** | Selects Breadth-First Search. |
| <kbd>4</kbd> | **Select DFS** | Selects Depth-First Search. |

> **Interactive Dragging**: Click and drag the **Start (S)** or **Destination (D)** node directly on the canvas to move it anywhere on the grid.

---

## Comparison & Benchmark Mode

Click **Compare All** in the top navigation bar to open the Benchmark Suite. It runs BFS, DFS, Dijkstra, and A\* simultaneously against the **exact current grid layout** (including all drawn walls and weighted terrain):
- Measures pure execution compute time in milliseconds with `performance.now()`.
- Compares total nodes explored, final path step count, and total movement cost.
- Automatically highlights the lowest-cost paths and fastest runtimes in a developer comparison table.

---

## Verification & Testing

The algorithms and maze generators were verified under the following conditions:
1. **Empty Grids**: Confirmed shortest path lengths ($|r_1 - r_2| + |c_1 - c_2|$).
2. **Weighted Detour**: Confirmed that Dijkstra and A\* circumvent high-cost tiles (cost 5x) via cheaper detours, while unweighted BFS walks straight through.
3. **Maze Solvability**: Verified that Recursive Backtracking and Prim's algorithms produce connected, reachable mazes.
4. **Boundary & Blocked Grids**: Confirmed graceful handling of completely wall-surrounded destinations and adjacent start/dest nodes.
