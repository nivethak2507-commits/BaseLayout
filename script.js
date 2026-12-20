"use strict";

const BOARD_COLUMNS = 18;
const BOARD_ROWS = 12;

const BUILDING_TYPES = Object.freeze({
  house: {
    label: "House",
    columns: 1,
    rows: 1,
    cost: { timber: 30, stone: 10 },
    effect: "Housing capacity +2",
  },
  farm: {
    label: "Farm",
    columns: 2,
    rows: 2,
    cost: { timber: 40, stone: 15 },
    effect: "Produces 2 rations every 20 seconds",
    rationOutput: 2,
    productionInterval: 20,
  },
  watchtower: {
    label: "Watchtower",
    columns: 1,
    rows: 1,
    cost: { timber: 25, stone: 30 },
    effect: "Defense rating +2",
  },
});

const RESOURCE_LABELS = Object.freeze({
  timber: "Timber",
  stone: "Stone",
  rations: "Rations",
});

class GameState {
  constructor() {
    this.columns = BOARD_COLUMNS;
    this.rows = BOARD_ROWS;
    this.elapsedTime = 0;
    this.farmProductionTime = 0;
    this.showGrid = true;
    this.ambientMotion = true;
    this.activeBuilding = null;
    this.selectedCell = null;
    this.hoveredCell = null;
    this.buildings = [
      { type: "command", column: 8, row: 5, columns: 2, rows: 2 },
    ];
    this.resources = { timber: 120, stone: 80, rations: 60 };
  }

  update(deltaTime) {
    this.elapsedTime += deltaTime;
    const farms = this.buildings.filter((building) => building.type === "farm").length;
    if (farms === 0) {
      return false;
    }

    this.farmProductionTime += deltaTime;
    const interval = BUILDING_TYPES.farm.productionInterval;
    let produced = false;
    while (this.farmProductionTime >= interval) {
      this.farmProductionTime -= interval;
      this.resources.rations += farms * BUILDING_TYPES.farm.rationOutput;
      produced = true;
    }
    return produced;
  }

  setSettings({ showGrid, ambientMotion }) {
    this.showGrid = showGrid;
    this.ambientMotion = ambientMotion;
  }

  getBuildingAt(column, row) {
    return this.buildings.find((building) =>
      column >= building.column
      && column < building.column + building.columns
      && row >= building.row
      && row < building.row + building.rows);
  }

  canPlaceBuilding(type, column, row) {
    const definition = BUILDING_TYPES[type];
    if (!definition || !this.canAffordBuilding(type) || !this.hasAvailableFootprint(type, column, row)) {
      return false;
    }
    return true;
  }

  hasAvailableFootprint(type, column, row) {
    const definition = BUILDING_TYPES[type];
    if (!definition
      || !Number.isInteger(column)
      || !Number.isInteger(row)
      || column < 0
      || row < 0
      || column + definition.columns > this.columns
      || row + definition.rows > this.rows) {
      return false;
    }

    for (let y = row; y < row + definition.rows; y += 1) {
      for (let x = column; x < column + definition.columns; x += 1) {
        if (this.getBuildingAt(x, y)) {
          return false;
        }
      }
    }
    return true;
  }

  canAffordBuilding(type) {
    const definition = BUILDING_TYPES[type];
    return Boolean(definition)
      && Object.entries(definition.cost).every(([resource, amount]) => this.resources[resource] >= amount);
  }

  placeBuilding(type, cell) {
    const definition = BUILDING_TYPES[type];
    if (!definition) {
      return { placed: false, message: "Choose a structure before building." };
    }
    if (!this.hasAvailableFootprint(type, cell.column, cell.row)) {
      return {
        placed: false,
        message: "That footprint is occupied or outside the build area. Choose an open tile.",
      };
    }
    if (!this.canAffordBuilding(type)) {
      const missing = Object.entries(definition.cost)
        .filter(([resource, amount]) => this.resources[resource] < amount)
        .map(([resource, amount]) => `${amount - this.resources[resource]} ${RESOURCE_LABELS[resource]}`)
        .join(" and ");
      return { placed: false, message: `Not enough resources. Need ${missing}.` };
    }

    for (const [resource, amount] of Object.entries(definition.cost)) {
      this.resources[resource] -= amount;
    }
    this.buildings.push({
      type,
      column: cell.column,
      row: cell.row,
      columns: definition.columns,
      rows: definition.rows,
    });

    return {
      placed: true,
      message: `${definition.label} placed at C${String(cell.column + 1).padStart(2, "0")} · R${String(cell.row + 1).padStart(2, "0")}.`,
    };
  }

  getBuildingLabel(type) {
    return type === "command" ? "Command post" : BUILDING_TYPES[type]?.label ?? "Building";
  }
}

class BoardRenderer {
  constructor(canvas, state) {
    this.canvas = canvas;
    this.state = state;
    this.context = canvas.getContext("2d");
    if (!this.context) {
      throw new Error("Unable to initialize the game canvas.");
    }

    this.width = 0;
    this.height = 0;
    this.pixelRatio = 1;
  }

  resize() {
    const bounds = this.canvas.getBoundingClientRect();
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.width = bounds.width;
    this.height = bounds.height;
    this.canvas.width = Math.round(this.width * this.pixelRatio);
    this.canvas.height = Math.round(this.height * this.pixelRatio);
    this.context.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    this.render();
  }

  getMapBounds() {
    const tileSize = Math.min(
      this.width / this.state.columns,
      this.height / this.state.rows,
    );
    const mapWidth = tileSize * this.state.columns;
    const mapHeight = tileSize * this.state.rows;

    return {
      tileSize,
      left: (this.width - mapWidth) / 2,
      top: (this.height - mapHeight) / 2,
    };
  }

  getCellAt(clientX, clientY) {
    if (this.width === 0 || this.height === 0) {
      return null;
    }

    const bounds = this.canvas.getBoundingClientRect();
    const map = this.getMapBounds();
    const x = clientX - bounds.left - map.left;
    const y = clientY - bounds.top - map.top;

    if (x < 0 || y < 0
      || x >= this.state.columns * map.tileSize
      || y >= this.state.rows * map.tileSize) {
      return null;
    }

    return {
      column: Math.floor(x / map.tileSize),
      row: Math.floor(y / map.tileSize),
    };
  }

  render() {
    if (this.width <= 0 || this.height <= 0) {
      return;
    }

    const { context, width, height } = this;
    context.clearRect(0, 0, width, height);
    this.drawTerrain();
    if (this.state.showGrid) {
      this.drawGrid();
    }
    this.drawBuildings();
    this.drawCellHighlights();
  }

  drawTerrain() {
    const { context, width, height } = this;
    const { columns, rows } = this.state;
    const { tileSize, left, top } = this.getMapBounds();
    const colors = ["#29452e", "#2c4931", "#2a472f", "#2e4a32"];

    context.fillStyle = "#263f2b";
    context.fillRect(0, 0, width, height);

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const variation = (column * 7 + row * 11 + column * row) % colors.length;
        const x = left + column * tileSize;
        const y = top + row * tileSize;

        context.fillStyle = colors[variation];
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
    const { context } = this;
    const { columns, rows } = this.state;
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
    const { context, state } = this;
    const { tileSize, left, top } = this.getMapBounds();

    if (state.hoveredCell) {
      const type = state.activeBuilding;
      const canPlace = !type || state.canPlaceBuilding(
        type,
        state.hoveredCell.column,
        state.hoveredCell.row,
      );
      const columns = type ? BUILDING_TYPES[type].columns : 1;
      const rows = type ? BUILDING_TYPES[type].rows : 1;
      const x = left + state.hoveredCell.column * tileSize;
      const y = top + state.hoveredCell.row * tileSize;

      context.fillStyle = canPlace ? "rgb(194 229 130 / 20%)" : "rgb(220 119 92 / 22%)";
      context.fillRect(x, y, tileSize * columns, tileSize * rows);
      context.strokeStyle = canPlace ? "rgb(218 244 164 / 92%)" : "rgb(243 151 127 / 92%)";
      context.lineWidth = 2;
      context.strokeRect(x + 1, y + 1, tileSize * columns - 2, tileSize * rows - 2);
    }

    if (state.selectedCell) {
      const x = left + state.selectedCell.column * tileSize;
      const y = top + state.selectedCell.row * tileSize;
      context.strokeStyle = "#f4e3a7";
      context.lineWidth = 2;
      context.strokeRect(x + 3, y + 3, tileSize - 6, tileSize - 6);
      context.fillStyle = "#f4e3a7";
      context.fillRect(x + 3, y + 3, Math.max(5, tileSize * 0.13), 2);
    }
  }

  drawBuildings() {
    for (const building of this.state.buildings) {
      if (building.type === "command") {
        this.drawCommandPost(building);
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

  drawCommandPost(building) {
    const { context, state } = this;
    const { tileSize, left, top } = this.getMapBounds();
    const width = tileSize * building.columns;
    const height = tileSize * building.rows;
    const x = left + tileSize * building.column;
    const y = top + tileSize * building.row;
    const pulse = state.ambientMotion ? (Math.sin(state.elapsedTime * 2) + 1) / 2 : 0.5;

    context.fillStyle = `rgb(182 223 120 / ${12 + pulse * 8}%)`;
    context.beginPath();
    context.arc(
      x + width / 2,
      y + height / 2,
      tileSize * (1.3 + pulse * 0.12),
      0,
      Math.PI * 2,
    );
    context.fill();

    context.fillStyle = "rgb(13 24 15 / 34%)";
    context.fillRect(x + 3, y + 5, width, height);
    context.fillStyle = "#718f58";
    context.fillRect(x + 2, y + 2, width - 4, height - 4);
    context.fillStyle = "#abc978";
    context.fillRect(x + 6, y + 6, width - 12, height - 12);
    context.fillStyle = "#536d46";
    context.fillRect(
      x + width * 0.36,
      y + height * 0.34,
      width * 0.28,
      height * 0.42,
    );

    context.strokeStyle = "rgb(215 240 172 / 72%)";
    context.lineWidth = 1;
    context.strokeRect(x + 1.5, y + 1.5, width - 3, height - 3);
  }
}

class BoardInput {
  constructor(canvas, state, renderer, statusElement, cellReadout, buildingInfo, onResourcesChanged) {
    this.canvas = canvas;
    this.state = state;
    this.renderer = renderer;
    this.statusElement = statusElement;
    this.cellReadout = cellReadout;
    this.buildingInfo = buildingInfo;
    this.onResourcesChanged = onResourcesChanged;

    canvas.addEventListener("pointermove", (event) => this.handlePointerMove(event));
    canvas.addEventListener("pointerleave", () => this.handlePointerLeave());
    canvas.addEventListener("click", (event) => this.handleCanvasClick(event));
    canvas.addEventListener("keydown", (event) => this.handleCanvasKeyDown(event));
  }

  setActiveBuilding(type) {
    this.state.activeBuilding = BUILDING_TYPES[type] ? type : null;
    this.canvas.focus({ preventScroll: true });

    this.updateBuildingInfo(this.state.activeBuilding);
    this.statusElement.textContent = this.state.activeBuilding
      ? `${BUILDING_TYPES[this.state.activeBuilding].label} selected. Click an empty tile to place it.`
      : "Choose a structure, then select an open tile.";
    this.renderer.render();
  }

  updateBuildingInfo(type) {
    const definition = BUILDING_TYPES[type];
    if (!definition) {
      this.buildingInfo.name.textContent = "Choose a structure";
      this.buildingInfo.footprint.textContent = "Footprint —";
      this.buildingInfo.cost.textContent = "Cost —";
      this.buildingInfo.effect.textContent = "Select a building to view its properties.";
      return;
    }

    const cost = Object.entries(definition.cost)
      .map(([resource, amount]) => `${amount} ${RESOURCE_LABELS[resource]}`)
      .join(" · ");
    this.buildingInfo.name.textContent = definition.label;
    this.buildingInfo.footprint.textContent =
      `Footprint ${definition.columns} × ${definition.rows}`;
    this.buildingInfo.cost.textContent = `Cost ${cost}`;
    this.buildingInfo.effect.textContent = definition.effect;
  }

  handlePointerMove(event) {
    const cell = this.renderer.getCellAt(event.clientX, event.clientY);
    if (cell?.column === this.state.hoveredCell?.column
      && cell?.row === this.state.hoveredCell?.row) {
      return;
    }

    this.state.hoveredCell = cell;
    this.canvas.style.cursor = cell ? "crosshair" : "default";
    this.updateCellReadout();
    this.renderer.render();
  }

  handlePointerLeave() {
    this.state.hoveredCell = null;
    this.updateCellReadout();
    this.renderer.render();
  }

  handleCanvasClick(event) {
    const cell = this.renderer.getCellAt(event.clientX, event.clientY);
    if (!cell) {
      this.state.selectedCell = null;
      this.updateCellReadout();
      this.statusElement.textContent = "Select a tile inside the settlement grid.";
      this.renderer.render();
      return;
    }

    this.state.selectedCell = cell;
    if (this.state.activeBuilding) {
      this.placeSelectedBuilding(cell);
    } else {
      const building = this.state.getBuildingAt(cell.column, cell.row);
      this.statusElement.textContent = building
        ? `${this.state.getBuildingLabel(building.type)} occupies this tile. Choose a structure to build elsewhere.`
        : "Tile selected. Choose a structure, then select an open tile to place it.";
    }
    this.updateCellReadout();
    this.renderer.render();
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
      const current = this.state.selectedCell || {
        column: Math.floor(this.state.columns / 2),
        row: Math.floor(this.state.rows / 2),
      };
      this.state.selectedCell = {
        column: Math.max(0, Math.min(this.state.columns - 1, current.column + direction[0])),
        row: Math.max(0, Math.min(this.state.rows - 1, current.row + direction[1])),
      };
      this.updateCellReadout();
      this.renderer.render();
    } else if (event.key === "Enter"
      && this.state.selectedCell
      && this.state.activeBuilding) {
      event.preventDefault();
      this.placeSelectedBuilding(this.state.selectedCell);
      this.updateCellReadout();
      this.renderer.render();
    }
  }

  placeSelectedBuilding(cell) {
    const result = this.state.placeBuilding(this.state.activeBuilding, cell);
    this.statusElement.textContent = result.message;
    if (result.placed) {
      this.onResourcesChanged(this.state.resources);
    }
  }

  updateCellReadout() {
    const cell = this.state.hoveredCell || this.state.selectedCell;
    this.cellReadout.textContent = cell
      ? `TILE C${String(cell.column + 1).padStart(2, "0")} · R${String(cell.row + 1).padStart(2, "0")}`
      : "NO TILE SELECTED";
  }
}

class Game {
  constructor(canvas, statusElement, cellReadout, buildingInfo, onResourcesChanged) {
    this.state = new GameState();
    this.renderer = new BoardRenderer(canvas, this.state);
    this.input = new BoardInput(
      canvas,
      this.state,
      this.renderer,
      statusElement,
      cellReadout,
      buildingInfo,
      onResourcesChanged,
    );
    this.onResourcesChanged = onResourcesChanged;
    this.running = false;
    this.frameRequest = 0;
    this.lastFrameTime = null;

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
  }

  start() {
    if (this.running) {
      return;
    }
    this.running = true;
    this.lastFrameTime = null;
    this.scheduleFrame();
  }

  stop() {
    this.running = false;
    this.lastFrameTime = null;
    cancelAnimationFrame(this.frameRequest);
    this.frameRequest = 0;
  }

  scheduleFrame() {
    this.frameRequest = requestAnimationFrame((time) => this.frame(time));
  }

  frame(time) {
    if (!this.running) {
      return;
    }

    const deltaTime = this.lastFrameTime === null
      ? 0
      : Math.min((time - this.lastFrameTime) / 1000, 0.05);
    this.lastFrameTime = time;
    this.update(deltaTime);
    this.render();
    this.scheduleFrame();
  }

  update(deltaTime) {
    if (this.state.update(deltaTime)) {
      this.onResourcesChanged(this.state.resources);
    }
  }

  render() {
    this.renderer.render();
  }

  resize() {
    this.renderer.resize();
  }

  setSettings(settings) {
    this.state.setSettings(settings);
    this.render();
  }

  setActiveBuilding(type) {
    this.input.setActiveBuilding(type);
  }
}

function requireElement(selector, Constructor) {
  const element = document.querySelector(selector);
  if (!(element instanceof Constructor)) {
    throw new Error(`Required page element is missing: ${selector}`);
  }
  return element;
}

function updateResourceDisplay(resources) {
  document.querySelectorAll("[data-resource]").forEach((element) => {
    const resource = element.getAttribute("data-resource");
    if (resource && Object.prototype.hasOwnProperty.call(resources, resource)) {
      element.textContent = String(resources[resource]);
    }
  });
}

function initializeMenu(game) {
  const menuScreen = requireElement("#main-menu", HTMLElement);
  const gameScreen = requireElement("#game-screen", HTMLElement);
  const worldTitle = requireElement("#world-title", HTMLElement);
  const levelsDialog = requireElement("#levels-dialog", HTMLDialogElement);
  const instructionsDialog = requireElement("#instructions-dialog", HTMLDialogElement);
  const settingsDialog = requireElement("#settings-dialog", HTMLDialogElement);
  const gridSetting = requireElement("#grid-setting", HTMLInputElement);
  const motionSetting = requireElement("#motion-setting", HTMLInputElement);
  let selectedLevel = "The Greenfields";

  function showGame() {
    worldTitle.textContent = selectedLevel;
    menuScreen.hidden = true;
    gameScreen.hidden = false;
    game.resize();
    game.start();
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
        game.stop();
        gameScreen.hidden = true;
        menuScreen.hidden = false;
        break;
      default:
        break;
    }
  });

  document.querySelectorAll(".level-option:not(.locked)").forEach((option) => {
    option.addEventListener("click", () => {
      selectedLevel =
        option.querySelector(".level-details strong")?.textContent ?? "The Greenfields";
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
}

const canvas = requireElement("#game-canvas", HTMLCanvasElement);
const boardStatus = requireElement("#board-status", HTMLElement);
const cellReadout = requireElement("#cell-readout", HTMLElement);
const buildingInfo = {
  name: requireElement("#building-name", HTMLElement),
  footprint: requireElement("#building-footprint", HTMLElement),
  cost: requireElement("#building-cost", HTMLElement),
  effect: requireElement("#building-effect", HTMLElement),
};
const game = new Game(canvas, boardStatus, cellReadout, buildingInfo, updateResourceDisplay);
updateResourceDisplay(game.state.resources);
initializeMenu(game);
