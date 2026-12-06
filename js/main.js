/**
 * Gridworks - Main Controller & Event Orchestrator
 * Wires Canvas, Grid, Algorithms, Maze Generators, Visualizer,
 * UI Controls, Drag & Paint interactions, Keyboard Shortcuts, and Benchmark Comparisons.
 */

(function () {
  'use strict';

  // State
  let grid = null;
  let visualizer = null;
  let selectedAlgorithm = 'astar';
  let activeTool = 'wall';
  let isMouseDown = false;
  let dragMode = null; // null | 'tool' | 'start' | 'dest'
  let drawWallMode = true; // true = draw, false = erase for wall toggles

  // Preferences Storage Key
  const STORAGE_KEY = 'gridworks_preferences';

  // DOM Elements
  const canvas = document.getElementById('gridCanvas');
  const canvasContainer = document.getElementById('canvasContainer');
  const toastContainer = document.getElementById('toastContainer');

  // Top Nav Elements
  const activeAlgoBadge = document.getElementById('activeAlgoBadge');
  const activeAlgoName = document.getElementById('activeAlgoName');
  const activeAlgoMeta = document.getElementById('activeAlgoMeta');
  const headerStatus = document.getElementById('headerStatus');
  const btnCompareModal = document.getElementById('btnCompareModal');
  const btnShortcutsModal = document.getElementById('btnShortcutsModal');

  // Sidebar Controls
  const algoCards = document.querySelectorAll('.algo-card');
  const toolBtns = document.querySelectorAll('.tool-btn');
  const btnStart = document.getElementById('btnStart');
  const btnStartText = document.getElementById('btnStartText');
  const btnPause = document.getElementById('btnPause');
  const btnPauseText = document.getElementById('btnPauseText');
  const btnStep = document.getElementById('btnStep');
  const btnClearPath = document.getElementById('btnClearPath');
  const btnResetGrid = document.getElementById('btnResetGrid');

  // Maze Controls
  const btnMazeBacktracking = document.getElementById('btnMazeBacktracking');
  const btnMazePrims = document.getElementById('btnMazePrims');
  const btnMazeRandom = document.getElementById('btnMazeRandom');
  const mazeDensity = document.getElementById('mazeDensity');
  const densityVal = document.getElementById('densityVal');
  const animateMazeToggle = document.getElementById('animateMazeToggle');

  // Speed Controls
  const speedSlider = document.getElementById('speedSlider');
  const speedBadge = document.getElementById('speedBadge');

  // Bottom Panel Metrics
  const statStatus = document.getElementById('statStatus');
  const statVisited = document.getElementById('statVisited');
  const statLength = document.getElementById('statLength');
  const statCost = document.getElementById('statCost');
  const statTime = document.getElementById('statTime');

  // Modals
  const compareModal = document.getElementById('compareModal');
  const btnCloseCompareModal = document.getElementById('btnCloseCompareModal');
  const btnRunComparison = document.getElementById('btnRunComparison');
  const comparisonTbody = document.getElementById('comparisonTbody');

  const shortcutsModal = document.getElementById('shortcutsModal');
  const btnCloseShortcutsModal = document.getElementById('btnCloseShortcutsModal');

  /**
   * Show unobtrusive floating toast message.
   */
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;

    toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-6px)';
      setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 300);
    }, 2800);
  }

  /**
   * Load stored preferences.
   */
  function loadPreferences() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (data) {
        const prefs = JSON.parse(data);
        if (prefs.speed) speedSlider.value = prefs.speed;
        if (prefs.algorithm && window.GridworksAlgorithms.ALGORITHMS[prefs.algorithm]) {
          selectedAlgorithm = prefs.algorithm;
        }
        if (prefs.density) {
          mazeDensity.value = prefs.density;
          densityVal.textContent = `${prefs.density}%`;
        }
      }
    } catch (e) {
      // Ignore storage errors in restricted iframe environments
    }
  }

  /**
   * Save preferences to localStorage.
   */
  function savePreferences() {
    try {
      const prefs = {
        speed: speedSlider.value,
        algorithm: selectedAlgorithm,
        density: mazeDensity.value
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (e) {
      // Ignore storage errors
    }
  }

  /**
   * Initialize Grid & Visualizer instances.
   */
  function initGridAndVisualizer() {
    grid = new Grid(22, 35, canvas);

    visualizer = new Visualizer(grid, {
      speed: Number(speedSlider.value),
      onStatusChange: handleStatusChange,
      onStatsUpdate: handleStatsUpdate,
      onNotification: showToast
    });

    updateSpeedDisplay(speedSlider.value);
    selectAlgorithm(selectedAlgorithm);
  }

  /**
   * Handle visualizer status transitions.
   */
  function handleStatusChange(status) {
    statStatus.textContent = status.toUpperCase().replace('_', ' ');
    statStatus.className = `metric-value status-${status.toLowerCase().replace('_', '-')}`;
    headerStatus.textContent = status.toUpperCase().replace('_', ' ');

    if (status === VISUALIZER_STATUS.RUNNING) {
      btnStart.disabled = true;
      btnPause.disabled = false;
      btnPauseText.textContent = 'Pause';
      btnStep.disabled = true;
    } else if (status === VISUALIZER_STATUS.PAUSED) {
      btnStart.disabled = true;
      btnPause.disabled = false;
      btnPauseText.textContent = 'Resume';
      btnStep.disabled = false;
    } else if (status === VISUALIZER_STATUS.PATH_ANIMATING) {
      btnStart.disabled = true;
      btnPause.disabled = false;
      btnPauseText.textContent = 'Pause';
      btnStep.disabled = false;
    } else {
      // IDLE, FINISHED, NO_PATH, MAZE_GENERATING
      btnStart.disabled = false;
      btnPause.disabled = true;
      btnPauseText.textContent = 'Pause';
      btnStep.disabled = false;
    }
  }

  /**
   * Handle live metrics update.
   */
  function handleStatsUpdate(stats) {
    statVisited.textContent = stats.nodesVisited.toLocaleString();
    statLength.textContent = stats.pathLength > 0 ? `${stats.pathLength} steps` : '—';
    statCost.textContent = stats.pathCost > 0 ? `${stats.pathCost}` : '—';
    statTime.textContent = `${stats.computeTimeMs.toFixed(2)} ms`;
  }

  /**
   * Update active algorithm selection and UI badge.
   */
  function selectAlgorithm(algoKey) {
    const algo = window.GridworksAlgorithms.ALGORITHMS[algoKey];
    if (!algo) return;

    selectedAlgorithm = algoKey;

    // Update active card styling
    algoCards.forEach((card) => {
      card.classList.toggle('active', card.dataset.algo === algoKey);
    });

    // Update Top Navigation Bar badge
    activeAlgoName.textContent = algo.shortName;
    const props = [];
    if (algo.isShortestPath) props.push('Shortest');
    if (algo.supportsWeights) props.push('Weighted');
    else props.push('Unweighted');
    activeAlgoMeta.textContent = props.join(' • ');

    savePreferences();
  }

  /**
   * Update active editing tool.
   */
  function selectTool(toolKey) {
    activeTool = toolKey;
    toolBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === toolKey);
    });
  }

  /**
   * Speed slider update handler.
   */
  function updateSpeedDisplay(val) {
    visualizer.setSpeed(val);
    let label = 'Normal';
    if (val < 25) label = 'Slow';
    else if (val < 70) label = 'Medium';
    else if (val < 95) label = 'Fast';
    else label = 'Instant';

    speedBadge.textContent = `${label} (${val}%)`;
    savePreferences();
  }

  // ============================================================================
  // Canvas Mouse & Drag Interactions
  // ============================================================================

  function handlePointerDown(e) {
    // If algorithm is actively running, ignore grid modifications
    if (visualizer.status === VISUALIZER_STATUS.RUNNING || visualizer.status === VISUALIZER_STATUS.PATH_ANIMATING) {
      return;
    }

    isMouseDown = true;
    const hit = grid.getCellFromPixel(e.clientX, e.clientY);
    if (!hit) return;

    const { row, col, cell } = hit;

    // Check if clicking directly on Start or Destination node for intuitive drag
    if (cell.type === CELL_TYPES.START) {
      dragMode = 'start';
      return;
    }
    if (cell.type === CELL_TYPES.DEST) {
      dragMode = 'dest';
      return;
    }

    // Otherwise apply active tool
    dragMode = 'tool';
    applyToolToCell(row, col);
  }

  function handlePointerMove(e) {
    if (!isMouseDown) return;

    const hit = grid.getCellFromPixel(e.clientX, e.clientY);
    if (!hit) return;

    const { row, col } = hit;

    if (dragMode === 'start') {
      if (grid.setStart(row, col)) {
        // If grid was previously solved, clear old path
        if (visualizer.status === VISUALIZER_STATUS.FINISHED || visualizer.status === VISUALIZER_STATUS.NO_PATH) {
          grid.clearVisualization();
        }
        grid.render();
      }
    } else if (dragMode === 'dest') {
      if (grid.setDest(row, col)) {
        if (visualizer.status === VISUALIZER_STATUS.FINISHED || visualizer.status === VISUALIZER_STATUS.NO_PATH) {
          grid.clearVisualization();
        }
        grid.render();
      }
    } else if (dragMode === 'tool') {
      applyToolToCell(row, col);
    }
  }

  function handlePointerUp() {
    isMouseDown = false;
    dragMode = null;
  }

  /**
   * Apply selected editing tool to specified cell.
   */
  function applyToolToCell(row, col) {
    const cell = grid.getCell(row, col);
    if (!cell) return;

    // Don't overwrite Start or Destination with obstacles
    if (cell.type === CELL_TYPES.START || cell.type === CELL_TYPES.DEST) {
      if (activeTool !== 'start' && activeTool !== 'dest') {
        return;
      }
    }

    // Clear visualization if user edits grid after a run
    if (visualizer.status === VISUALIZER_STATUS.FINISHED || visualizer.status === VISUALIZER_STATUS.NO_PATH) {
      grid.clearVisualization();
    }

    if (activeTool === 'wall') {
      grid.setWall(row, col, true);
    } else if (activeTool === 'eraser') {
      grid.eraseCell(row, col);
    } else if (activeTool === 'weight') {
      grid.setWeight(row, col, true, DEFAULT_WEIGHT);
    } else if (activeTool === 'start') {
      grid.setStart(row, col);
    } else if (activeTool === 'dest') {
      grid.setDest(row, col);
    }

    grid.render();
  }

  // ============================================================================
  // Benchmark Comparison Mode
  // ============================================================================

  function runBenchmarkComparison() {
    const algos = ['astar', 'dijkstra', 'bfs', 'dfs'];
    const results = [];

    // Run each algorithm on the current grid matrix
    algos.forEach((key) => {
      const def = window.GridworksAlgorithms.ALGORITHMS[key];
      const res = def.solve(grid.matrix, grid.start, grid.dest);
      results.push({
        id: key,
        name: def.name,
        shortName: def.shortName,
        found: res.found,
        nodesVisited: res.nodesVisited,
        pathLength: res.pathLength,
        pathCost: res.pathCost,
        computeTimeMs: res.computeTimeMs,
        isShortestPath: def.isShortestPath,
        supportsWeights: def.supportsWeights
      });
    });

    // Determine best values among valid paths
    const validResults = results.filter((r) => r.found);
    const minVisited = validResults.length ? Math.min(...validResults.map((r) => r.nodesVisited)) : 0;
    const minCost = validResults.length ? Math.min(...validResults.map((r) => r.pathCost)) : 0;
    const minLength = validResults.length ? Math.min(...validResults.map((r) => r.pathLength)) : 0;
    const minTime = Math.min(...results.map((r) => r.computeTimeMs));

    // Render table rows
    comparisonTbody.innerHTML = '';
    results.forEach((r) => {
      const tr = document.createElement('tr');

      const isBestVisited = r.found && r.nodesVisited === minVisited;
      const isBestCost = r.found && r.pathCost === minCost;
      const isBestLength = r.found && r.pathLength === minLength;
      const isFastest = r.computeTimeMs === minTime;

      tr.innerHTML = `
        <td><strong>${r.name}</strong></td>
        <td>${r.found ? '<span style="color: #10b981;">Yes</span>' : '<span style="color: #ef4444;">No</span>'}</td>
        <td class="${isBestVisited ? 'best-metric' : ''}">${r.nodesVisited.toLocaleString()}</td>
        <td class="${isBestLength ? 'best-metric' : ''}">${r.found ? r.pathLength : '—'}</td>
        <td class="${isBestCost ? 'best-metric' : ''}">${r.found ? r.pathCost : '—'}</td>
        <td class="${isFastest ? 'best-metric' : ''}">${r.computeTimeMs.toFixed(3)} ms</td>
        <td>${r.supportsWeights ? 'Optimal on Weighted' : r.isShortestPath ? 'Optimal on Unweighted' : 'Exploratory (Non-optimal)'}</td>
      `;
      comparisonTbody.appendChild(tr);
    });

    showToast('Comparison benchmark completed.', 'success');
  }

  // ============================================================================
  // Event Listeners Setup
  // ============================================================================

  function setupEventListeners() {
    // Canvas pointer events
    canvas.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('mouseup', handlePointerUp);

    // Touch events for touch screens
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      handlePointerDown({ clientX: touch.clientX, clientY: touch.clientY });
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      handlePointerMove({ clientX: touch.clientX, clientY: touch.clientY });
    }, { passive: false });

    window.addEventListener('touchend', handlePointerUp);

    // Window resize
    window.addEventListener('resize', () => {
      if (grid) {
        grid.resizeCanvas();
      }
    });

    // Algorithm selection clicks
    algoCards.forEach((card) => {
      card.addEventListener('click', () => {
        selectAlgorithm(card.dataset.algo);
      });
    });

    // Tool selection clicks
    toolBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectTool(btn.dataset.tool);
      });
    });

    // Execution Controls
    btnStart.addEventListener('click', () => {
      visualizer.startAlgorithm(selectedAlgorithm);
    });

    btnPause.addEventListener('click', () => {
      if (visualizer.status === VISUALIZER_STATUS.PAUSED) {
        visualizer.resume();
      } else {
        visualizer.pause();
      }
    });

    btnStep.addEventListener('click', () => {
      visualizer.stepForward(selectedAlgorithm);
    });

    btnClearPath.addEventListener('click', () => {
      visualizer.stop();
      grid.clearVisualization();
      handleStatsUpdate({
        nodesVisited: 0,
        pathLength: 0,
        pathCost: 0,
        computeTimeMs: 0
      });
      showToast('Path and exploration cleared.');
    });

    btnResetGrid.addEventListener('click', () => {
      visualizer.stop();
      grid.reset();
      handleStatsUpdate({
        nodesVisited: 0,
        pathLength: 0,
        pathCost: 0,
        computeTimeMs: 0
      });
      showToast('Grid reset to default.');
    });

    // Maze Generation Buttons
    btnMazeBacktracking.addEventListener('click', () => {
      grid.clearVisualization();
      if (animateMazeToggle.checked) {
        const gen = window.GridworksMaze.recursiveBacktrackingGenerator(grid);
        visualizer.startMazeAnimation(gen);
      } else {
        window.GridworksMaze.generateMazeInstant('backtracking', grid);
      }
      showToast('Recursive Backtracking maze generated.');
    });

    btnMazePrims.addEventListener('click', () => {
      grid.clearVisualization();
      if (animateMazeToggle.checked) {
        const gen = window.GridworksMaze.primsMazeGenerator(grid);
        visualizer.startMazeAnimation(gen);
      } else {
        window.GridworksMaze.generateMazeInstant('prims', grid);
      }
      showToast("Randomized Prim's maze generated.");
    });

    btnMazeRandom.addEventListener('click', () => {
      grid.clearVisualization();
      const density = Number(mazeDensity.value) / 100;
      if (animateMazeToggle.checked) {
        const gen = window.GridworksMaze.randomMazeGenerator(grid, density);
        visualizer.startMazeAnimation(gen);
      } else {
        window.GridworksMaze.generateMazeInstant('random', grid, density);
      }
      showToast('Random obstacle field generated.');
    });

    mazeDensity.addEventListener('input', (e) => {
      densityVal.textContent = `${e.target.value}%`;
      savePreferences();
    });

    // Speed Slider
    speedSlider.addEventListener('input', (e) => {
      updateSpeedDisplay(e.target.value);
    });

    // Modals
    btnCompareModal.addEventListener('click', () => {
      compareModal.style.display = 'flex';
      runBenchmarkComparison();
    });

    btnCloseCompareModal.addEventListener('click', () => {
      compareModal.style.display = 'none';
    });

    btnRunComparison.addEventListener('click', () => {
      runBenchmarkComparison();
    });

    btnShortcutsModal.addEventListener('click', () => {
      shortcutsModal.style.display = 'flex';
    });

    btnCloseShortcutsModal.addEventListener('click', () => {
      shortcutsModal.style.display = 'none';
    });

    // Close modals when clicking backdrop
    [compareModal, shortcutsModal].forEach((modal) => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.style.display = 'none';
        }
      });
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      // Ignore shortcuts if user is typing in an input or slider is focused
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        return;
      }

      const key = e.key.toLowerCase();

      if (e.code === 'Space') {
        e.preventDefault();
        if (visualizer.status === VISUALIZER_STATUS.RUNNING) {
          visualizer.pause();
        } else if (visualizer.status === VISUALIZER_STATUS.PAUSED) {
          visualizer.resume();
        } else {
          visualizer.startAlgorithm(selectedAlgorithm);
        }
      } else if (e.code === 'Escape') {
        e.preventDefault();
        if (compareModal.style.display === 'flex') {
          compareModal.style.display = 'none';
        } else if (shortcutsModal.style.display === 'flex') {
          shortcutsModal.style.display = 'none';
        } else {
          visualizer.stop();
          showToast('Execution stopped.');
        }
      } else if (key === 'c') {
        btnClearPath.click();
      } else if (key === 'r') {
        btnResetGrid.click();
      } else if (key === 'w') {
        selectTool('wall');
      } else if (key === 'e') {
        selectTool('eraser');
      } else if (key === 't') {
        selectTool('weight');
      } else if (key === 's') {
        selectTool('start');
      } else if (key === 'd') {
        selectTool('dest');
      } else if (key === '1') {
        selectAlgorithm('astar');
      } else if (key === '2') {
        selectAlgorithm('dijkstra');
      } else if (key === '3') {
        selectAlgorithm('bfs');
      } else if (key === '4') {
        selectAlgorithm('dfs');
      }
    });
  }

  // Application bootstrap
  window.addEventListener('DOMContentLoaded', () => {
    loadPreferences();
    initGridAndVisualizer();
    setupEventListeners();
  });
})();
