import { io, Socket } from 'socket.io-client';
import { BASE_URL_BE } from './api/config-api';

class SocketService {
  public socket: Socket | null = null;
  private hasReportedConnectionError = false;

  connect() {
    if (!this.socket) {
      this.socket = io(BASE_URL_BE, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        timeout: 20000,
      });

      this.socket.on('connect', () => {
        this.hasReportedConnectionError = false;
        console.log('Socket connected:', this.socket?.id);
      });

      this.socket.on('disconnect', () => {
        console.log('Socket disconnected');
      });

      this.socket.on('connect_error', (error) => {
        if (!this.hasReportedConnectionError) {
          console.warn(
            `Socket chưa kết nối được tới ${BASE_URL_BE}. Hãy kiểm tra backend đang chạy.`,
            error.message,
          );
          this.hasReportedConnectionError = true;
        }
      });
    }
    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.hasReportedConnectionError = false;
    }
  }

  getSocket() {
    return this.socket;
  }
}

const socketService = new SocketService();
export default socketService;
