/**
 * Gridworks - Visualization Engine
 * Controls algorithm step consumption, animation loop, speed calibration,
 * play/pause/step/stop transitions, and progressive path illumination.
 */

const VISUALIZER_STATUS = {
  IDLE: 'idle',
  RUNNING: 'running',
  PAUSED: 'paused',
  PATH_ANIMATING: 'path_animating',
  FINISHED: 'finished',
  NO_PATH: 'no_path',
  MAZE_GENERATING: 'maze_generating'
};

class Visualizer {
  constructor(grid, options = {}) {
    this.grid = grid;
    this.status = VISUALIZER_STATUS.IDLE;

    // Active generator & loop handles
    this.activeGenerator = null;
    this.animFrameId = null;
    this.timerId = null;

    // Speed setting (1 to 100)
    this.speed = options.speed || 50;

    // Statistics tracking
    this.stats = {
      nodesVisited: 0,
      pathLength: 0,
      pathCost: 0,
      computeTimeMs: 0,
      status: VISUALIZER_STATUS.IDLE
    };

    // Pending path animation queue
    this.pathQueue = [];
    this.pathIndex = 0;

    // Event callbacks
    this.onStatusChange = options.onStatusChange || (() => {});
    this.onStatsUpdate = options.onStatsUpdate || (() => {});
    this.onNotification = options.onNotification || (() => {});
  }

  /**
   * Set animation speed (1 to 100).
   */
  setSpeed(value) {
    this.speed = Math.max(1, Math.min(100, Number(value)));
  }

  /**
   * Determine steps per frame or frame delay based on speed slider (1 - 100).
   */
  getSpeedProfile() {
    // Speed 100: instantaneous / huge batch
    if (this.speed >= 100) {
      return { batchSize: 500, delayMs: 0 };
    }
    // High speed (70 - 99): multi-step per rAF
    if (this.speed >= 70) {
      const batchSize = Math.floor(1 + ((this.speed - 70) / 29) * 30);
      return { batchSize, delayMs: 0 };
    }
    // Medium speed (30 - 69): 1 to 5 steps per rAF
    if (this.speed >= 30) {
      const batchSize = Math.floor(1 + ((this.speed - 30) / 39) * 4);
      return { batchSize, delayMs: 0 };
    }
    // Low speed (1 - 29): throttled delay with 1 step
    const delayMs = Math.floor((30 - this.speed) * 8); // up to ~230ms delay
    return { batchSize: 1, delayMs };
  }

  /**
   * Start executing an algorithm on the grid.
   */
  startAlgorithm(algoKey) {
    // If currently running, stop previous first
    if (this.status === VISUALIZER_STATUS.RUNNING || this.status === VISUALIZER_STATUS.PATH_ANIMATING) {
      this.stop();
    }

    const algoDef = window.GridworksAlgorithms.ALGORITHMS[algoKey];
    if (!algoDef) {
      this.onNotification('Invalid algorithm selected.', 'error');
      return;
    }

    // Clear visualization without destroying walls/weights
    this.grid.clearVisualization();

    // Measure pure computation time in advance
    const benchmarkResult = algoDef.solve(this.grid.matrix, this.grid.start, this.grid.dest);

    // Initialize stats
    this.stats = {
      nodesVisited: 0,
      pathLength: 0,
      pathCost: 0,
      computeTimeMs: benchmarkResult.computeTimeMs,
      status: VISUALIZER_STATUS.RUNNING
    };
    this.onStatsUpdate(this.stats);

    // Instantiate generator
    this.activeGenerator = algoDef.generator(this.grid.matrix, this.grid.start, this.grid.dest);
    this.setStatus(VISUALIZER_STATUS.RUNNING);

    this.runLoop();
  }

  /**
   * Main animation loop.
   */
  runLoop() {
    if (this.status !== VISUALIZER_STATUS.RUNNING) return;

    const { batchSize, delayMs } = this.getSpeedProfile();

    const executeBatch = () => {
      if (this.status !== VISUALIZER_STATUS.RUNNING) return;

      let stepsExecuted = 0;
      let shouldRerender = false;

      while (stepsExecuted < batchSize && this.status === VISUALIZER_STATUS.RUNNING) {
        const nextStep = this.activeGenerator.next();

        if (nextStep.done) {
          // Finished without explicit path event
          this.activeGenerator = null;
          return;
        }

        const evt = nextStep.value;
        stepsExecuted++;

        if (evt.type === 'visit') {
          const cell = this.grid.getCell(evt.row, evt.col);
          if (cell && cell.type !== CELL_TYPES.START && cell.type !== CELL_TYPES.DEST) {
            cell.visualState = VISUAL_STATES.VISITED;
            shouldRerender = true;
          }
          this.stats.nodesVisited++;
        } else if (evt.type === 'frontier') {
          const cell = this.grid.getCell(evt.row, evt.col);
          if (cell && cell.type !== CELL_TYPES.START && cell.type !== CELL_TYPES.DEST) {
            if (cell.visualState !== VISUAL_STATES.VISITED) {
              cell.visualState = VISUAL_STATES.FRONTIER;
              shouldRerender = true;
            }
          }
        } else if (evt.type === 'path') {
          // Path found! Start progressive path animation
          this.stats.nodesVisited = evt.nodesVisited || this.stats.nodesVisited;
          this.stats.pathLength = evt.length;
          this.stats.pathCost = evt.cost;
          this.onStatsUpdate(this.stats);

          if (shouldRerender) this.grid.render();
          this.startPathAnimation(evt.path);
          return;
        } else if (evt.type === 'notFound') {
          this.stats.nodesVisited = evt.nodesVisited || this.stats.nodesVisited;
          this.stats.pathLength = 0;
          this.stats.pathCost = 0;
          this.onStatsUpdate(this.stats);

          if (shouldRerender) this.grid.render();
          this.setStatus(VISUALIZER_STATUS.NO_PATH);
          this.onNotification('No viable path exists between Start and Destination.', 'warning');
          return;
        }
      }

      if (shouldRerender) {
        this.grid.render();
        this.onStatsUpdate(this.stats);
      }

      // Schedule next tick
      if (this.status === VISUALIZER_STATUS.RUNNING) {
        if (delayMs > 0) {
          this.timerId = setTimeout(() => this.runLoop(), delayMs);
        } else {
          this.animFrameId = requestAnimationFrame(() => this.runLoop());
        }
      }
    };

    executeBatch();
  }

  /**
   * Step forward exactly once (for manual step-by-step debugging).
   */
  stepForward(algoKey) {
    if (this.status === VISUALIZER_STATUS.PATH_ANIMATING || 
       (this.status === VISUALIZER_STATUS.PAUSED && this.pathQueue.length > 0 && this.pathIndex < this.pathQueue.length)) {
      // Step through path animation
      this.stepPathOnce();
      if (this.pathIndex >= this.pathQueue.length) {
        this.setStatus(VISUALIZER_STATUS.FINISHED);
      }
      return;
    }

    if (this.status === VISUALIZER_STATUS.FINISHED || this.status === VISUALIZER_STATUS.NO_PATH) {
      return;
    }

    // If idle, prepare generator and enter paused state
    if (this.status === VISUALIZER_STATUS.IDLE) {
      const algoDef = window.GridworksAlgorithms.ALGORITHMS[algoKey];
      if (!algoDef) return;

      this.grid.clearVisualization();
      const benchmark = algoDef.solve(this.grid.matrix, this.grid.start, this.grid.dest);
      this.stats = {
        nodesVisited: 0,
        pathLength: 0,
        pathCost: 0,
        computeTimeMs: benchmark.computeTimeMs,
        status: VISUALIZER_STATUS.PAUSED
      };
      this.activeGenerator = algoDef.generator(this.grid.matrix, this.grid.start, this.grid.dest);
      this.setStatus(VISUALIZER_STATUS.PAUSED);
    }

    if (!this.activeGenerator) return;

    let advanced = false;
    while (!advanced) {
      const nextStep = this.activeGenerator.next();
      if (nextStep.done) {
        this.setStatus(VISUALIZER_STATUS.FINISHED);
        return;
      }

      const evt = nextStep.value;
      if (evt.type === 'visit') {
        const cell = this.grid.getCell(evt.row, evt.col);
        if (cell && cell.type !== CELL_TYPES.START && cell.type !== CELL_TYPES.DEST) {
          cell.visualState = VISUAL_STATES.VISITED;
        }
        this.stats.nodesVisited++;
        advanced = true;
      } else if (evt.type === 'frontier') {
        const cell = this.grid.getCell(evt.row, evt.col);
        if (cell && cell.type !== CELL_TYPES.START && cell.type !== CELL_TYPES.DEST) {
          if (cell.visualState !== VISUAL_STATES.VISITED) {
            cell.visualState = VISUAL_STATES.FRONTIER;
          }
        }
      } else if (evt.type === 'path') {
        this.stats.nodesVisited = evt.nodesVisited || this.stats.nodesVisited;
        this.stats.pathLength = evt.length;
        this.stats.pathCost = evt.cost;
        this.onStatsUpdate(this.stats);
        this.grid.render();
        this.startPathAnimation(evt.path);
        return;
      } else if (evt.type === 'notFound') {
        this.stats.nodesVisited = evt.nodesVisited || this.stats.nodesVisited;
        this.stats.pathLength = 0;
        this.stats.pathCost = 0;
        this.onStatsUpdate(this.stats);
        this.grid.render();
        this.setStatus(VISUALIZER_STATUS.NO_PATH);
        this.onNotification('No path found.', 'warning');
        return;
      }
    }

    this.grid.render();
    this.onStatsUpdate(this.stats);
  }

  /**
   * Start progressive illumination of the final path.
   */
  startPathAnimation(path) {
    this.setStatus(VISUALIZER_STATUS.PATH_ANIMATING);
    this.pathQueue = path || [];
    this.pathIndex = 0;

    // At instant speed (100), illuminate immediately
    if (this.speed >= 100) {
      for (const node of this.pathQueue) {
        const cell = this.grid.getCell(node.row, node.col);
        if (cell && cell.type !== CELL_TYPES.START && cell.type !== CELL_TYPES.DEST) {
          cell.visualState = VISUAL_STATES.PATH;
        }
      }
      this.grid.render();
      this.setStatus(VISUALIZER_STATUS.FINISHED);
      return;
    }

    this.runPathLoop();
  }

  /**
   * Progressive path illumination loop.
   */
  runPathLoop() {
    if (this.status !== VISUALIZER_STATUS.PATH_ANIMATING) return;

    const delay = Math.max(10, Math.floor(45 - (this.speed / 100) * 35));

    this.stepPathOnce();

    if (this.pathIndex < this.pathQueue.length) {
      this.timerId = setTimeout(() => this.runPathLoop(), delay);
    } else {
      this.setStatus(VISUALIZER_STATUS.FINISHED);
    }
  }

  /**
   * Advance 1 node along final path.
   */
  stepPathOnce() {
    if (this.pathIndex < this.pathQueue.length) {
      const node = this.pathQueue[this.pathIndex++];
      const cell = this.grid.getCell(node.row, node.col);
      if (cell && cell.type !== CELL_TYPES.START && cell.type !== CELL_TYPES.DEST) {
        cell.visualState = VISUAL_STATES.PATH;
      }
      this.grid.render();
    }
  }

  /**
   * Pause execution.
   */
  pause() {
    if (this.status === VISUALIZER_STATUS.RUNNING || this.status === VISUALIZER_STATUS.PATH_ANIMATING) {
      this.clearTimers();
      this.setStatus(VISUALIZER_STATUS.PAUSED);
    }
  }

  /**
   * Resume paused execution.
   */
  resume() {
    if (this.status === VISUALIZER_STATUS.PAUSED) {
      if (this.pathQueue.length > 0 && this.pathIndex < this.pathQueue.length) {
        this.setStatus(VISUALIZER_STATUS.PATH_ANIMATING);
        this.runPathLoop();
      } else {
        this.setStatus(VISUALIZER_STATUS.RUNNING);
        this.runLoop();
      }
    }
  }

  /**
   * Stop active animation completely.
   */
  stop() {
    this.clearTimers();
    this.activeGenerator = null;
    this.pathQueue = [];
    this.pathIndex = 0;
    this.setStatus(VISUALIZER_STATUS.IDLE);
  }

  /**
   * Animate maze generation.
   */
  startMazeAnimation(generator) {
    this.stop();
    this.setStatus(VISUALIZER_STATUS.MAZE_GENERATING);

    const { batchSize, delayMs } = this.getSpeedProfile();

    const mazeLoop = () => {
      if (this.status !== VISUALIZER_STATUS.MAZE_GENERATING) return;

      let count = 0;
      let done = false;

      while (count < Math.max(5, batchSize * 2) && !done) {
        const step = generator.next();
        if (step.done) {
          done = true;
          break;
        }
        count++;
      }

      this.grid.render();

      if (!done && this.status === VISUALIZER_STATUS.MAZE_GENERATING) {
        if (delayMs > 0) {
          this.timerId = setTimeout(mazeLoop, Math.min(25, delayMs));
        } else {
          this.animFrameId = requestAnimationFrame(mazeLoop);
        }
      } else {
        this.setStatus(VISUALIZER_STATUS.IDLE);
        this.grid.render();
      }
    };

    mazeLoop();
  }

  /**
   * Clear active timers / rAF handles.
   */
  clearTimers() {
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  /**
   * Change status and fire event callback.
   */
  setStatus(newStatus) {
    this.status = newStatus;
    this.stats.status = newStatus;
    this.onStatusChange(newStatus);
    this.onStatsUpdate(this.stats);
  }
}

if (typeof window !== 'undefined') {
  window.Visualizer = Visualizer;
  window.VISUALIZER_STATUS = VISUALIZER_STATUS;
}
