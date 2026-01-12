/**
 * Handles input from the keyboard and updates the direction of the player.
 */
type Direction = "up" | "down" | "left" | "right";

export class InputManager {
  private keys: Set<string> = new Set();
  private currentDirection: Direction | null = null;
  private onMoveCallback: ((direction: Direction) => void) | null = null;
  private onStopCallback: (() => void) | null = null;

  constructor() {
    window.addEventListener("keydown", (e) => this.handleKeyDown(e));
    window.addEventListener("keyup", (e) => this.handleKeyUp(e));
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (this.keys.has(event.key)) return;

    this.keys.add(event.key);
    this.updateDirection();
  }

  private handleKeyUp(event: KeyboardEvent): void {
    this.keys.delete(event.key);
    const hadDirection = this.currentDirection !== null;
    this.updateDirection();

    // If there was a direction before and now there is none, it means that stopped moving
    if (hadDirection && this.currentDirection === null) {
      this.onStopCallback?.();
    }
  }

  private updateDirection(): void {
    let newDirection: Direction | null = null;

    // Priority: up > down > left > right
    if (this.keys.has("ArrowUp") || this.keys.has("w") || this.keys.has("W")) {
      newDirection = "up";
    } else if (
      this.keys.has("ArrowDown") ||
      this.keys.has("s") ||
      this.keys.has("S")
    ) {
      newDirection = "down";
    } else if (
      this.keys.has("ArrowLeft") ||
      this.keys.has("a") ||
      this.keys.has("A")
    ) {
      newDirection = "left";
    } else if (
      this.keys.has("ArrowRight") ||
      this.keys.has("d") ||
      this.keys.has("D")
    ) {
      newDirection = "right";
    }

    if (newDirection !== this.currentDirection) {
      this.currentDirection = newDirection;
      if (newDirection !== null) {
        this.onMoveCallback?.(newDirection);
      }
    }
  }

  onMove(callback: (direction: Direction) => void): void {
    this.onMoveCallback = callback;
  }

  onStop(callback: () => void): void {
    this.onStopCallback = callback;
  }
}
