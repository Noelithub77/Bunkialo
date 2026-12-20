# How Bunkialo picks your timetable

For the even semester of 2026–27, the Android and web apps include the published timetables for semesters 4, 6 and 8. You can see fixed classes before your first attendance sync.

For example, `2024BCS023` gives **semester 6, computer science, batch 4**. Open **Timetable**, find a period marked **Choose**, and select the course and section you attend. Your choice applies to every meeting of that group during the week.

## Roll number and batch

Bunkialo reads the admission year, three-letter branch code and numeric suffix from your sign-in roll number. It ignores letter case, surrounding spaces and leading zeros in the suffix.

| Admission year | Semester | Computer science (`BCS`) and AI & data science (`BCD`) | Electronics (`BEC`) | Cyber security (`BCY`) |
| --- | --- | --- | --- | --- |
| 2023 | 8 | Automatic, batches 1–3 | Batch 1 | Batch 1 |
| 2024 | 6 | Automatic, batches 1–4 | Automatic, batches 1–4 | Choose batch 1 or 2 |
| 2025 | 4 | Automatic, batches 1–4 | Automatic, batches 1–4 | Batch 3 |

For automatic batches, divide the numeric suffix by the number of batches and add one to the remainder.

- **2023, three batches.** `(suffix % 3) + 1` puts roll 23 in batch 3 and roll 24 in batch 1.
- **2024 and 2025, four batches.** `(suffix % 4) + 1` puts roll 23 in batch 4 and roll 24 in batch 1.

A saved batch selection takes priority over the calculation. To use the automatic batch again, select it in settings.

The app opens a batch popup only when it needs your choice. If you dismiss it, tap the settings gear on the timetable. Where the institute published a single page, the app uses that page's batch number. The AI and data science branch uses the computer science pages in all three semesters.

## Electives and shared sections

Your timetable batch and a course section are separate choices. For instance, a batch 4 student can take Blockchain Technology and Applications in section B1 or B2. Check the instructor and room when the same course appears twice.

| Semester | Choices shown in the day view |
| --- | --- |
| 4 | Batch 4 students in `BCS` and `BCD` choose an `ICS222` section from B1–B3. Cyber security students choose a shared section from B1–B4. |
| 6 | Students in `BCS` and `BCD` choose open and science electives. Machine Learning follows their batch, even if they previously selected another section. Electronics students choose an electronics elective and a machine learning section. Cyber security students choose an open elective. |
| 8 | Students in `BCS` and `BCD` choose lab, department and open electives. All their periods are elective choices. Electronics students choose an open elective. Cyber security has a fixed schedule. |

Tap **Choose** in the day view to expand the options. Identify your elective by its name, instructor and room. For a shared section, select the section and room. Semester 4 cyber security has no published Tuesday row. Only the periods listed for the selected section appear, so gaps stay empty.

Until you choose, the alternatives stay in the day view. Only confirmed classes appear in **Up next**, the dashboard, calendar exports, widgets and the timetable you send to your watch.

## Change a selection or use attendance

Tap the settings icon in **Timetable** to change the source, semester, branch, batch or individual sections. Tap the branch and semester row to edit it. Changing the branch or semester clears the previous batch and section choices. **Clear selection** brings a group back to the day view. Tap the reset arrow and **Save** to restore the account’s default source, semester, branch and batch. This clears all elective and shared section choices. The day view offers them again, and the batch popup returns if the roll number alone cannot determine a batch. Closing without saving discards the draft.

If the year or branch is unsupported, or the roll number is incomplete, Bunkialo defaults to **Attendance**. This source infers recurring classes from attendance records. You can switch to **Even 2027** and choose a schedule manually, or switch back to attendance at any time. Both sources ignore old manually scheduled periods. Custom courses, attendance history, aliases, colours and credits stay in Bunks.

Choices are stored on this device for the signed-in account. Signing out or changing accounts clears the saved timetable choices.

## Updating the next semester

- Update the intake mapping and batch exceptions in [the timetable resolver](../src/utils/published-timetable.ts). The year mapping is specific to this term.
- Update the [course names](../src/data/timetable/courses.ts) and [semester 4](../src/data/timetable/semester-4.ts), [semester 6](../src/data/timetable/semester-6.ts) and [semester 8](../src/data/timetable/semester-8.ts) schedules. Preserve the printed start and end times, lab spans, section identifiers, instructors and rooms. The [extraction notes](../plan/even-2027-timetable/summary.md) describe the exceptions.
- Use a new term key for preferences in the [timetable store](../src/stores/timetable-store.ts) and update the source label in [settings](../src/components/timetable/timetable-setup.tsx). Reusing a section identifier across terms can silently select the wrong course.
- Run the [published schedule tests](../tests/unit/utils/published-timetable.test.ts) and the attendance fallback tests together.

```sh
pnpm exec vitest run tests/unit/utils/published-timetable.test.ts tests/unit/utils/timetable-inference.test.ts
```
