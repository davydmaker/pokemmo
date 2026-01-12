/**
 * Gets the server URL.
 */
export function getServerUrl(): string {
  return (
    (import.meta.env.VITE_SERVER_URL as string | undefined) ||
    "http://localhost:3001"
  );
}

/**
 * Gets the API URL.
 */
export function getApiUrl(): string {
  return (
    (import.meta.env.VITE_API_URL as string | undefined) ||
    "http://localhost:3001/api"
  );
}
