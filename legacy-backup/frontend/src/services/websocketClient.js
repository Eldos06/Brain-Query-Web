export function createWebSocket(path) {
  const base = import.meta.env.VITE_WS_URL ?? "/api/ws";
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const url = new URL(`${base}${path}`, `${protocol}//${window.location.host}`);
  return new WebSocket(url);
}

