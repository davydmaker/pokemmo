import dotenv from "dotenv";
import pg from "pg";

dotenv.config();

const { Pool } = pg;

export const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT || String(5432)),
  database: process.env.DB_NAME || "pokemmo",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "postgres",
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

const USERNAME_MAX_LENGTH = 50;
const EMAIL_MAX_LENGTH = 255;
const PASSWORD_HASH_MAX_LENGTH = 255;
const CHARACTER_NAME_MAX_LENGTH = 50;
const MAP_ID_MAX_LENGTH = 50;
const INSTANCE_ID_MAX_LENGTH = 100;
const DEFAULT_SPAWN_X = 12.5;
const DEFAULT_SPAWN_Y = 9.5;
const DEFAULT_MAP_ID = "pallet-town";
const DEFAULT_INSTANCE_ID = "pallet-town-1";

export async function initDatabase(): Promise<void> {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        username VARCHAR(${USERNAME_MAX_LENGTH}) UNIQUE NOT NULL,
        email VARCHAR(${EMAIL_MAX_LENGTH}) UNIQUE NOT NULL,
        password_hash VARCHAR(${PASSWORD_HASH_MAX_LENGTH}) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS characters (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(${CHARACTER_NAME_MAX_LENGTH}) NOT NULL,
        position_x FLOAT NOT NULL DEFAULT ${DEFAULT_SPAWN_X},
        position_y FLOAT NOT NULL DEFAULT ${DEFAULT_SPAWN_Y},
        map_id VARCHAR(${MAP_ID_MAX_LENGTH}) NOT NULL DEFAULT '${DEFAULT_MAP_ID}',
        instance_id VARCHAR(${INSTANCE_ID_MAX_LENGTH}) NOT NULL DEFAULT '${DEFAULT_INSTANCE_ID}',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_characters_user_id ON characters(user_id);
      CREATE INDEX IF NOT EXISTS idx_characters_instance ON characters(map_id, instance_id);
    `);
    console.log("Database initialized successfully");
  } catch (error) {
    console.error("Error initializing database:", error);
    throw error;
  }
}
