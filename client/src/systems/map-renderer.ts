import { Container, Graphics } from "pixi.js";

const TILE_SIZE = 32;
const MAP_WIDTH = 25;
const MAP_HEIGHT = 19;

export class MapRenderer {
  public container: Container;
  private tileSize: number;
  private mapWidth: number;
  private mapHeight: number;

  constructor() {
    this.container = new Container();
    this.tileSize = TILE_SIZE;
    this.mapWidth = MAP_WIDTH;
    this.mapHeight = MAP_HEIGHT;
    this.renderMap();
  }

  private renderMap(): void {
    const grassColor = 0x90ee90;
    const pathColor = 0xd3d3d3;
    const waterColor = 0x4682b4;

    for (let y = 0; y < this.mapHeight; y++) {
      for (let x = 0; x < this.mapWidth; x++) {
        const tile = this.getTileType(x, y);
        const color =
          tile === "water"
            ? waterColor
            : tile === "path"
            ? pathColor
            : grassColor;

        const tileGraphic = new Graphics();
        tileGraphic.beginFill(color);
        tileGraphic.lineStyle(1, 0x000000);
        tileGraphic.drawRect(0, 0, this.tileSize, this.tileSize);
        tileGraphic.endFill();
        tileGraphic.x = x * this.tileSize;
        tileGraphic.y = y * this.tileSize;

        this.container.addChild(tileGraphic);
      }
    }
  }

  private getTileType(x: number, y: number): "grass" | "path" | "water" {
    if (
      x === 0 ||
      x === this.mapWidth - 1 ||
      y === 0 ||
      y === this.mapHeight - 1
    ) {
      return "water";
    }

    if (y === Math.floor(this.mapHeight / 2)) {
      return "path";
    }

    if (x === Math.floor(this.mapWidth / 2)) {
      return "path";
    }

    return "grass";
  }
}
