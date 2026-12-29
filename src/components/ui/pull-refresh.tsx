import { RefreshControl, type RefreshControlProps } from "react-native";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

/** The pull-down spinner. Android draws it on a white disc unless told otherwise. */
export function PullRefresh(props: RefreshControlProps) {
  const dark = useColorScheme() === "dark";
  const theme = dark ? Colors.dark : Colors.light;
  const color = dark ? Colors.accent : theme.text;
  return <RefreshControl {...props} tintColor={color} colors={[color]} progressBackgroundColor={theme.sheet} />;
}
