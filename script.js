"use strict";

const BUILDING_TYPES = {
  house: { label: "House", columns: 1, rows: 1 },
  farm: { label: "Farm", columns: 2, rows: 2 },
  watchtower: { label: "Watchtower", columns: 1, rows: 1 },
};

class Game {
  constructor(canvas, statusElement, cellReadout) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    if (!this.context) {
      throw new Error("Unable to initialize the game canvas.");
    }

    this.statusElement = statusElement;
    this.cellReadout = cellReadout;
    this.width = 0;
    this.height = 0;
    this.elapsedTime = 0;
    this.lastFrameTime = 0;
    this.columns = 18;
    this.rows = 12;
    this.showGrid = true;
    this.ambientMotion = true;
    this.activeBuilding = null;
    this.selectedCell = null;
    this.hoveredCell = null;
    this.buildings = [
      { type: "command", column: 8, row: 5, columns: 2, rows: 2 },
    ];

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas);
    this.canvas.addEventListener("pointermove", (event) => this.handlePointerMove(event));
    this.canvas.addEventListener("pointerleave", () => {
      this.hoveredCell = null;
      this.updateCellReadout();
      this.render();
    });
    this.canvas.addEventListener("click", (event) => this.handleCanvasClick(event));
    this.canvas.addEventListener("keydown", (event) => this.handleCanvasKeyDown(event));
    this.resize();
  }

  start() {
    requestAnimationFrame((time) => this.frame(time));
  }

  frame(time) {
    const deltaTime = this.lastFrameTime === 0
      ? 0
      : Math.min((time - this.lastFrameTime) / 1000, 0.05);

    this.lastFrameTime = time;
    this.update(deltaTime);
    this.render();
    requestAnimationFrame((nextTime) => this.frame(nextTime));
  }

  update(deltaTime) {
    if (this.ambientMotion) {
      this.elapsedTime += deltaTime;
    }
  }

  render() {
    const { context, width, height } = this;
    context.clearRect(0, 0, width, height);
    this.drawTerrain();
    if (this.showGrid) {
      this.drawGrid();
    }
    this.drawBuildings();
    this.drawCellHighlights();
  }

  setSettings({ showGrid, ambientMotion }) {
    this.showGrid = showGrid;
    this.ambientMotion = ambientMotion;
    this.render();
  }

  resize() {
    const bounds = this.canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    this.width = bounds.width;
    this.height = bounds.height;
    this.canvas.width = Math.round(this.width * pixelRatio);
    this.canvas.height = Math.round(this.height * pixelRatio);
    this.context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    this.render();
  }

  getMapBounds() {
    const tileSize = Math.min(this.width / this.columns, this.height / this.rows);
    const mapWidth = tileSize * this.columns;
    const mapHeight = tileSize * this.rows;

    return {
      tileSize,
      left: (this.width - mapWidth) / 2,
      top: (this.height - mapHeight) / 2,
    };
  }

  getCellAt(clientX, clientY) {
    const bounds = this.canvas.getBoundingClientRect();
    const map = this.getMapBounds();
    const x = clientX - bounds.left - map.left;
    const y = clientY - bounds.top - map.top;

    if (x < 0 || y < 0 || x >= this.columns * map.tileSize || y >= this.rows * map.tileSize) {
      return null;
    }

    return {
      column: Math.floor(x / map.tileSize),
      row: Math.floor(y / map.tileSize),
    };
  }

  handlePointerMove(event) {
    const cell = this.getCellAt(event.clientX, event.clientY);
    if (cell?.column === this.hoveredCell?.column && cell?.row === this.hoveredCell?.row) {
      return;
    }

    this.hoveredCell = cell;
    this.canvas.style.cursor = cell ? "crosshair" : "default";
    this.updateCellReadout();
    this.render();
  }

  handleCanvasClick(event) {
    const cell = this.getCellAt(event.clientX, event.clientY);
    if (!cell) {
      this.selectedCell = null;
      this.updateCellReadout();
      this.statusElement.textContent = "Select a tile inside the settlement grid.";
      this.render();
      return;
    }

    this.selectedCell = cell;
    if (this.activeBuilding) {
      this.placeBuilding(cell);
    } else {
      const building = this.getBuildingAt(cell.column, cell.row);
      this.statusElement.textContent = building
        ? `${this.getBuildingLabel(building.type)} occupies this tile. Choose a structure to build elsewhere.`
        : "Tile selected. Choose a structure, then select an open tile to place it.";
    }
    this.updateCellReadout();
    this.render();
  }

  handleCanvasKeyDown(event) {
    const directions = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    };
    const direction = directions[event.key];

    if (direction) {
      event.preventDefault();
      const current = this.selectedCell || {
        column: Math.floor(this.columns / 2),
        row: Math.floor(this.rows / 2),
      };
      this.selectedCell = {
        column: Math.max(0, Math.min(this.columns - 1, current.column + direction[0])),
        row: Math.max(0, Math.min(this.rows - 1, current.row + direction[1])),
      };
      this.updateCellReadout();
      this.render();
    } else if (event.key === "Enter" && this.selectedCell && this.activeBuilding) {
      event.preventDefault();
      this.placeBuilding(this.selectedCell);
      this.updateCellReadout();
      this.render();
    }
  }

  updateCellReadout() {
    const cell = this.hoveredCell || this.selectedCell;
    if (!cell) {
      this.cellReadout.textContent = "NO TILE SELECTED";
      return;
    }

    this.cellReadout.textContent =
      `TILE C${String(cell.column + 1).padStart(2, "0")} · R${String(cell.row + 1).padStart(2, "0")}`;
  }

  setActiveBuilding(type) {
    this.activeBuilding = BUILDING_TYPES[type] ? type : null;
    this.canvas.focus({ preventScroll: true });

    if (this.activeBuilding) {
      this.statusElement.textContent =
        `${BUILDING_TYPES[this.activeBuilding].label} selected. Click an empty tile to place it.`;
    } else {
      this.statusElement.textContent = "Choose a structure, then select an open tile.";
    }
    this.render();
  }

  getBuildingAt(column, row) {
    return this.buildings.find((building) =>
      column >= building.column
      && column < building.column + building.columns
      && row >= building.row
      && row < building.row + building.rows);
  }

  canPlaceBuilding(type, column, row) {
    const building = BUILDING_TYPES[type];
    if (!building || column + building.columns > this.columns || row + building.rows > this.rows) {
      return false;
    }

    for (let y = row; y < row + building.rows; y += 1) {
      for (let x = column; x < column + building.columns; x += 1) {
        if (this.getBuildingAt(x, y)) {
          return false;
        }
      }
    }
    return true;
  }

  placeBuilding(cell) {
    if (!this.activeBuilding) {
      return;
    }
    if (!this.canPlaceBuilding(this.activeBuilding, cell.column, cell.row)) {
      this.statusElement.textContent = "That footprint is occupied or outside the build area. Choose an open tile.";
      return;
    }

    const definition = BUILDING_TYPES[this.activeBuilding];
    this.buildings.push({
      type: this.activeBuilding,
      column: cell.column,
      row: cell.row,
      columns: definition.columns,
      rows: definition.rows,
    });
    this.statusElement.textContent =
      `${definition.label} placed at C${String(cell.column + 1).padStart(2, "0")} · R${String(cell.row + 1).padStart(2, "0")}.`;
  }

  getBuildingLabel(type) {
    return type === "command" ? "Command post" : BUILDING_TYPES[type].label;
  }

  drawTerrain() {
    const { context, width, height, columns, rows } = this;
    const { tileSize, left, top } = this.getMapBounds();
    const terrainColors = ["#29452e", "#2c4931", "#2a472f", "#2e4a32"];

    context.fillStyle = "#263f2b";
    context.fillRect(0, 0, width, height);

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const variation = (column * 7 + row * 11 + column * row) % terrainColors.length;
        const x = left + column * tileSize;
        const y = top + row * tileSize;

        context.fillStyle = terrainColors[variation];
        context.fillRect(x, y, tileSize, tileSize);

        if ((column * 13 + row * 5) % 17 === 0) {
          context.fillStyle = "rgb(184 206 130 / 10%)";
          context.beginPath();
          context.arc(x + tileSize * 0.72, y + tileSize * 0.31, 1.5, 0, Math.PI * 2);
          context.fill();
        }
      }
    }

    const vignette = context.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.2,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.7,
    );
    vignette.addColorStop(0, "rgb(9 17 11 / 0%)");
    vignette.addColorStop(1, "rgb(9 17 11 / 32%)");
    context.fillStyle = vignette;
    context.fillRect(0, 0, width, height);
  }

  drawGrid() {
    const { context, columns, rows } = this;
    const { tileSize, left, top } = this.getMapBounds();

    context.beginPath();
    for (let column = 0; column <= columns; column += 1) {
      const x = left + column * tileSize;
      context.moveTo(x, top);
      context.lineTo(x, top + rows * tileSize);
    }
    for (let row = 0; row <= rows; row += 1) {
      const y = top + row * tileSize;
      context.moveTo(left, y);
      context.lineTo(left + columns * tileSize, y);
    }
    context.strokeStyle = "rgb(13 28 16 / 43%)";
    context.lineWidth = 1;
    context.stroke();
    context.strokeStyle = "rgb(191 213 155 / 38%)";
    context.strokeRect(left, top, tileSize * columns, tileSize * rows);
  }

  drawCellHighlights() {
    const { context } = this;
    const { tileSize, left, top } = this.getMapBounds();

    if (this.hoveredCell) {
      const type = this.activeBuilding;
      const canPlace = !type || this.canPlaceBuilding(
        type,
        this.hoveredCell.column,
        this.hoveredCell.row,
      );
      const columns = type ? BUILDING_TYPES[type].columns : 1;
      const rows = type ? BUILDING_TYPES[type].rows : 1;
      const x = left + this.hoveredCell.column * tileSize;
      const y = top + this.hoveredCell.row * tileSize;

      context.fillStyle = canPlace ? "rgb(194 229 130 / 20%)" : "rgb(220 119 92 / 22%)";
      context.fillRect(x, y, tileSize * columns, tileSize * rows);
      context.strokeStyle = canPlace ? "rgb(218 244 164 / 92%)" : "rgb(243 151 127 / 92%)";
      context.lineWidth = 2;
      context.strokeRect(x + 1, y + 1, tileSize * columns - 2, tileSize * rows - 2);
    }

    if (this.selectedCell) {
      const x = left + this.selectedCell.column * tileSize;
      const y = top + this.selectedCell.row * tileSize;
      context.strokeStyle = "#f4e3a7";
      context.lineWidth = 2;
      context.strokeRect(x + 3, y + 3, tileSize - 6, tileSize - 6);
      context.fillStyle = "#f4e3a7";
      context.fillRect(x + 3, y + 3, Math.max(5, tileSize * 0.13), 2);
    }
  }

  drawBuildings() {
    for (const building of this.buildings) {
      if (building.type === "command") {
        this.drawCommandPost();
      } else {
        this.drawPlacedBuilding(building);
      }
    }
  }

  drawPlacedBuilding(building) {
    const { context } = this;
    const { tileSize, left, top } = this.getMapBounds();
    const x = left + building.column * tileSize;
    const y = top + building.row * tileSize;
    const width = tileSize * building.columns;
    const height = tileSize * building.rows;
    const margin = Math.max(3, tileSize * 0.13);

    context.fillStyle = "rgb(10 19 11 / 35%)";
    context.fillRect(x + margin + 2, y + margin + 3, width - margin * 2, height - margin * 2);

    if (building.type === "farm") {
      context.fillStyle = "#90764a";
      context.fillRect(x + margin, y + margin, width - margin * 2, height - margin * 2);
      context.strokeStyle = "#c8ae70";
      context.lineWidth = 1;
      for (let row = 0; row < 4; row += 1) {
        const rowY = y + margin + 4 + row * ((height - margin * 2 - 8) / 4);
        context.beginPath();
        context.moveTo(x + margin + 3, rowY);
        context.lineTo(x + width - margin - 3, rowY);
        context.stroke();
      }
      context.fillStyle = "#bbd681";
      context.fillRect(x + width * 0.42, y + height * 0.43, 3, 5);
      context.fillRect(x + width * 0.59, y + height * 0.61, 3, 5);
    } else if (building.type === "watchtower") {
      context.fillStyle = "#667a5b";
      context.fillRect(x + margin, y + margin, width - margin * 2, height - margin * 2);
      context.fillStyle = "#c4d59b";
      context.beginPath();
      context.moveTo(x + width / 2, y + margin * 0.6);
      context.lineTo(x + width - margin * 0.6, y + height / 2);
      context.lineTo(x + width / 2, y + height - margin * 0.6);
      context.lineTo(x + margin * 0.6, y + height / 2);
      context.closePath();
      context.fill();
      context.fillStyle = "#526746";
      context.fillRect(x + width * 0.43, y + height * 0.4, width * 0.14, height * 0.35);
    } else {
      context.fillStyle = "#9c7652";
      context.fillRect(x + margin, y + margin, width - margin * 2, height - margin * 2);
      context.fillStyle = "#d4a778";
      context.beginPath();
      context.moveTo(x + margin - 1, y + height * 0.43);
      context.lineTo(x + width / 2, y + margin - 1);
      context.lineTo(x + width - margin + 1, y + height * 0.43);
      context.closePath();
      context.fill();
      context.fillStyle = "#4f4935";
      context.fillRect(x + width * 0.42, y + height * 0.59, width * 0.16, height * 0.28);
    }

    context.strokeStyle = "rgb(234 237 190 / 75%)";
    context.lineWidth = 1;
    context.strokeRect(x + margin, y + margin, width - margin * 2, height - margin * 2);
  }

  drawCommandPost() {
    const { context } = this;
    const { tileSize, left, top } = this.getMapBounds();
    const buildingWidth = tileSize * 2;
    const buildingHeight = tileSize * 2;
    const x = left + tileSize * 8;
    const y = top + tileSize * 5;
    const pulse = this.ambientMotion ? (Math.sin(this.elapsedTime * 2) + 1) / 2 : 0.5;

    context.fillStyle = `rgb(182 223 120 / ${12 + pulse * 8}%)`;
    context.beginPath();
    context.arc(
      x + buildingWidth / 2,
      y + buildingHeight / 2,
      tileSize * (1.3 + pulse * 0.12),
      0,
      Math.PI * 2,
    );
    context.fill();

    context.fillStyle = "rgb(13 24 15 / 34%)";
    context.fillRect(x + 3, y + 5, buildingWidth, buildingHeight);

    context.fillStyle = "#718f58";
    context.fillRect(x + 2, y + 2, buildingWidth - 4, buildingHeight - 4);
    context.fillStyle = "#abc978";
    context.fillRect(x + 6, y + 6, buildingWidth - 12, buildingHeight - 12);
    context.fillStyle = "#536d46";
    context.fillRect(
      x + buildingWidth * 0.36,
      y + buildingHeight * 0.34,
      buildingWidth * 0.28,
      buildingHeight * 0.42,
    );

    context.strokeStyle = "rgb(215 240 172 / 72%)";
    context.lineWidth = 1;
    context.strokeRect(x + 1.5, y + 1.5, buildingWidth - 3, buildingHeight - 3);
  }
}

const canvas = document.querySelector("#game-canvas");
const menuScreen = document.querySelector("#main-menu");
const gameScreen = document.querySelector("#game-screen");
const worldTitle = document.querySelector("#world-title");
const boardStatus = document.querySelector("#board-status");
const cellReadout = document.querySelector("#cell-readout");
const levelsDialog = document.querySelector("#levels-dialog");
const instructionsDialog = document.querySelector("#instructions-dialog");
const settingsDialog = document.querySelector("#settings-dialog");
const gridSetting = document.querySelector("#grid-setting");
const motionSetting = document.querySelector("#motion-setting");

if (!(canvas instanceof HTMLCanvasElement)
  || !(menuScreen instanceof HTMLElement)
  || !(gameScreen instanceof HTMLElement)
  || !(worldTitle instanceof HTMLElement)
  || !(boardStatus instanceof HTMLElement)
  || !(cellReadout instanceof HTMLElement)
  || !(levelsDialog instanceof HTMLDialogElement)
  || !(instructionsDialog instanceof HTMLDialogElement)
  || !(settingsDialog instanceof HTMLDialogElement)
  || !(gridSetting instanceof HTMLInputElement)
  || !(motionSetting instanceof HTMLInputElement)) {
  throw new Error("The game canvas element is missing.");
}

const game = new Game(canvas, boardStatus, cellReadout);
let selectedLevel = "The Greenfields";

function showGame() {
  worldTitle.textContent = selectedLevel;
  menuScreen.hidden = true;
  gameScreen.hidden = false;
  game.resize();
}

document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) {
    return;
  }

  const action = target.closest("[data-action]")?.getAttribute("data-action");
  switch (action) {
    case "play":
      showGame();
      break;
    case "levels":
      levelsDialog.showModal();
      break;
    case "instructions":
      instructionsDialog.showModal();
      break;
    case "settings":
      settingsDialog.showModal();
      break;
    case "start-selected":
      levelsDialog.close();
      showGame();
      break;
    case "close-dialog":
      target.closest("dialog")?.close();
      break;
    case "home":
      event.preventDefault();
      gameScreen.hidden = true;
      menuScreen.hidden = false;
      break;
    default:
      break;
  }
});

document.querySelectorAll(".level-option:not(.locked)").forEach((option) => {
  option.addEventListener("click", () => {
    selectedLevel = option.querySelector(".level-details strong")?.textContent ?? "The Greenfields";
    document.querySelectorAll(".level-option").forEach((level) => {
      level.classList.toggle("selected", level === option);
    });
  });
});

document.querySelectorAll(".build-option").forEach((button) => {
  button.addEventListener("click", () => {
    const building = button.getAttribute("data-building");
    const alreadySelected = button.getAttribute("aria-pressed") === "true";
    const nextBuilding = building === "clear" || alreadySelected ? null : building;

    document.querySelectorAll(".build-option").forEach((option) => {
      option.setAttribute("aria-pressed", String(option === button && nextBuilding !== null));
    });
    game.setActiveBuilding(nextBuilding);
  });
});

function updateSettings() {
  const ambientMotion = motionSetting.checked;
  game.setSettings({
    showGrid: gridSetting.checked,
    ambientMotion,
  });
  document.body.classList.toggle("reduce-motion", !ambientMotion);
}

gridSetting.addEventListener("change", updateSettings);
motionSetting.addEventListener("change", updateSettings);
updateSettings();
game.start();
