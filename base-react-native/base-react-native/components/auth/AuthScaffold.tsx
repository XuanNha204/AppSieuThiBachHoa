import { Icon } from "@/elements";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { Text } from "@/components/ui/LocalizedText";
import { Colors, Radius, Shadows, Sizes, Typography } from "@/utils";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

type AuthScaffoldProps = {
  eyebrow: string;
  title: string;
  description?: string;
  children: ReactNode;
};

export function AuthScaffold({ eyebrow, title, description, children }: AuthScaffoldProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.root}>
      <Image
        source={require("../../assets/photos/auth-background.jpg")}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={250}
      />
      <LinearGradient
        colors={["rgba(16,41,31,0.30)", "rgba(16,41,31,0.08)", "rgba(247,243,232,0.72)"]}
        locations={[0, 0.48, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.artOrb} />
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.flex}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.topRow}>
              <View style={styles.brandRow}>
                <View style={styles.brandMark}>
                  <Icon type="entypo" name="leaf" size={20} color={Colors.OnPrimary} />
                </View>
                <View>
                  <Text style={styles.brandName}>XuanNha Xanh</Text>
                  <Text style={styles.brandTagline}>Tươi lành cho mỗi mái nhà</Text>
                </View>
              </View>
              <LanguageSwitcher compact />
            </View>

            <View style={[styles.card, Shadows.floating]}>
              <View style={styles.cardAccent} />
              <Text style={styles.eyebrow}>{t(eyebrow).toUpperCase()}</Text>
              <Text accessibilityRole="header" style={styles.title}>{title}</Text>
              {description ? <Text style={styles.description}>{description}</Text> : null}
              <View style={styles.form}>{children}</View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.Background },
  flex: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "space-between",
    paddingHorizontal: Sizes.lg,
    paddingTop: Sizes.md,
    paddingBottom: Sizes.xl,
  },
  artOrb: {
    position: "absolute",
    top: -90,
    right: -70,
    width: 230,
    height: 230,
    borderRadius: 115,
    borderWidth: 34,
    borderColor: "rgba(211,154,47,0.26)",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Sizes.sm,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  brandMark: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.Primary,
    transform: [{ rotate: "-5deg" }],
  },
  brandName: { color: Colors.OnPrimary, fontFamily: Typography.heading, fontSize: 20 },
  brandTagline: { color: "rgba(255,255,255,0.82)", fontFamily: Typography.medium, fontSize: 11 },
  card: {
    overflow: "hidden",
    marginTop: 92,
    paddingHorizontal: Sizes.lg,
    paddingTop: Sizes.xl,
    paddingBottom: Sizes.lg,
    borderRadius: Radius.xl,
    backgroundColor: "rgba(255,252,245,0.97)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.8)",
  },
  cardAccent: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 86,
    height: 7,
    borderBottomRightRadius: 8,
    backgroundColor: Colors.Accent,
  },
  eyebrow: {
    color: Colors.Secondary,
    fontFamily: Typography.bold,
    fontSize: 11,
    letterSpacing: 1.8,
    marginBottom: 8,
  },
  title: { color: Colors.Text, fontFamily: Typography.display, fontSize: 34, lineHeight: 40 },
  description: {
    color: Colors.TextMuted,
    fontFamily: Typography.body,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 10,
  },
  form: { marginTop: Sizes.xl, gap: Sizes.md },
});
