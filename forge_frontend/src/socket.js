import { io } from "socket.io-client";

export function connectSocket(token) {
  return io("http://localhost:8000", { auth: { token } });
}
