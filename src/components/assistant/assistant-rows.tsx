import { Toast } from "@/components/shared/ui/molecules/toast";
import { Text } from "@/components/ui/text";
import { Colors } from "@/constants/theme";
import { disconnect } from "@/services/assistant";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Fragment, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { addToClaude, AssistantLogo } from "./assistant-links";
import { ChatGptSteps } from "./chatgpt-steps";
import { CloudNote } from "./cloud-note";
import { useAssistantConnections } from "./use-assistant-connections";

type Theme = typeof Colors.light;

/** Claude and ChatGPT, then any other assistant the student connected. */
export function AssistantRows({ theme }: { theme: Theme }) {
  const { connections, forget } = useAssistantConnections();
  const [showsSteps, setShowsSteps] = useState(false);
  const [leaving, setLeaving] = useState<string | null>(null);

  const remove = async (name: string) => {
    setLeaving(name);
    try {
      // An assistant that was added twice holds two connections.
      const ids = (connections ?? []).filter(({ client }) => client === name).map(({ id }) => id);
      await Promise.all(ids.map((id) => disconnect(id)));
      forget(ids);
    } catch (error) {
      Toast.show(error instanceof Error ? error.message : "Could not disconnect. Try again.", { type: "error" });
    } finally {
      setLeaving(null);
    }
  };

  const known: { name: string; glow: string; icon: ReactNode; add?: () => void }[] = [
    { add: addToClaude, glow: "#D9775726", icon: <AssistantLogo name="claude" size={20} color="#D97757" />, name: "Claude" },
    { add: () => setShowsSteps(true), glow: "#10A37F26", icon: <AssistantLogo name="chatgpt" size={20} color={theme.text} />, name: "ChatGPT" },
  ];
  const others = [...new Set(connections?.map(({ client }) => client))].filter((client) => !known.some(({ name }) => name === client));
  const rows = [
    ...known,
    ...others.map((name) => ({ add: undefined, glow: `${Colors.accent}26`, icon: <Ionicons name="sparkles-outline" size={18} color={theme.amberInk} />, name })),
  ];

  return (
    <>
      {rows.map(({ add, glow, icon, name }, index) => {
        const connected = connections?.some(({ client }) => client === name) ?? false;
        return (
          <Fragment key={name}>
            {index > 0 ? <View className="ml-16 mr-4 h-px" style={{ backgroundColor: theme.sheetBorder }} /> : null}
            <View className="min-h-14 flex-row items-center gap-3 px-4 py-2.5">
              <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: glow }}>{icon}</View>
              <View className="flex-1 gap-0.5">
                <Text className="text-[15px] font-medium" numberOfLines={1} style={{ color: theme.text }}>{name}</Text>
                {connected ? <Text className="text-[13px] font-semibold leading-5" style={{ color: theme.goodInk }}>Connected</Text> : null}
              </View>
              {connected ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Disconnect ${name}`}
                  accessibilityState={{ busy: leaving === name, disabled: leaving !== null }}
                  className="h-9 min-w-[104px] items-center justify-center rounded-full border px-3.5 active:opacity-60"
                  disabled={leaving !== null}
                  style={{ borderColor: `${theme.dangerInk}55` }}
                  onPress={() => void remove(name)}
                >
                  {leaving === name
                    ? <ActivityIndicator size="small" color={theme.dangerInk} />
                    : <Text className="text-[13px] font-bold" style={{ color: theme.dangerInk }}>Disconnect</Text>}
                </Pressable>
              ) : connections && add ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Add to ${name}`}
                  className="h-9 justify-center rounded-full px-4 active:opacity-60"
                  style={{ backgroundColor: Colors.accent }}
                  onPress={add}
                >
                  <Text className="text-[13px] font-bold" style={{ color: Colors.dark.onAmber }}>Add</Text>
                </Pressable>
              ) : <ActivityIndicator size="small" color={theme.textSecondary} />}
            </View>
          </Fragment>
        );
      })}
      <CloudNote />
      {showsSteps ? <ChatGptSteps onClose={() => setShowsSteps(false)} /> : null}
    </>
  );
}
