/**
 * Gridworks - Grid Model and Canvas Renderer
 * Manages grid data structures, cell state changes, responsive canvas sizing,
 * high-DPI rendering, and drawing routines.
 */

const CELL_TYPES = {
  EMPTY: 'empty',
  WALL: 'wall',
  START: 'start',
  DEST: 'dest',
  WEIGHT: 'weight'
};

const VISUAL_STATES = {
  NONE: 'none',
  FRONTIER: 'frontier',
  VISITED: 'visited',
  PATH: 'path'
};

const DEFAULT_WEIGHT = 5;

class Grid {
  constructor(rows = 22, cols = 35, canvas = null) {
    this.rows = rows;
    this.cols = cols;
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;

    // Start & Destination coordinates
    this.start = { row: Math.floor(rows / 2), col: Math.floor(cols * 0.15) };
    this.dest = { row: Math.floor(rows / 2), col: Math.floor(cols * 0.85) };

    this.defaultWeightValue = DEFAULT_WEIGHT;

    // Initialize 2D grid
    this.matrix = [];
    this.initMatrix();

    if (this.canvas) {
      this.resizeCanvas();
    }
  }

  /**
   * Initialize matrix of cell objects.
   */
  initMatrix() {
    this.matrix = [];
    for (let r = 0; r < this.rows; r++) {
      const rowArr = [];
      for (let c = 0; c < this.cols; c++) {
        let type = CELL_TYPES.EMPTY;
        if (r === this.start.row && c === this.start.col) {
          type = CELL_TYPES.START;
        } else if (r === this.dest.row && c === this.dest.col) {
          type = CELL_TYPES.DEST;
        }

        rowArr.push({
          row: r,
          col: c,
          type,
          isWall: type === CELL_TYPES.WALL,
          weight: 1,
          visualState: VISUAL_STATES.NONE,
          animScale: 1.0,
          cost: 0
        });
      }
      this.matrix.push(rowArr);
    }
  }

  /**
   * Deep clone current grid state (used for benchmark comparisons).
   */
  cloneData() {
    const cloneMatrix = [];
    for (let r = 0; r < this.rows; r++) {
      const rowArr = [];
      for (let c = 0; c < this.cols; c++) {
        const cell = this.matrix[r][c];
        rowArr.push({
          row: cell.row,
          col: cell.col,
          type: cell.type,
          isWall: cell.isWall,
          weight: cell.weight
        });
      }
      cloneMatrix.push(rowArr);
    }
    return {
      rows: this.rows,
      cols: this.cols,
      start: { ...this.start },
      dest: { ...this.dest },
      matrix: cloneMatrix
    };
  }

  /**
   * Safe getter for a cell.
   */
  getCell(r, c) {
    if (r >= 0 && r < this.rows && c >= 0 && c < this.cols) {
      return this.matrix[r][c];
    }
    return null;
  }

  /**
   * Set cell as Wall. Cannot overwrite Start or Dest.
   */
  setWall(r, c, isWall = true) {
    const cell = this.getCell(r, c);
    if (!cell) return false;
    if (cell.type === CELL_TYPES.START || cell.type === CELL_TYPES.DEST) return false;

    cell.type = isWall ? CELL_TYPES.WALL : CELL_TYPES.EMPTY;
    cell.isWall = isWall;
    if (isWall) {
      cell.weight = 1;
      cell.visualState = VISUAL_STATES.NONE;
    }
    return true;
  }

  /**
   * Set cell as Weighted Terrain. Cannot overwrite Start, Dest, or Wall.
   */
  setWeight(r, c, isWeighted = true, weightVal = DEFAULT_WEIGHT) {
    const cell = this.getCell(r, c);
    if (!cell) return false;
    if (cell.type === CELL_TYPES.START || cell.type === CELL_TYPES.DEST) return false;

    if (isWeighted) {
      cell.type = CELL_TYPES.WEIGHT;
      cell.isWall = false;
      cell.weight = weightVal;
    } else {
      cell.type = CELL_TYPES.EMPTY;
      cell.weight = 1;
    }
    return true;
  }

  /**
   * Erase cell (reset to Empty). Cannot erase Start or Dest.
   */
  eraseCell(r, c) {
    const cell = this.getCell(r, c);
    if (!cell) return false;
    if (cell.type === CELL_TYPES.START || cell.type === CELL_TYPES.DEST) return false;

    cell.type = CELL_TYPES.EMPTY;
    cell.isWall = false;
    cell.weight = 1;
    cell.visualState = VISUAL_STATES.NONE;
    return true;
  }

  /**
   * Relocate Start node.
   */
  setStart(r, c) {
    const cell = this.getCell(r, c);
    if (!cell) return false;
    // Cannot be placed on destination
    if (r === this.dest.row && c === this.dest.col) return false;

    // Clear previous start cell
    const oldStart = this.getCell(this.start.row, this.start.col);
    if (oldStart) {
      oldStart.type = CELL_TYPES.EMPTY;
      oldStart.isWall = false;
      oldStart.weight = 1;
    }

    // Set new start cell
    cell.type = CELL_TYPES.START;
    cell.isWall = false;
    cell.weight = 1;
    cell.visualState = VISUAL_STATES.NONE;
    this.start = { row: r, col: c };
    return true;
  }

  /**
   * Relocate Destination node.
   */
  setDest(r, c) {
    const cell = this.getCell(r, c);
    if (!cell) return false;
    // Cannot be placed on start
    if (r === this.start.row && c === this.start.col) return false;

    // Clear previous destination cell
    const oldDest = this.getCell(this.dest.row, this.dest.col);
    if (oldDest) {
      oldDest.type = CELL_TYPES.EMPTY;
      oldDest.isWall = false;
      oldDest.weight = 1;
    }

    // Set new destination cell
    cell.type = CELL_TYPES.DEST;
    cell.isWall = false;
    cell.weight = 1;
    cell.visualState = VISUAL_STATES.NONE;
    this.dest = { row: r, col: c };
    return true;
  }

  /**
   * Clear only algorithm visualization states (Visited, Frontier, Path).
   * Keeps all walls, weights, start, and destination intact.
   */
  clearVisualization() {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.matrix[r][c];
        cell.visualState = VISUAL_STATES.NONE;
        cell.animScale = 1.0;
        cell.cost = 0;
      }
    }
    this.render();
  }

  /**
   * Clear all walls and weights. Keeps Start and Destination.
   */
  clearWallsAndWeights() {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.matrix[r][c];
        if (cell.type !== CELL_TYPES.START && cell.type !== CELL_TYPES.DEST) {
          cell.type = CELL_TYPES.EMPTY;
          cell.isWall = false;
          cell.weight = 1;
        }
        cell.visualState = VISUAL_STATES.NONE;
        cell.animScale = 1.0;
        cell.cost = 0;
      }
    }
    this.render();
  }

  /**
   * Reset grid to default clean state.
   */
  reset() {
    this.start = { row: Math.floor(this.rows / 2), col: Math.floor(this.cols * 0.15) };
    this.dest = { row: Math.floor(this.rows / 2), col: Math.floor(this.cols * 0.85) };
    this.initMatrix();
    this.render();
  }

  /**
   * Handle high-DPI scaling and compute cell size.
   */
  resizeCanvas() {
    if (!this.canvas) return;

    const parent = this.canvas.parentElement;
    const dpr = window.devicePixelRatio || 1;

    // Available container inner dimensions
    const displayWidth = parent.clientWidth || Math.floor(parent.getBoundingClientRect().width);
    const displayHeight = parent.clientHeight || Math.floor(parent.getBoundingClientRect().height);

    if (displayWidth <= 0 || displayHeight <= 0) return;

    this.canvas.style.width = `${displayWidth}px`;
    this.canvas.style.height = `${displayHeight}px`;

    this.canvas.width = Math.floor(displayWidth * dpr);
    this.canvas.height = Math.floor(displayHeight * dpr);

    this.ctx = this.canvas.getContext('2d');
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.cellWidth = displayWidth / this.cols;
    this.cellHeight = displayHeight / this.rows;

    this.render();
  }

  /**
   * Convert canvas mouse client position to grid (row, col).
   */
  getCellFromPixel(clientX, clientY) {
    if (!this.canvas) return null;
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    if (x < 0 || x >= rect.width || y < 0 || y >= rect.height) {
      return null;
    }

    const col = Math.floor(x / this.cellWidth);
    const row = Math.floor(y / this.cellHeight);

    if (row >= 0 && row < this.rows && col >= 0 && col < this.cols) {
      return { row, col, cell: this.matrix[row][col] };
    }
    return null;
  }

  /**
   * Full canvas redraw routine.
   */
  render() {
    if (!this.canvas || !this.ctx) return;
    const ctx = this.ctx;
    const rect = this.canvas.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    // Background fill (Dark Charcoal)
    ctx.fillStyle = '#0a0d13';
    ctx.fillRect(0, 0, width, height);

    // Draw cells
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this.renderCell(ctx, this.matrix[r][c]);
      }
    }
  }

  /**
   * Render single cell with proper styling according to its state.
   */
  renderCell(ctx, cell) {
    const x = cell.col * this.cellWidth;
    const y = cell.row * this.cellHeight;
    const w = this.cellWidth;
    const h = this.cellHeight;

    const pad = 1.0;
    const drawX = x + pad;
    const drawY = y + pad;
    const drawW = Math.max(1, w - pad * 2);
    const drawH = Math.max(1, h - pad * 2);

    // 1. Base Fill based on cell type & visual state
    let fillColor = '#111722'; // default dark neutral empty cell
    let strokeColor = '#1e2633'; // subtle cell border

    if (cell.type === CELL_TYPES.WALL) {
      fillColor = '#242e3d';
      strokeColor = '#18202c';
    } else if (cell.visualState === VISUAL_STATES.PATH) {
      fillColor = '#f59e0b'; // vibrant amber/gold
      strokeColor = '#b45309';
    } else if (cell.visualState === VISUAL_STATES.FRONTIER) {
      fillColor = '#06b6d4'; // cyan frontier
      strokeColor = '#0891b2';
    } else if (cell.visualState === VISUAL_STATES.VISITED) {
      fillColor = '#1d4ed8'; // muted rich blue visited
      strokeColor = '#1e40af';
    } else if (cell.type === CELL_TYPES.WEIGHT) {
      fillColor = '#581c87'; // rich purple for weighted terrain
      strokeColor = '#3b0764';
    }

    // Special Start / Destination overrides
    if (cell.type === CELL_TYPES.START) {
      fillColor = '#10b981'; // Green
      strokeColor = '#059669';
    } else if (cell.type === CELL_TYPES.DEST) {
      fillColor = '#ef4444'; // Red
      strokeColor = '#dc2626';
    }

    // Draw cell rectangle with subtle rounded corners
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1;

    const radius = Math.min(3, Math.min(drawW, drawH) / 4);
    this.roundRect(ctx, drawX, drawY, drawW, drawH, radius);
    ctx.fill();
    ctx.stroke();

    // 2. Extra Decorators for special nodes
    if (cell.type === CELL_TYPES.START) {
      this.drawStartBadge(ctx, drawX, drawY, drawW, drawH);
    } else if (cell.type === CELL_TYPES.DEST) {
      this.drawDestBadge(ctx, drawX, drawY, drawW, drawH);
    } else if (cell.type === CELL_TYPES.WEIGHT) {
      this.drawWeightBadge(ctx, drawX, drawY, drawW, drawH, cell.weight);
    } else if (cell.visualState === VISUAL_STATES.PATH) {
      // Small bright center dot/pulse for final path nodes
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(drawX + drawW / 2, drawY + drawH / 2, Math.max(2, Math.min(drawW, drawH) * 0.16), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * Draw Start icon / text badge.
   */
  drawStartBadge(ctx, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.max(10, Math.floor(h * 0.48))}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S', x + w / 2, y + h / 2 + 1);
    ctx.restore();
  }

  /**
   * Draw Destination icon / text badge.
   */
  drawDestBadge(ctx, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.max(10, Math.floor(h * 0.48))}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('D', x + w / 2, y + h / 2 + 1);
    ctx.restore();
  }

  /**
   * Draw weight badge for weighted terrain.
   */
  drawWeightBadge(ctx, x, y, w, h, weight) {
    ctx.save();
    ctx.fillStyle = '#e9d5ff';
    ctx.font = `bold ${Math.max(9, Math.floor(h * 0.42))}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${weight}x`, x + w / 2, y + h / 2 + 1);
    ctx.restore();
  }

  /**
   * Rounded rectangle path helper.
   */
  roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }
}

if (typeof window !== 'undefined') {
  window.Grid = Grid;
  window.CELL_TYPES = CELL_TYPES;
  window.VISUAL_STATES = VISUAL_STATES;
}
