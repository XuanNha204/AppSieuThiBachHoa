import { Text } from "@/components/ui/LocalizedText";
import React, { useCallback, useRef, useState } from "react";
import {
  FlatList,
  StyleSheet,
  View,
} from "react-native";

import { Colors, Radius, Sizes, Typography } from "@/utils";
import { REQUEST_API, TProduct } from "@/utils/api/request";
import Markdown from "react-native-markdown-display";
import { v4 as uuidv4 } from "uuid";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ChatInputBar } from "./components/ChatInputBar";
import { ProductCarousel } from "./components/ProductCarousel";
import { QuickSuggestions } from "./components/QuickSuggestions";
import { TypingIndicator } from "./components/TypingIndicator";
import { showToast } from "@/components/ui/Toast";
import { translateText } from "@/i18n";
import { useTranslation } from "react-i18next";

// ── Types ────────────────────────────────────────────────────────────────────

type ProductWithFlags = TProduct & { lowStock?: boolean; cheapPrice?: boolean };

type TMessage = {
  id: string;
  type: "text" | "product_list" | "typing";
  text?: string;
  products?: ProductWithFlags[];
  fromMe: boolean;
  error?: boolean;
};

// ── Quick suggestions ────────────────────────────────────────────────────────

const QUICK_SUGGESTIONS = [
  "Tôi có 400k, chọn nguyên liệu cho bữa tối",
  "Đồ uống có gì?",
  "Thịt có những loại nào?",
  "Gợi ý bữa tối cho 3 người",
  "Có rau củ gì tươi không?",
];

// ── Component ────────────────────────────────────────────────────────────────

export function Chat() {
  const { i18n } = useTranslation();
  const appLanguage = i18n.language === "en" ? "en" : "vi";
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [inputText, setInputText] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [messages, setMessages] = useState<TMessage[]>([
    {
      id: uuidv4(),
      type: "text",
      text: "Xin chào! Em là trợ lý mua sắm của XuanNha Xanh. Anh/chị cần tìm gì hôm nay ạ?",
      fromMe: false,
    },
  ]);

  const cartMutation = useMutation({
    mutationFn: (productId: string) =>
      REQUEST_API.addProductToCart({ productId, quantity: 1 }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cart"] });
    },
    onError: () => {
      showToast("Thêm vào giỏ hàng thất bại", "error");
    },
  });

  const flatListRef = useRef<FlatList<TMessage>>(null);

  // ── Send message ─────────────────────────────────────────────────────────

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;

      setShowSuggestions(false);
      setInputText("");

      // Add user message
      const userMsg: TMessage = {
        id: uuidv4(),
        type: "text",
        text: trimmed,
        fromMe: true,
      };

      // Add typing indicator
      const typingId = uuidv4();
      const typingMsg: TMessage = {
        id: typingId,
        type: "typing",
        fromMe: false,
      };

      setMessages((prev) => [...prev, userMsg, typingMsg]);
      setLoading(true);

      // Scroll to bottom
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);

      try {
        const result = await REQUEST_API.chat(trimmed, appLanguage);

        // Budget-agent actions are executed and stock-validated by the backend.
        if (result.agent?.items.length) {
          await queryClient.invalidateQueries({ queryKey: ["cart"] });
          const toastType =
            result.agent.status === "partial" ? "info" : "success";
          showToast(
            `AI đã thêm ${result.agent.items.length} sản phẩm vào giỏ hàng`,
            toastType,
          );
        } else if (result.addToCart) {
          // Keep explicit commands such as "thêm sữa" backward-compatible.
          try {
            await cartMutation.mutateAsync(result.addToCart.productId);
            showToast(
              `Đã thêm "${result.addToCart.productName}" vào giỏ hàng`,
              "success",
            );
          } catch {
            // The mutation already displays a failure toast.
          }
        }

        // Remove typing indicator and add AI response
        setMessages((prev) => {
          const withoutTyping = prev.filter((m) => m.id !== typingId);
          const aiMessages: TMessage[] = [];

          // Text reply
          if (result.reply) {
            aiMessages.push({
              id: uuidv4(),
              type: "text",
              text: result.reply,
              fromMe: false,
            });
          }

          // Product cards
          if (result.products?.length > 0) {
            aiMessages.push({
              id: uuidv4(),
              type: "product_list",
              products: result.products,
              fromMe: false,
            });
          }

          // Fallback if nothing
          if (aiMessages.length === 0) {
            aiMessages.push({
              id: uuidv4(),
              type: "text",
              text: "Em chưa nhận được câu trả lời rõ ràng, bạn hỏi lại giúp em nha?",
              fromMe: false,
            });
          }

          return [...withoutTyping, ...aiMessages];
        });
      } catch (error) {
        console.log("Chat error:", error);
        setMessages((prev) => {
          const withoutTyping = prev.filter((m) => m.id !== typingId);
          return [
            ...withoutTyping,
            {
              id: uuidv4(),
              type: "text",
              text: "Xin lỗi, em đang gặp trục trặc kết nối. Bạn thử gửi lại nha.",
              fromMe: false,
              error: true,
            },
          ];
        });
      } finally {
        setLoading(false);
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 200);
      }
    },
    [appLanguage, cartMutation, loading, queryClient]
  );

  // ── Image picked handler ─────────────────────────────────────────────────

  const handleImagePicked = useCallback(
    (uri: string) => {
      // Send as text message for now (full image AI analysis requires backend support)
      sendMessage("Tìm sản phẩm tương tự ảnh này");
    },
    [sendMessage]
  );

  // ── Render message ───────────────────────────────────────────────────────

  const renderMessage = useCallback(({ item }: { item: TMessage }) => {
    // Typing indicator
    if (item.type === "typing") {
      return (
        <View style={styles.msgRow}>
          <TypingIndicator />
        </View>
      );
    }

    // Product carousel
    if (item.type === "product_list" && item.products?.length) {
      return (
        <View style={styles.productMsgRow}>
          <ProductCarousel products={item.products} />
        </View>
      );
    }

    // Text message
    const isMe = item.fromMe;
    return (
      <View style={[styles.msgRow, isMe && styles.msgRowMe]}>
        <View
          style={[
            styles.bubble,
            isMe ? styles.bubbleMe : styles.bubbleBot,
            item.error && styles.bubbleError,
          ]}
        >
          {isMe ? (
            <Text style={styles.textMe}>{item.text}</Text>
          ) : (
            <Markdown
              style={{
                body: { fontSize: 14, color: Colors.Text, lineHeight: 21, fontFamily: Typography.body },
                strong: { fontFamily: Typography.bold, color: Colors.Text },
                em: { fontStyle: "italic", color: Colors.TextMuted },
              }}
            >
              {translateText(item.text || "")}
            </Markdown>
          )}
        </View>
        {item.error && (
          <Text style={styles.errorHint}>
            (Có thể do lỗi mạng, thử gửi lại nhé)
          </Text>
        )}
      </View>
    );
  }, []);

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={renderMessage}
        contentContainerStyle={styles.listContent}
        onContentSizeChange={() =>
          flatListRef.current?.scrollToEnd({ animated: false })
        }
        showsVerticalScrollIndicator={false}
        ListFooterComponent={
          showSuggestions ? (
            <QuickSuggestions
              suggestions={QUICK_SUGGESTIONS}
              onPress={sendMessage}
              disabled={loading}
            />
          ) : null
        }
      />

      <ChatInputBar
        value={inputText}
        onChangeText={setInputText}
        onSend={() => sendMessage(inputText)}
        onImagePicked={handleImagePicked}
        loading={loading}
      />
    </View>
  );
}

// ── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.Background,
  },
  listContent: {
    paddingHorizontal: Sizes.sm,
    paddingTop: Sizes.sm,
    paddingBottom: Sizes.xs,
  },
  msgRow: {
    alignSelf: "flex-start",
    maxWidth: "85%",
    marginVertical: 3,
  },
  msgRowMe: {
    alignSelf: "flex-end",
  },
  productMsgRow: {
    alignSelf: "flex-start",
    width: "100%",
    marginVertical: 4,
  },
  bubble: {
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleMe: {
    backgroundColor: Colors.Primary,
    borderBottomRightRadius: 4,
  },
  bubbleBot: {
    backgroundColor: Colors.Surface,
    borderBottomLeftRadius: 4,
  },
  bubbleError: {
    backgroundColor: Colors.ErrorBg,
    borderColor: Colors.Error,
    borderWidth: 1,
  },
  textMe: {
    color: "#fff",
    fontSize: 14,
    lineHeight: 20,
    fontFamily: Typography.body,
  },
  errorHint: {
    fontSize: 11,
    color: Colors.Error,
    marginTop: 2,
    textAlign: "right",
  },
});
