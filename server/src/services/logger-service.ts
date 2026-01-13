import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LOGS_DIR = path.join(__dirname, '../../logs');
const GENERAL_LOG_FILE = path.join(LOGS_DIR, 'server.log');
const CHAT_LOG_FILE = path.join(LOGS_DIR, 'chat.log');

if (!fs.existsSync(LOGS_DIR)) {
  fs.mkdirSync(LOGS_DIR, { recursive: true });
}

export enum LogLevel {
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR'
}

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  data?: any;
}

function formatTimestamp(): string {
  return new Date().toISOString();
}

function formatLogEntry(entry: LogEntry): string {
  const dataStr = entry.data ? ` | Data: ${JSON.stringify(entry.data)}` : '';
  return `[${entry.timestamp}] [${entry.level}] ${entry.message}${dataStr}\n`;
}

function writeToFile(filePath: string, content: string): void {
  try {
    fs.appendFileSync(filePath, content, 'utf8');
  } catch (error) {
    console.error('Error writing to log file:', error);
  }
}

export class Logger {
  static info(message: string, data?: any): void {
    const entry: LogEntry = {
      timestamp: formatTimestamp(),
      level: LogLevel.INFO,
      message,
      data
    };
    
    const logLine = formatLogEntry(entry);
    console.log(`[${entry.level}] ${message}`, data || '');
    writeToFile(GENERAL_LOG_FILE, logLine);
  }

  static warn(message: string, data?: any): void {
    const entry: LogEntry = {
      timestamp: formatTimestamp(),
      level: LogLevel.WARN,
      message,
      data
    };
    
    const logLine = formatLogEntry(entry);
    console.warn(`[${entry.level}] ${message}`, data || '');
    writeToFile(GENERAL_LOG_FILE, logLine);
  }

  static error(message: string, data?: any): void {
    const entry: LogEntry = {
      timestamp: formatTimestamp(),
      level: LogLevel.ERROR,
      message,
      data
    };
    
    const logLine = formatLogEntry(entry);
    console.error(`[${entry.level}] ${message}`, data || '');
    writeToFile(GENERAL_LOG_FILE, logLine);
  }

  static chat(playerName: string, playerId: string, message: string, instanceId: string): void {
    const entry = {
      timestamp: formatTimestamp(),
      playerName,
      playerId,
      message,
      instanceId
    };
    
    const logLine = `[${entry.timestamp}] [${entry.instanceId}] ${entry.playerName} (${entry.playerId}): ${entry.message}\n`;
    writeToFile(CHAT_LOG_FILE, logLine);
  }
}
