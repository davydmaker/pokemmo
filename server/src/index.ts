import cors from "cors";
import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { initDatabase } from "./config/database";
import { GameServer } from "./modules/game-server";
import { loginUser, registerUser } from "./services/auth-service";
import {
  createCharacter,
  getCharacterByUserId,
} from "./services/character-service";
import { Logger } from "./services/logger-service";

const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:3000";
const DEFAULT_PORT = 3001;

const app = express();

app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_ORIGIN,
    methods: ["GET", "POST"],
  },
});

app.post("/api/auth/register", async (req, res) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const result = await registerUser(username, email, password);

  if (result.success && result.user && result.token) {
    const character = await createCharacter(result.user.id, username);

    Logger.info("Account created", {
      userId: result.user.id,
      username,
      email,
    });

    return res.json({
      token: result.token,
      user: result.user,
      character: character,
    });
  } else {
    Logger.warn("Account creation failed", {
      username,
      email,
      error: result.error,
    });
    return res
      .status(400)
      .json({ error: result.error || "Registration failed" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: "Missing username or password" });
  }

  const result = await loginUser(username, password);

  if (result.success && result.user && result.token) {
    let character = await getCharacterByUserId(result.user.id);
    if (!character) {
      character = await createCharacter(result.user.id, username);
    }

    Logger.info("Login successful", {
      userId: result.user.id,
      username,
    });

    return res.json({
      token: result.token,
      user: result.user,
      character: character,
    });
  } else {
    Logger.warn("Login failed", { username, error: result.error });
    return res.status(401).json({ error: result.error || "Login failed" });
  }
});

new GameServer(io);

const PORT = process.env.PORT || DEFAULT_PORT;

async function startServer() {
  try {
    await initDatabase();
    Logger.info("Database initialized");

    httpServer.listen(PORT, () => {
      Logger.info(`Server running on port ${PORT}`);
    });
  } catch (error) {
    Logger.error("Failed to start server", { error });
    process.exit(1);
  }
}

startServer();
