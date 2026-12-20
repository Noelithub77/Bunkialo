import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopupSheet } from "@/components/ui/popup-sheet";
import { useState } from "react";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

interface AttendanceNoteModalProps {
  kind: "presence" | "duty-leave";
  visible: boolean;
  onClose: () => void;
  onConfirm: (note: string) => void;
}

export function AttendanceNoteModal({ kind, visible, onClose, onConfirm }: AttendanceNoteModalProps) {
  const [note, setNote] = useState("");
  const present = kind === "presence";

  function close() {
    setNote("");
    onClose();
  }

  return (
    <PopupSheet
      visible={visible}
      title={present ? "Mark as present" : "Full-day duty leave"}
      icon={present ? "checkmark-circle-outline" : "briefcase-outline"}
      onClose={close}
    >
      <KeyboardAwareScrollView bottomOffset={32} keyboardShouldPersistTaps="handled">
        <Input
          label="Reason"
          placeholder={present ? "Attendance not updated" : "College event"}
          value={note}
          onChangeText={setNote}
          autoFocus
        />
        <Button
          className="mt-4"
          title={present ? "Mark present" : "Mark duty leave"}
          onPress={() => {
            onConfirm(note);
            close();
          }}
        />
      </KeyboardAwareScrollView>
    </PopupSheet>
  );
}
