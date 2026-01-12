import { CharacterSpriteSheetConfig } from "../systems/asset-loader";

export interface SpriteConfig extends CharacterSpriteSheetConfig {
  imagePath: string;
}

export interface SpriteConfigs {
  PLAYER_SPRITE: SpriteConfig;
}

export const SPRITE_CONFIG: SpriteConfigs = {
  PLAYER_SPRITE: {
    imagePath: "/assets/sprites/characters/player/player.png",
    spriteIndex: 0,
    frameWidth: 72,
    frameHeight: 96,
    columns: 3,
    rows: 4,
    scale: 1,
  },
} as const;
