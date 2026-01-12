import { Player, PlayerUpdate } from "@pokemmo/shared";
import { Container, Graphics } from "pixi.js";
import { SPRITE_CONFIG } from "../config/sprite-config";
import { AssetLoader } from "../systems/asset-loader";
import { AnimatedCharacter } from "./animated-character";

const TILE_SIZE = 32;

export class SpritePlayerRenderer {
  public container: Container;
  private animatedCharacter: AnimatedCharacter | null = null;
  private placeholder: Graphics | null = null;
  private isLocal: boolean;
  private assetLoader: AssetLoader;

  constructor(
    player: Player | PlayerUpdate,
    isLocal: boolean,
    assetLoader: AssetLoader
  ) {
    this.isLocal = isLocal;
    this.assetLoader = assetLoader;
    this.container = new Container();

    this.createPlaceholder();
    this.initializeSprite();
    this.update(player);
  }

  private async initializeSprite(): Promise<void> {
    try {
      const config = SPRITE_CONFIG.PLAYER_SPRITE;

      try {
        const spriteTextures = await this.assetLoader.loadCharacterSpriteSheet(
          config.imagePath,
          {
            spriteIndex: config.spriteIndex,
            frameWidth: config.frameWidth,
            frameHeight: config.frameHeight,
            columns: config.columns,
            rows: config.rows,
            scale: config.scale,
          }
        );

        this.animatedCharacter = new AnimatedCharacter({
          ...spriteTextures,
          frameRate: 6,
        });

        this.animatedCharacter.scale.set(config.scale);

        if (this.placeholder) {
          this.container.removeChild(this.placeholder);
          this.placeholder.destroy();
          this.placeholder = null;
        }

        this.container.addChild(this.animatedCharacter);
      } catch {
        console.warn(
          "Spritesheet not found, using placeholder:",
          config.imagePath
        );
      }
    } catch {
      console.error("Error initializing sprite");
    }
  }

  private createPlaceholder(): void {
    this.placeholder = new Graphics();
    const color = this.isLocal ? 0xff0000 : 0x0000ff;
    this.placeholder.beginFill(color);
    this.placeholder.lineStyle(2, 0x000000);
    this.placeholder.drawCircle(0, 0, 12);
    this.placeholder.endFill();
    this.container.addChild(this.placeholder);
  }

  update(player: Player | PlayerUpdate): void {
    if (this.animatedCharacter) {
      this.animatedCharacter.setDirection(player.direction);
      this.animatedCharacter.setMoving(player.isMoving);
    }

    const screenPos = {
      x: player.position.x * TILE_SIZE + TILE_SIZE / 2,
      y: player.position.y * TILE_SIZE + TILE_SIZE / 2,
    };

    this.container.x = screenPos.x;
    this.container.y = screenPos.y;

    if (this.animatedCharacter) {
      const config = SPRITE_CONFIG.PLAYER_SPRITE;
      const spriteHeight = config.frameHeight * (config.scale || 1);
      this.animatedCharacter.y = -spriteHeight / 2;
    }
  }

  updateAnimation(deltaTime: number): void {
    if (this.animatedCharacter) {
      this.animatedCharacter.update(deltaTime);
    }
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }
}
