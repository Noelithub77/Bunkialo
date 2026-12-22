/** @jsxImportSource react */
import { Box, Column, Image, Row, Text } from "@expo/ui/jetpack-compose";
import {
  background,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  height,
  padding,
  paddingAll,
  size,
} from "@expo/ui/jetpack-compose/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { ScheduleWidgetProps } from "@/types";
import { buildMessWidgetProps } from "./data";

export const WidgetLayout = (
  props: ScheduleWidgetProps,
  environment: WidgetEnvironment & { width?: number; height?: number },
) => {
  "widget";
  const now = environment.date?.getTime() ?? Date.now();
  const local = new Date(now + props.utcOffsetMinutes * 60000);
  const midnight =
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) -
    props.utcOffsetMinutes * 60000;
  const meals = props.cards
    .map((card) => {
      const start = midnight +
        ((card.day - local.getUTCDay() + 7) % 7) * 86400000 +
        card.startMinute * 60000;
      const end = start + (card.endMinute - card.startMinute) * 60000;
      return { card, start, end };
    })
    .sort((a, b) => a.start - b.start);
  const selected =
    meals.find(({ start, end }) => now >= start && now < end) ??
    meals.find(({ start }) => start > now) ??
    meals[0];
  const widgetWidth = environment.width ?? 180;
  const widgetHeight = environment.height ?? 180;
  const compact = widgetWidth < 220 || widgetHeight < 180;
  const short = widgetHeight < 130;
  const inset = compact ? 12 : 16;
  const dark = environment.colorScheme === "dark";
  // Black or white, with the meal's glow drawn over it from the corner where the plate sits.
  const surface = dark ? "#000000" : "#FFFFFF";
  const ink = dark ? "#FAFAFA" : "#171717";
  const muted = dark ? "#A3A3A3" : "#525252";
  const gradient = dark ? selected?.card.darkBackgroundImage : selected?.card.lightBackgroundImage;
  const plate = selected?.card.plateImage;
  const plateSize = Math.round(Math.min(widgetWidth * 0.46, widgetHeight * 0.56));
  const dishSize = short ? 18 : compact ? 20 : 25;
  const dishLines = short ? 1 : 2;
  const rowHeight = compact ? 18 : 21;
  const freeHeight = widgetHeight - inset * 2 - 20 - dishSize * 1.3 * dishLines - 8;
  const items = selected?.card.items.slice(0, Math.max(0, Math.floor(freeHeight / rowHeight))) ?? [];
  return (
    <Box contentAlignment="bottomEnd" modifiers={[fillMaxSize(), cornerRadius(24), background(surface)]}>
      {gradient ? (
        <Image
          source={{ uri: gradient }}
          contentScale="crop"
          contentDescription={null}
          modifiers={[fillMaxSize()]}
        />
      ) : null}
      {plate ? (
        <Box modifiers={[padding(0, 0, 8, 8)]}>
          <Image
            source={{ uri: plate }}
            contentScale="fit"
            contentDescription={null}
            modifiers={[size(plateSize, plateSize)]}
          />
        </Box>
      ) : null}
      <Column modifiers={[fillMaxSize(), paddingAll(inset)]}>
        <Row>
          <Text color={ink} style={{ fontSize: compact ? 12 : 14, fontWeight: "500" }} maxLines={1}>
            {selected?.card.name ?? "Mess menu"}
          </Text>
          {selected ? (
            <Text color={muted} style={{ fontSize: compact ? 12 : 14 }} maxLines={1} modifiers={[padding(8, 0, 0, 0)]}>
              {selected.card.time}
            </Text>
          ) : null}
        </Row>
        <Text
          color={ink}
          style={{ fontSize: dishSize, fontWeight: "700" }}
          maxLines={dishLines}
          overflow="ellipsis"
          modifiers={[fillMaxWidth(), padding(0, 4, 0, 4)]}
        >
          {selected?.card.dish ?? ""}
        </Text>
        {Array.from({ length: Math.ceil(items.length / 8) }, (_, group) => (
          <Column key={group} modifiers={[fillMaxWidth(), padding(0, 0, plate ? Math.round(plateSize * 0.9) : 0, 0)]}>
            {items.slice(group * 8, group * 8 + 8).map((item, index) => (
              <Text
                key={`${group}-${index}`}
                color={muted}
                style={{ fontSize: compact ? 12 : 14 }}
                maxLines={1}
                overflow="ellipsis"
                modifiers={[fillMaxWidth(), height(rowHeight)]}
              >
                {item}
              </Text>
            ))}
          </Column>
        ))}
      </Column>
    </Box>
  );
};

export default createWidget<ScheduleWidgetProps>(
  "BunkialoMess",
  WidgetLayout,
  buildMessWidgetProps(),
);
