import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { PopupSheet } from "@/components/ui/popup-sheet";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useBunkStore } from "@/stores/bunk-store";
import type { CourseBunkData } from "@/types";
import { Toast } from "@/components/shared/ui/molecules/toast";
import {
  buildBunkTransferRows,
  normalizeSlot,
  parseBunkDateToIso,
  parseTransferRows,
  rowsToCsv,
  rowsToExcelXml,
  type BunkTransferScope,
} from "@/utils/bunk-transfer";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatDayMonthYear } from "@/utils/date-format";
import { copyText } from "@/utils/copy-text";
import * as Clipboard from "expo-clipboard";
import * as DocumentPicker from "expo-document-picker";
import { readAsStringAsync } from "expo-file-system/legacy";
import { exportFile } from "@/services/export-file";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  TextInput,
  View,
} from "react-native";
import { appFont, Text } from "@/components/ui/text";

interface BunkTransferModalProps {
  onClose: () => void;
  scope: BunkTransferScope;
  courses: CourseBunkData[];
}

function MiniActionButton(props: {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const theme = useColorScheme() === "dark" ? Colors.dark : Colors.light;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={props.disabled}
      className="min-h-14 flex-row items-center gap-3 rounded-xl px-4 py-2 active:opacity-70"
      style={{ backgroundColor: theme.group, opacity: props.disabled ? 0.55 : 1 }}
      onPress={props.onPress}
    >
      {props.loading
        ? <ActivityIndicator size="small" color={theme.amberInk} />
        : <Ionicons name={props.icon} size={20} color={theme.amberInk} />}
      <Text className="shrink text-sm font-medium" style={{ color: theme.text }}>{props.title}</Text>
    </Pressable>
  );
}

export const BunkTransferModal = ({
  onClose,
  scope,
  courses,
}: BunkTransferModalProps) => {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const theme = isDark ? Colors.dark : Colors.light;

  const [inputText, setInputText] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [busyAction, setBusyAction] = useState<
    | null
    | "export-csv"
    | "export-excel"
    | "copy"
    | "import-file"
    | "import-clipboard"
    | "import-paste"
  >(null);
  const [activeSubTab, setActiveSubTab] = useState<"export" | "import">("export");
  const [pendingImport, setPendingImport] = useState<{ message: string; apply: () => void } | null>(null);

  const { addBunk, markAsDutyLeave, removeDutyLeave } = useBunkStore();

  const showToast = (
    message: string,
    type: "default" | "success" | "error" | "warning" | "info" = "default",
  ) => {
    Toast.show(message, { type, position: "top" });
  };

  const rows = useMemo(
    () => buildBunkTransferRows(courses, scope),
    [courses, scope],
  );
  const title = scope === "duty-leave" ? "Duty leave" : "All bunks";

  const handleExportCsv = async () => {
    if (rows.length === 0) {
      showToast("Nothing to export.", "info");
      return;
    }
    setIsBusy(true);
    setBusyAction("export-csv");
    try {
      await exportFile(rowsToCsv(rows), `bunkialo-${scope}.csv`, "text/csv");
      showToast("Exported CSV.", "success");
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Could not export CSV. Please try again.";
      showToast(message, "error");
    } finally {
      setIsBusy(false);
      setBusyAction(null);
    }
  };

  const handleExportExcel = async () => {
    if (rows.length === 0) {
      showToast("Nothing to export.", "info");
      return;
    }
    setIsBusy(true);
    setBusyAction("export-excel");
    try {
      await exportFile(
        rowsToExcelXml(rows),
        `bunkialo-${scope}.xls`,
        "application/vnd.ms-excel",
      );
      showToast("Exported Excel.", "success");
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Could not export Excel file. Please try again.";
      showToast(message, "error");
    } finally {
      setIsBusy(false);
      setBusyAction(null);
    }
  };

  const handleCopy = async () => {
    if (rows.length === 0) {
      showToast("Nothing to copy.", "info");
      return;
    }
    setIsBusy(true);
    setBusyAction("copy");
    try {
      if (await copyText(rowsToCsv(rows))) {
        showToast("Copied to clipboard.", "success");
      } else {
        showToast("Copy failed.", "error");
      }
    } catch {
      showToast("Copy failed.", "error");
    } finally {
      setIsBusy(false);
      setBusyAction(null);
    }
  };

  const getCourseNameMap = () => {
    const map = new Map<string, CourseBunkData>();
    for (const course of courses) {
      const alias = (course.config?.alias ?? "").trim().toLowerCase();
      const name = course.courseName.trim().toLowerCase();
      if (alias) map.set(alias, course);
      if (name) map.set(name, course);
    }
    return map;
  };

  const handleApplyImport = (rawInput: string) => {
    const parsedRows = parseTransferRows(rawInput);
    if (parsedRows.length === 0) {
      showToast("No rows found.", "warning");
      return;
    }

    const courseNameMap = getCourseNameMap();

    type ImportOp =
      | {
          kind: "create";
          courseId: string;
          rowType: "DL" | "BUNK";
          dateIso: string;
          slot: string;
        }
      | { kind: "mark-dl"; courseId: string; bunkId: string }
      | { kind: "remove-dl"; courseId: string; bunkId: string };

    const ops: ImportOp[] = [];
    const destructiveRemovals: {
      courseName: string;
      date: string;
      slot: string;
    }[] = [];

    for (const row of parsedRows) {
      const course = courseNameMap.get(row.courseName.toLowerCase());
      if (!course) continue;

      const targetBunk = course.bunks.find((bunk) => {
        const bunkIsoDate = parseBunkDateToIso(bunk.date);
        if (!bunkIsoDate || bunkIsoDate !== row.date) return false;
        const bunkSlot = normalizeSlot(bunk.timeSlot);
        return bunkSlot === row.slot;
      });

      if (!targetBunk) {
        if (scope === "all-bunks") {
          ops.push({
            kind: "create",
            courseId: course.courseId,
            rowType: row.type,
            dateIso: row.date,
            slot: row.slot,
          });
        }
        continue;
      }

      // Desired DL state based on import scope.
      const shouldBeDl = scope === "duty-leave" ? true : row.type === "DL";

      if (shouldBeDl) {
        ops.push({
          kind: "mark-dl",
          courseId: course.courseId,
          bunkId: targetBunk.id,
        });
      } else {
        // Potentially destructive: removing existing DL markings.
        if (targetBunk.isDutyLeave) {
          destructiveRemovals.push({
            courseName: course.courseName,
            date: row.date,
            slot: row.slot,
          });
        }
        ops.push({
          kind: "remove-dl",
          courseId: course.courseId,
          bunkId: targetBunk.id,
        });
      }
    }

    const applyOps = () => {
      let matchedCount = 0;
      let createdCount = 0;

      for (const op of ops) {
        if (op.kind === "create") {
          const formattedDate = formatDayMonthYear(op.dateIso);
          addBunk(op.courseId, {
            date: formattedDate,
            description: "Imported bunk",
            timeSlot: op.slot,
            note: "",
            isDutyLeave: op.rowType === "DL",
            dutyLeaveNote: op.rowType === "DL" ? "Imported from transfer" : "",
            isMarkedPresent: false,
            presenceNote: "",
          });
          createdCount += 1;
          matchedCount += 1;
          continue;
        }

        if (op.kind === "mark-dl") {
          markAsDutyLeave(op.courseId, op.bunkId, "Imported from transfer");
          matchedCount += 1;
          continue;
        }

        removeDutyLeave(op.courseId, op.bunkId);
        matchedCount += 1;
      }

      if (matchedCount === 0) {
        showToast("No matching bunks found.", "info");
      } else if (createdCount > 0) {
        showToast(
          `Imported ${matchedCount} rows (created ${createdCount}).`,
          "success",
        );
      } else {
        showToast(`Imported ${matchedCount} rows.`, "success");
      }
    };

    if (destructiveRemovals.length > 0) {
      const example = destructiveRemovals[0];
      const message =
        destructiveRemovals.length === 1
          ? `This import will remove Duty Leave from 1 bunk.\n\nExample: ${example.courseName} on ${example.date} (${example.slot})`
          : `This import will remove Duty Leave from ${destructiveRemovals.length} bunks.\n\nExample: ${example.courseName} on ${example.date} (${example.slot})`;

      setPendingImport({ message, apply: applyOps });
      return;
    }

    applyOps();
  };

  const handleImportClipboard = async () => {
    setIsBusy(true);
    setBusyAction("import-clipboard");
    try {
      const text = await Clipboard.getStringAsync();
      handleApplyImport(text);
    } catch {
      showToast("Import failed: clipboard unreadable.", "error");
    } finally {
      setIsBusy(false);
      setBusyAction(null);
    }
  };

  const handleImportFile = async () => {
    setIsBusy(true);
    setBusyAction("import-file");
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["text/csv", "application/vnd.ms-excel", "text/plain"],
        copyToCacheDirectory: true,
      });

      if (result.canceled || result.assets.length === 0) return;
      const [asset] = result.assets;
      const content = asset.file ? await asset.file.text() : await readAsStringAsync(asset.uri);
      handleApplyImport(content);
    } catch {
      showToast("Import failed: could not read file.", "error");
    } finally {
      setIsBusy(false);
      setBusyAction(null);
    }
  };

  return (
    <PopupSheet onClose={onClose} title={title} icon={scope === "duty-leave" ? "briefcase-outline" : "calendar-outline"}>
      <KeyboardAwareScrollView
        bottomOffset={32}
        contentContainerClassName="gap-3 pb-5"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View className="flex-row gap-1 rounded-2xl p-1" style={{ backgroundColor: theme.group }}>
          {(["export", "import"] as const).map((tab) => (
            <Pressable
              key={tab}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === activeSubTab }}
              onPress={() => setActiveSubTab(tab)}
              className="min-h-11 flex-1 items-center justify-center rounded-xl"
              style={{ backgroundColor: tab === activeSubTab ? theme.amberSoft : "transparent" }}
            >
              <Text className="font-semibold" style={{ color: tab === activeSubTab ? theme.onAmber : theme.text }}>
                {tab === "export" ? "Export" : "Import"}
              </Text>
            </Pressable>
          ))}
        </View>

        {activeSubTab === "export" && (
          <View className="gap-2">
            <MiniActionButton
              title="Export CSV"
              icon="document-text-outline"
              onPress={handleExportCsv}
              disabled={isBusy}
              loading={busyAction === "export-csv"}
            />
            <MiniActionButton
              title="Export Excel"
              icon="grid-outline"
              onPress={handleExportExcel}
              disabled={isBusy}
              loading={busyAction === "export-excel"}
            />
            <MiniActionButton
              title="Copy to clipboard"
              icon="copy-outline"
              onPress={handleCopy}
              disabled={isBusy}
              loading={busyAction === "copy"}
            />
          </View>
        )}

        {activeSubTab === "import" && (
          <View className="gap-2">
            <MiniActionButton
              title="Import file"
              icon="cloud-upload-outline"
              onPress={handleImportFile}
              disabled={isBusy}
              loading={busyAction === "import-file"}
            />
            <MiniActionButton
              title="Clipboard"
              icon="clipboard-outline"
              onPress={handleImportClipboard}
              disabled={isBusy}
              loading={busyAction === "import-clipboard"}
            />

            <TextInput
              placeholder="Paste export here"
              placeholderTextColor={theme.textSecondary}
              multiline
              value={inputText}
              onChangeText={setInputText}
              className="min-h-[132px] w-full rounded-2xl border px-3 py-3 text-[13px]"
              style={{ ...appFont,
                borderColor: theme.border,
                color: theme.text,
                backgroundColor: theme.background,
                textAlignVertical: "top",
              }}
            />

            <MiniActionButton
              title="Import pasted data"
              icon="checkmark-circle-outline"
              onPress={() => {
                setBusyAction("import-paste");
                handleApplyImport(inputText);
                setBusyAction(null);
              }}
              disabled={isBusy || inputText.trim().length === 0}
              loading={busyAction === "import-paste"}
            />
          </View>
        )}
      </KeyboardAwareScrollView>
      {pendingImport && (
        <ConfirmModal
          visible
          title="Confirm import"
          message={pendingImport.message}
          confirmText="Import"
          variant="destructive"
          onCancel={() => setPendingImport(null)}
          onConfirm={() => {
            setPendingImport(null);
            pendingImport.apply();
          }}
        />
      )}
    </PopupSheet>
  );
};
