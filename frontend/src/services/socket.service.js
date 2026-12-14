import { io } from 'socket.io-client';

const RAW_API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api').trim();
const SOCKET_URL = RAW_API_URL.replace(/\/+$/, '').replace(/\/api$/i, '');

let socketInstance = null;

export function getSocket() {
  if (typeof window === 'undefined') {
    return null;
  }

  const token = localStorage.getItem('token');
  if (!token) {
    disconnectSocket();
    return null;
  }

  // If the stored auth token changed (e.g. re-login in SPA), replace the stale socket
  if (socketInstance && socketInstance.auth?.token !== token) {
    disconnectSocket();
  }

  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      withCredentials: true,
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });
  } else if (!socketInstance.connected && socketInstance.disconnected) {
    socketInstance.auth = { token };
    socketInstance.connect();
  }

  return socketInstance;
}

export function disconnectSocket() {
  if (!socketInstance) {
    return;
  }

  const instance = socketInstance;
  socketInstance = null;

  if (typeof instance.removeAllListeners === 'function') {
    instance.removeAllListeners();
  }
  if (typeof instance.disconnect === 'function') {
    instance.disconnect();
  }
}
