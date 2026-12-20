"use strict";

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    if (!this.context) {
      throw new Error("Unable to initialize the game canvas.");
    }

    this.width = 0;
    this.height = 0;
    this.elapsedTime = 0;
    this.lastFrameTime = 0;
    this.columns = 18;
    this.rows = 12;

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas);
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
    this.elapsedTime += deltaTime;
  }

  render() {
    const { context, width, height } = this;
    context.clearRect(0, 0, width, height);
    this.drawTerrain();
    this.drawGrid();
    this.drawCommandPost();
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
    context.strokeStyle = "rgb(13 28 16 / 24%)";
    context.lineWidth = 1;
    context.stroke();
  }

  drawCommandPost() {
    const { context } = this;
    const { tileSize, left, top } = this.getMapBounds();
    const buildingWidth = tileSize * 2;
    const buildingHeight = tileSize * 2;
    const x = left + tileSize * 8;
    const y = top + tileSize * 5;
    const pulse = (Math.sin(this.elapsedTime * 2) + 1) / 2;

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
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("The game canvas element is missing.");
}

new Game(canvas).start();
