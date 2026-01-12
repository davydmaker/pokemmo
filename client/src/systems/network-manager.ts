import {
  CharacterDirection,
  ChatMessage,
  ClientEvents,
  PlayerUpdate,
  ServerEvents,
  WorldState,
} from "@pokemmo/shared";
import { getServerUrl } from "../config/env";
import mitt, { Emitter } from "mitt";
import { io, Socket } from "socket.io-client";

/**
 * Events emitted by the NetworkManager.
 */
type NetworkManagerEvents = {
  "world-state-update": WorldState;
  "player-update": PlayerUpdate;
  "chat-message": ChatMessage;
  "auth-success": void;
  "auth-error": string;
};

/**
 * Event handler function type.
 */
type EventHandler<T> = (payload: T) => void | Promise<void>;

export class NetworkManager {
  private static instance: NetworkManager | null = null;
  private socket: Socket | null = null;
  private isConnected = false;
  private isAuthenticated = false;
  private playerId: string | null = null;
  private worldState: WorldState = {
    players: [],
    mapId: "pallet-town",
    instanceId: "pallet-town-1",
  };
  private emitter: Emitter<NetworkManagerEvents> = mitt<NetworkManagerEvents>();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private handlerRefs = new Map<EventHandler<any>, EventHandler<any>>();
  private isDisconnecting = false;

  static getInstance(): NetworkManager {
    if (!NetworkManager.instance) {
      NetworkManager.instance = new NetworkManager();
    }
    return NetworkManager.instance;
  }

  private constructor() {}

  connect(): void {
    const serverUrl = getServerUrl();
    this.socket = io(serverUrl, { transports: ["websocket"] });

    this.socket.on("connect", () => {
      this.isConnected = true;
      this.playerId = this.socket?.id || null;
    });

    this.socket.on("disconnect", () => {
      if (!this.isDisconnecting) {
        this.resetConnectionState();
      }
    });

    this.socket.on(ServerEvents.AUTH_SUCCESS, () => {
      this.isAuthenticated = true;
      this.emitter.emit("auth-success");
    });

    this.socket.on(ServerEvents.AUTH_ERROR, (data: { message: string }) => {
      console.error("Authentication error:", data.message);
      this.isAuthenticated = false;
      this.emitter.emit("auth-error", data.message);
    });

    this.socket.on(ServerEvents.WORLD_STATE, (state: WorldState) => {
      this.worldState = state;
      this.emitter.emit("world-state-update", state);
    });

    this.socket.on(ServerEvents.PLAYER_UPDATE, (update: PlayerUpdate) => {
      this.emitter.emit("player-update", update);
    });

    this.socket.on(ServerEvents.CHAT_MESSAGE, (message: ChatMessage) => {
      this.emitter.emit("chat-message", message);
    });
  }

  authenticate(token: string): void {
    if (this.canEmit()) {
      this.socket?.emit(ClientEvents.AUTHENTICATE, { token });
    }
  }

  sendPlayerMove(direction: CharacterDirection): void {
    if (this.canEmit() && this.isAuthenticated) {
      this.socket?.emit(ClientEvents.PLAYER_MOVE, { direction });
    }
  }

  sendPlayerStop(): void {
    if (this.canEmit() && this.isAuthenticated) {
      this.socket?.emit(ClientEvents.PLAYER_STOP);
    }
  }

  sendChatMessage(message: string): void {
    if (this.canEmit() && this.isAuthenticated) {
      this.socket?.emit(ClientEvents.CHAT_MESSAGE, { message });
    }
  }

  private canEmit(): boolean {
    return !!(this.socket && this.isConnected);
  }

  onWorldStateUpdate(callback: EventHandler<WorldState>): void {
    this.on("world-state-update", callback);
  }

  onPlayerUpdate(callback: EventHandler<PlayerUpdate>): void {
    this.on("player-update", callback);
  }

  onChatMessage(callback: EventHandler<ChatMessage>): void {
    this.on("chat-message", callback);
  }

  onAuthSuccess(callback: EventHandler<void>): void {
    this.on("auth-success", callback);
  }

  onAuthError(callback: EventHandler<string>): void {
    this.on("auth-error", callback);
  }

  private on<K extends keyof NetworkManagerEvents>(
    event: K,
    handler: EventHandler<NetworkManagerEvents[K]>
  ): void {
    const wrappedHandler = (payload: NetworkManagerEvents[K]) => {
      this.safeEmit(handler, payload);
    };

    this.handlerRefs.set(handler, wrappedHandler);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.emitter.on(event, wrappedHandler as any);
  }

  private safeEmit<K extends keyof NetworkManagerEvents>(
    handler: EventHandler<NetworkManagerEvents[K]>,
    payload: NetworkManagerEvents[K]
  ): void {
    try {
      const result = handler(payload);

      if (
        result !== undefined &&
        result !== null &&
        typeof result === "object" &&
        "then" in result &&
        typeof result.then === "function"
      ) {
        Promise.resolve(result).catch((error) => {
          console.error("Error in asynchronous handler:", error);
        });
      }
    } catch (error) {
      console.error("Error in synchronous handler:", error);
    }
  }

  getWorldState(): WorldState {
    return this.worldState;
  }

  getPlayerId(): string | null {
    return this.playerId;
  }

  getIsAuthenticated(): boolean {
    return this.isAuthenticated;
  }

  disconnect(): void {
    if (this.socket) {
      this.isDisconnecting = true;
      this.socket.disconnect();
      this.socket = null;
      this.resetConnectionState();
      this.isDisconnecting = false;
    }
  }

  private resetConnectionState(): void {
    this.isConnected = false;
    this.isAuthenticated = false;
    this.playerId = null;
  }
}
