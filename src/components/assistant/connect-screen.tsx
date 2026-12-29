import { Toast } from "@/components/shared/ui/molecules/toast";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { answerConnect, disconnect, getConnectRequest, getConnections } from "@/services/assistant";
import { useAuthStore } from "@/stores/auth-store";
import { ADD_TO_CLAUDE_URL, MCP_ADDRESS } from "@/utils/assistant-routes";
import { copyText } from "@/utils/copy-text";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, View } from "react-native";
import type { AssistantConnection, ConnectRequest } from "../../../shared/assistant";
import { AssistantPage, Facts, useTheme } from "./assistant-page";

const messageOf = (error: unknown) => error instanceof Error ? error.message : "Something went wrong. Try again.";

/** An assistant sent the student here to ask for access. */
function AllowAssistant({ query }: { query: string }) {
  const theme = useTheme();
  const roll = useAuthStore((state) => state.username);
  const [request, setRequest] = useState<ConnectRequest | null>(null);
  const [error, setError] = useState("");
  const [answering, setAnswering] = useState<"allow" | "cancel" | null>(null);

  useEffect(() => {
    let active = true;
    getConnectRequest(query)
      .then((found) => { if (active) setRequest(found); })
      .catch((failure: unknown) => { if (active) setError(messageOf(failure)); });
    return () => { active = false; };
  }, [query]);

  const answer = async (allow: boolean) => {
    setAnswering(allow ? "allow" : "cancel");
    setError("");
    try {
      window.location.assign((await answerConnect(query, allow)).redirectTo);
    } catch (failure) {
      setError(messageOf(failure));
      setAnswering(null);
    }
  };

  if (!request) {
    return (
      <AssistantPage title={error ? "This link does not work" : "Connecting"}>
        {error
          ? <Text accessibilityRole="alert" className="text-center text-[15px] leading-[21px]" style={{ color: theme.textSecondary }}>{error}</Text>
          : <ActivityIndicator color={theme.amberInk} />}
      </AssistantPage>
    );
  }
  return (
    <AssistantPage title={`Allow ${request.client}?`} pills={[request.destination, ...(roll ? [roll.toUpperCase()] : [])]}>
      <Facts
        rows={[
          { icon: "eye-outline", text: "Sees your attendance, leaves, classes, assignments and files" },
          { icon: "hand-left-outline", text: "Asks you every time before it submits work or sends a leave" },
        ]}
      />
      {error ? <Text accessibilityRole="alert" style={{ color: theme.dangerInk }}>{error}</Text> : null}
      <View className="w-full gap-2">
        <Button title="Allow" onPress={() => void answer(true)} loading={answering === "allow"} disabled={answering !== null} />
        <Button title="Cancel" variant="ghost" onPress={() => void answer(false)} loading={answering === "cancel"} disabled={answering !== null} />
      </View>
    </AssistantPage>
  );
}

/** Opened from Settings: the address to add, and who already has access. */
function ManageAssistants() {
  const theme = useTheme();
  const [connections, setConnections] = useState<AssistantConnection[] | null>(null);

  useEffect(() => {
    let active = true;
    getConnections()
      .then((found) => { if (active) setConnections(found); })
      .catch((failure: unknown) => Toast.show(messageOf(failure), { type: "error" }));
    return () => { active = false; };
  }, []);

  const remove = async (id: string) => {
    try {
      await disconnect(id);
      setConnections((current) => current?.filter((connection) => connection.id !== id) ?? null);
    } catch (failure) {
      Toast.show(messageOf(failure), { type: "error" });
    }
  };

  return (
    <AssistantPage title="Use Bunkialo in your AI">
      <Button className="w-full" title="Add to Claude" onPress={() => void Linking.openURL(ADD_TO_CLAUDE_URL)} />
      <Text className="text-center text-[15px] leading-[21px]" style={{ color: theme.textSecondary }}>
        For ChatGPT, add this address yourself
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Copy address"
        className="w-full flex-row items-center justify-between gap-3 rounded-full border px-5 py-3.5"
        style={{ borderColor: theme.border }}
        onPress={() => void copyText(MCP_ADDRESS).then((copied) => copied && Toast.show("Copied", { type: "success" }))}
      >
        <Text className="flex-1 text-[15px] font-semibold" numberOfLines={1} style={{ color: theme.text }}>{MCP_ADDRESS.replace("https://", "")}</Text>
        <Ionicons name="copy-outline" size={18} color={theme.amberInk} />
      </Pressable>
      {connections?.length ? (
        <View className="w-full gap-3 rounded-3xl border p-5" style={{ borderColor: theme.border }}>
          {connections.map(({ client, id }) => (
            <View key={id} className="flex-row items-center justify-between gap-3">
              <Text className="flex-1 text-[15px] font-semibold" numberOfLines={1} style={{ color: theme.text }}>{client}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Disconnect ${client}`} onPress={() => void remove(id)}>
                <Text className="text-[14px] font-semibold" style={{ color: theme.dangerInk }}>Disconnect</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </AssistantPage>
  );
}

export function ConnectScreen() {
  // Read once, so the request stays the same while the student decides.
  const [query] = useState(() => window.location.search);
  return new URLSearchParams(query).has("client_id") ? <AllowAssistant query={query} /> : <ManageAssistants />;
}
