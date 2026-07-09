"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { apiClient } from "@/lib/axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sparkles,
  Send,
  Bot,
  User,
  RefreshCw,
  Wifi,
  WifiOff,
  Cpu,
  Zap,
  RotateCcw,
  MessageSquare,
  Clock,
  DollarSign,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  BarChart3,
  PackageX,
  Users,
  MoreHorizontal,
  Copy,
  CheckCheck,
} from "lucide-react";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  isError?: boolean;
  isRetry?: boolean;
}

interface DataStats {
  todayRevenue: number;
  todayOrders: number;
  weekRevenue: number;
  monthRevenue: number;
  totalProducts: number;
  outOfStock: number;
  lowStock: number;
  totalUsers?: number;
  avgOrderValue?: number;
}

interface AIModelInfo {
  available: boolean;
  model: string;
  latencyMs: number;
  lastResponseAt?: Date;
  totalResponses: number;
}

// ─── Quick Prompts ──────────────────────────────────────────────────────────────

const QUICK_PROMPTS = [
  { text: "Doanh thu hôm nay", icon: DollarSign, color: "text-green-600", bg: "bg-green-50 hover:bg-green-100 border-green-200 text-green-700" },
  { text: "Top sản phẩm bán chạy", icon: TrendingUp, color: "text-blue-600", bg: "bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-700" },
  { text: "Đơn hàng mới hôm nay", icon: ShoppingCart, color: "text-purple-600", bg: "bg-purple-50 hover:bg-purple-100 border-purple-200 text-purple-700" },
  { text: "Khách hàng VIP", icon: Users, color: "text-amber-600", bg: "bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-700" },
  { text: "Sản phẩm sắp hết hàng", icon: PackageX, color: "text-red-600", bg: "bg-red-50 hover:bg-red-100 border-red-200 text-red-700" },
  { text: "Dự đoán tuần tới", icon: BarChart3, color: "text-cyan-600", bg: "bg-cyan-50 hover:bg-cyan-100 border-cyan-200 text-cyan-700" },
];

// ─── Revenue Formatting ─────────────────────────────────────────────────────────

function formatRevenue(value: number): string {
  if (value <= 0) return "0đ";
  return value.toLocaleString("vi-VN") + "đ";
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

// ─── AI Status Bar ────────────────────────────────────────────────────────────

function AIStatusBar({ modelInfo, onRefresh }: { modelInfo: AIModelInfo; onRefresh: () => void }) {
  const uptime = modelInfo.lastResponseAt
    ? Math.round((Date.now() - modelInfo.lastResponseAt.getTime()) / 1000)
    : null;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${
        modelInfo.available
          ? "bg-green-50 border-green-200 text-green-700"
          : "bg-red-50 border-red-200 text-red-700"
      }`}>
        {modelInfo.available ? <Wifi className="size-3" /> : <WifiOff className="size-3" />}
        <span>{modelInfo.available ? "LM Studio Online" : "LM Studio Offline"}</span>
      </div>

      {modelInfo.model && (
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border bg-muted/60 border-gray-200 text-xs text-muted-foreground">
          <Cpu className="size-3" />
          <span className="max-w-[100px] truncate">{modelInfo.model}</span>
        </div>
      )}

      {modelInfo.latencyMs > 0 && (
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border bg-muted/60 border-gray-200 text-xs text-muted-foreground">
          <Zap className="size-3 text-yellow-500" />
          <span>{modelInfo.latencyMs}ms</span>
        </div>
      )}

      {modelInfo.lastResponseAt && (
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border bg-muted/60 border-gray-200 text-xs text-muted-foreground">
          <Clock className="size-3" />
          <span>
            {uptime !== null && uptime < 60
              ? `${uptime}s trước`
              : uptime !== null && uptime < 3600
              ? `${Math.round(uptime / 60)}m trước`
              : modelInfo.lastResponseAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
      )}

      {modelInfo.totalResponses > 0 && (
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border bg-muted/60 border-gray-200 text-xs text-muted-foreground">
          <MessageSquare className="size-3" />
          <span>{modelInfo.totalResponses}</span>
        </div>
      )}

      <Button variant="ghost" size="sm" className="size-7 p-0 ml-auto" onClick={onRefresh} title="Refresh AI status">
        <RefreshCw className="size-3" />
      </Button>
    </div>
  );
}

// ─── Typing Indicator ─────────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div className="flex items-center gap-3">
      <div className="size-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
        <Bot className="size-4" />
      </div>
      <div className="bg-muted rounded-2xl rounded-tl-md px-4 py-3">
        <div className="flex gap-1 items-center h-4">
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="size-2 rounded-full bg-muted-foreground/60 animate-bounce"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Message Bubble ────────────────────────────────────────────────────────────

function MessageBubble({ msg, onRetry }: { msg: ChatMessage; onRetry?: () => void }) {
  const [hovered, setHovered] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyContent = () => {
    navigator.clipboard.writeText(msg.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const isUser = msg.role === "user";
  const isError = msg.isError;

  return (
    <div
      className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Avatar */}
      <div className={`size-8 rounded-full flex items-center justify-center shrink-0 ${
        isUser ? "bg-green-500 text-white" : isError ? "bg-red-100 text-red-600" : "bg-indigo-500 text-white"
      }`}>
        {isUser ? <User className="size-4" /> : <Bot className="size-4" />}
      </div>

      {/* Bubble column */}
      <div className="flex flex-col gap-1 max-w-[75%]">
        {/* Bubble */}
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
            isUser
              ? "bg-green-500 text-white rounded-tr-sm"
              : isError
              ? "bg-red-50 border border-red-200 text-red-800 rounded-tl-sm"
              : "bg-muted/90 rounded-tl-sm"
          }`}
        >
          <div className="prose prose-sm max-w-none dark:prose-invert"
            style={{ fontSize: "0.875rem", lineHeight: "1.625" }}
            dangerouslySetInnerHTML={{ __html: msg.content.replace(/\n/g, "<br/>") }}
          />
        </div>

        {/* Footer: timestamp + actions */}
        <div className={`flex items-center gap-2 px-1 ${isUser ? "justify-end" : "justify-start"}`}>
          <span className={`text-[10px] ${isUser ? "text-muted-foreground/60" : "text-muted-foreground/60"}`}>
            {formatTime(msg.timestamp)}
          </span>

          {hovered && !isError && (
            <div className="flex items-center gap-0.5">
              <button
                onClick={copyContent}
                className="size-5 rounded flex items-center justify-center text-muted-foreground/50 hover:text-muted-foreground transition-colors"
                title="Copy"
              >
                {copied ? <CheckCheck className="size-3" /> : <Copy className="size-3" />}
              </button>
              <button
                onClick={() => {/* future: regenerate */}}
                className="size-5 rounded flex items-center justify-center text-muted-foreground/50 hover:text-muted-foreground transition-colors"
                title="More"
              >
                <MoreHorizontal className="size-3" />
              </button>
            </div>
          )}

          {isError && (
            <button
              onClick={onRetry}
              className="text-[10px] text-red-500 hover:text-red-700 font-medium flex items-center gap-0.5 transition-colors"
            >
              <RotateCcw className="size-3" />
              Thử lại
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Welcome Screen ────────────────────────────────────────────────────────────

function WelcomeScreen({ stats, statsLoading, onQuickPrompt }: {
  stats: DataStats | null;
  statsLoading: boolean;
  onQuickPrompt: (text: string) => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-4 px-4">
      {/* Robot Icon */}
      <div className="size-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-md shadow-indigo-200">
        <Bot className="size-6 text-white" />
      </div>

      {/* Welcome Text */}
      <div className="text-center space-y-1">
        <h2 className="text-base font-semibold">Chào anh/chị!</h2>
        <p className="text-xs text-muted-foreground max-w-xs">
          Hỏi em về doanh thu, sản phẩm, đơn hàng, khách hàng...
        </p>
      </div>

      {/* Inline Stats if available */}
      {statsLoading && (
        <div className="h-10 w-52 rounded-full bg-muted/50 animate-pulse" />
      )}
      {stats && stats.todayRevenue > 0 && (
        <div className="bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-2 text-center">
          <p className="text-xs text-indigo-600 font-medium">Doanh thu hôm nay</p>
          <p className="text-base font-bold text-indigo-800">{formatRevenue(stats.todayRevenue)}</p>
        </div>
      )}

      {/* Quick Prompts Grid — compact, no extra input */}
      <div className="w-full max-w-md space-y-2">
        <p className="text-[10px] font-medium text-muted-foreground text-center uppercase tracking-wider">
          Gợi ý nhanh
        </p>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5">
          {QUICK_PROMPTS.map((prompt, i) => (
            <button
              key={i}
              onClick={() => onQuickPrompt(prompt.text)}
              className={`text-left text-xs px-3 py-2 rounded-lg border transition-colors flex items-center gap-2 font-medium ${prompt.bg}`}
            >
              <prompt.icon className="size-3.5 shrink-0" />
              <span className="line-clamp-2 leading-tight">{prompt.text}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function AIChatbotPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [stats, setStats] = useState<DataStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [modelInfo, setModelInfo] = useState<AIModelInfo>({
    available: false, model: "", latencyMs: 0, lastResponseAt: undefined, totalResponses: 0,
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
    fetchStats();
    fetchAIStatus();
  }, []);

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [messages, loading]);

  // ─── Fetch Stats ───────────────────────────────────────────────────────────────

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const token = JSON.parse(localStorage.getItem("admin_user") || "{}").token || "";
      const data = await apiClient.get<any>("/ai-admin/analytics", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setStats({
        todayRevenue: data?.todayRevenue || 0,
        todayOrders: data?.todayOrders || 0,
        weekRevenue: data?.weekRevenue || 0,
        monthRevenue: data?.monthRevenue || 0,
        totalProducts: data?.totalProducts || 0,
        outOfStock: data?.outOfStock || 0,
        lowStock: data?.lowStock || 0,
        totalUsers: data?.totalUsers || 0,
        avgOrderValue: data?.avgOrderValue || 0,
      });
    } catch {
      // silently fail — stats are non-critical
    } finally {
      setStatsLoading(false);
    }
  }, []);

  // ─── Fetch AI Status ─────────────────────────────────────────────────────────

  const fetchAIStatus = useCallback(async () => {
    try {
      const token = JSON.parse(localStorage.getItem("admin_user") || "{}").token || "";
      const data = await apiClient.get<any>("/ai-admin/lm-studio-status", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setModelInfo((prev) => ({
        ...prev,
        available: data?.lmStudio?.available ?? false,
        model: data?.lmStudio?.model ?? "",
        latencyMs: data?.lmStudio?.latencyMs ?? 0,
      }));
    } catch {
      setModelInfo((prev) => ({ ...prev, available: false }));
    }
  }, []);

  // ─── Retry ──────────────────────────────────────────────────────────────────

  const retryLastMessage = useCallback(() => {
    const lastUserMsg = [...messages].reverse().find((m) => m.role === "user");
    if (lastUserMsg) sendMessage(lastUserMsg.content, true);
  }, [messages]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Send Message ─────────────────────────────────────────────────────────────

  const sendMessage = useCallback(async (text: string, isRetry = false) => {
    if (!text.trim() || loading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`, role: "user", content: text.trim(), timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    setErrorMessage(null);

    const start = Date.now();

    try {
      const token = JSON.parse(localStorage.getItem("admin_user") || "{}").token || "";

      let res: any;
      let usedEndpoint = "ai-admin/chat";
      try {
        res = await apiClient.post<any>("/ai-admin/chat", { question: text.trim() }, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        usedEndpoint = "ai/chat";
        res = await apiClient.post<any>("/ai/chat", { message: text.trim() }, {
          headers: { Authorization: `Bearer ${token}` },
        });
      }

      const latencyMs = Date.now() - start;
      let reply = res?.reply || res?.data?.reply || res?.data?.data?.reply || "";

      if (!reply || reply.trim() === "") {
        reply = "⚠️ AI trả về phản hồi trống. Vui lòng thử lại hoặc hỏi câu khác.";
      }

      const assistantMsg: ChatMessage = {
        id: `asst-${Date.now()}`, role: "assistant", content: reply, timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMsg]);

      setModelInfo((prev) => ({
        ...prev, latencyMs, lastResponseAt: new Date(),
        totalResponses: prev.totalResponses + 1, available: true,
      }));

      fetchStats();

    } catch (err: any) {
      const errorMsg = err?.message || err?.response?.data?.message || "Không thể kết nối AI server";
      const errorMsgObj: ChatMessage = {
        id: `err-${Date.now()}`, role: "assistant", content: errorMsg,
        timestamp: new Date(), isError: true,
      };
      setMessages((prev) => [...prev, errorMsgObj]);
      setErrorMessage(errorMsg);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }, [loading, fetchStats]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const clearChat = () => {
    setMessages([]);
    setErrorMessage(null);
  };

  if (!mounted) {
    return (
      <div className="flex flex-col h-[calc(100vh-9rem)] p-6 gap-3">
        <div className="h-8 w-48 rounded-lg bg-muted animate-pulse" />
        <div className="flex-1 rounded-xl border bg-muted/50 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-9rem)] px-6 py-4 gap-3">

      {/* ── Compact Header Row ───────────────────────────────────────────────── */}
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="size-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
            <Sparkles className="size-4 text-white" />
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-base font-semibold leading-tight">AI Business Assistant</h1>
            <AIStatusBar modelInfo={modelInfo} onRefresh={fetchAIStatus} />
          </div>
        </div>
        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <Button variant="outline" size="sm" onClick={clearChat} className="gap-1 text-xs h-7 px-2">
              <RefreshCw className="size-3" />
              Xóa chat
            </Button>
          )}
        </div>
      </div>

      {/* ── Chat Workspace ───────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-h-0 rounded-xl border bg-background shadow-sm overflow-hidden">

        {/* Workspace Header */}
        <div className="flex items-center gap-2 px-5 py-3 border-b bg-muted/30 shrink-0">
          <Bot className="size-4 text-indigo-500" />
          <span className="text-sm font-medium">AI Chat</span>
          {loading && (
            <div className="flex items-center gap-1 ml-2">
              <span className="size-1.5 rounded-full bg-indigo-500 animate-pulse" />
              <span className="text-[10px] text-indigo-500 font-medium">thinking...</span>
            </div>
          )}
        </div>

        {/* Messages Area */}
        <div
          ref={scrollRef as any}
          className="flex-1 overflow-y-auto"
        >
          {messages.length === 0 ? (
            <WelcomeScreen stats={stats} statsLoading={statsLoading} onQuickPrompt={sendMessage} />
          ) : (
            <div className="flex flex-col gap-6 px-5 py-6">
              {messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  msg={msg}
                  onRetry={msg.isError ? retryLastMessage : undefined}
                />
              ))}
              {loading && <TypingIndicator />}
            </div>
          )}
        </div>

        {/* Input Bar - sticky bottom */}
        <div className="shrink-0 border-t bg-background">
          <form onSubmit={handleSubmit} className="flex items-center gap-2 px-5 py-3">
            <Input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi AI về doanh thu, sản phẩm, đơn hàng..."
              disabled={loading}
              className="flex-1 bg-muted/40"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage(input);
                }
              }}
            />
            <Button
              type="submit"
              disabled={loading || !input.trim()}
              size="icon"
              className="shrink-0 size-9"
            >
              {loading ? (
                <RefreshCw className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
