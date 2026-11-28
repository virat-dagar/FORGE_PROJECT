import { io } from "socket.io-client";

const BACKEND_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export function connectSocket(token) {
  return io(BACKEND_URL, { auth: { token } });
}
