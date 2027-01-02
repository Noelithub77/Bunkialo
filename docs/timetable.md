# How Bunkialo picks your timetable

For the even semester of 2026–27, the Android and web apps include the published timetables for semesters 2, 4, 6 and 8. You can see fixed classes before your first attendance sync.

For example, `2024BCS023` gives **semester 6, computer science, batch 4**. Open **Timetable**, find a period marked **Choose**, and select the course and section you attend. Your choice applies to every meeting of that group during the week.

## Roll number and batch

Bunkialo reads the admission year, three-letter branch code and numeric suffix from your sign-in roll number. It ignores letter case, surrounding spaces and leading zeros in the suffix.

| Admission year | Semester | Computer science (`BCS`) and AI & data science (`BCD`) | Electronics (`BEC`) | Cyber security (`BCY`) |
| --- | --- | --- | --- | --- |
| 2023 | 8 | Automatic, batches 1–3 | Batch 1 | Batch 1 |
| 2024 | 6 | Automatic, batches 1–4 | Automatic, batches 1–4 | Choose batch 1 or 2 |
| 2025 | 4 | Automatic, batches 1–4 | Automatic, batches 1–4 | Batch 3 |
| 2026 | 2 | Automatic, batches 1–5 | Automatic, batches 1–5 | Automatic, batches 1–5 |

Maths and computing (`BMC`) began with the 2026 intake and also has automatic batches 1–5.

For automatic batches, divide the numeric suffix by the number of batches and add one to the remainder.

- **2023, three batches.** `(suffix % 3) + 1` puts roll 23 in batch 3 and roll 24 in batch 1.
- **2024 and 2025, four batches.** `(suffix % 4) + 1` puts roll 23 in batch 4 and roll 24 in batch 1.
- **2026, five batches.** `(suffix % 5) + 1` puts roll 23 in batch 4 and roll 25 in batch 1.

A saved batch selection takes priority over the calculation. To use the automatic batch again, select it in settings.

The app opens a batch popup only when it needs your choice. If you dismiss it, tap the settings gear on the timetable. Where the institute published a single page, the app uses that page's batch number. The AI and data science branch uses the computer science pages in every semester. In semester 2, so does cyber security.

## Electives and shared sections

Your timetable batch and a course section are separate choices. For instance, a batch 4 student can take Blockchain Technology and Applications in section B1 or B2. Check the instructor when the same course appears twice.

| Semester | Choices shown in the day view |
| --- | --- |
| 2 | Batch 5 students in `BCS`, `BCD` and `BCY` choose a section from B1–B4 for `CAC121` and another for `MAC121`. Everyone else has a fixed schedule. |
| 4 | Batch 4 students in `BCS` and `BCD` choose an `ICS222` section from B1–B3. Cyber security students choose a shared section from B1–B4. |
| 6 | Students in `BCS` and `BCD` choose two electives. Machine Learning follows their batch, even if they previously selected another section. Electronics students choose an electronics elective and a machine learning section. Cyber security students choose an open elective. |
| 8 | Students in `BCS` and `BCD` choose lab, department and open electives. All their periods are elective choices. Electronics students choose an open elective. Cyber security has a fixed schedule. |

Tap **Choose your elective** in the day view and pick your course and instructor. Settings shows the same picker. For a shared section, select the section and room. Semester 4 cyber security has no published Tuesday row. Only the periods listed for the selected section appear, so gaps stay empty.

Until you choose, the alternatives stay in the day view. Only confirmed classes appear in **Up next**, the dashboard, calendar exports, widgets and the timetable you send to your watch.

## Lunch breaks and faculty profiles

The green lunch divider uses the periods immediately before and after the lunch column in the published batch page. All batches in each semester share the same times. Semester 2 has lunch from 12 to 1 pm, semester 4 from 1 to 2 pm, semester 6 from 1:25 to 2:30 pm and semester 8 from 2 to 3 pm. A longer gap can include ordinary breaks on either side. Days without classes or pending choices stay empty. The attendance fallback has no published lunch period.

Lunch is a day-view divider. It stays out of class exports, reminders, widgets and watch sync. Check the lunch column on each batch page when updating `lunchPeriods`.

Tap an instructor’s name on a class or section to open their directory profile. Co-teachers have separate links. Match `facultyProfileIds` against each PDF’s full course legend when names overlap. Leave unlisted instructors such as Joms Antony as plain text until a matching directory entry exists.

## Weekly changes from attendance

When you open **Timetable**, Bunkialo compares completed attendance records on this device with your confirmed published classes. It ignores start times within 30 minutes of the scheduled start. It offers a change in two cases.

- **Swap classes** when two courses appear in each other’s periods in the same week.
- **Move class** when a course appears at the same new weekday and start time in two different weeks and the original period is clear.

The preview shows the original and proposed starts. Accepting changes the weekly schedule, including the dashboard, exports and future watch syncs. Class duration, room and instructor stay with the course. A change cannot occupy lunch, another class or a pending elective. If a later attendance entry shows the original time again, the app drops the unconfirmed suggestion.

**Keep original** leaves the timetable alone. Closing the prompt also leaves the timetable unchanged and saves the proposal for later. Revisit either choice under **Timetable → gear → Weekly changes** and tap **Save**. Decisions stay on the device for the signed-in account, semester, branch and batch. Resetting timetable setup clears them. Attendance history and Bunks stay intact.

## Change a selection or use attendance

Tap the settings icon in **Timetable** to change the source, semester, branch, batch or individual sections. Tap the branch and semester row to edit it. Changing the branch or semester clears the previous batch and section choices. **Clear selection** brings a group back to the day view. Tap the reset arrow and **Save** to restore the account’s default source, semester, branch and batch. This clears all elective and shared section choices. The day view offers them again, and the batch popup returns if the roll number alone cannot determine a batch. Closing without saving discards the draft.

If the year or branch is unsupported, or the roll number is incomplete, Bunkialo defaults to **Attendance**. This source infers recurring classes from attendance records. You can switch to **Even 2027** and choose a schedule manually, or switch back to attendance at any time. Both sources ignore old manually scheduled periods. Custom courses, attendance history, aliases, colours and credits stay in Bunks.

Choices are stored on this device for the signed-in account. Signing out or changing accounts clears the saved timetable choices.

## Updating the next semester

- First years have their own academic calendar. Put their teaching days in `semesterClasses` and tag events for one group with `semesters` in [the calendar data](../src/data/acad-cal.ts). Screens read it through `useStudentCalendar`, never from the data directly.
- Check that no room has two different classes at once across semesters. In January 2027 that showed `AC-302` and `BC-302` are separate rooms.
- Edit [the timetable data](../src/data/timetable.ts). Update the term identifier, label, attendance date range, intake years, semester and batch counts, branch mappings, courses and schedule pages together. The settings options use the same data.
- Preserve the printed start and end times, lab spans, section identifiers, instructors and rooms. The [extraction notes](../plan/even-2027-timetable/summary.md) describe the exceptions.
- Change [the resolver](../src/utils/published-timetable.ts) only when the selection rules change. Use a new term key for preferences in the [timetable store](../src/stores/timetable-store.ts). Reusing a section identifier across terms can silently select the wrong course.
- Run the [published schedule tests](../tests/unit/utils/published-timetable.test.ts) and the attendance fallback tests together.

```sh
pnpm exec vitest run tests/unit/utils/published-timetable.test.ts tests/unit/utils/timetable-inference.test.ts tests/unit/utils/timetable-changes.test.ts tests/unit/services/timetable-setup.test.ts
```
