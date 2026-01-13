import {
  ChatMessage,
  ClientEvents,
  Player,
  Position,
  ServerEvents,
  WorldState,
} from "@pokemmo/shared";
import { Server, Socket } from "socket.io";
import { verifyToken } from "../services/auth-service";
import {
  getCharacterByUserId,
  updateCharacterPosition,
} from "../services/character-service";
import { Logger } from "../services/logger-service";
import {
  decrementPlayerCount,
  getInstance,
  getOrCreateInstance,
  incrementPlayerCount,
} from "../services/map-instance-service";

const TICK_RATE = 20;
const MAP_WIDTH = 25;
const MAP_HEIGHT = 19;
const MOVE_SPEED = 0.1;
const DEFAULT_DIRECTION = "down";
const DEFAULT_MAP_ID = "pallet-town";
const MILLISECONDS_PER_SECOND = 1000;
const POSITION_SAVE_INTERVAL_MS = 50;
const MIN_POSITION = 0;

interface AuthenticatedPlayer extends Player {
  userId: string;
  characterId: string;
  username: string;
  instanceId: string;
  mapId: string;
}

export class GameServer {
  private io: Server;
  private players: Map<string, AuthenticatedPlayer> = new Map();
  private socketToPlayerId: Map<string, string> = new Map();
  private userIdToSocket: Map<string, string> = new Map();
  private instancePlayers: Map<string, Set<string>> = new Map();
  private tickInterval: NodeJS.Timeout | null = null;

  constructor(io: Server) {
    this.io = io;
    this.setupSocketHandlers();
    this.startGameLoop();
  }

  private setupSocketHandlers(): void {
    this.io.on("connection", (socket: Socket) => {
      Logger.info("Client connected", { socketId: socket.id });

      socket.on(ClientEvents.AUTHENTICATE, async (data: { token: string }) => {
        const decoded = verifyToken(data.token);
        if (!decoded) {
          socket.emit(ServerEvents.AUTH_ERROR, { message: "Invalid token" });
          socket.disconnect();
          return;
        }

        const character = await getCharacterByUserId(decoded.userId);
        if (!character) {
          socket.emit(ServerEvents.AUTH_ERROR, {
            message: "Character not found",
          });
          socket.disconnect();
          return;
        }

        const existingSocketId = this.userIdToSocket.get(decoded.userId);
        if (existingSocketId && existingSocketId !== socket.id) {
          Logger.info("Previous session detected, disconnecting", {
            userId: decoded.userId,
            oldSocketId: existingSocketId,
            newSocketId: socket.id,
          });

          const existingPlayer = this.players.get(existingSocketId);
          if (existingPlayer) {
            const instanceId = existingPlayer.instanceId;
            decrementPlayerCount(instanceId);
            const instancePlayers = this.instancePlayers.get(instanceId);
            if (instancePlayers) {
              instancePlayers.delete(existingSocketId);
            }
            this.broadcastPlayerLeft(existingPlayer, instanceId);
          }
          const existingSocket = Array.from(
            this.io.sockets.sockets.values()
          ).find((s) => s.id === existingSocketId);
          if (existingSocket) {
            existingSocket.emit(ServerEvents.AUTH_ERROR, {
              message: "Session ended: new login detected",
            });
            existingSocket.disconnect();
          }
          this.players.delete(existingSocketId);
          this.socketToPlayerId.delete(existingSocketId);
        }

        const instance = getOrCreateInstance(character.mapId);
        incrementPlayerCount(instance.id);

        const player: AuthenticatedPlayer = {
          id: socket.id,
          userId: decoded.userId,
          characterId: character.id,
          username: character.name,
          position: character.position,
          direction: DEFAULT_DIRECTION,
          isMoving: false,
          instanceId: instance.id,
          mapId: character.mapId,
        };

        this.players.set(socket.id, player);
        this.socketToPlayerId.set(socket.id, socket.id);
        this.userIdToSocket.set(decoded.userId, socket.id);

        if (!this.instancePlayers.has(instance.id)) {
          this.instancePlayers.set(instance.id, new Set());
        }
        this.instancePlayers.get(instance.id)!.add(socket.id);

        Logger.info("WebSocket login successful", {
          userId: decoded.userId,
          username: player.username,
          socketId: socket.id,
          instanceId: instance.id,
        });

        socket.emit(ServerEvents.AUTH_SUCCESS, {
          player: {
            id: player.id,
            username: player.username,
            position: player.position,
            mapId: player.mapId,
            instanceId: player.instanceId,
          },
        });

        const worldState = this.getWorldStateForInstance(instance.id);
        socket.emit(ServerEvents.WORLD_STATE, worldState);

        this.broadcastPlayerJoined(player, instance.id);
      });

      socket.on(
        ClientEvents.PLAYER_MOVE,
        (data: { direction: "up" | "down" | "left" | "right" }) => {
          const currentPlayer = this.players.get(socket.id);
          if (currentPlayer) {
            currentPlayer.direction = data.direction;
            currentPlayer.isMoving = true;
          }
        }
      );

      socket.on(ClientEvents.PLAYER_STOP, () => {
        const currentPlayer = this.players.get(socket.id);
        if (currentPlayer) {
          currentPlayer.isMoving = false;
        }
      });

      socket.on(ClientEvents.CHAT_MESSAGE, (data: { message: string }) => {
        const currentPlayer = this.players.get(socket.id);
        if (!currentPlayer) return;

        const chatMessage: ChatMessage = {
          id: `${Date.now()}-${socket.id}`,
          playerId: currentPlayer.id,
          playerName: currentPlayer.username,
          message: data.message,
          timestamp: new Date(),
          type: "local",
        };

        Logger.chat(
          currentPlayer.username,
          currentPlayer.id,
          data.message,
          currentPlayer.instanceId
        );

        const instanceId = currentPlayer.instanceId;
        const instancePlayers = this.instancePlayers.get(instanceId);
        if (instancePlayers) {
          instancePlayers.forEach((playerId) => {
            const playerSocket = Array.from(
              this.io.sockets.sockets.values()
            ).find((s) => s.id === playerId);
            if (playerSocket) {
              playerSocket.emit(ServerEvents.CHAT_MESSAGE, chatMessage);
            }
          });
        }
      });

      socket.on("disconnect", () => {
        const player = this.players.get(socket.id);
        if (player) {
          Logger.info("Client disconnected", {
            userId: player.userId,
            username: player.username,
            socketId: socket.id,
          });

          const instanceId = player.instanceId;
          decrementPlayerCount(instanceId);

          const instancePlayers = this.instancePlayers.get(instanceId);
          if (instancePlayers) {
            instancePlayers.delete(socket.id);
          }

          this.broadcastPlayerLeft(player, instanceId);
          this.players.delete(socket.id);
          this.socketToPlayerId.delete(socket.id);

          const currentSocketId = this.userIdToSocket.get(player.userId);
          if (currentSocketId === socket.id) {
            this.userIdToSocket.delete(player.userId);
          }
        } else {
          Logger.info("Client disconnected (not authenticated)", {
            socketId: socket.id,
          });
        }
      });
    });
  }

  private startGameLoop(): void {
    const tickIntervalMs = MILLISECONDS_PER_SECOND / TICK_RATE;
    this.tickInterval = setInterval(() => {
      this.tick();
    }, tickIntervalMs);
  }

  private tick(): void {
    this.players.forEach(async (player) => {
      if (player.isMoving) {
        this.movePlayer(player);

        if (Date.now() % MILLISECONDS_PER_SECOND < POSITION_SAVE_INTERVAL_MS) {
          await updateCharacterPosition(
            player.characterId,
            player.position,
            player.mapId,
            player.instanceId
          );
        }
      }
    });

    this.instancePlayers.forEach((playerIds, instanceId) => {
      const worldState = this.getWorldStateForInstance(instanceId);
      playerIds.forEach((playerId) => {
        const playerSocket = Array.from(this.io.sockets.sockets.values()).find(
          (s) => s.id === playerId
        );
        if (playerSocket) {
          playerSocket.emit(ServerEvents.WORLD_STATE, worldState);
        }
      });
    });
  }

  private movePlayer(player: AuthenticatedPlayer): void {
    const newPosition: Position = { ...player.position };
    const moveDistance = MOVE_SPEED;

    switch (player.direction) {
      case "up":
        newPosition.y = Math.max(
          MIN_POSITION,
          player.position.y - moveDistance
        );
        break;
      case "down":
        newPosition.y = Math.min(
          MAP_HEIGHT - 1,
          player.position.y + moveDistance
        );
        break;
      case "left":
        newPosition.x = Math.max(
          MIN_POSITION,
          player.position.x - moveDistance
        );
        break;
      case "right":
        newPosition.x = Math.min(
          MAP_WIDTH - 1,
          player.position.x + moveDistance
        );
        break;
    }

    if (this.isValidPosition(newPosition)) {
      player.position = newPosition;
    }
  }

  private isValidPosition(position: Position): boolean {
    if (
      position.x < MIN_POSITION ||
      position.x >= MAP_WIDTH ||
      position.y < MIN_POSITION ||
      position.y >= MAP_HEIGHT
    ) {
      return false;
    }

    if (
      position.x === MIN_POSITION ||
      position.x === MAP_WIDTH - 1 ||
      position.y === MIN_POSITION ||
      position.y === MAP_HEIGHT - 1
    ) {
      return false;
    }

    return true;
  }

  private getWorldStateForInstance(instanceId: string): WorldState {
    const instancePlayers = Array.from(this.players.values())
      .filter((p) => p.instanceId === instanceId)
      .map((p) => ({
        id: p.id,
        position: p.position,
        direction: p.direction,
        isMoving: p.isMoving,
      }));

    const instance = getInstance(instanceId);
    return {
      players: instancePlayers,
      mapId: instance?.mapId || DEFAULT_MAP_ID,
      instanceId: instanceId,
    };
  }

  private broadcastPlayerJoined(
    player: AuthenticatedPlayer,
    instanceId: string
  ): void {
    const instancePlayers = this.instancePlayers.get(instanceId);
    if (instancePlayers) {
      const playerData: Player = {
        id: player.id,
        position: player.position,
        direction: player.direction,
        isMoving: player.isMoving,
      };

      instancePlayers.forEach((playerId) => {
        if (playerId !== player.id) {
          const playerSocket = Array.from(
            this.io.sockets.sockets.values()
          ).find((s) => s.id === playerId);
          if (playerSocket) {
            playerSocket.emit(ServerEvents.PLAYER_JOINED, playerData);
          }
        }
      });
    }
  }

  private broadcastPlayerLeft(
    player: AuthenticatedPlayer,
    instanceId: string
  ): void {
    const instancePlayers = this.instancePlayers.get(instanceId);
    if (instancePlayers) {
      instancePlayers.forEach((playerId) => {
        if (playerId !== player.id) {
          const playerSocket = Array.from(
            this.io.sockets.sockets.values()
          ).find((s) => s.id === playerId);
          if (playerSocket) {
            playerSocket.emit(ServerEvents.PLAYER_LEFT, { id: player.id });
          }
        }
      });
    }
  }
}
