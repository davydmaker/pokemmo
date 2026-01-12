import { ChatMessage, Player, PlayerUpdate, WorldState } from "@pokemmo/shared";
import { Container } from "pixi.js";
import { SpritePlayerRenderer } from "../entities/sprite-player-renderer";
import "../scenes/game-scene.css";
import { AssetLoader } from "../systems/asset-loader";
import { InputManager } from "../systems/input-manager";
import { MapRenderer } from "../systems/map-renderer";
import { NetworkManager } from "../systems/network-manager";

export class GameScene {
  public container: Container;
  private networkManager: NetworkManager;
  private mapRenderer: MapRenderer;
  private inputManager: InputManager;
  private assetLoader: AssetLoader;
  private localPlayer: SpritePlayerRenderer | null = null;
  private remotePlayers: Map<string, SpritePlayerRenderer> = new Map();
  private playerId: string | null = null;
  private chatMessages: ChatMessage[] = [];
  private chatInput: HTMLInputElement | null = null;
  private chatContainer: HTMLDivElement | null = null;
  private logoutButton: HTMLButtonElement | null = null;
  private onLogoutCallback: (() => void) | null = null;

  constructor(networkManager: NetworkManager) {
    this.networkManager = networkManager;
    this.container = new Container();
    this.container.visible = true;
    this.container.x = 0;
    this.container.y = 0;

    this.assetLoader = new AssetLoader();
    this.mapRenderer = new MapRenderer();
    this.mapRenderer.container.visible = true;
    this.container.addChild(this.mapRenderer.container);

    this.inputManager = new InputManager();
    this.setupInputHandlers();
    this.setupChatUI();
    this.setupLogoutButton();

    this.setupNetworkHandlers();
    this.initializePlayerId();
  }

  private initializePlayerId(): void {
    if (this.networkManager.getIsAuthenticated()) {
      this.playerId = this.networkManager.getPlayerId();
    }

    this.networkManager.onAuthSuccess(() => {
      this.playerId = this.networkManager.getPlayerId();
    });
  }

  private setupInputHandlers(): void {
    this.inputManager.onMove((direction) => {
      this.networkManager.sendPlayerMove(direction);
    });

    this.inputManager.onStop(() => {
      this.networkManager.sendPlayerStop();
    });
  }

  private setupNetworkHandlers(): void {
    this.setupWorldStateHandler();
    this.setupPlayerUpdateHandler();
    this.setupChatMessageHandler();
  }

  private setupWorldStateHandler(): void {
    this.networkManager.onWorldStateUpdate((state) => {
      this.ensurePlayerId();
      this.syncPlayers(state);
      this.removeDisconnectedPlayers(state);
    });
  }

  private setupPlayerUpdateHandler(): void {
    this.networkManager.onPlayerUpdate((update: PlayerUpdate) => {
      if (update.id === this.playerId && this.localPlayer) {
        this.localPlayer.update(update);
      } else {
        const remotePlayer = this.remotePlayers.get(update.id);
        if (remotePlayer) {
          remotePlayer.update(update);
        }
      }
    });
  }

  private setupChatMessageHandler(): void {
    this.networkManager.onChatMessage((message: ChatMessage) => {
      this.chatMessages.push(message);
      if (this.chatMessages.length > 10) {
        this.chatMessages.shift();
      }
      this.updateChatDisplay();
    });
  }

  private ensurePlayerId(): void {
    if (!this.playerId) {
      this.playerId = this.networkManager.getPlayerId();
    }
  }

  private syncPlayers(state: WorldState): void {
    state.players.forEach((player) => {
      const isLocalPlayer = player.id === this.playerId;

      if (isLocalPlayer) {
        this.syncLocalPlayer(player);
      } else {
        this.syncRemotePlayer(player);
      }
    });
  }

  private syncLocalPlayer(player: Player | PlayerUpdate): void {
    if (!this.localPlayer) {
      this.localPlayer = new SpritePlayerRenderer(
        player,
        true,
        this.assetLoader
      );
      this.container.addChild(this.localPlayer.container);
    } else {
      this.localPlayer.update(player);
    }
  }

  private syncRemotePlayer(player: Player | PlayerUpdate): void {
    let remotePlayer = this.remotePlayers.get(player.id);
    if (!remotePlayer) {
      remotePlayer = new SpritePlayerRenderer(player, false, this.assetLoader);
      this.remotePlayers.set(player.id, remotePlayer);
      this.container.addChild(remotePlayer.container);
    } else {
      remotePlayer.update(player);
    }
  }

  private removeDisconnectedPlayers(state: WorldState): void {
    const currentPlayerIds = new Set(state.players.map((p) => p.id));
    this.remotePlayers.forEach((renderer, id) => {
      if (!currentPlayerIds.has(id)) {
        this.container.removeChild(renderer.container);
        renderer.destroy();
        this.remotePlayers.delete(id);
      }
    });
  }

  private setupChatUI(): void {
    const container = document.getElementById("app");
    if (!container) return;

    this.createChatContainer(container);
    this.createChatInput(container);
    this.updateChatDisplay();
  }

  private createChatContainer(container: HTMLElement): void {
    this.chatContainer = document.createElement("div");
    this.chatContainer.id = "chat-container";
    container.appendChild(this.chatContainer);
  }

  private createChatInput(container: HTMLElement): void {
    this.chatInput = document.createElement("input");
    this.chatInput.id = "chat-input";
    this.chatInput.type = "text";
    this.chatInput.placeholder = "Type a message...";

    this.chatInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && this.chatInput && this.chatInput.value.trim()) {
        this.networkManager.sendChatMessage(this.chatInput.value.trim());
        this.chatInput.value = "";
      }
    });

    container.appendChild(this.chatInput);
  }

  private setupLogoutButton(): void {
    const container = document.getElementById("app");
    if (!container) return;

    this.logoutButton = document.createElement("button");
    this.logoutButton.id = "logout-button";
    this.logoutButton.textContent = "Logout";
    this.logoutButton.addEventListener("click", () => this.handleLogout());
    container.appendChild(this.logoutButton);
  }

  private handleLogout(): void {
    if (confirm("Are you sure you want to logout?")) {
      if (this.onLogoutCallback) {
        this.onLogoutCallback();
      }
    }
  }

  onLogout(callback: () => void): void {
    this.onLogoutCallback = callback;
  }

  private updateChatDisplay(): void {
    if (!this.chatContainer) return;

    if (this.chatMessages.length === 0) {
      this.chatContainer.innerHTML =
        '<div class="chat-empty-message">No chat yet...</div>';
    } else {
      this.chatContainer.innerHTML = this.chatMessages
        .map((msg) => {
          const time = new Date(msg.timestamp).toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
          });
          return `<div class="chat-message"><span class="chat-message-username">${msg.playerName}</span>: ${msg.message} <span class="chat-message-time">${time}</span></div>`;
        })
        .join("");
    }
    this.chatContainer.scrollTop = this.chatContainer.scrollHeight;
  }

  destroy(): void {
    if (this.chatContainer) {
      this.chatContainer.remove();
      this.chatContainer = null;
    }
    if (this.chatInput) {
      this.chatInput.remove();
      this.chatInput = null;
    }
    if (this.logoutButton) {
      this.logoutButton.remove();
      this.logoutButton = null;
    }

    if (this.localPlayer) {
      this.localPlayer.destroy();
      this.localPlayer = null;
    }

    this.remotePlayers.forEach((player) => {
      player.destroy();
    });
    this.remotePlayers.clear();

    this.container.destroy({ children: true });
  }

  update(deltaTime: number): void {
    if (this.localPlayer) {
      this.localPlayer.updateAnimation(deltaTime);
    }

    this.remotePlayers.forEach((player) => {
      player.updateAnimation(deltaTime);
    });
  }
}
