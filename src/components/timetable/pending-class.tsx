import { useTimetableStore } from "@/stores/timetable-store";
import type { PendingPeriod } from "@/utils/published-timetable";
import { useState } from "react";
import { View } from "react-native";
import { ElectiveCard } from "./elective-card";

export function PendingClass({ period }: { period: PendingPeriod }) {
  const [open, setOpen] = useState(false);
  const { group } = period;
  return (
    <View className="ml-0.5 flex-1">
      <ElectiveCard
        group={group}
        // A shared section covers several courses, so name the one in this period.
        hint={group.id === "shared" ? [...period.courses.keys()].join(", ") : undefined}
        open={open}
        onToggle={() => setOpen(!open)}
        onSelect={(section) => {
          if (!section) return;
          const { even2027, savePreferences } = useTimetableStore.getState();
          savePreferences({ ...even2027, sections: { ...even2027.sections, [group.id]: section } });
        }}
      />
    </View>
  );
}
