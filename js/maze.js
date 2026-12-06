/**
 * Gridworks - Maze Generation Algorithms
 * Implements:
 * 1. Recursive Backtracking (Randomized DFS passage carver)
 * 2. Randomized Prim's Algorithm (Frontier-based minimal spanning tree maze)
 * 3. Random Maze (Configurable density obstacle scatter)
 * Supports both step-by-step generator animations and instant computation.
 */

const MAZE_DIRECTIONS = [
  [-2, 0, -1, 0], // Up: [dr2, dc2, intermediate_dr, intermediate_dc]
  [0, 2, 0, 1],   // Right
  [2, 0, 1, 0],   // Down
  [0, -2, 0, -1]  // Left
];

/**
 * Connect start and destination nodes safely to the maze passages.
 */
function ensureTerminalsConnected(grid, steps = null) {
  const terminals = [grid.start, grid.dest];
  const totalRows = grid.rows;
  const totalCols = grid.cols;

  for (const term of terminals) {
    // 4-neighbor checks to ensure at least one passage connection
    const neighbors = [
      [term.row - 1, term.col],
      [term.row + 1, term.col],
      [term.row, term.col - 1],
      [term.row, term.col + 1]
    ];

    let hasPassage = false;
    const validNeighbors = [];

    for (const [nr, nc] of neighbors) {
      if (nr >= 0 && nr < totalRows && nc >= 0 && nc < totalCols) {
        const cell = grid.getCell(nr, nc);
        if (cell) {
          validNeighbors.push({ row: nr, col: nc });
          if (!cell.isWall && cell.type !== 'wall') {
            hasPassage = true;
          }
        }
      }
    }

    // If completely surrounded by walls, carve at least two neighbors open
    if (!hasPassage && validNeighbors.length > 0) {
      const pick1 = validNeighbors[0];
      grid.setWall(pick1.row, pick1.col, false);
      if (steps) steps.push({ row: pick1.row, col: pick1.col, isWall: false });

      if (validNeighbors.length > 1) {
        const pick2 = validNeighbors[1];
        grid.setWall(pick2.row, pick2.col, false);
        if (steps) steps.push({ row: pick2.row, col: pick2.col, isWall: false });
      }
    }
  }
}

/**
 * 1. Recursive Backtracking Maze Generator
 * Generates a perfect maze using randomized depth-first search.
 */
function* recursiveBacktrackingGenerator(grid) {
  const totalRows = grid.rows;
  const totalCols = grid.cols;

  // Step 1: Fill entire grid with walls (except Start and Dest)
  for (let r = 0; r < totalRows; r++) {
    for (let c = 0; c < totalCols; c++) {
      if ((r !== grid.start.row || c !== grid.start.col) &&
          (r !== grid.dest.row || c !== grid.dest.col)) {
        grid.setWall(r, c, true);
        yield { row: r, col: c, isWall: true };
      }
    }
  }

  // Use odd coordinates as passage cells
  const visited = Array.from({ length: totalRows }, () => Array(totalCols).fill(false));

  // Pick an initial cell
  const startR = 1 < totalRows ? 1 : 0;
  const startC = 1 < totalCols ? 1 : 0;

  const stack = [[startR, startC]];
  visited[startR][startC] = true;
  grid.setWall(startR, startC, false);
  yield { row: startR, col: startC, isWall: false };

  while (stack.length > 0) {
    const [r, c] = stack[stack.length - 1];

    // Find unvisited neighbors at distance 2
    const candidates = [];
    for (const [dr2, dc2, idr, idc] of MAZE_DIRECTIONS) {
      const nr = r + dr2;
      const nc = c + dc2;
      if (nr > 0 && nr < totalRows - 1 && nc > 0 && nc < totalCols - 1) {
        if (!visited[nr][nc]) {
          candidates.push({ nr, nc, wallR: r + idr, wallC: c + idc });
        }
      }
    }

    if (candidates.length > 0) {
      // Pick random neighbor
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      visited[chosen.nr][chosen.nc] = true;

      // Carve intermediate wall
      grid.setWall(chosen.wallR, chosen.wallC, false);
      yield { row: chosen.wallR, col: chosen.wallC, isWall: false };

      // Carve destination passage
      grid.setWall(chosen.nr, chosen.nc, false);
      yield { row: chosen.nr, col: chosen.nc, isWall: false };

      stack.push([chosen.nr, chosen.nc]);
    } else {
      stack.pop();
    }
  }

  // Ensure Start and Dest have open connections
  const steps = [];
  ensureTerminalsConnected(grid, steps);
  for (const s of steps) {
    yield s;
  }
}

/**
 * 2. Randomized Prim's Algorithm Generator
 * Generates maze via minimum spanning tree frontier expansion.
 */
function* primsMazeGenerator(grid) {
  const totalRows = grid.rows;
  const totalCols = grid.cols;

  // Step 1: Fill entire grid with walls (except Start and Dest)
  for (let r = 0; r < totalRows; r++) {
    for (let c = 0; c < totalCols; c++) {
      if ((r !== grid.start.row || c !== grid.start.col) &&
          (r !== grid.dest.row || c !== grid.dest.col)) {
        grid.setWall(r, c, true);
        yield { row: r, col: c, isWall: true };
      }
    }
  }

  const inMaze = Array.from({ length: totalRows }, () => Array(totalCols).fill(false));
  const frontiers = [];

  // Pick starting cell
  const startR = 1 < totalRows ? 1 : 0;
  const startC = 1 < totalCols ? 1 : 0;

  inMaze[startR][startC] = true;
  grid.setWall(startR, startC, false);
  yield { row: startR, col: startC, isWall: false };

  // Add initial frontiers at distance 2
  function addFrontiers(r, c) {
    for (const [dr2, dc2, idr, idc] of MAZE_DIRECTIONS) {
      const nr = r + dr2;
      const nc = c + dc2;
      if (nr > 0 && nr < totalRows - 1 && nc > 0 && nc < totalCols - 1) {
        if (!inMaze[nr][nc]) {
          frontiers.push({ r: nr, c: nc, fromR: r, fromC: c, wallR: r + idr, wallC: c + idc });
        }
      }
    }
  }

  addFrontiers(startR, startC);

  while (frontiers.length > 0) {
    // Pick random frontier
    const randIndex = Math.floor(Math.random() * frontiers.length);
    const chosen = frontiers.splice(randIndex, 1)[0];

    if (!inMaze[chosen.r][chosen.c]) {
      inMaze[chosen.r][chosen.c] = true;

      // Carve wall and cell
      grid.setWall(chosen.wallR, chosen.wallC, false);
      yield { row: chosen.wallR, col: chosen.wallC, isWall: false };

      grid.setWall(chosen.r, chosen.c, false);
      yield { row: chosen.r, col: chosen.c, isWall: false };

      addFrontiers(chosen.r, chosen.c);
    }
  }

  // Ensure Start and Dest are connected
  const steps = [];
  ensureTerminalsConnected(grid, steps);
  for (const s of steps) {
    yield s;
  }
}

/**
 * 3. Random Maze Generator
 * Generates walls randomly based on a density percentage (0.1 to 0.6).
 */
function* randomMazeGenerator(grid, density = 0.28) {
  const totalRows = grid.rows;
  const totalCols = grid.cols;

  // Clear existing walls first
  grid.clearWallsAndWeights();

  for (let r = 0; r < totalRows; r++) {
    for (let c = 0; c < totalCols; c++) {
      // Never overwrite Start or Dest
      if ((r === grid.start.row && c === grid.start.col) ||
          (r === grid.dest.row && c === grid.dest.col)) {
        continue;
      }

      // Keep immediate start/dest surroundings slightly more open to guarantee path viability
      const distToStart = Math.abs(r - grid.start.row) + Math.abs(c - grid.start.col);
      const distToDest = Math.abs(r - grid.dest.row) + Math.abs(c - grid.dest.col);
      if (distToStart === 1 && Math.random() > 0.15) {
        continue;
      }
      if (distToDest === 1 && Math.random() > 0.15) {
        continue;
      }

      if (Math.random() < density) {
        grid.setWall(r, c, true);
        yield { row: r, col: c, isWall: true };
      }
    }
  }

  // Ensure Start and Dest have open connections
  const steps = [];
  ensureTerminalsConnected(grid, steps);
  for (const s of steps) {
    yield s;
  }
}

/**
 * Instant execution helpers (no animation overhead).
 */
function generateMazeInstant(type, grid, density = 0.28) {
  let gen;
  if (type === 'backtracking') {
    gen = recursiveBacktrackingGenerator(grid);
  } else if (type === 'prims') {
    gen = primsMazeGenerator(grid);
  } else {
    gen = randomMazeGenerator(grid, density);
  }

  // Exhaust generator immediately
  let step = gen.next();
  while (!step.done) {
    step = gen.next();
  }
  grid.render();
}

if (typeof window !== 'undefined') {
  window.GridworksMaze = {
    recursiveBacktrackingGenerator,
    primsMazeGenerator,
    randomMazeGenerator,
    generateMazeInstant
  };
}
