import { TouchableOpacity } from "@/components/ui/LocalizedPressables";
import { Text } from "@/components/ui/LocalizedText";
import React from "react";
import { StyleSheet, View } from "react-native";
import { Colors, Radius, Shadows, Typography } from "@/utils";
import { Icon } from "@/elements";

// ── Icon SVGs (inline, no emoji) ────────────────────────────────────────────

function EmptyIcon({ type, name }: { type: any; name: string }) {
  return (
    <View style={iconStyles.container}>
      <View style={iconStyles.circle}>
        <Icon type={type} name={name} size={32} color={Colors.Primary} />
      </View>
    </View>
  );
}

const CartIcon = () => <EmptyIcon type="feather" name="shopping-cart" />;
const OrderIcon = () => <EmptyIcon type="feather" name="package" />;
const SearchIcon = () => <EmptyIcon type="feather" name="search" />;
const HeartIcon = () => <EmptyIcon type="feather" name="heart" />;
const AIIcon = () => <EmptyIcon type="feather" name="message-circle" />;
const CategoryIcon = () => <EmptyIcon type="feather" name="grid" />;

const iconStyles = StyleSheet.create({
  container: { alignItems: "center", justifyContent: "center" },
  circle: {
    width: 82,
    height: 82,
    borderRadius: 28,
    backgroundColor: Colors.PrimarySoft,
    borderWidth: 1,
    borderColor: Colors.Border,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-4deg" }],
  },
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
            <Icon type="feather" name="package" size={32} color={Colors.Primary} />
          </View>
        )}
      </View>
      <Text style={styles.title}>{title}</Text>
      {description && <Text style={styles.description}>{description}</Text>}
      {action && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={action.label}
          style={[styles.button, Shadows.soft]}
          onPress={action.onPress}
          activeOpacity={0.75}
        >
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
      description="Lưu sản phẩm bạn thích bằng cách nhấn biểu tượng tim trên sản phẩm."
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
    fontFamily: Typography.heading,
    color: Colors.Text,
    textAlign: "center",
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: Colors.TextMuted,
    fontFamily: Typography.body,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  button: {
    minHeight: 48,
    justifyContent: "center",
    backgroundColor: Colors.Secondary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: Radius.md,
  },
  buttonText: {
    color: "#fff",
    fontFamily: Typography.semibold,
    fontSize: 15,
  },
});
