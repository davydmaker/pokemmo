import { BaseTexture, Rectangle, SCALE_MODES, Texture } from "pixi.js";

export interface CharacterSpriteSheetConfig {
  spriteIndex: 0 | 1 | 2;
  frameWidth: number;
  frameHeight: number;
  columns: number;
  rows: number;
  scale?: number;
}

export class AssetLoader {
  async loadCharacterSpriteSheet(
    imagePath: string,
    config: CharacterSpriteSheetConfig
  ): Promise<{
    down: Texture[];
    left: Texture[];
    right: Texture[];
    up: Texture[];
  }> {
    const { spriteIndex, frameWidth, frameHeight, columns, rows } = config;

    const baseTexture = BaseTexture.from(imagePath);
    baseTexture.scaleMode = SCALE_MODES.NEAREST;

    // Wait for image to load if not already loaded
    if (!baseTexture.valid) {
      await new Promise<void>((resolve, reject) => {
        if (baseTexture.valid) {
          resolve();
          return;
        }
        baseTexture.on("loaded", () => resolve());
        baseTexture.on("error", reject);
      });
    }

    const spriteTypeWidth = columns * frameWidth;
    const offsetX = spriteIndex * spriteTypeWidth;

    const textures: Texture[] = [];

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const x = offsetX + col * frameWidth;
        const y = row * frameHeight;
        const texture = new Texture(
          baseTexture,
          new Rectangle(x, y, frameWidth, frameHeight)
        );
        textures.push(texture);
      }
    }

    const down: Texture[] = [textures[0], textures[1], textures[2]];
    const left: Texture[] = [textures[3], textures[4], textures[5]];
    const right: Texture[] = [textures[6], textures[7], textures[8]];
    const up: Texture[] = [textures[9], textures[10], textures[11]];

    return { down, left, right, up };
  }
}
