import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Colors, Sizes } from "@/utils";

// ── Icon SVGs (inline, no emoji) ────────────────────────────────────────────

function CartIcon() {
  return (
    <View style={iconStyles.container}>
      <View style={iconStyles.circle}>
        <Text style={iconStyles.cartText}>🛒</Text>
      </View>
    </View>
  );
}

function OrderIcon() {
  return (
    <View style={iconStyles.container}>
      <View style={iconStyles.circle}>
        <Text style={iconStyles.cartText}>📦</Text>
      </View>
    </View>
  );
}

function SearchIcon() {
  return (
    <View style={iconStyles.container}>
      <View style={iconStyles.circle}>
        <Text style={iconStyles.cartText}>🔍</Text>
      </View>
    </View>
  );
}

function HeartIcon() {
  return (
    <View style={iconStyles.container}>
      <View style={iconStyles.circle}>
        <Text style={iconStyles.cartText}>❤️</Text>
      </View>
    </View>
  );
}

function AIIcon() {
  return (
    <View style={iconStyles.container}>
      <View style={iconStyles.circle}>
        <Text style={iconStyles.cartText}>🤖</Text>
      </View>
    </View>
  );
}

function CategoryIcon() {
  return (
    <View style={iconStyles.container}>
      <View style={iconStyles.circle}>
        <Text style={iconStyles.cartText}>🏷️</Text>
      </View>
    </View>
  );
}

const iconStyles = StyleSheet.create({
  container: { alignItems: "center", justifyContent: "center" },
  circle: { width: 72, height: 72, borderRadius: 36, backgroundColor: "#FFF0ED", alignItems: "center", justifyContent: "center" },
  cartText: { fontSize: 32 },
});

// ── Pre-built empty states ──────────────────────────────────────────────────

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    onPress: () => void;
  };
  style?: object;
}

export function EmptyState({ icon, title, description, action, style }: EmptyStateProps) {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.iconWrapper}>
        {icon ?? (
          <View style={iconStyles.circle}>
            <Text style={iconStyles.cartText}>📦</Text>
          </View>
        )}
      </View>
      <Text style={styles.title}>{title}</Text>
      {description && <Text style={styles.description}>{description}</Text>}
      {action && (
        <TouchableOpacity style={styles.button} onPress={action.onPress} activeOpacity={0.75}>
          <Text style={styles.buttonText}>{action.label}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ── Named presets ────────────────────────────────────────────────────────────

export function EmptyCart({ onExplore }: { onExplore?: () => void }) {
  return (
    <EmptyState
      icon={<CartIcon />}
      title="Giỏ hàng trống"
      description="Bạn chưa có sản phẩm nào trong giỏ hàng.\nHãy khám phá và thêm vào giỏ ngay!"
      action={onExplore ? { label: "Khám phá sản phẩm", onPress: onExplore } : undefined}
    />
  );
}

export function EmptyOrders({ onExplore }: { onExplore?: () => void }) {
  return (
    <EmptyState
      icon={<OrderIcon />}
      title="Chưa có đơn hàng nào"
      description="Bạn chưa có đơn hàng nào.\nĐặt hàng ngay để trải nghiệm mua sắm!"
      action={onExplore ? { label: "Mua sắm ngay", onPress: onExplore } : undefined}
    />
  );
}

export function EmptySearch({ query, onClear }: { query?: string; onClear?: () => void }) {
  return (
    <EmptyState
      icon={<SearchIcon />}
      title="Không tìm thấy kết quả"
      description={
        query
          ? `Không có sản phẩm nào phù hợp với "${query}"`
          : "Không có sản phẩm nào phù hợp"
      }
      action={onClear ? { label: "Xóa tìm kiếm", onPress: onClear } : undefined}
    />
  );
}

export function EmptyFavorites({ onExplore }: { onExplore?: () => void }) {
  return (
    <EmptyState
      icon={<HeartIcon />}
      title="Chưa có sản phẩm yêu thích"
      description="Lưu sản phẩm bạn thích bằng cách nhấn\nbiểu tượng tim ❤️ trên sản phẩm."
      action={onExplore ? { label: "Khám phá sản phẩm", onPress: onExplore } : undefined}
    />
  );
}

export function EmptyCategory({ categoryName }: { categoryName?: string }) {
  return (
    <EmptyState
      icon={<CategoryIcon />}
      title={`Chưa có sản phẩm`}
      description={
        categoryName
          ? `Danh mục "${categoryName}" hiện chưa có sản phẩm nào.\nChúng tôi sẽ cập nhật sớm nhất!`
          : "Danh mục này hiện chưa có sản phẩm nào.\nChúng tôi sẽ cập nhật sớm nhất!"
      }
    />
  );
}

export function EmptyAI({ onRetry }: { onRetry?: () => void }) {
  return (
    <EmptyState
      icon={<AIIcon />}
      title="AI không tìm thấy sản phẩm"
      description="Xin lỗi, hiện tại em chưa tìm được sản phẩm phù hợp.\nAnh/chị thử mô tả chi tiết hơn nhé!"
      action={onRetry ? { label: "Thử lại", onPress: onRetry } : undefined}
    />
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    paddingVertical: 48,
  },
  iconWrapper: {
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1a1a1a",
    textAlign: "center",
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: "#888",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  button: {
    backgroundColor: Colors.Primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  buttonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 15,
  },
});
