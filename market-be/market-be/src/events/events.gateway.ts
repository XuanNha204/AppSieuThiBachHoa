import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable, Logger } from '@nestjs/common';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
@Injectable()
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(EventsGateway.name);

  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket) {
    this.logger.debug(`[WS] Client connected: ${client.id} (total: ${this.server?.sockets?.sockets?.size ?? 0})`);
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`[WS] Client disconnected: ${client.id}`);
  }

  // ─── Product / Order Events ─────────────────────────────────────────────

  emitProductUpdate() {
    this.server.emit('productsUpdated');
  }

  emitOrderPaid(order: unknown) {
    this.server.emit('order_paid', order);
  }

  emitNewOrder(order: unknown) {
    this.server.emit('new_order', order);
  }

  emitOrderUpdated(order: unknown) {
    this.server.emit('order_updated', order);
  }

  emitInventoryUpdated(productId?: string) {
    this.server.emit('inventory_updated', productId ? { productId } : {});
  }

  emitAINotification(notification: {
    type: string;
    title: string;
    content: string;
    level: string;
    action: string;
    timestamp: string;
  }) {
    this.server.emit('ai_notification', notification);
  }

  emitHealthScoreUpdate(score: number, grade: string, trend: string) {
    this.server.emit('health_score_update', { score, grade, trend, updatedAt: new Date() });
  }

  emitRestockWarning(productId: string, productName: string, daysLeft: number, urgency: string) {
    this.server.emit('restock_warning', { productId, productName, daysLeft, urgency, updatedAt: new Date() });
  }

  emitDeadProductAlert(productId: string, productName: string, deadScore: number) {
    this.server.emit('dead_product_alert', { productId, productName, deadScore, updatedAt: new Date() });
  }

  emitRevenueAnomaly(type: 'spike' | 'drop', pct: number, currentRevenue: number) {
    this.server.emit('revenue_anomaly', { type, pct, currentRevenue, updatedAt: new Date() });
  }

  /**
   * Broadcast LM Studio status change.
   */
  emitLMStudioStatus(available: boolean, error?: string) {
    this.server.emit('lm_studio_status', { available, error, updatedAt: new Date() });
  }

  /**
   * Get connected client count.
   */
  getConnectedCount(): number {
    return this.server?.sockets?.sockets?.size ?? 0;
  }
}
