import { Character, Position } from "@pokemmo/shared";
import { pool } from "../config/database";

const DEFAULT_MAP_ID = "pallet-town";
const DEFAULT_INSTANCE_ID = "pallet-town-1";
const DEFAULT_SPAWN_X = 12.5;
const DEFAULT_SPAWN_Y = 9.5;

export async function getCharacterByUserId(
  userId: string
): Promise<Character | null> {
  try {
    const result = await pool.query(
      `SELECT id, user_id, name, position_x, position_y, map_id, instance_id, created_at
       FROM characters
       WHERE user_id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      position: {
        x: row.position_x,
        y: row.position_y,
      },
      mapId: row.map_id,
      instanceId: row.instance_id,
      createdAt: row.created_at,
    };
  } catch (error) {
    console.error("Error getting character:", error);
    return null;
  }
}

export async function createCharacter(
  userId: string,
  name: string,
  mapId: string = DEFAULT_MAP_ID,
  instanceId: string = DEFAULT_INSTANCE_ID
): Promise<Character | null> {
  try {
    const result = await pool.query(
      `INSERT INTO characters (user_id, name, map_id, instance_id, position_x, position_y)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, user_id, name, position_x, position_y, map_id, instance_id, created_at`,
      [userId, name, mapId, instanceId, DEFAULT_SPAWN_X, DEFAULT_SPAWN_Y]
    );

    const row = result.rows[0];
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      position: {
        x: row.position_x,
        y: row.position_y,
      },
      mapId: row.map_id,
      instanceId: row.instance_id,
      createdAt: row.created_at,
    };
  } catch (error) {
    console.error("Error creating character:", error);
    return null;
  }
}

export async function updateCharacterPosition(
  characterId: string,
  position: Position,
  mapId: string,
  instanceId: string
): Promise<boolean> {
  try {
    await pool.query(
      `UPDATE characters
       SET position_x = $1, position_y = $2, map_id = $3, instance_id = $4, updated_at = CURRENT_TIMESTAMP
       WHERE id = $5`,
      [position.x, position.y, mapId, instanceId, characterId]
    );
    return true;
  } catch (error) {
    console.error("Error updating character position:", error);
    return false;
  }
}
