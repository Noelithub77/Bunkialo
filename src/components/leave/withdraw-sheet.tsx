import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopupSheet } from "@/components/ui/popup-sheet";
import { useLeaveStore } from "@/stores/leave-store";
import { haptic } from "@/utils/haptics";
import { useState } from "react";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

const SHORTEST_REASON = 3;

/** The portal asks for a reason before it lets go of a request. */
export function WithdrawSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const withdraw = useLeaveStore((state) => state.withdraw);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string>();

  const submit = async () => {
    setBusy(true);
    const problem = await withdraw(id, reason);
    setBusy(false);
    haptic(problem ? "error" : "success");
    if (problem) setRefusal(problem);
    else onClose();
  };

  return (
    <PopupSheet title="Withdraw this leave?" onClose={() => !busy && onClose()}>
      <KeyboardAwareScrollView bottomOffset={90} keyboardShouldPersistTaps="handled">
        <Input
          accessibilityLabel="Reason" placeholder="Reason, such as plans changed" maxLength={300} autoFocus
          value={reason} onChangeText={setReason} error={refusal}
        />
        <Button
          className="mt-4" title="Withdraw" variant="danger" loading={busy}
          disabled={reason.trim().length < SHORTEST_REASON} onPress={() => void submit()}
        />
      </KeyboardAwareScrollView>
    </PopupSheet>
  );
}
