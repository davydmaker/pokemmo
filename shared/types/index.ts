export interface Position {
  x: number;
  y: number;
}

export type CharacterDirection = "up" | "down" | "left" | "right";

export interface Player {
  id: string;
  position: Position;
  direction: CharacterDirection;
  isMoving: boolean;
}

/**
 * Player update payload (same as Player, kept for API clarity).
 */
export type PlayerUpdate = Player;

/**
 * Complete world state snapshot.
 */
export interface WorldState {
  players: Player[];
  mapId: string;
  instanceId: string;
}

export interface User {
  id: string;
  username: string;
  email: string;
  createdAt: Date;
}

export interface Character {
  id: string;
  userId: string;
  name: string;
  position: Position;
  mapId: string;
  instanceId: string;
  createdAt: Date;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  message: string;
  timestamp: Date;
  type: "local" | "private" | "system";
}

export interface MapInstance {
  id: string;
  mapId: string;
  instanceNumber: number;
  playerCount: number;
  maxPlayers: number;
}

/**
 * WebSocket events emitted by the client.
 */
export enum ClientEvents {
  PLAYER_MOVE = "player:move",
  PLAYER_STOP = "player:stop",
  PLAYER_JOIN = "player:join",
  AUTHENTICATE = "auth:authenticate",
  CHAT_MESSAGE = "chat:message",
  LOGIN = "auth:login",
  REGISTER = "auth:register",
}

/**
 * WebSocket events emitted by the server.
 */
export enum ServerEvents {
  PLAYER_JOINED = "player:joined",
  PLAYER_LEFT = "player:left",
  PLAYER_UPDATE = "player:update",
  WORLD_STATE = "world:state",
  AUTH_SUCCESS = "auth:success",
  AUTH_ERROR = "auth:error",
  CHAT_MESSAGE = "chat:message",
  MAP_INSTANCE_CHANGED = "map:instance-changed",
}
