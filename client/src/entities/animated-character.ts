import { CharacterDirection } from "@pokemmo/shared";
import { Container, Sprite, Texture } from "pixi.js";

/**
 * Character sprite frames configuration.
 */
interface CharacterSpriteConfig {
  down: Texture[];
  left: Texture[];
  right: Texture[];
  up: Texture[];
  frameRate?: number;
}

export class AnimatedCharacter extends Container {
  private sprite: Sprite;
  private config: CharacterSpriteConfig;
  private currentDirection: CharacterDirection = "down";
  private isMoving: boolean = false;
  private currentFrame: number = 0;
  private animationTime: number = 0;
  private frameRate: number;
  private animationDirection: "forward" | "backward" = "forward";

  constructor(config: CharacterSpriteConfig) {
    super();
    this.config = config;
    this.frameRate = config.frameRate || 6;

    if (config.down.length >= 3) {
      this.sprite = new Sprite(config.down[1]);
    } else {
      console.warn(
        "Spritesheet does not have enough frames:",
        config.down.length
      );
      this.sprite = new Sprite(config.down[0]);
    }
    this.addChild(this.sprite);
  }

  setDirection(direction: CharacterDirection): void {
    if (this.currentDirection !== direction) {
      this.currentDirection = direction;
      this.currentFrame = this.isMoving ? 0 : 1;
      this.animationTime = 0;
      this.updateSprite();
    }
  }

  setMoving(moving: boolean): void {
    if (this.isMoving !== moving) {
      this.isMoving = moving;
      if (moving) {
        this.currentFrame = 0;
        this.animationDirection = "forward";
      } else {
        this.currentFrame = 1;
      }
      this.animationTime = 0;
      this.updateSprite();
    }
  }

  update(deltaTime: number): void {
    if (this.isMoving) {
      this.updateMovingAnimation(deltaTime);
    } else {
      this.updateIdleAnimation();
    }
  }

  private updateMovingAnimation(deltaTime: number): void {
    this.animationTime += deltaTime;
    const frameDuration = 1000 / this.frameRate;

    while (this.animationTime >= frameDuration) {
      this.animationTime -= frameDuration;
      this.advanceFrame();
    }
  }

  private advanceFrame(): void {
    const oldFrame = this.currentFrame;

    // Frame 0 (step1) > Frame 1 (idle)
    if (this.currentFrame === 0) {
      this.currentFrame = 1;
      this.animationDirection = "forward";
    }
    // Frame 1 (idle) > Frame 2 (step2) or Frame 0 (step1)
    else if (this.currentFrame === 1) {
      if (this.animationDirection === "forward") {
        this.currentFrame = 2;
      } else {
        this.currentFrame = 0;
      }
    }
    // Frame 2 (step2) > Frame 1 (idle)
    else if (this.currentFrame === 2) {
      this.currentFrame = 1;
      this.animationDirection = "backward";
    } else {
      this.currentFrame = 0;
      this.animationDirection = "forward";
    }
    if (oldFrame !== this.currentFrame) {
      this.updateSprite();
    }
  }

  private updateIdleAnimation(): void {
    if (this.currentFrame !== 1) {
      this.currentFrame = 1;
      this.updateSprite();
    }
    this.animationTime = 0;
  }

  private getCurrentFrames(): Texture[] {
    switch (this.currentDirection) {
      case "down":
        return this.config.down;
      case "left":
        return this.config.left;
      case "right":
        return this.config.right;
      case "up":
        return this.config.up;
      default:
        return this.config.down;
    }
  }

  private updateSprite(): void {
    const frames = this.getCurrentFrames();
    if (frames.length > 0) {
      const texture = frames[this.currentFrame];
      if (texture) {
        this.sprite.texture = texture;
      }
    }
  }
}
