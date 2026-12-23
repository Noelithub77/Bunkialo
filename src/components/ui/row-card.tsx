import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { Children, Fragment, type ReactNode } from "react";
import { View } from "react-native";

/** Rows in one outlined card, with a thin line between them. */
export function RowCard({ children }: { children: ReactNode }) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <View className="overflow-hidden rounded-xl border" style={{ borderColor: theme.border, backgroundColor: theme.background }}>
      {Children.toArray(children).map((row, index) => (
        <Fragment key={index}>
          {index > 0 && <View className="mx-3.5 h-px" style={{ backgroundColor: theme.border }} />}
          {row}
        </Fragment>
      ))}
    </View>
  );
}
