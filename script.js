"use strict";

const BOARD_COLUMNS = 18;
const BOARD_ROWS = 12;
const BUILDING_POP_SECONDS = 0.36;
const PLACEMENT_RING_SECONDS = 0.48;
const ADJACENCY_EFFECT_SECONDS = 1.05;

const BUILDING_CATEGORIES = Object.freeze({
  residential: { label: "Residential" },
  resource: { label: "Resource" },
  production: { label: "Production" },
  defensive: { label: "Defensive" },
});

const ADJACENCY_BONUSES = Object.freeze({
  "barracks|command": 4,
  "barracks|cottage": 3,
  "barracks|house": 3,
  "barracks|lumber-camp": 1,
  "barracks|orchard": 1,
  "barracks|quarry": 4,
  "barracks|watchtower": 2,
  "command|cottage": 3,
  "command|farm": 2,
  "command|house": 2,
  "command|lumber-camp": 1,
  "command|orchard": 2,
  "command|quarry": 1,
  "command|watchtower": 3,
  "cottage|farm": 6,
  "cottage|house": 1,
  "cottage|lumber-camp": 2,
  "cottage|orchard": 5,
  "cottage|quarry": 1,
  "cottage|watchtower": 2,
  "farm|house": 5,
  "farm|lumber-camp": 3,
  "farm|orchard": 2,
  "farm|quarry": 2,
  "farm|watchtower": 1,
  "house|lumber-camp": 2,
  "house|orchard": 4,
  "house|quarry": 1,
  "house|watchtower": 2,
  "lumber-camp|orchard": 3,
  "lumber-camp|quarry": 1,
  "lumber-camp|watchtower": 1,
  "orchard|quarry": 2,
  "orchard|watchtower": 1,
  "quarry|watchtower": 3,
});

function getAdjacencyBonus(firstType, secondType) {
  const pair = [firstType, secondType].sort().join("|");
  return ADJACENCY_BONUSES[pair] || 0;
}

const BUILDING_TYPES = Object.freeze({
  house: {
    label: "House",
    category: "residential",
    icon: "⌂",
    description: "A compact home that gives new settlers a place to live.",
    columns: 1,
    rows: 1,
    cost: { timber: 30, stone: 10 },
    effect: "Housing capacity +2",
    capacity: 2,
  },
  cottage: {
    label: "Cottage",
    category: "residential",
    icon: "⌂",
    description: "A larger family home with room for a growing settlement.",
    columns: 2,
    rows: 1,
    cost: { timber: 45, stone: 20 },
    effect: "Housing capacity +4",
    capacity: 4,
  },
  "lumber-camp": {
    label: "Lumber Camp",
    category: "resource",
    icon: "▤",
    description: "A timber yard that steadily supplies construction materials.",
    columns: 2,
    rows: 1,
    cost: { timber: 35, stone: 10 },
    effect: "Produces 2 timber every 20 seconds",
    production: { timber: 2, interval: 20 },
  },
  quarry: {
    label: "Quarry",
    category: "resource",
    icon: "⬡",
    description: "A stone pit worked by settlers to supply nearby builders.",
    columns: 2,
    rows: 2,
    cost: { timber: 25, stone: 25 },
    effect: "Produces 2 stone every 20 seconds",
    production: { stone: 2, interval: 20 },
  },
  farm: {
    label: "Farm",
    category: "production",
    icon: "✳",
    description: "Cultivated fields keep your settlement supplied with food.",
    columns: 2,
    rows: 2,
    cost: { timber: 40, stone: 15 },
    effect: "Produces 2 rations every 20 seconds",
    production: { rations: 2, interval: 20 },
  },
  orchard: {
    label: "Orchard",
    category: "production",
    icon: "♧",
    description: "A grove of fruit trees provides a smaller, steady harvest.",
    columns: 2,
    rows: 2,
    cost: { timber: 30, stone: 10 },
    effect: "Produces 1 ration every 10 seconds",
    production: { rations: 1, interval: 10 },
  },
  watchtower: {
    label: "Watchtower",
    category: "defensive",
    icon: "⌃",
    description: "An elevated lookout that improves the outpost's defenses.",
    columns: 1,
    rows: 1,
    cost: { timber: 25, stone: 30 },
    effect: "Defense rating +2",
    defense: 2,
  },
  barracks: {
    label: "Barracks",
    category: "defensive",
    icon: "▥",
    description: "A fortified garrison for organizing the settlement guard.",
    columns: 2,
    rows: 1,
    cost: { timber: 35, stone: 35 },
    effect: "Defense rating +4",
    defense: 4,
  },
});

const RESOURCE_LABELS = Object.freeze({
  timber: "Timber",
  stone: "Stone",
  rations: "Rations",
});

const BUILDING_PLACEMENT_POINTS = 10;

const GAME_STATUS = Object.freeze({
  PLAYING: "playing",
  PAUSED: "paused",
  LEVEL_COMPLETED: "level-completed",
  GAME_WON: "game-won",
  GAME_OVER: "game-over",
});

const GAME_STATUS_LABELS = Object.freeze({
  [GAME_STATUS.PLAYING]: "Playing",
  [GAME_STATUS.PAUSED]: "Paused",
  [GAME_STATUS.LEVEL_COMPLETED]: "Level completed",
  [GAME_STATUS.GAME_WON]: "Game won",
  [GAME_STATUS.GAME_OVER]: "Game over",
});

const LEVELS = Object.freeze({
  "training-base": Object.freeze({
    name: "Training Base",
    levelNumber: 1,
    description: "Practice building placement and adjacency with a generous, calm starting setup.",
    difficulty: "Beginner",
    targetScore: 100,
    objectiveReward: 25,
    startingResources: Object.freeze({ timber: 150, stone: 100, rations: 90 }),
    startingBuildings: Object.freeze([
      { type: "command", column: 8, row: 5 },
    ]),
  }),
  "advanced-strategy": Object.freeze({
    name: "Advanced Strategy",
    levelNumber: 2,
    description: "Complete your objectives in three minutes while navigating rocky terrain and patrol routes.",
    difficulty: "Advanced",
    targetScore: 140,
    objectiveReward: 25,
    timeLimitSeconds: 180,
    startingResources: Object.freeze({ timber: 110, stone: 80, rations: 40 }),
    startingBuildings: Object.freeze([
      { type: "command", column: 8, row: 5 },
      { type: "farm", column: 3, row: 8 },
      { type: "watchtower", column: 13, row: 4 },
    ]),
    blockedZones: Object.freeze([
      { column: 0, row: 0, columns: 3, rows: 8, terrain: "ridge" },
      { column: 4, row: 0, columns: 4, rows: 2, terrain: "ridge" },
      { column: 15, row: 0, columns: 3, rows: 4, terrain: "marsh" },
      { column: 7, row: 10, columns: 4, rows: 2, terrain: "ridge" },
      { column: 16, row: 6, columns: 2, rows: 6, terrain: "marsh" },
      { column: 12, row: 10, columns: 3, rows: 2, terrain: "ridge" },
    ]),
    movingBlockers: Object.freeze([
      {
        name: "Northern patrol",
        movementInterval: 8,
        path: Object.freeze([
          { column: 8, row: 2 },
          { column: 9, row: 2 },
          { column: 10, row: 2 },
          { column: 11, row: 2 },
          { column: 12, row: 2 },
          { column: 13, row: 2 },
          { column: 14, row: 2 },
          { column: 13, row: 2 },
          { column: 12, row: 2 },
          { column: 11, row: 2 },
          { column: 10, row: 2 },
          { column: 9, row: 2 },
        ]),
      },
      {
        name: "Southern patrol",
        movementInterval: 8,
        path: Object.freeze([
          { column: 6, row: 7 },
          { column: 7, row: 7 },
          { column: 8, row: 7 },
          { column: 9, row: 7 },
          { column: 10, row: 7 },
          { column: 9, row: 7 },
          { column: 8, row: 7 },
          { column: 7, row: 7 },
        ]),
      },
    ]),
  }),
});

class GameState {
  constructor() {
    this.showGrid = true;
    this.ambientMotion = true;
    this.loadLevel("training-base");
  }

  loadLevel(levelId) {
    const level = LEVELS[levelId];
    if (!level) {
      throw new Error(`Unknown level: ${levelId}`);
    }

    this.status = GAME_STATUS.PLAYING;
    this.levelId = levelId;
    this.level = level;
    this.columns = BOARD_COLUMNS;
    this.rows = BOARD_ROWS;
    this.blockedCells = new Map();
    for (const zone of level.blockedZones || []) {
      for (let row = zone.row; row < zone.row + zone.rows; row += 1) {
        for (let column = zone.column; column < zone.column + zone.columns; column += 1) {
          this.blockedCells.set(`${column},${row}`, zone.terrain);
        }
      }
    }
    this.movingBlockers = (level.movingBlockers || []).map((blocker) => {
      const path = blocker.path.map((cell) => ({ ...cell }));
      const routeCells = [...new Map(
        path.map((cell) => [`${cell.column},${cell.row}`, cell]),
      ).values()];
      return {
        ...blocker,
        path,
        routeCells,
        pathIndex: 0,
        elapsed: 0,
      };
    });
    this.blockerRouteCells = new Set();
    for (const blocker of this.movingBlockers) {
      for (const cell of blocker.path) {
        this.blockerRouteCells.add(`${cell.column},${cell.row}`);
      }
    }
    this.grid = Array.from(
      { length: this.rows },
      () => Array(this.columns).fill(null),
    );
    this.visualEffects = [];
    this.elapsedTime = 0;
    this.timeRemaining = level.timeLimitSeconds ?? null;
    this.activeBuilding = null;
    this.selectedCell = null;
    this.hoveredCell = null;
    this.previewCell = null;
    this.buildingPoints = 0;
    this.objectivePoints = 0;
    this.rewardedObjectiveIds = new Set();
    this.adjacencyScore = 0;
    this.levelCompleted = false;
    this.timeExpired = false;
    this.buildings = level.startingBuildings.map(({ type, column, row }) => {
      const definition = type === "command"
        ? { category: "command", columns: 2, rows: 2 }
        : BUILDING_TYPES[type];
      if (!definition) {
        throw new Error(`Unknown starting building for ${level.name}: ${type}`);
      }

      return {
        type,
        category: definition.category,
        column,
        row,
        columns: definition.columns,
        rows: definition.rows,
        productionElapsed: 0,
      };
    });
    this.resources = { ...level.startingResources };

    for (const building of this.buildings) {
      if (!this.isFootprintAvailable(
        building.column,
        building.row,
        building.columns,
        building.rows,
      )) {
        throw new Error(`Starting ${this.getBuildingLabel(building.type)} collides with blocked or occupied cells in ${level.name}.`);
      }
      this.occupyBuilding(building);
    }

    for (const blocker of this.movingBlockers) {
      const currentCell = blocker.path[blocker.pathIndex];
      if (!this.canBlockerEnter(blocker, currentCell)) {
        throw new Error(`${blocker.name} starts on blocked or occupied cells in ${level.name}.`);
      }
      this.occupyBlocker(blocker, currentCell);
    }
  }

  get bonusPoints() {
    return this.adjacencyScore + this.objectivePoints;
  }

  get score() {
    return this.buildingPoints + this.bonusPoints;
  }

  addVisualEffect(effect) {
    if (!this.ambientMotion) {
      return;
    }

    this.visualEffects.push({ ...effect, startedAt: this.elapsedTime });
    if (this.visualEffects.length > 16) {
      this.visualEffects.shift();
    }
  }

  update(deltaTime) {
    if (this.status !== GAME_STATUS.PLAYING) {
      return false;
    }

    this.elapsedTime += deltaTime;
    for (let index = this.visualEffects.length - 1; index >= 0; index -= 1) {
      if (this.elapsedTime - this.visualEffects[index].startedAt
        >= this.visualEffects[index].duration) {
        this.visualEffects.splice(index, 1);
      }
    }
    let produced = false;
    let timerChanged = false;

    if (this.timeRemaining !== null && !this.levelCompleted && !this.timeExpired) {
      const previousDisplayedTime = Math.ceil(this.timeRemaining);
      this.timeRemaining = Math.max(0, this.timeRemaining - deltaTime);
      timerChanged = Math.ceil(this.timeRemaining) !== previousDisplayedTime;
      if (this.timeRemaining === 0) {
        this.timeExpired = true;
        timerChanged = true;
      }
    }
    if (this.timeExpired) {
      return true;
    }

    for (const building of this.buildings) {
      const production = BUILDING_TYPES[building.type]?.production;
      if (!production) {
        continue;
      }

      building.productionElapsed = (building.productionElapsed || 0) + deltaTime;
      while (building.productionElapsed >= production.interval) {
        building.productionElapsed -= production.interval;
        for (const [resource, amount] of Object.entries(production)) {
          if (resource !== "interval") {
            this.resources[resource] += amount;
          }
        }
        produced = true;
      }
    }

    let blockerMoved = false;
    for (const blocker of this.movingBlockers) {
      blocker.elapsed += deltaTime;
      while (blocker.path.length > 1 && blocker.elapsed >= blocker.movementInterval) {
        blocker.elapsed -= blocker.movementInterval;
        const nextPathIndex = (blocker.pathIndex + 1) % blocker.path.length;
        const nextCell = blocker.path[nextPathIndex];
        if (this.canBlockerEnter(blocker, nextCell)) {
          const currentCell = blocker.path[blocker.pathIndex];
          this.clearBlocker(currentCell, blocker);
          blocker.pathIndex = nextPathIndex;
          this.occupyBlocker(blocker, nextCell);
          blockerMoved = true;
        }
      }
    }
    return produced || blockerMoved || timerChanged;
  }

  setSettings({ showGrid, ambientMotion }) {
    this.showGrid = showGrid;
    this.ambientMotion = ambientMotion;
  }

  getGridOccupant(column, row) {
    if (column < 0 || row < 0 || column >= this.columns || row >= this.rows) {
      return null;
    }
    return this.grid[row][column];
  }

  occupyBuilding(building) {
    for (let row = building.row; row < building.row + building.rows; row += 1) {
      for (let column = building.column; column < building.column + building.columns; column += 1) {
        this.grid[row][column] = { building };
      }
    }
  }

  occupyBlocker(blocker, cell) {
    this.grid[cell.row][cell.column] = { blocker };
  }

  clearBlocker(cell, blocker) {
    const occupant = this.getGridOccupant(cell.column, cell.row);
    if (occupant?.blocker === blocker) {
      this.grid[cell.row][cell.column] = null;
    }
  }

  isFootprintAvailable(column, row, columns, rows) {
    for (let y = row; y < row + rows; y += 1) {
      for (let x = column; x < column + columns; x += 1) {
        if (!this.isCellBuildable(x, y) || this.getGridOccupant(x, y)) {
          return false;
        }
      }
    }
    return true;
  }

  canBlockerEnter(blocker, cell) {
    if (cell.column < 0
      || cell.row < 0
      || cell.column >= this.columns
      || cell.row >= this.rows
      || this.getTerrainAt(cell.column, cell.row) !== "grass") {
      return false;
    }
    const occupant = this.getGridOccupant(cell.column, cell.row);
    return !occupant || occupant.blocker === blocker;
  }

  getBuildingAt(column, row) {
    return this.getGridOccupant(column, row)?.building || null;
  }

  getTerrainAt(column, row) {
    return this.blockedCells.get(`${column},${row}`) || "grass";
  }

  getMovingBlockerAt(column, row) {
    return this.getGridOccupant(column, row)?.blocker || null;
  }

  getNextBlockerCell(blocker) {
    return blocker.path[(blocker.pathIndex + 1) % blocker.path.length];
  }

  isCellBuildable(column, row) {
    return column >= 0
      && row >= 0
      && column < this.columns
      && row < this.rows
      && this.getTerrainAt(column, row) === "grass"
      && !this.blockerRouteCells.has(`${column},${row}`);
  }

  getAvailableCellCount() {
    let available = 0;
    for (let row = 0; row < this.rows; row += 1) {
      for (let column = 0; column < this.columns; column += 1) {
        if (this.isCellBuildable(column, row) && !this.getGridOccupant(column, row)) {
          available += 1;
        }
      }
    }
    return available;
  }

  getPlacementError(type, column, row) {
    const definition = BUILDING_TYPES[type];
    if (!definition) {
      return "Choose a building from the construction panel first.";
    }
    if (!Number.isInteger(column)
      || !Number.isInteger(row)
      || column < 0
      || row < 0
      || column + definition.columns > this.columns
      || row + definition.rows > this.rows) {
      return `${definition.label} does not fit inside the map at this position.`;
    }

    for (let y = row; y < row + definition.rows; y += 1) {
      for (let x = column; x < column + definition.columns; x += 1) {
        if (!this.isCellBuildable(x, y)) {
          const blocker = this.getMovingBlockerAt(x, y);
          if (blocker) {
            return `${blocker.name} blocks this plot. Choose another open plot.`;
          }
          if (this.blockerRouteCells.has(`${x},${y}`)) {
            return "This plot is on a reserved patrol route. Choose another open plot.";
          }
          return `${definition.label} overlaps impassable terrain. Choose open plots.`;
        }
        const occupant = this.getGridOccupant(x, y);
        if (occupant?.building) {
          return `${definition.label} overlaps the ${this.getBuildingLabel(occupant.building.type)}. Choose clear cells.`;
        }
        if (occupant?.blocker) {
          return `${occupant.blocker.name} blocks this plot. Choose another open plot.`;
        }
      }
    }

    if (!this.canAffordBuilding(type)) {
      const missing = Object.entries(definition.cost)
        .filter(([resource, amount]) => this.resources[resource] < amount)
        .map(([resource, amount]) => `${amount - this.resources[resource]} ${RESOURCE_LABELS[resource]}`)
        .join(" and ");
      return `Not enough resources for ${definition.label}. Need ${missing}.`;
    }

    return null;
  }

  getAdjacentBuildings(type, column, row) {
    const definition = BUILDING_TYPES[type];
    const neighbors = new Set();
    const checkCell = (neighborColumn, neighborRow) => {
      const building = this.getBuildingAt(neighborColumn, neighborRow);
      if (building) {
        neighbors.add(building);
      }
    };

    for (let offset = 0; offset < definition.columns; offset += 1) {
      checkCell(column + offset, row - 1);
      checkCell(column + offset, row + definition.rows);
    }
    for (let offset = 0; offset < definition.rows; offset += 1) {
      checkCell(column - 1, row + offset);
      checkCell(column + definition.columns, row + offset);
    }

    return [...neighbors];
  }

  calculateAdjacency(type, column, row) {
    const neighbors = this.getAdjacentBuildings(type, column, row);
    const bonuses = neighbors.map((building) => {
      const points = getAdjacencyBonus(type, building.type);
      return { building, points };
    }).filter((bonus) => bonus.points > 0);

    return {
      score: bonuses.reduce((total, bonus) => total + bonus.points, 0),
      bonuses,
    };
  }

  getTrainingObjectives() {
    if (this.levelId !== "training-base") {
      return [];
    }

    const house = this.buildings.find((building) => building.type === "house");
    const farm = this.buildings.find((building) => building.type === "farm");
    const houseBesideCommand = house
      && this.getAdjacentBuildings("house", house.column, house.row)
        .some((building) => building.type === "command");
    const farmBesideHouse = farm
      && this.getAdjacentBuildings("farm", farm.column, farm.row)
        .some((building) => building.type === "house");

    return [
      {
        id: "house-adjacent-to-command",
        label: "Place a House beside the Command Post",
        complete: Boolean(houseBesideCommand),
      },
      {
        id: "farm-adjacent-to-house",
        label: "Place a Farm beside your House",
        complete: Boolean(farmBesideHouse),
      },
      {
        id: "adjacency-score",
        label: "Earn at least 7 adjacency points",
        complete: this.adjacencyScore >= 7,
      },
    ];
  }

  getAdvancedObjectives() {
    if (this.levelId !== "advanced-strategy") {
      return [];
    }

    const house = this.buildings.find((building) => building.type === "house");
    const quarry = this.buildings.find((building) => building.type === "quarry");
    const barracks = this.buildings.find((building) => building.type === "barracks");
    const houseBesideFarm = house
      && this.getAdjacentBuildings("house", house.column, house.row)
        .some((building) => building.type === "farm");
    const quarryBesideWatchtower = quarry
      && this.getAdjacentBuildings("quarry", quarry.column, quarry.row)
        .some((building) => building.type === "watchtower");
    const barracksBesideQuarry = barracks
      && this.getAdjacentBuildings("barracks", barracks.column, barracks.row)
        .some((building) => building.type === "quarry");

    return [
      {
        id: "house-adjacent-to-farm",
        label: "Place a House beside the starting Farm",
        complete: Boolean(houseBesideFarm),
      },
      {
        id: "quarry-adjacent-to-watchtower",
        label: "Place a Quarry beside the Watchtower",
        complete: Boolean(quarryBesideWatchtower),
      },
      {
        id: "barracks-adjacent-to-quarry",
        label: "Place a Barracks touching the Quarry",
        complete: Boolean(barracksBesideQuarry),
      },
      {
        id: "advanced-adjacency-score",
        label: "Reach 12 adjacency points",
        complete: this.adjacencyScore >= 12,
      },
    ];
  }

  getLevelObjectives() {
    return this.levelId === "training-base"
      ? this.getTrainingObjectives()
      : this.getAdvancedObjectives();
  }

  canAffordBuilding(type) {
    const definition = BUILDING_TYPES[type];
    return Boolean(definition)
      && Object.entries(definition.cost).every(([resource, amount]) => this.resources[resource] >= amount);
  }

  placeBuilding(type, cell) {
    if (this.status === GAME_STATUS.PAUSED) {
      return { placed: false, message: "The game is paused. Resume to continue building." };
    }
    if (this.status === GAME_STATUS.GAME_OVER || this.timeExpired) {
      return { placed: false, message: "Time has expired. Retry the level to place buildings." };
    }
    if (this.status !== GAME_STATUS.PLAYING) {
      return { placed: false, message: "This level is complete. Restart to place more buildings." };
    }

    const definition = BUILDING_TYPES[type];
    const error = this.getPlacementError(type, cell.column, cell.row);
    if (error) {
      return { placed: false, message: error };
    }

    const adjacency = this.calculateAdjacency(type, cell.column, cell.row);
    for (const [resource, amount] of Object.entries(definition.cost)) {
      this.resources[resource] -= amount;
    }
    const building = {
      type,
      category: definition.category,
      column: cell.column,
      row: cell.row,
      columns: definition.columns,
      rows: definition.rows,
      productionElapsed: 0,
      animationStartedAt: this.elapsedTime,
    };
    this.buildings.push(building);
    this.occupyBuilding(building);
    this.addVisualEffect({
      type: "placement",
      column: building.column,
      row: building.row,
      columns: building.columns,
      rows: building.rows,
      duration: PLACEMENT_RING_SECONDS,
    });
    this.buildingPoints += BUILDING_PLACEMENT_POINTS;
    this.adjacencyScore += adjacency.score;
    const alreadyComplete = this.levelCompleted;
    const objectives = this.getLevelObjectives();
    const newlyCompletedObjectives = objectives.filter((objective) =>
      objective.complete && !this.rewardedObjectiveIds.has(objective.id));
    for (const objective of newlyCompletedObjectives) {
      this.rewardedObjectiveIds.add(objective.id);
    }
    const objectivePoints = newlyCompletedObjectives.length * this.level.objectiveReward;
    this.objectivePoints += objectivePoints;
    if (adjacency.score > 0) {
      this.addVisualEffect({
        type: "adjacency",
        column: building.column,
        row: building.row,
        columns: building.columns,
        rows: building.rows,
        points: adjacency.score,
        targets: [building, ...adjacency.bonuses.map(({ building: neighbor }) => neighbor)]
          .map(({ column: targetColumn, row: targetRow, columns, rows }) => ({
            column: targetColumn,
            row: targetRow,
            columns,
            rows,
          })),
        duration: ADJACENCY_EFFECT_SECONDS,
      });
    }
    this.levelCompleted = objectives.length > 0
      && objectives.every((objective) => objective.complete);

    return {
      placed: true,
      message: `${definition.label} placed at C${String(cell.column + 1).padStart(2, "0")} · R${String(cell.row + 1).padStart(2, "0")}.`,
      adjacencyScore: adjacency.score,
      adjacencyBonuses: adjacency.bonuses,
      placementPoints: BUILDING_PLACEMENT_POINTS,
      objectivePoints,
      completedObjectives: newlyCompletedObjectives.map((objective) => objective.label),
      levelCompleted: this.levelCompleted && !alreadyComplete,
    };
  }

  getBuildingLabel(type) {
    return type === "command" ? "Command post" : BUILDING_TYPES[type]?.label ?? "Building";
  }

  getSettlementStats() {
    return this.buildings.reduce((stats, building) => {
      const definition = BUILDING_TYPES[building.type];
      if (definition) {
        stats.housingCapacity += definition.capacity || 0;
        stats.defense += definition.defense || 0;
      }
      return stats;
    }, { housingCapacity: 10, defense: 0, score: this.score });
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
    this.drawVisualEffects();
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

        const terrain = this.state.getTerrainAt(column, row);
        if (terrain !== "grass") {
          this.drawBlockedTerrain(x, y, tileSize, terrain, column, row);
          continue;
        }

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
    this.drawBlockerRoutes(tileSize, left, top);
  }

  drawBlockedTerrain(x, y, tileSize, terrain, column, row) {
    const { context } = this;
    context.fillStyle = terrain === "marsh" ? "#294041" : "#48473c";
    context.fillRect(x, y, tileSize, tileSize);

    context.save();
    context.beginPath();
    context.rect(x, y, tileSize, tileSize);
    context.clip();
    if (terrain === "marsh") {
      context.fillStyle = "rgb(97 133 119 / 29%)";
      context.beginPath();
      context.ellipse(
        x + tileSize * 0.53,
        y + tileSize * 0.57,
        tileSize * 0.38,
        tileSize * 0.2,
        ((column + row) % 2) * 0.18,
        0,
        Math.PI * 2,
      );
      context.fill();
      context.strokeStyle = "rgb(153 181 156 / 40%)";
      context.beginPath();
      context.moveTo(x + tileSize * 0.12, y + tileSize * 0.3);
      context.quadraticCurveTo(
        x + tileSize * 0.48,
        y + tileSize * 0.18,
        x + tileSize * 0.86,
        y + tileSize * 0.3,
      );
      context.stroke();
    } else {
      context.fillStyle = "rgb(157 151 126 / 42%)";
      context.beginPath();
      context.moveTo(x + tileSize * 0.12, y + tileSize * 0.78);
      context.lineTo(x + tileSize * 0.32, y + tileSize * 0.28);
      context.lineTo(x + tileSize * 0.57, y + tileSize * 0.55);
      context.lineTo(x + tileSize * 0.76, y + tileSize * 0.2);
      context.lineTo(x + tileSize * 0.94, y + tileSize * 0.78);
      context.closePath();
      context.fill();
      context.strokeStyle = "rgb(206 192 155 / 38%)";
      context.stroke();
    }
    context.restore();
  }

  drawBlockerRoutes(tileSize, left, top) {
    const { context, state } = this;
    for (const blocker of state.movingBlockers) {
      const current = blocker.path[blocker.pathIndex];
      const next = state.getNextBlockerCell(blocker);
      const pulse = state.ambientMotion
        ? (Math.sin(state.elapsedTime * 4) + 1) / 2
        : 0.5;

      context.save();
      for (const routeCell of blocker.routeCells) {
        const { column, row } = routeCell;
        const x = left + column * tileSize;
        const y = top + row * tileSize;
        const isCurrent = column === current.column && row === current.row;
        const isNext = column === next.column && row === next.row;
        context.fillStyle = isCurrent
          ? `rgb(199 83 63 / ${64 + pulse * 8}%)`
          : isNext
            ? "rgb(233 183 94 / 36%)"
            : "rgb(224 182 103 / 14%)";
        context.fillRect(x + 2, y + 2, tileSize - 4, tileSize - 4);
        context.strokeStyle = isCurrent ? "#ffb18e" : "#dfb96e";
        context.lineWidth = isCurrent ? 2 : 1;
        context.setLineDash(isCurrent || isNext ? [] : [3, 3]);
        context.strokeRect(x + 3, y + 3, tileSize - 6, tileSize - 6);
      }

      const progress = state.ambientMotion && state.canBlockerEnter(blocker, next)
        ? Math.max(0, Math.min(blocker.elapsed / blocker.movementInterval, 1))
        : 0;
      const markerColumn = current.column + (next.column - current.column) * progress + 0.5;
      const markerRow = current.row + (next.row - current.row) * progress + 0.5;
      const markerX = left + markerColumn * tileSize;
      const markerY = top + markerRow * tileSize;
      const direction = next.column > current.column
        ? "→"
        : next.column < current.column
          ? "←"
          : next.row > current.row
            ? "↓"
            : "↑";
      const markerRadius = Math.max(4, tileSize * 0.27);
      context.setLineDash([]);
      context.beginPath();
      context.arc(markerX, markerY, markerRadius, 0, Math.PI * 2);
      context.fillStyle = "#c7533f";
      context.fill();
      context.strokeStyle = "#ffb18e";
      context.lineWidth = 1.5;
      context.stroke();
      context.fillStyle = "#fff0d6";
      context.font = `600 ${Math.max(9, tileSize * 0.4)}px 'DM Mono', Consolas, monospace`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(direction, markerX, markerY);
      context.restore();
    }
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
    const focusCell = state.previewCell || state.hoveredCell || state.selectedCell;
    const pulse = state.ambientMotion
      ? (Math.sin(state.elapsedTime * 5) + 1) / 2
      : 0.5;

    if (state.showGrid && focusCell) {
      context.fillStyle = "rgb(194 229 130 / 4%)";
      context.fillRect(
        left + focusCell.column * tileSize,
        top,
        tileSize,
        state.rows * tileSize,
      );
      context.fillRect(
        left,
        top + focusCell.row * tileSize,
        state.columns * tileSize,
        tileSize,
      );
    }

    if (state.activeBuilding && state.previewCell) {
      this.drawPlacementPreview(state.activeBuilding, state.previewCell);
    } else if (state.hoveredCell) {
      const x = left + state.hoveredCell.column * tileSize;
      const y = top + state.hoveredCell.row * tileSize;
      context.fillStyle = `rgb(194 229 130 / ${14 + pulse * 4}%)`;
      context.fillRect(x, y, tileSize, tileSize);
      context.strokeStyle = `rgb(218 244 164 / ${72 + pulse * 20}%)`;
      context.lineWidth = 1.5;
      context.strokeRect(x + 1, y + 1, tileSize - 2, tileSize - 2);
    }

    if (state.selectedCell) {
      const x = left + state.selectedCell.column * tileSize;
      const y = top + state.selectedCell.row * tileSize;
      context.strokeStyle = `rgb(244 227 167 / ${82 + pulse * 18}%)`;
      context.lineWidth = 2;
      context.strokeRect(x + 3, y + 3, tileSize - 6, tileSize - 6);
      context.fillStyle = "#f4e3a7";
      context.fillRect(x + 3, y + 3, Math.max(5, tileSize * 0.13), 2);
    }
  }

  drawPlacementPreview(type, cell) {
    const { context, state } = this;
    const definition = BUILDING_TYPES[type];
    const { tileSize, left, top } = this.getMapBounds();
    const error = state.getPlacementError(type, cell.column, cell.row);
    const valid = error === null;
    const adjacency = valid
      ? state.calculateAdjacency(type, cell.column, cell.row)
      : { score: 0 };
    const x = left + cell.column * tileSize;
    const y = top + cell.row * tileSize;
    const width = definition.columns * tileSize;
    const height = definition.rows * tileSize;
    const pulse = state.ambientMotion
      ? (Math.sin(state.elapsedTime * 6) + 1) / 2
      : 0.5;

    context.save();
    context.beginPath();
    context.rect(left, top, state.columns * tileSize, state.rows * tileSize);
    context.clip();
    context.globalAlpha = valid ? 0.62 : 0.34;
    this.drawPlacedBuilding({
      type,
      column: cell.column,
      row: cell.row,
      columns: definition.columns,
      rows: definition.rows,
    });
    context.globalAlpha = 1;
    context.fillStyle = valid
      ? `rgb(194 229 130 / ${16 + pulse * 4}%)`
      : "rgb(238 93 76 / 30%)";
    context.fillRect(x, y, width, height);
    context.strokeStyle = valid ? "#d4f49a" : "#ff8c76";
    context.lineWidth = valid ? 1.8 + pulse * 0.6 : 2;
    context.strokeRect(x + 1, y + 1, width - 2, height - 2);

    if (!valid) {
      context.beginPath();
      context.moveTo(x + 5, y + 5);
      context.lineTo(x + width - 5, y + height - 5);
      context.moveTo(x + width - 5, y + 5);
      context.lineTo(x + 5, y + height - 5);
      context.strokeStyle = "rgb(255 140 118 / 86%)";
      context.stroke();
    }
    context.restore();

    const label = valid ? `VALID · ADJ +${adjacency.score}` : "INVALID";
    context.save();
    context.font = "500 9px 'DM Mono', Consolas, monospace";
    const badgeWidth = context.measureText(label).width + 14;
    const badgeHeight = 20;
    const mapRight = left + state.columns * tileSize;
    const mapBottom = top + state.rows * tileSize;
    const badgeX = Math.max(left, Math.min(x, mapRight - badgeWidth));
    const candidateY = y - badgeHeight - 5;
    const badgeY = candidateY >= top
      ? candidateY
      : Math.min(y + height + 5, mapBottom - badgeHeight);

    context.fillStyle = valid ? "rgb(24 39 22 / 94%)" : "rgb(57 27 23 / 95%)";
    context.fillRect(badgeX, badgeY, badgeWidth, badgeHeight);
    context.strokeStyle = valid ? "#a9cf72" : "#e47e6d";
    context.lineWidth = 1;
    context.strokeRect(badgeX + 0.5, badgeY + 0.5, badgeWidth - 1, badgeHeight - 1);
    context.fillStyle = valid ? "#d8f3a5" : "#ffac98";
    context.textBaseline = "middle";
    context.fillText(label, badgeX + 7, badgeY + badgeHeight / 2);
    context.restore();
  }

  drawVisualEffects() {
    const { context, state } = this;
    if (!state.ambientMotion || state.visualEffects.length === 0) {
      return;
    }

    const { tileSize, left, top } = this.getMapBounds();
    const mapRight = left + state.columns * tileSize;
    const mapBottom = top + state.rows * tileSize;

    for (const effect of state.visualEffects) {
      const progress = Math.min(
        (state.elapsedTime - effect.startedAt) / effect.duration,
        1,
      );
      const opacity = 1 - progress;
      const x = left + effect.column * tileSize;
      const y = top + effect.row * tileSize;
      const width = effect.columns * tileSize;
      const height = effect.rows * tileSize;

      context.save();
      if (effect.type === "placement") {
        const expansion = tileSize * 0.36 * progress;
        context.globalAlpha = opacity * 0.8;
        context.strokeStyle = "#d7f294";
        context.lineWidth = Math.max(1, tileSize * 0.05);
        context.strokeRect(
          x - expansion,
          y - expansion,
          width + expansion * 2,
          height + expansion * 2,
        );
        context.restore();
        continue;
      }

      context.globalAlpha = opacity;
      const originX = x + width / 2;
      const originY = y + height / 2;
      context.strokeStyle = "rgb(244 216 142)";
      context.lineWidth = Math.max(1, tileSize * 0.045);
      context.setLineDash([Math.max(2, tileSize * 0.12), Math.max(2, tileSize * 0.1)]);
      for (let index = 1; index < effect.targets.length; index += 1) {
        const target = effect.targets[index];
        const targetX = left + (target.column + target.columns / 2) * tileSize;
        const targetY = top + (target.row + target.rows / 2) * tileSize;
        context.beginPath();
        context.moveTo(originX, originY);
        context.lineTo(targetX, targetY);
        context.stroke();
      }
      context.setLineDash([]);

      for (let index = 0; index < effect.targets.length; index += 1) {
        const target = effect.targets[index];
        const targetX = left + target.column * tileSize;
        const targetY = top + target.row * tileSize;
        const targetWidth = target.columns * tileSize;
        const targetHeight = target.rows * tileSize;
        const inset = Math.min(3, tileSize * 0.08);
        context.globalAlpha = opacity * (index === 0 ? 0.9 : 0.68);
        context.fillStyle = "rgb(243 211 130 / 10%)";
        context.fillRect(
          targetX + inset,
          targetY + inset,
          targetWidth - inset * 2,
          targetHeight - inset * 2,
        );
        context.strokeStyle = index === 0 ? "#f5dc9a" : "#dfc47b";
        context.lineWidth = Math.max(1, tileSize * 0.04);
        context.strokeRect(
          targetX + inset,
          targetY + inset,
          targetWidth - inset * 2,
          targetHeight - inset * 2,
        );
      }

      const label = `+${effect.points} ADJ`;
      context.font = `600 ${Math.max(10, tileSize * 0.3)}px 'DM Mono', Consolas, monospace`;
      const labelWidth = context.measureText(label).width + 14;
      const labelHeight = 19;
      const labelX = Math.max(
        left,
        Math.min(originX - labelWidth / 2, mapRight - labelWidth),
      );
      const labelY = Math.max(
        top + 2,
        Math.min(originY - tileSize * (0.65 + progress * 0.7), mapBottom - labelHeight),
      );
      context.globalAlpha = opacity;
      context.fillStyle = "rgb(28 36 25)";
      context.fillRect(labelX, labelY, labelWidth, labelHeight);
      context.strokeStyle = "#e8d08e";
      context.lineWidth = 1;
      context.strokeRect(labelX + 0.5, labelY + 0.5, labelWidth - 1, labelHeight - 1);
      context.fillStyle = "#fff0bc";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(label, labelX + labelWidth / 2, labelY + labelHeight / 2);
      context.restore();
    }
  }

  drawBuildings() {
    const { context, state } = this;
    const { tileSize, left, top } = this.getMapBounds();
    for (const building of state.buildings) {
      if (!state.ambientMotion || building.animationStartedAt === undefined) {
        this.drawBuilding(building);
        continue;
      }

      const animationAge = state.elapsedTime - building.animationStartedAt;
      const progress = Math.min(animationAge / BUILDING_POP_SECONDS, 1);
      if (progress >= 1) {
        this.drawBuilding(building);
        continue;
      }

      const eased = 1 - (1 - progress) ** 3;
      const scale = 0.84 + 0.16 * eased;
      const centerX = left + (building.column + building.columns / 2) * tileSize;
      const centerY = top + (building.row + building.rows / 2) * tileSize;

      context.save();
      context.globalAlpha = 0.58 + eased * 0.42;
      context.translate(centerX, centerY);
      context.scale(scale, scale);
      context.translate(-centerX, -centerY);
      this.drawBuilding(building);
      context.restore();
    }
  }

  drawBuilding(building) {
    if (building.type === "command") {
      this.drawCommandPost(building);
    } else {
      this.drawPlacedBuilding(building);
    }
  }

  drawPlacedBuilding(building) {
    const { context } = this;
    const definition = BUILDING_TYPES[building.type];
    const { tileSize, left, top } = this.getMapBounds();
    const x = left + building.column * tileSize;
    const y = top + building.row * tileSize;
    const width = tileSize * building.columns;
    const height = tileSize * building.rows;
    const margin = Math.max(3, tileSize * 0.13);

    context.fillStyle = "rgb(10 19 11 / 35%)";
    context.fillRect(x + margin + 2, y + margin + 3, width - margin * 2, height - margin * 2);

    switch (definition.category) {
      case "residential":
        this.drawResidentialBuilding(building, x, y, width, height, margin);
        break;
      case "resource":
        this.drawResourceBuilding(building, x, y, width, height, margin);
        break;
      case "production":
        this.drawProductionBuilding(building, x, y, width, height, margin);
        break;
      case "defensive":
        this.drawDefensiveBuilding(building, x, y, width, height, margin);
        break;
      default:
        return;
    }

    context.strokeStyle = "rgb(234 237 190 / 75%)";
    context.lineWidth = 1;
    context.strokeRect(x + margin, y + margin, width - margin * 2, height - margin * 2);
  }

  drawResidentialBuilding(building, x, y, width, height, margin) {
    const { context } = this;
    const isCottage = building.type === "cottage";
    context.fillStyle = isCottage ? "#9a795d" : "#a9815b";
    context.fillRect(x + margin, y + height * 0.36, width - margin * 2, height * 0.52);
    context.fillStyle = isCottage ? "#c29b70" : "#d4a778";
    context.beginPath();
    context.moveTo(x + margin - 1, y + height * 0.42);
    context.lineTo(x + width / 2, y + margin - 1);
    context.lineTo(x + width - margin + 1, y + height * 0.42);
    context.closePath();
    context.fill();

    context.fillStyle = "#f0d7a4";
    context.fillRect(x + width * 0.2, y + height * 0.51, Math.max(3, width * 0.13), Math.max(3, height * 0.13));
    context.fillRect(x + width * 0.68, y + height * 0.51, Math.max(3, width * 0.13), Math.max(3, height * 0.13));
    context.fillStyle = "#504333";
    context.fillRect(x + width * 0.43, y + height * 0.63, width * 0.15, height * 0.25);
    if (isCottage) {
      context.fillStyle = "#6e5038";
      context.fillRect(x + width * 0.72, y + height * 0.22, Math.max(3, width * 0.08), height * 0.16);
    }
  }

  drawResourceBuilding(building, x, y, width, height, margin) {
    const { context } = this;
    const innerX = x + margin;
    const innerY = y + margin;
    const innerWidth = width - margin * 2;
    const innerHeight = height - margin * 2;

    context.fillStyle = building.type === "quarry" ? "#626a65" : "#66503a";
    context.fillRect(innerX, innerY, innerWidth, innerHeight);

    if (building.type === "quarry") {
      const stones = [
        [0.24, 0.35, 0.2],
        [0.58, 0.28, 0.24],
        [0.42, 0.62, 0.27],
        [0.76, 0.68, 0.17],
      ];
      for (const [stoneX, stoneY, size] of stones) {
        context.fillStyle = "#a9b0a7";
        context.beginPath();
        context.moveTo(x + width * stoneX, y + height * (stoneY - size * 0.4));
        context.lineTo(x + width * (stoneX + size * 0.35), y + height * (stoneY - size * 0.5));
        context.lineTo(x + width * (stoneX + size * 0.5), y + height * stoneY);
        context.lineTo(x + width * (stoneX + size * 0.28), y + height * (stoneY + size * 0.4));
        context.lineTo(x + width * (stoneX - size * 0.2), y + height * (stoneY + size * 0.28));
        context.closePath();
        context.fill();
      }
    } else {
      context.strokeStyle = "#c6985f";
      context.lineWidth = Math.max(2, height * 0.09);
      for (let row = 0; row < 3; row += 1) {
        const logY = innerY + innerHeight * (0.28 + row * 0.23);
        context.beginPath();
        context.moveTo(innerX + innerWidth * 0.17, logY);
        context.lineTo(innerX + innerWidth * 0.77, logY);
        context.stroke();
        context.fillStyle = "#e0b477";
        context.beginPath();
        context.arc(innerX + innerWidth * 0.17, logY, Math.max(2, height * 0.045), 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  drawProductionBuilding(building, x, y, width, height, margin) {
    const { context } = this;
    const innerX = x + margin;
    const innerY = y + margin;
    const innerWidth = width - margin * 2;
    const innerHeight = height - margin * 2;

    if (building.type === "orchard") {
      context.fillStyle = "#526b40";
      context.fillRect(innerX, innerY, innerWidth, innerHeight);
      const trees = [
        [0.27, 0.3],
        [0.68, 0.28],
        [0.43, 0.68],
        [0.76, 0.69],
      ];
      for (const [treeX, treeY] of trees) {
        context.fillStyle = "#775d3c";
        context.fillRect(x + width * treeX - 1, y + height * treeY, 3, height * 0.15);
        context.fillStyle = "#a6c76e";
        context.beginPath();
        context.arc(x + width * treeX, y + height * treeY, Math.max(3, height * 0.13), 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#d9d78a";
        context.fillRect(x + width * treeX + 2, y + height * treeY - 2, 2, 2);
      }
      return;
    }

    context.fillStyle = "#90764a";
    context.fillRect(innerX, innerY, innerWidth, innerHeight);
    context.strokeStyle = "#c8ae70";
    context.lineWidth = 1;
    for (let row = 0; row < 4; row += 1) {
      const rowY = innerY + 4 + row * ((innerHeight - 8) / 4);
      context.beginPath();
      context.moveTo(innerX + 3, rowY);
      context.lineTo(innerX + innerWidth - 3, rowY);
      context.stroke();
    }
    context.fillStyle = "#bbd681";
    context.fillRect(x + width * 0.42, y + height * 0.43, 3, 5);
    context.fillRect(x + width * 0.59, y + height * 0.61, 3, 5);
  }

  drawDefensiveBuilding(building, x, y, width, height, margin) {
    const { context } = this;
    context.fillStyle = building.type === "barracks" ? "#59666b" : "#667a5b";
    context.fillRect(x + margin, y + height * 0.3, width - margin * 2, height * 0.58);

    if (building.type === "barracks") {
      context.fillStyle = "#91a4a7";
      context.fillRect(x + margin - 1, y + height * 0.25, width - margin * 2 + 2, height * 0.12);
      context.fillStyle = "#303f43";
      for (let index = 0; index < 4; index += 1) {
        context.fillRect(x + width * (0.18 + index * 0.19), y + height * 0.49, width * 0.1, height * 0.16);
      }
      context.fillStyle = "#c1a06d";
      context.fillRect(x + width * 0.43, y + height * 0.68, width * 0.15, height * 0.2);
      return;
    }

    context.fillStyle = "#c4d59b";
    context.beginPath();
    context.moveTo(x + width / 2, y + margin * 0.6);
    context.lineTo(x + width - margin * 0.6, y + height * 0.34);
    context.lineTo(x + width / 2, y + height * 0.52);
    context.lineTo(x + margin * 0.6, y + height * 0.34);
    context.closePath();
    context.fill();
    context.fillStyle = "#526746";
    context.fillRect(x + width * 0.43, y + height * 0.4, width * 0.14, height * 0.35);
    context.fillStyle = "#d7e7b6";
    context.fillRect(x + width * 0.48, y + margin * 0.1, 2, height * 0.23);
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
  constructor(
    canvas,
    state,
    renderer,
    statusElement,
    cellReadout,
    buildingInfo,
    placementPreview,
    onStateChanged,
    onBuildingPlaced,
  ) {
    this.canvas = canvas;
    this.state = state;
    this.renderer = renderer;
    this.statusElement = statusElement;
    this.cellReadout = cellReadout;
    this.buildingInfo = buildingInfo;
    this.placementPreview = placementPreview;
    this.onStateChanged = onStateChanged;
    this.onBuildingPlaced = onBuildingPlaced;

    canvas.addEventListener("pointermove", (event) => this.handlePointerMove(event));
    canvas.addEventListener("pointerleave", () => this.handlePointerLeave());
    canvas.addEventListener("pointercancel", () => this.handlePointerLeave());
    canvas.addEventListener("click", (event) => this.handleCanvasClick(event));
    canvas.addEventListener("keydown", (event) => this.handleCanvasKeyDown(event));
  }

  setActiveBuilding(type) {
    this.state.activeBuilding = BUILDING_TYPES[type] ? type : null;
    document.querySelectorAll(".build-option").forEach((option) => {
      option.setAttribute(
        "aria-pressed",
        String(option.getAttribute("data-building") === this.state.activeBuilding),
      );
    });
    this.updatePlacementPreview(this.state.hoveredCell || this.state.selectedCell);
    if (this.state.activeBuilding) {
      this.canvas.focus({ preventScroll: true });
    }

    this.updateBuildingInfo(this.state.activeBuilding);
    this.statusElement.textContent = this.state.activeBuilding
      ? `${BUILDING_TYPES[this.state.activeBuilding].label} selected. Choose a tile to preview and place.`
      : "Choose a structure, then select an open tile.";
    this.renderer.render();
  }

  updatePlacementPreview(cell) {
    const type = this.state.activeBuilding;
    if (!type || !cell) {
      this.state.previewCell = null;
      this.placementPreview.container.hidden = true;
      this.placementPreview.container.classList.remove("is-valid", "is-invalid");
      return;
    }

    this.state.previewCell = cell;
    const definition = BUILDING_TYPES[type];
    const error = this.state.getPlacementError(type, cell.column, cell.row);
    this.placementPreview.container.hidden = false;
    this.placementPreview.container.classList.toggle("is-valid", error === null);
    this.placementPreview.container.classList.toggle("is-invalid", error !== null);
    this.placementPreview.state.textContent = error === null
      ? `${definition.label} · VALID`
      : `${definition.label} · INVALID`;

    if (error !== null) {
      this.placementPreview.detail.textContent = error;
      return;
    }

    const adjacency = this.state.calculateAdjacency(type, cell.column, cell.row);
    const neighbors = adjacency.bonuses
      .map(({ building, points }) => `${this.state.getBuildingLabel(building.type)} +${points}`)
      .join(", ");
    this.placementPreview.detail.textContent = adjacency.score > 0
      ? `Projected adjacency +${adjacency.score} · ${neighbors}`
      : "No adjacency bonus at this position.";
  }

  updateBuildingInfo(type) {
    const definition = BUILDING_TYPES[type];
    if (!definition) {
      this.buildingInfo.name.textContent = "Choose a structure";
      this.buildingInfo.description.textContent = "Choose a category and select a building to review its details.";
      this.buildingInfo.footprint.textContent = "Footprint —";
      this.buildingInfo.cost.textContent = "Cost —";
      this.buildingInfo.effect.textContent = "Select a building to view its properties.";
      this.buildingInfo.adjacency.textContent = "Adjacency bonuses —";
      return;
    }

    const cost = Object.entries(definition.cost)
      .map(([resource, amount]) => `${amount} ${RESOURCE_LABELS[resource]}`)
      .join(" · ");
    this.buildingInfo.name.textContent = definition.label;
    this.buildingInfo.description.textContent = definition.description;
    this.buildingInfo.footprint.textContent =
      `Footprint ${definition.columns} × ${definition.rows}`;
    this.buildingInfo.cost.textContent = `Cost ${cost}`;
    this.buildingInfo.effect.textContent = definition.effect;
    const adjacency = Object.entries(ADJACENCY_BONUSES)
      .map(([pair, points]) => ({ types: pair.split("|"), points }))
      .filter(({ types }) => types.includes(type))
      .map(({ types, points }) => {
        const neighborType = types.find((buildingType) => buildingType !== type);
        return `${this.state.getBuildingLabel(neighborType)} +${points}`;
      })
      .join(" · ");
    this.buildingInfo.adjacency.textContent = adjacency
      ? `Neighbor bonuses ${adjacency}`
      : "Neighbor bonuses none";
  }

  handlePointerMove(event) {
    const cell = this.renderer.getCellAt(event.clientX, event.clientY);
    if (cell?.column === this.state.hoveredCell?.column
      && cell?.row === this.state.hoveredCell?.row) {
      return;
    }

    this.state.hoveredCell = cell;
    this.updatePlacementPreview(cell);
    this.canvas.style.cursor = cell ? "crosshair" : "default";
    this.updateCellReadout();
    this.renderer.render();
  }

  handlePointerLeave() {
    this.state.hoveredCell = null;
    this.updatePlacementPreview(null);
    this.updateCellReadout();
    this.renderer.render();
  }

  handleCanvasClick(event) {
    const cell = this.renderer.getCellAt(event.clientX, event.clientY);
    if (!cell) {
      this.state.selectedCell = null;
      this.updatePlacementPreview(null);
      this.updateCellReadout();
      this.statusElement.textContent = this.state.activeBuilding
        ? `Placement cancelled: tap or click inside the grid to place ${BUILDING_TYPES[this.state.activeBuilding].label}.`
        : "Select a tile inside the settlement grid.";
      this.renderer.render();
      return;
    }

    this.state.selectedCell = cell;
    this.updatePlacementPreview(cell);
    if (this.state.activeBuilding) {
      this.placeSelectedBuilding(cell);
    } else {
      const building = this.state.getBuildingAt(cell.column, cell.row);
      this.statusElement.textContent = building
        ? `Selection only: ${this.state.getBuildingLabel(building.type)} occupies C${String(cell.column + 1).padStart(2, "0")} R${String(cell.row + 1).padStart(2, "0")}. Choose a structure and clear tile.`
        : `C${String(cell.column + 1).padStart(2, "0")} R${String(cell.row + 1).padStart(2, "0")} selected. Choose a structure to preview its placement.`;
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
      this.updatePlacementPreview(this.state.selectedCell);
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
    const type = this.state.activeBuilding;
    const result = this.state.placeBuilding(type, cell);
    let message = result.placed
      ? result.message
      : `Placement failed: ${result.message}`;
    if (result.placed) {
      message += ` Placement +${result.placementPoints}.`;
      if (result.adjacencyScore > 0) {
        const neighbors = result.adjacencyBonuses
          .map(({ building, points }) => `${this.state.getBuildingLabel(building.type)} +${points}`)
          .join(", ");
        message += ` Adjacency +${result.adjacencyScore} (${neighbors}).`;
      } else {
        message += " No adjacency bonus.";
      }
      if (result.objectivePoints > 0) {
        message += ` Objectives +${result.objectivePoints} (${result.completedObjectives.join(", ")}).`;
      }
      message += ` Total score: ${this.state.score} / ${this.state.level.targetScore}.`;
    }
    this.statusElement.textContent = message;
    if (result.placed) {
      this.state.hoveredCell = null;
      this.updatePlacementPreview(null);
      this.onStateChanged(this.state);
    }
    this.onBuildingPlaced(result, this.state);
  }

  updateCellReadout() {
    const cell = this.state.hoveredCell || this.state.selectedCell;
    this.cellReadout.textContent = cell
      ? `TILE C${String(cell.column + 1).padStart(2, "0")} · R${String(cell.row + 1).padStart(2, "0")}`
      : "NO TILE SELECTED";
  }
}

class TrainingTutorial {
  constructor(elements) {
    this.elements = elements;
    this.phase = "inactive";

    elements.continueButton.addEventListener("click", () => this.continue());
    elements.skipButton.addEventListener("click", () => this.skip());
  }

  start(levelId) {
    this.phase = levelId === "training-base" ? "select-house" : "inactive";
    this.render();
  }

  handleBuildingSelected(type) {
    if (this.phase === "select-house" && type === "house") {
      this.phase = "place-house";
    } else if (this.phase === "select-farm" && type === "farm") {
      this.phase = "place-farm";
    } else {
      return;
    }

    this.render();
  }

  handleBuildingPlaced(result, state) {
    if (!result.placed) {
      return;
    }

    const building = state.buildings[state.buildings.length - 1];
    if (this.phase === "place-house" && building.type === "house") {
      const besideCommand = state.getAdjacentBuildings(
        "house",
        building.column,
        building.row,
      ).some((neighbor) => neighbor.type === "command");
      if (besideCommand) {
        this.phase = "resources";
      }
    } else if (this.phase === "place-farm" && building.type === "farm") {
      const besideHouse = state.getAdjacentBuildings(
        "farm",
        building.column,
        building.row,
      ).some((neighbor) => neighbor.type === "house");
      if (besideHouse) {
        this.phase = "complete";
      }
    }

    this.render();
  }

  continue() {
    if (this.phase === "resources") {
      this.phase = "select-farm";
    } else if (this.phase === "complete" || this.phase === "skipped") {
      this.phase = "select-house";
    } else {
      return;
    }

    this.render();
  }

  skip() {
    this.phase = "skipped";
    this.render();
  }

  render() {
    document.querySelectorAll(".tutorial-target").forEach((element) => {
      element.classList.remove("tutorial-target");
    });

    if (this.phase === "inactive") {
      return;
    }

    const steps = {
      "select-house": {
        number: "STEP 1 OF 5",
        title: "Choose a building",
        message: "Select House from the Residential panel. Its card shows the resource cost before you build.",
        target: '.build-option[data-building="house"]',
      },
      "place-house": {
        number: "STEP 2 OF 5",
        title: "Place it on the grid",
        message: "Choose a clear tile beside the Command Post. Green marks valid spaces and +2 shows the adjacency bonus. Tap or click to place, or use arrow keys and Enter.",
        target: ".canvas-frame",
      },
      resources: {
        number: "STEP 3 OF 5",
        title: "Check your resources",
        message: "The House used 30 Timber and 10 Stone. Balances update after each successful build; placement is blocked if you can't afford the cost.",
        target: "#resources-card",
      },
      "select-farm": {
        number: "STEP 4 OF 5",
        title: "Choose a Farm",
        message: "Open Production, then select Farm. Its 2 × 2 footprint and cost appear in the building panel.",
        target: '.category-tab[data-category="production"]',
      },
      "place-farm": {
        number: "STEP 5 OF 5",
        title: "Earn an adjacency bonus",
        message: "Place the Farm so one edge touches your House. The preview shows +5 adjacency; place it to add those points to your score.",
        target: ".canvas-frame",
      },
      complete: {
        number: "TRAINING COMPLETE",
        title: "Well planned!",
        message: "You placed buildings, managed their costs, and earned adjacency points. Keep experimenting at your own pace.",
      },
      skipped: {
        number: "TUTORIAL PAUSED",
        title: "Build freely",
        message: "The guide is paused. Your objectives remain available, and you can restart the tutorial any time.",
      },
    };
    const step = steps[this.phase];
    this.elements.step.textContent = step.number;
    this.elements.title.textContent = step.title;
    this.elements.message.textContent = step.message;
    this.elements.continueButton.hidden =
      this.phase !== "resources"
      && this.phase !== "complete"
      && this.phase !== "skipped";
    this.elements.continueButton.textContent =
      this.phase === "resources" ? "Continue" : "Review tutorial";
    this.elements.skipButton.hidden =
      this.phase === "complete" || this.phase === "skipped";

    if (step.target) {
      document.querySelector(step.target)?.classList.add("tutorial-target");
    }
  }
}

class Game {
  constructor(
    canvas,
    statusElement,
    cellReadout,
    buildingInfo,
    placementPreview,
    tutorialElements,
    completionElements,
    onStateChanged,
  ) {
    this.state = new GameState();
    this.tutorial = new TrainingTutorial(tutorialElements);
    this.completionElements = completionElements;
    completionElements.dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
    });
    completionElements.continueButton.addEventListener("click", () => {
      if (this.state.status === GAME_STATUS.GAME_WON) {
        this.restart();
      } else {
        this.continueLevel();
      }
    });
    this.renderer = new BoardRenderer(canvas, this.state);
    this.input = new BoardInput(
      canvas,
      this.state,
      this.renderer,
      statusElement,
      cellReadout,
      buildingInfo,
      placementPreview,
      onStateChanged,
      (result, state) => {
        this.tutorial.handleBuildingPlaced(result, state);
        if (result.levelCompleted) {
          this.finishLevel(true);
        }
      },
    );
    this.onStateChanged = onStateChanged;
    this.running = false;
    this.frameRequest = 0;
    this.lastFrameTime = null;

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
  }

  start() {
    if (this.running || this.state.status !== GAME_STATUS.PLAYING) {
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

  pause() {
    if (this.state.status !== GAME_STATUS.PLAYING) {
      return;
    }

    this.state.status = GAME_STATUS.PAUSED;
    this.stop();
    this.input.statusElement.textContent = "Game paused. Timer and patrols are stopped.";
    this.onStateChanged(this.state);
    this.render();
  }

  resume() {
    if (this.state.status !== GAME_STATUS.PAUSED) {
      return;
    }

    this.state.status = GAME_STATUS.PLAYING;
    this.input.statusElement.textContent = "Game resumed.";
    this.onStateChanged(this.state);
    this.start();
  }

  restart() {
    const levelId = this.state.levelId;
    if (this.completionElements.dialog.open) {
      this.completionElements.dialog.close();
    }
    this.loadLevel(levelId);
    this.start();
  }

  continueLevel() {
    if (this.state.status !== GAME_STATUS.LEVEL_COMPLETED) {
      return;
    }

    this.state.status = GAME_STATUS.PLAYING;
    this.completionElements.dialog.close();
    this.input.statusElement.textContent = "Objectives complete. You can continue building.";
    this.onStateChanged(this.state);
    this.start();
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
    if (!this.running) {
      return;
    }
    this.render();
    this.scheduleFrame();
  }

  update(deltaTime) {
    const stateChanged = this.state.update(deltaTime);
    if (this.state.timeExpired) {
      this.finishLevel(false);
      return;
    }
    if (stateChanged) {
      this.onStateChanged(this.state);
      this.input.updatePlacementPreview(this.state.previewCell);
    }
  }

  finishLevel(completed) {
    const state = this.state;
    if (state.status !== GAME_STATUS.PLAYING) {
      return;
    }

    const gameWon = completed && state.levelId === "advanced-strategy";
    state.status = !completed
      ? GAME_STATUS.GAME_OVER
      : gameWon
        ? GAME_STATUS.GAME_WON
        : GAME_STATUS.LEVEL_COMPLETED;
    this.stop();
    this.onStateChanged(state);

    const elements = this.completionElements;
    const objectiveCount = state.getLevelObjectives().length;
    const completedCount = state.getLevelObjectives()
      .filter((objective) => objective.complete)
      .length;
    const levelNumber = String(state.level.levelNumber).padStart(2, "0");

    elements.dialog.classList.toggle("timed-out", !completed);
    elements.dialog.classList.toggle("game-won", gameWon);
    elements.emblem.textContent = completed ? "✓" : "!";
    elements.levelLabel.textContent = gameWon
      ? "CAMPAIGN COMPLETE"
      : completed
        ? `LEVEL ${levelNumber} · ${state.level.name.toUpperCase()}`
        : "GAME OVER · TIME EXPIRED";
    elements.title.textContent = gameWon
      ? "The frontier is secured!"
      : completed
        ? `${state.level.name} complete!`
        : "The frontier was lost";
    elements.description.textContent = gameWon
      ? "You completed every objective and secured the final frontier. The campaign is won."
      : completed
        ? "You completed every building and adjacency objective. Your settlement is ready to grow."
        : "The patrol window closed before every objective was complete. Review your layout and try again.";
    elements.objectives.textContent = `${completedCount} / ${objectiveCount}`;
    elements.score.textContent = String(state.adjacencyScore);
    elements.continueButton.hidden = !completed;
    elements.continueLabel.textContent = gameWon ? "Play again" : "Continue building";
    elements.retryButton.hidden = completed;
    elements.dialog.showModal();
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

  loadLevel(levelId) {
    this.stop();
    this.state.loadLevel(levelId);
    this.input.setActiveBuilding(null);
    this.tutorial.start(levelId);
    this.onStateChanged(this.state);
    return this.state.level;
  }

  setActiveBuilding(type) {
    this.input.setActiveBuilding(type);
    this.tutorial.handleBuildingSelected(type);
  }
}

function requireElement(selector, Constructor) {
  const element = document.querySelector(selector);
  if (!(element instanceof Constructor)) {
    throw new Error(`Required page element is missing: ${selector}`);
  }
  return element;
}

function updateGameHud(state) {
  const resources = state.resources;
  document.querySelectorAll("[data-resource]").forEach((element) => {
    const resource = element.getAttribute("data-resource");
    if (resource && Object.prototype.hasOwnProperty.call(resources, resource)) {
      element.textContent = String(resources[resource]);
    }
  });
  const { housingCapacity, defense } = state.getSettlementStats();
  const scoreTarget = state.level.targetScore;
  const scoreMeter = requireElement("#score-meter", HTMLElement);
  const scoreMeterFill = requireElement("#score-meter-fill", HTMLElement);
  const scoreSummary = requireElement("#score-summary", HTMLElement);
  const gameStatusDisplay = requireElement("#game-status-display", HTMLElement);
  const gameStatusLabel = requireElement("#game-status-label", HTMLElement);
  const pauseButton = requireElement("#game-pause-button", HTMLButtonElement);
  const resumeButton = requireElement("#game-resume-button", HTMLButtonElement);
  const restartButton = requireElement("#game-restart-button", HTMLButtonElement);
  const scoreProgress = Math.min(state.score, scoreTarget);
  const canPause = state.status === GAME_STATUS.PLAYING
    || state.status === GAME_STATUS.PAUSED;
  gameStatusDisplay.dataset.state = state.status;
  gameStatusLabel.textContent = GAME_STATUS_LABELS[state.status];
  pauseButton.hidden = state.status !== GAME_STATUS.PLAYING;
  resumeButton.hidden = state.status !== GAME_STATUS.PAUSED;
  pauseButton.disabled = state.status !== GAME_STATUS.PLAYING;
  resumeButton.disabled = state.status !== GAME_STATUS.PAUSED;
  restartButton.disabled = !canPause;
  requireElement("#level-badge", HTMLElement).textContent =
    `LEVEL ${String(state.level.levelNumber).padStart(2, "0")}`;
  requireElement("#housing-capacity", HTMLElement).textContent = String(housingCapacity);
  requireElement("#defense-rating", HTMLElement).textContent = String(defense);
  requireElement("#game-score", HTMLElement).textContent = String(state.score);
  requireElement("#bonus-points", HTMLElement).textContent = String(state.bonusPoints);
  requireElement("#score-target", HTMLElement).textContent = String(scoreTarget);
  scoreMeter.setAttribute("aria-valuemax", String(scoreTarget));
  scoreMeter.setAttribute("aria-valuenow", String(scoreProgress));
  scoreMeter.setAttribute("aria-valuetext", `${state.score} of ${scoreTarget} points`);
  scoreMeterFill.style.width = `${(scoreProgress / scoreTarget) * 100}%`;
  scoreSummary.classList.toggle("target-reached", state.score >= scoreTarget);
  requireElement("#adjacency-score", HTMLElement).textContent = String(state.adjacencyScore);
  requireElement("#buildable-area", HTMLElement).textContent =
    String(state.getAvailableCellCount());
  updateLevelObjectives(state);
}

function updateLevelObjectives(state) {
  const objectivesCard = requireElement("#level-objectives-card", HTMLElement);
  const nextStepCard = requireElement("#general-next-step-card", HTMLElement);
  const tutorialPanel = requireElement("#training-tutorial", HTMLElement);
  const objectiveList = requireElement("#level-objectives", HTMLOListElement);
  const objectiveEyebrow = requireElement("#objectives-eyebrow", HTMLElement);
  const objectiveTitle = requireElement("#objectives-title", HTMLElement);
  const objectiveProgress = requireElement("#objective-progress", HTMLElement);
  const levelTimer = requireElement("#level-timer", HTMLElement);
  const timerValue = requireElement("#timer-value", HTMLElement);
  const timerWarning = requireElement("#timer-warning", HTMLElement);
  const levelHint = requireElement("#objective-level-hint", HTMLElement);
  const blockerStatus = requireElement("#blocker-status", HTMLElement);
  const completionMessage = requireElement("#objectives-complete", HTMLElement);
  const objectives = state.getLevelObjectives();
  const completeCount = objectives.filter((objective) => objective.complete).length;
  const isTraining = state.levelId === "training-base";

  objectivesCard.hidden = objectives.length === 0;
  nextStepCard.hidden = !objectivesCard.hidden;
  if (objectivesCard.hidden) {
    return;
  }

  tutorialPanel.hidden = !isTraining;
  levelHint.hidden = isTraining;
  objectiveEyebrow.textContent = isTraining ? "RELAXED TRAINING" : "ADVANCED STRATEGY";
  objectiveTitle.textContent = isTraining ? "Training Base" : "Secure the frontier";
  levelHint.textContent = "Ridge, marsh, and amber patrol routes are no-build areas. The required House, Quarry, and Barracks cost 90 Timber and 70 Stone total; save resources for them.";
  blockerStatus.hidden = state.movingBlockers.length === 0;
  if (!blockerStatus.hidden) {
    const formatCell = (cell) =>
      `C${String(cell.column + 1).padStart(2, "0")} R${String(cell.row + 1).padStart(2, "0")}`;
    const blockerPositions = state.movingBlockers
      .map((blocker) => {
        const current = blocker.path[blocker.pathIndex];
        const next = state.getNextBlockerCell(blocker);
        return `${blocker.name}: ${formatCell(current)} → ${formatCell(next)}`;
      })
      .join(" · ");
    const interval = state.movingBlockers[0].movementInterval;
    blockerStatus.textContent =
      `Amber lanes are reserved. Red arrows show the blocked cell and next step. ${blockerPositions}. Patrols move every ${interval} seconds.`;
  }
  objectiveProgress.textContent = `${completeCount} / ${objectives.length}`;
  objectiveProgress.setAttribute(
    "aria-label",
    `${completeCount} of ${objectives.length} objectives complete`,
  );
  levelTimer.hidden = state.timeRemaining === null;
  if (state.timeRemaining !== null) {
    const secondsRemaining = Math.ceil(state.timeRemaining);
    const minutes = Math.floor(secondsRemaining / 60);
    const seconds = secondsRemaining % 60;
    timerValue.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    const isCritical = secondsRemaining <= 30;
    const isWarning = secondsRemaining <= 60;
    levelTimer.classList.toggle("timer-warning-active", isWarning && !isCritical);
    levelTimer.classList.toggle("timer-critical-active", isCritical);
    timerWarning.hidden = !isWarning;
    timerWarning.textContent = isCritical
      ? "Critical: 30 seconds or less remaining."
      : isWarning
        ? "Warning: one minute or less remains."
        : "";
  } else {
    levelTimer.classList.remove("timer-warning-active", "timer-critical-active");
    timerWarning.hidden = true;
    timerWarning.textContent = "";
  }
  completionMessage.hidden = !state.levelCompleted;
  completionMessage.textContent = isTraining
    ? "All training objectives complete. Your base is ready to grow."
    : "All advanced objectives complete. The frontier is secured.";
  const objectivesChanged = objectiveList.children.length !== objectives.length
    || objectives.some((objective, index) => {
      const item = objectiveList.children[index];
      return !item
        || item.dataset.objective !== objective.id
        || item.classList.contains("complete") !== objective.complete;
    });
  if (objectivesChanged) {
    objectiveList.replaceChildren();
    objectives.forEach((objective) => {
      const item = document.createElement("li");
      item.className = objective.complete ? "objective-item complete" : "objective-item";
      item.dataset.objective = objective.id;

      const marker = document.createElement("span");
      marker.className = "objective-marker";
      marker.setAttribute("aria-hidden", "true");
      marker.textContent = objective.complete ? "✓" : "";

      const label = document.createElement("span");
      label.textContent = objective.label;
      item.append(marker, label);
      objectiveList.append(item);
    });
  }
}

function renderBuildingOptions(category, container) {
  container.replaceChildren();

  Object.entries(BUILDING_TYPES)
    .filter(([, definition]) => definition.category === category)
    .forEach(([type, definition]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "build-option";
      button.dataset.building = type;
      button.dataset.category = category;
      button.setAttribute("aria-pressed", "false");
      button.title = definition.description;

      const icon = document.createElement("span");
      icon.className = "build-icon";
      icon.dataset.category = category;
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = definition.icon;

      const copy = document.createElement("span");
      copy.className = "build-copy";

      const name = document.createElement("strong");
      name.textContent = definition.label;

      const cost = document.createElement("small");
      cost.textContent = Object.entries(definition.cost)
        .map(([resource, amount]) => `${amount} ${RESOURCE_LABELS[resource]}`)
        .join(" · ");

      copy.append(name, cost);
      button.append(icon, copy);
      container.append(button);
    });

  const clearButton = document.createElement("button");
  clearButton.type = "button";
  clearButton.className = "build-option clear-build-option";
  clearButton.dataset.building = "clear";
  clearButton.setAttribute("aria-pressed", "false");
  clearButton.title = "Inspect tiles without placing a structure.";

  const clearIcon = document.createElement("span");
  clearIcon.className = "build-icon clear-build-icon";
  clearIcon.setAttribute("aria-hidden", "true");
  clearIcon.textContent = "×";

  const clearCopy = document.createElement("span");
  clearCopy.className = "build-copy";
  const clearName = document.createElement("strong");
  clearName.textContent = "Select";
  const clearDescription = document.createElement("small");
  clearDescription.textContent = "Inspect tiles";
  clearCopy.append(clearName, clearDescription);
  clearButton.append(clearIcon, clearCopy);
  container.append(clearButton);
}

function initializeMenu(game) {
  const menuScreen = requireElement("#main-menu", HTMLElement);
  const gameScreen = requireElement("#game-screen", HTMLElement);
  const worldTitle = requireElement("#world-title", HTMLElement);
  const worldDescription = requireElement("#world-description", HTMLElement);
  const worldDifficulty = requireElement("#world-difficulty", HTMLElement);
  const levelsDialog = requireElement("#levels-dialog", HTMLDialogElement);
  const instructionsDialog = requireElement("#instructions-dialog", HTMLDialogElement);
  const settingsDialog = requireElement("#settings-dialog", HTMLDialogElement);
  const gridSetting = requireElement("#grid-setting", HTMLInputElement);
  const motionSetting = requireElement("#motion-setting", HTMLInputElement);
  const buildOptions = requireElement("#build-options", HTMLElement);
  let selectedLevel = "training-base";
  let selectedCategory = "residential";

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    motionSetting.checked = false;
  }

  renderBuildingOptions(selectedCategory, buildOptions);

  document.querySelectorAll(".category-tab").forEach((button) => {
    button.addEventListener("click", () => {
      const category = button.getAttribute("data-category");
      if (!category || !Object.prototype.hasOwnProperty.call(BUILDING_CATEGORIES, category)) {
        return;
      }

      selectedCategory = category;
      document.querySelectorAll(".category-tab").forEach((tab) => {
        const selected = tab === button;
        tab.setAttribute("aria-pressed", String(selected));
      });
      renderBuildingOptions(selectedCategory, buildOptions);
      game.setActiveBuilding(null);
    });
  });

  buildOptions.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const button = target.closest(".build-option");
    if (!(button instanceof HTMLButtonElement)) {
      return;
    }

    const building = button.getAttribute("data-building");
    const alreadySelected = button.getAttribute("aria-pressed") === "true";
    const nextBuilding = building === "clear" || alreadySelected ? null : building;
    buildOptions.querySelectorAll(".build-option").forEach((option) => {
      option.setAttribute("aria-pressed", String(option === button && nextBuilding !== null));
    });
    game.setActiveBuilding(nextBuilding);
  });

  function showGame() {
    selectedCategory = "residential";
    document.querySelectorAll(".category-tab").forEach((tab) => {
      const selected = tab.getAttribute("data-category") === selectedCategory;
      tab.setAttribute("aria-pressed", String(selected));
    });
    renderBuildingOptions(selectedCategory, buildOptions);

    const level = game.loadLevel(selectedLevel);
    worldTitle.textContent = level.name;
    worldDescription.textContent = level.description;
    worldDifficulty.textContent = `DIFFICULTY · ${level.difficulty.toUpperCase()}`;
    buildOptions.querySelectorAll(".build-option").forEach((option) => {
      option.setAttribute("aria-pressed", "false");
    });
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
      case "retry":
        game.restart();
        break;
      case "pause":
        game.pause();
        break;
      case "resume":
        game.resume();
        break;
      case "restart":
        game.restart();
        break;
      case "close-dialog":
        target.closest("dialog")?.close();
        break;
      case "home":
        event.preventDefault();
        game.pause();
        game.stop();
        if (game.completionElements.dialog.open) {
          game.completionElements.dialog.close();
        }
        gameScreen.hidden = true;
        menuScreen.hidden = false;
        break;
      default:
        break;
    }
  });

  document.querySelectorAll(".level-option[data-level]").forEach((option) => {
    option.addEventListener("click", () => {
      const levelId = option.getAttribute("data-level");
      if (!levelId || !Object.prototype.hasOwnProperty.call(LEVELS, levelId)) {
        return;
      }

      selectedLevel = levelId;
      document.querySelectorAll(".level-option").forEach((level) => {
        const selected = level === option;
        level.classList.toggle("selected", selected);
        level.setAttribute("aria-pressed", String(selected));
        const state = level.querySelector(".level-state");
        if (state) {
          state.textContent = selected ? "SELECTED" : "AVAILABLE";
        }
      });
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
const placementPreview = {
  container: requireElement("#placement-preview", HTMLElement),
  state: requireElement("#placement-preview-state", HTMLElement),
  detail: requireElement("#placement-preview-detail", HTMLElement),
};
const buildingInfo = {
  name: requireElement("#building-name", HTMLElement),
  description: requireElement("#building-description", HTMLElement),
  footprint: requireElement("#building-footprint", HTMLElement),
  cost: requireElement("#building-cost", HTMLElement),
  effect: requireElement("#building-effect", HTMLElement),
  adjacency: requireElement("#building-adjacency", HTMLElement),
};
const tutorialElements = {
  step: requireElement("#tutorial-step", HTMLElement),
  title: requireElement("#tutorial-title", HTMLElement),
  message: requireElement("#tutorial-message", HTMLElement),
  continueButton: requireElement("#tutorial-continue", HTMLButtonElement),
  skipButton: requireElement("#tutorial-skip", HTMLButtonElement),
};
const completionElements = {
  dialog: requireElement("#level-complete-dialog", HTMLDialogElement),
  emblem: requireElement(".completion-emblem", HTMLElement),
  levelLabel: requireElement("#completion-level-label", HTMLElement),
  title: requireElement("#completion-title", HTMLElement),
  description: requireElement("#completion-description", HTMLElement),
  objectives: requireElement("#completion-objectives", HTMLElement),
  score: requireElement("#completion-score", HTMLElement),
  continueButton: requireElement("#continue-after-completion", HTMLButtonElement),
  continueLabel: requireElement("#completion-action-label", HTMLElement),
  retryButton: requireElement("#retry-after-timeout", HTMLButtonElement),
};
const game = new Game(
  canvas,
  boardStatus,
  cellReadout,
  buildingInfo,
  placementPreview,
  tutorialElements,
  completionElements,
  updateGameHud,
);
updateGameHud(game.state);
initializeMenu(game);
