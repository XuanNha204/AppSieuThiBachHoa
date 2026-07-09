"use client";

import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { toast } from "@/hooks/use-toast";

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5005";

let socketInstance: Socket | null = null;

function getSocket(): Socket {
  if (!socketInstance || !socketInstance.connected) {
    socketInstance = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socketInstance.on("connect", () => {
      console.log("✅ Socket connected:", socketInstance?.id);
    });

    socketInstance.on("disconnect", (reason) => {
      console.log("❌ Socket disconnected:", reason);
    });

    socketInstance.on("connect_error", (error) => {
      console.error("❌ Socket connection error:", error.message);
    });
  }
  return socketInstance;
}

function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}

export { getSocket, disconnectSocket };

export interface UseSocketOptions {
  onNewOrder?: (order: unknown) => void;
  onOrderPaid?: (order: unknown) => void;
  onOrderUpdated?: (order: unknown) => void;
  onInventoryUpdated?: (payload?: { productId?: string }) => void;
  onProductUpdate?: () => void;
  onAINotification?: (notification: {
    type: string;
    title: string;
    content: string;
    level: string;
    action: string;
  }) => void;
  enabled?: boolean;
}

export function useSocketClient(options: UseSocketOptions = {}) {
  const { onNewOrder, onOrderPaid, onOrderUpdated, onInventoryUpdated, onProductUpdate, onAINotification, enabled = true } = options;
  const [isConnected, setIsConnected] = useState(false);
  const callbacksRef = useRef({ onNewOrder, onOrderPaid, onOrderUpdated, onInventoryUpdated, onProductUpdate, onAINotification });

  useEffect(() => {
    callbacksRef.current = { onNewOrder, onOrderPaid, onOrderUpdated, onInventoryUpdated, onProductUpdate, onAINotification };
  }, [onNewOrder, onOrderPaid, onOrderUpdated, onInventoryUpdated, onProductUpdate, onAINotification]);

  useEffect(() => {
    if (!enabled) return;

    const socket = getSocket();

    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);

    const handleNewOrder = (order: unknown) => {
      toast({
        title: "Đơn hàng mới!",
        description: "Có đơn hàng mới vừa được tạo",
        variant: "default",
      });
      callbacksRef.current.onNewOrder?.(order);
    };

    const handleOrderPaid = (order: unknown) => {
      toast({
        title: "Thanh toán thành công!",
        description: "Một đơn hàng vừa được thanh toán",
        variant: "default",
      });
      callbacksRef.current.onOrderPaid?.(order);
    };

    const handleOrderUpdated = (order: unknown) => {
      callbacksRef.current.onOrderUpdated?.(order);
    };

    const handleInventoryUpdated = (payload?: { productId?: string }) => {
      callbacksRef.current.onInventoryUpdated?.(payload);
    };

    const handleProductUpdate = () => {
      callbacksRef.current.onProductUpdate?.();
    };

    const handleAINotification = (notification: {
      type: string;
      title: string;
      content: string;
      level: string;
      action: string;
    }) => {
      toast({
        title: `📢 ${notification.title}`,
        description: notification.content,
        variant: notification.level === "urgent" ? "destructive" : "default",
      });
      callbacksRef.current.onAINotification?.(notification);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("new_order", handleNewOrder);
    socket.on("order_paid", handleOrderPaid);
    socket.on("order_updated", handleOrderUpdated);
    socket.on("inventory_updated", handleInventoryUpdated);
    socket.on("productsUpdated", handleProductUpdate);
    socket.on("ai_notification", handleAINotification);

    if (socket.connected) setIsConnected(true);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("new_order", handleNewOrder);
      socket.off("order_paid", handleOrderPaid);
      socket.off("order_updated", handleOrderUpdated);
      socket.off("inventory_updated", handleInventoryUpdated);
      socket.off("productsUpdated", handleProductUpdate);
      socket.off("ai_notification", handleAINotification);
    };
  }, [enabled]);

  return { isConnected };
}
