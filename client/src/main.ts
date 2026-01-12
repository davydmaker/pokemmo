import { Application } from "pixi.js";
import { GameScene } from "./scenes/game-scene";
import { LoginScene } from "./scenes/login-scene";
import { getToken, removeToken } from "./services/auth-service";
import { NetworkManager } from "./systems/network-manager";

const app = new Application({
  width: 800,
  height: 600,
  backgroundColor: 0x87ceeb,
  antialias: true,
  resolution: window.devicePixelRatio || 1,
  autoDensity: true,
});

const gameContainer = document.getElementById("app");
if (gameContainer && app.view) {
  gameContainer.appendChild(app.view as HTMLCanvasElement);
}

const networkManager = NetworkManager.getInstance();
let currentScene: LoginScene | GameScene;

const token = getToken();
if (token) {
  networkManager.connect();
  const gameScene = new GameScene(networkManager);
  currentScene = gameScene;
  app.stage.removeChildren();
  app.stage.addChild(gameScene.container);

  networkManager.onAuthError(() => {
    switchToLoginScene(gameScene);
  });

  setTimeout(() => {
    networkManager.authenticate(token);
    setupLogoutHandler(gameScene);
  }, 1000);
} else {
  switchToLoginScene();
}

function switchToLoginScene(previousScene?: GameScene): void {
  if (previousScene) {
    previousScene.destroy();
  }
  app.stage.removeChildren();
  const loginScene = new LoginScene(networkManager);
  currentScene = loginScene;
  app.stage.addChild(loginScene.container);

  loginScene.onLoginSuccess(() => {
    switchToGameScene(loginScene);
  });
}

function switchToGameScene(previousScene?: LoginScene): void {
  if (previousScene) {
    previousScene.destroy();
  }
  app.stage.removeChildren();
  const gameScene = new GameScene(networkManager);
  currentScene = gameScene;
  app.stage.addChild(gameScene.container);
  setupLogoutHandler(gameScene);
}

function setupLogoutHandler(gameScene: GameScene): void {
  gameScene.onLogout(() => {
    requestAnimationFrame(() => {
      removeToken();
      networkManager.disconnect();
      switchToLoginScene(gameScene);
    });
  });
}

function calculateDeltaTimeMs(delta: number): number {
  const DEFAULT_DELTA_MS = 16.67;
  const MS_PER_FRAME = 16.67;

  if (typeof delta !== "number" || !isFinite(delta) || delta <= 0) {
    return DEFAULT_DELTA_MS;
  }

  const deltaTimeMs = delta * MS_PER_FRAME;
  return isFinite(deltaTimeMs) && deltaTimeMs > 0
    ? deltaTimeMs
    : DEFAULT_DELTA_MS;
}

app.ticker.add((delta) => {
  if (currentScene instanceof GameScene) {
    const deltaTimeMs = calculateDeltaTimeMs(delta);
    currentScene.update(deltaTimeMs);
  }
});
