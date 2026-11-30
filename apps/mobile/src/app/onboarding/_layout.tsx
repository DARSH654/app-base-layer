import { Stack } from "expo-router";
import { useColorScheme } from "@/hooks/use-color-scheme";

export default function OnboardingLayout() {
  const isDark = useColorScheme() === "dark";

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        gestureEnabled: true,
        gestureDirection: "horizontal",
        contentStyle: {
          backgroundColor: isDark ? "#09090b" : "#f8fafc",
        },
      }}
    />
  );
}

