/**
 * Gridworks - Pathfinding Algorithms & Data Structures
 * Contains MinHeap priority queue, 4-directional pathfinding implementations (BFS, DFS, Dijkstra, A*),
 * event generators for step-by-step visualization, and pure benchmark solvers.
 */

/**
 * Binary Min-Heap Priority Queue implementation for Dijkstra and A*.
 */
class MinHeap {
  constructor(comparator = (a, b) => a.priority - b.priority) {
    this.heap = [];
    this.comparator = comparator;
  }

  size() {
    return this.heap.length;
  }

  isEmpty() {
    return this.heap.length === 0;
  }

  peek() {
    return this.heap.length > 0 ? this.heap[0] : null;
  }

  push(item) {
    this.heap.push(item);
    this._siftUp(this.heap.length - 1);
  }

  pop() {
    if (this.isEmpty()) return null;
    const top = this.heap[0];
    const bottom = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = bottom;
      this._siftDown(0);
    }
    return top;
  }

  _siftUp(index) {
    let parent = (index - 1) >> 1;
    while (index > 0 && this.comparator(this.heap[index], this.heap[parent]) < 0) {
      this._swap(index, parent);
      index = parent;
      parent = (index - 1) >> 1;
    }
  }

  _siftDown(index) {
    const len = this.heap.length;
    while (true) {
      const left = (index << 1) + 1;
      const right = left + 1;
      let smallest = index;

      if (left < len && this.comparator(this.heap[left], this.heap[smallest]) < 0) {
        smallest = left;
      }
      if (right < len && this.comparator(this.heap[right], this.heap[smallest]) < 0) {
        smallest = right;
      }

      if (smallest !== index) {
        this._swap(index, smallest);
        index = smallest;
      } else {
        break;
      }
    }
  }

  _swap(i, j) {
    const temp = this.heap[i];
    this.heap[i] = this.heap[j];
    this.heap[j] = temp;
  }
}

/**
 * 4-directional neighbor offsets: Up, Right, Down, Left.
 * Diagonal moves are explicitly disallowed.
 */
const DIRECTIONS = [
  [-1, 0], // Up
  [0, 1],  // Right
  [1, 0],  // Down
  [0, -1]  // Left
];

/**
 * Helper to obtain 4-directional valid neighbors within grid boundaries.
 */
function getValidNeighbors(grid, row, col) {
  const neighbors = [];
  const totalRows = grid.length;
  const totalCols = grid[0].length;

  for (const [dr, dc] of DIRECTIONS) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr >= 0 && nr < totalRows && nc >= 0 && nc < totalCols) {
      const cell = grid[nr][nc];
      if (!cell.isWall) {
        neighbors.push(cell);
      }
    }
  }
  return neighbors;
}

/**
 * Reconstruct path from predecessors map.
 */
function reconstructPath(predecessors, start, dest, grid) {
  const path = [];
  let currKey = `${dest.row},${dest.col}`;
  const startKey = `${start.row},${start.col}`;

  let totalCost = 0;

  // Destination reached
  while (currKey) {
    const [r, c] = currKey.split(',').map(Number);
    path.push({ row: r, col: c });

    if (currKey === startKey) break;

    // Movement cost into cell (r, c)
    const cell = grid[r][c];
    totalCost += cell.weight || 1;

    currKey = predecessors.get(currKey);
  }

  path.reverse();

  // If path does not start with start node, start and dest were disconnected
  if (path.length === 0 || path[0].row !== start.row || path[0].col !== start.col) {
    return { path: [], length: 0, cost: 0 };
  }

  // Path length in terms of steps is path.length - 1 (or number of edges)
  return {
    path,
    length: path.length - 1,
    cost: totalCost
  };
}

/**
 * Manhattan distance heuristic for A*.
 * Admissible since minimum step cost is 1.
 */
function manhattanDistance(r1, c1, r2, c2) {
  return Math.abs(r1 - r2) + Math.abs(c1 - c2);
}

// ============================================================================
// GENERATOR IMPLEMENTATIONS (FOR VISUALIZATION)
// ============================================================================

/**
 * Breadth-First Search (BFS) Generator
 * Explores level-by-level using a FIFO queue.
 * Guarantees shortest path in unweighted graphs.
 */
function* bfsGenerator(grid, start, dest) {
  const totalRows = grid.length;
  const totalCols = grid[0].length;
  const startKey = `${start.row},${start.col}`;
  const destKey = `${dest.row},${dest.col}`;

  if (startKey === destKey) {
    yield {
      type: 'path',
      path: [{ row: start.row, col: start.col }],
      length: 0,
      cost: 0,
      nodesVisited: 1
    };
    return;
  }

  const queue = [{ row: start.row, col: start.col }];
  let queueHead = 0; // O(1) dequeue with pointer

  const visited = new Set([startKey]);
  const predecessors = new Map();
  let nodesVisited = 0;

  yield { type: 'frontier', row: start.row, col: start.col };

  while (queueHead < queue.length) {
    const curr = queue[queueHead++];
    const currKey = `${curr.row},${curr.col}`;
    nodesVisited++;

    yield { type: 'visit', row: curr.row, col: curr.col, cost: 0 };

    if (curr.row === dest.row && curr.col === dest.col) {
      const result = reconstructPath(predecessors, start, dest, grid);
      yield {
        type: 'path',
        path: result.path,
        length: result.length,
        cost: result.cost,
        nodesVisited
      };
      return;
    }

    const neighbors = getValidNeighbors(grid, curr.row, curr.col);
    for (const neighbor of neighbors) {
      const nKey = `${neighbor.row},${neighbor.col}`;
      if (!visited.has(nKey)) {
        visited.add(nKey);
        predecessors.set(nKey, currKey);
        queue.push({ row: neighbor.row, col: neighbor.col });
        yield { type: 'frontier', row: neighbor.row, col: neighbor.col };
      }
    }
  }

  yield { type: 'notFound', nodesVisited };
}

/**
 * Depth-First Search (DFS) Generator
 * Explores deep along branches using an explicit LIFO stack.
 * Does not guarantee shortest or optimal path.
 */
function* dfsGenerator(grid, start, dest) {
  const startKey = `${start.row},${start.col}`;
  const destKey = `${dest.row},${dest.col}`;

  if (startKey === destKey) {
    yield {
      type: 'path',
      path: [{ row: start.row, col: start.col }],
      length: 0,
      cost: 0,
      nodesVisited: 1
    };
    return;
  }

  const stack = [{ row: start.row, col: start.col }];
  const visited = new Set();
  const predecessors = new Map();
  let nodesVisited = 0;

  yield { type: 'frontier', row: start.row, col: start.col };

  while (stack.length > 0) {
    const curr = stack.pop();
    const currKey = `${curr.row},${curr.col}`;

    if (visited.has(currKey)) continue;

    visited.add(currKey);
    nodesVisited++;
    yield { type: 'visit', row: curr.row, col: curr.col, cost: 0 };

    if (curr.row === dest.row && curr.col === dest.col) {
      const result = reconstructPath(predecessors, start, dest, grid);
      yield {
        type: 'path',
        path: result.path,
        length: result.length,
        cost: result.cost,
        nodesVisited
      };
      return;
    }

    const neighbors = getValidNeighbors(grid, curr.row, curr.col);
    // Push in reverse to prioritize standard exploration order
    for (let i = neighbors.length - 1; i >= 0; i--) {
      const neighbor = neighbors[i];
      const nKey = `${neighbor.row},${neighbor.col}`;
      if (!visited.has(nKey)) {
        if (!predecessors.has(nKey)) {
          predecessors.set(nKey, currKey);
        }
        stack.push({ row: neighbor.row, col: neighbor.col });
        yield { type: 'frontier', row: neighbor.row, col: neighbor.col };
      }
    }
  }

  yield { type: 'notFound', nodesVisited };
}

/**
 * Dijkstra's Algorithm Generator
 * Uses accumulated path cost and a binary min-heap priority queue.
 * Guarantees minimum-cost path on weighted grids.
 */
function* dijkstraGenerator(grid, start, dest) {
  const startKey = `${start.row},${start.col}`;
  const destKey = `${dest.row},${dest.col}`;

  if (startKey === destKey) {
    yield {
      type: 'path',
      path: [{ row: start.row, col: start.col }],
      length: 0,
      cost: 0,
      nodesVisited: 1
    };
    return;
  }

  const pq = new MinHeap((a, b) => a.cost - b.cost);
  const distances = new Map();
  const predecessors = new Map();
  const visited = new Set();

  distances.set(startKey, 0);
  pq.push({ row: start.row, col: start.col, cost: 0 });
  yield { type: 'frontier', row: start.row, col: start.col };

  let nodesVisited = 0;

  while (!pq.isEmpty()) {
    const current = pq.pop();
    const currKey = `${current.row},${current.col}`;

    if (visited.has(currKey)) continue;

    visited.add(currKey);
    nodesVisited++;

    yield { type: 'visit', row: current.row, col: current.col, cost: current.cost };

    if (current.row === dest.row && current.col === dest.col) {
      const result = reconstructPath(predecessors, start, dest, grid);
      yield {
        type: 'path',
        path: result.path,
        length: result.length,
        cost: current.cost,
        nodesVisited
      };
      return;
    }

    const neighbors = getValidNeighbors(grid, current.row, current.col);
    for (const neighbor of neighbors) {
      const nKey = `${neighbor.row},${neighbor.col}`;
      if (visited.has(nKey)) continue;

      const edgeWeight = neighbor.weight || 1;
      const newDist = current.cost + edgeWeight;
      const prevDist = distances.has(nKey) ? distances.get(nKey) : Infinity;

      if (newDist < prevDist) {
        distances.set(nKey, newDist);
        predecessors.set(nKey, currKey);
        pq.push({ row: neighbor.row, col: neighbor.col, cost: newDist });
        yield { type: 'frontier', row: neighbor.row, col: neighbor.col };
      }
    }
  }

  yield { type: 'notFound', nodesVisited };
}

/**
 * A* Search Algorithm Generator
 * Uses f(n) = g(n) + h(n) with Manhattan distance heuristic.
 * Guarantees optimal path with admissible heuristic on non-negative weights.
 */
function* astarGenerator(grid, start, dest) {
  const startKey = `${start.row},${start.col}`;
  const destKey = `${dest.row},${dest.col}`;

  if (startKey === destKey) {
    yield {
      type: 'path',
      path: [{ row: start.row, col: start.col }],
      length: 0,
      cost: 0,
      nodesVisited: 1
    };
    return;
  }

  // MinHeap sorted by f score, tie-breaking on h score (prefer closer to dest)
  const pq = new MinHeap((a, b) => {
    if (a.f !== b.f) return a.f - b.f;
    return a.h - b.h;
  });

  const gScore = new Map();
  const predecessors = new Map();
  const visited = new Set();

  const initialH = manhattanDistance(start.row, start.col, dest.row, dest.col);
  gScore.set(startKey, 0);

  pq.push({
    row: start.row,
    col: start.col,
    g: 0,
    h: initialH,
    f: initialH
  });

  yield { type: 'frontier', row: start.row, col: start.col };
  let nodesVisited = 0;

  while (!pq.isEmpty()) {
    const current = pq.pop();
    const currKey = `${current.row},${current.col}`;

    if (visited.has(currKey)) continue;

    visited.add(currKey);
    nodesVisited++;

    yield { type: 'visit', row: current.row, col: current.col, cost: current.g };

    if (current.row === dest.row && current.col === dest.col) {
      const result = reconstructPath(predecessors, start, dest, grid);
      yield {
        type: 'path',
        path: result.path,
        length: result.length,
        cost: current.g,
        nodesVisited
      };
      return;
    }

    const neighbors = getValidNeighbors(grid, current.row, current.col);
    for (const neighbor of neighbors) {
      const nKey = `${neighbor.row},${neighbor.col}`;
      if (visited.has(nKey)) continue;

      const edgeWeight = neighbor.weight || 1;
      const tentativeG = current.g + edgeWeight;
      const currentG = gScore.has(nKey) ? gScore.get(nKey) : Infinity;

      if (tentativeG < currentG) {
        gScore.set(nKey, tentativeG);
        predecessors.set(nKey, currKey);

        const h = manhattanDistance(neighbor.row, neighbor.col, dest.row, dest.col);
        const f = tentativeG + h;

        pq.push({
          row: neighbor.row,
          col: neighbor.col,
          g: tentativeG,
          h,
          f
        });

        yield { type: 'frontier', row: neighbor.row, col: neighbor.col };
      }
    }
  }

  yield { type: 'notFound', nodesVisited };
}

// ============================================================================
// SYNCHRONOUS BENCHMARK SOLVERS (FOR COMPARISON MODE & METRICS)
// ============================================================================

/**
 * Pure synchronous BFS solver without generator yielding overhead.
 */
function solveBFS(grid, start, dest) {
  const t0 = performance.now();
  const startKey = `${start.row},${start.col}`;
  const destKey = `${dest.row},${dest.col}`;

  if (startKey === destKey) {
    return {
      found: true,
      nodesVisited: 1,
      pathLength: 0,
      pathCost: 0,
      computeTimeMs: performance.now() - t0
    };
  }

  const queue = [{ row: start.row, col: start.col }];
  let queueHead = 0;
  const visited = new Set([startKey]);
  const predecessors = new Map();
  let nodesVisited = 0;

  while (queueHead < queue.length) {
    const curr = queue[queueHead++];
    const currKey = `${curr.row},${curr.col}`;
    nodesVisited++;

    if (curr.row === dest.row && curr.col === dest.col) {
      const result = reconstructPath(predecessors, start, dest, grid);
      return {
        found: true,
        nodesVisited,
        pathLength: result.length,
        pathCost: result.cost,
        computeTimeMs: performance.now() - t0
      };
    }

    const neighbors = getValidNeighbors(grid, curr.row, curr.col);
    for (const neighbor of neighbors) {
      const nKey = `${neighbor.row},${neighbor.col}`;
      if (!visited.has(nKey)) {
        visited.add(nKey);
        predecessors.set(nKey, currKey);
        queue.push({ row: neighbor.row, col: neighbor.col });
      }
    }
  }

  return {
    found: false,
    nodesVisited,
    pathLength: 0,
    pathCost: 0,
    computeTimeMs: performance.now() - t0
  };
}

/**
 * Pure synchronous DFS solver.
 */
function solveDFS(grid, start, dest) {
  const t0 = performance.now();
  const startKey = `${start.row},${start.col}`;
  const destKey = `${dest.row},${dest.col}`;

  if (startKey === destKey) {
    return {
      found: true,
      nodesVisited: 1,
      pathLength: 0,
      pathCost: 0,
      computeTimeMs: performance.now() - t0
    };
  }

  const stack = [{ row: start.row, col: start.col }];
  const visited = new Set();
  const predecessors = new Map();
  let nodesVisited = 0;

  while (stack.length > 0) {
    const curr = stack.pop();
    const currKey = `${curr.row},${curr.col}`;

    if (visited.has(currKey)) continue;
    visited.add(currKey);
    nodesVisited++;

    if (curr.row === dest.row && curr.col === dest.col) {
      const result = reconstructPath(predecessors, start, dest, grid);
      return {
        found: true,
        nodesVisited,
        pathLength: result.length,
        pathCost: result.cost,
        computeTimeMs: performance.now() - t0
      };
    }

    const neighbors = getValidNeighbors(grid, curr.row, curr.col);
    for (let i = neighbors.length - 1; i >= 0; i--) {
      const neighbor = neighbors[i];
      const nKey = `${neighbor.row},${neighbor.col}`;
      if (!visited.has(nKey)) {
        if (!predecessors.has(nKey)) {
          predecessors.set(nKey, currKey);
        }
        stack.push({ row: neighbor.row, col: neighbor.col });
      }
    }
  }

  return {
    found: false,
    nodesVisited,
    pathLength: 0,
    pathCost: 0,
    computeTimeMs: performance.now() - t0
  };
}

/**
 * Pure synchronous Dijkstra solver.
 */
function solveDijkstra(grid, start, dest) {
  const t0 = performance.now();
  const startKey = `${start.row},${start.col}`;
  const destKey = `${dest.row},${dest.col}`;

  if (startKey === destKey) {
    return {
      found: true,
      nodesVisited: 1,
      pathLength: 0,
      pathCost: 0,
      computeTimeMs: performance.now() - t0
    };
  }

  const pq = new MinHeap((a, b) => a.cost - b.cost);
  const distances = new Map();
  const predecessors = new Map();
  const visited = new Set();

  distances.set(startKey, 0);
  pq.push({ row: start.row, col: start.col, cost: 0 });
  let nodesVisited = 0;

  while (!pq.isEmpty()) {
    const current = pq.pop();
    const currKey = `${current.row},${current.col}`;

    if (visited.has(currKey)) continue;
    visited.add(currKey);
    nodesVisited++;

    if (current.row === dest.row && current.col === dest.col) {
      const result = reconstructPath(predecessors, start, dest, grid);
      return {
        found: true,
        nodesVisited,
        pathLength: result.length,
        pathCost: current.cost,
        computeTimeMs: performance.now() - t0
      };
    }

    const neighbors = getValidNeighbors(grid, current.row, current.col);
    for (const neighbor of neighbors) {
      const nKey = `${neighbor.row},${neighbor.col}`;
      if (visited.has(nKey)) continue;

      const edgeWeight = neighbor.weight || 1;
      const newDist = current.cost + edgeWeight;
      const prevDist = distances.has(nKey) ? distances.get(nKey) : Infinity;

      if (newDist < prevDist) {
        distances.set(nKey, newDist);
        predecessors.set(nKey, currKey);
        pq.push({ row: neighbor.row, col: neighbor.col, cost: newDist });
      }
    }
  }

  return {
    found: false,
    nodesVisited,
    pathLength: 0,
    pathCost: 0,
    computeTimeMs: performance.now() - t0
  };
}

/**
 * Pure synchronous A* solver.
 */
function solveAStar(grid, start, dest) {
  const t0 = performance.now();
  const startKey = `${start.row},${start.col}`;
  const destKey = `${dest.row},${dest.col}`;

  if (startKey === destKey) {
    return {
      found: true,
      nodesVisited: 1,
      pathLength: 0,
      pathCost: 0,
      computeTimeMs: performance.now() - t0
    };
  }

  const pq = new MinHeap((a, b) => {
    if (a.f !== b.f) return a.f - b.f;
    return a.h - b.h;
  });

  const gScore = new Map();
  const predecessors = new Map();
  const visited = new Set();

  const initialH = manhattanDistance(start.row, start.col, dest.row, dest.col);
  gScore.set(startKey, 0);

  pq.push({
    row: start.row,
    col: start.col,
    g: 0,
    h: initialH,
    f: initialH
  });

  let nodesVisited = 0;

  while (!pq.isEmpty()) {
    const current = pq.pop();
    const currKey = `${current.row},${current.col}`;

    if (visited.has(currKey)) continue;
    visited.add(currKey);
    nodesVisited++;

    if (current.row === dest.row && current.col === dest.col) {
      const result = reconstructPath(predecessors, start, dest, grid);
      return {
        found: true,
        nodesVisited,
        pathLength: result.length,
        pathCost: current.g,
        computeTimeMs: performance.now() - t0
      };
    }

    const neighbors = getValidNeighbors(grid, current.row, current.col);
    for (const neighbor of neighbors) {
      const nKey = `${neighbor.row},${neighbor.col}`;
      if (visited.has(nKey)) continue;

      const edgeWeight = neighbor.weight || 1;
      const tentativeG = current.g + edgeWeight;
      const currentG = gScore.has(nKey) ? gScore.get(nKey) : Infinity;

      if (tentativeG < currentG) {
        gScore.set(nKey, tentativeG);
        predecessors.set(nKey, currKey);

        const h = manhattanDistance(neighbor.row, neighbor.col, dest.row, dest.col);
        const f = tentativeG + h;

        pq.push({
          row: neighbor.row,
          col: neighbor.col,
          g: tentativeG,
          h,
          f
        });
      }
    }
  }

  return {
    found: false,
    nodesVisited,
    pathLength: 0,
    pathCost: 0,
    computeTimeMs: performance.now() - t0
  };
}

/**
 * Registry of available algorithms with metadata and generator factories.
 */
const ALGORITHMS = {
  bfs: {
    id: 'bfs',
    name: 'Breadth-First Search (BFS)',
    shortName: 'BFS',
    isShortestPath: true,
    supportsWeights: false,
    description: 'Explores equally in all directions. Guarantees the shortest path on unweighted grids.',
    generator: bfsGenerator,
    solve: solveBFS
  },
  dfs: {
    id: 'dfs',
    name: 'Depth-First Search (DFS)',
    shortName: 'DFS',
    isShortestPath: false,
    supportsWeights: false,
    description: 'Dives deep along paths before backtracking. Does not guarantee the shortest path.',
    generator: dfsGenerator,
    solve: solveDFS
  },
  dijkstra: {
    id: 'dijkstra',
    name: "Dijkstra's Algorithm",
    shortName: 'Dijkstra',
    isShortestPath: true,
    supportsWeights: true,
    description: 'The father of pathfinding. Uses a priority queue to guarantee the lowest movement cost.',
    generator: dijkstraGenerator,
    solve: solveDijkstra
  },
  astar: {
    id: 'astar',
    name: 'A* Search',
    shortName: 'A*',
    isShortestPath: true,
    supportsWeights: true,
    description: 'Heuristic-guided search f(n) = g(n) + h(n). Guarantees the lowest cost with optimal efficiency.',
    generator: astarGenerator,
    solve: solveAStar
  }
};

// Export to window / module
if (typeof window !== 'undefined') {
  window.GridworksAlgorithms = {
    MinHeap,
    ALGORITHMS,
    bfsGenerator,
    dfsGenerator,
    dijkstraGenerator,
    astarGenerator,
    solveBFS,
    solveDFS,
    solveDijkstra,
    solveAStar
  };
}
