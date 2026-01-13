import { MapInstance } from "@pokemmo/shared";

const MAX_PLAYERS_PER_INSTANCE = 50;
const FIRST_INSTANCE_NUMBER = 1;
const MIN_PLAYER_COUNT = 0;
const instances: Map<string, MapInstance> = new Map();

export function getOrCreateInstance(mapId: string): MapInstance {
  const existingInstances = Array.from(instances.values())
    .filter(
      (instance) =>
        instance.mapId === mapId && instance.playerCount < instance.maxPlayers
    )
    .sort((a, b) => a.playerCount - b.playerCount);

  if (existingInstances.length > 0) {
    return existingInstances[0];
  }

  const instanceNumber = getNextInstanceNumber(mapId);
  const instanceId = `${mapId}-${instanceNumber}`;

  const newInstance: MapInstance = {
    id: instanceId,
    mapId,
    instanceNumber,
    playerCount: MIN_PLAYER_COUNT,
    maxPlayers: MAX_PLAYERS_PER_INSTANCE,
  };

  instances.set(instanceId, newInstance);
  return newInstance;
}

export function getInstance(instanceId: string): MapInstance | null {
  return instances.get(instanceId) || null;
}

export function incrementPlayerCount(instanceId: string): void {
  const instance = instances.get(instanceId);
  if (instance) {
    instance.playerCount++;
  }
}

export function decrementPlayerCount(instanceId: string): void {
  const instance = instances.get(instanceId);
  if (instance) {
    instance.playerCount = Math.max(MIN_PLAYER_COUNT, instance.playerCount - 1);

    if (
      instance.playerCount === MIN_PLAYER_COUNT &&
      instance.instanceNumber > FIRST_INSTANCE_NUMBER
    ) {
      instances.delete(instanceId);
    }
  }
}

function getNextInstanceNumber(mapId: string): number {
  const mapInstances = Array.from(instances.values()).filter(
    (instance) => instance.mapId === mapId
  );

  if (mapInstances.length === 0) {
    return FIRST_INSTANCE_NUMBER;
  }

  const maxNumber = Math.max(...mapInstances.map((i) => i.instanceNumber));
  return maxNumber + 1;
}
