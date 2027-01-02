# Even semester 2026–27

- [chosen] Bundle the three supplied schedules locally. Default to semesters 8, 6 and 4 for the 2023, 2024 and 2025 intakes. Use the computer science pages for AI and data science.
- [chosen] For three batches in 2023 use `(roll suffix % 3) + 1`. For four batches in 2024 and 2025 use `(roll suffix % 4) + 1`. Keep saved overrides. Ask for the 2024 cyber security batch. Use the sole page for single-batch cohorts.
- [chosen] Keep the defaults editable. Ask for elective groups and shared sections separately. Only include listed periods for that section. Semester 4 cyber security has no Tuesday row.
- [chosen] Preserve attendance as a selectable backup and as the default outside known roll numbers. Remove manual slots and schedule overrides. Keep custom courses and attendance history in Bunks.
- [chosen] Use the day view for unresolved electives and sections. During setup, only prompt automatically for a missing batch. Keep profile details inside timetable settings.
- [chosen] Fix the concurrent tab bar's invalid event prop if still present. The installed router exposes `emitter` for both tab events.
- [chosen] Keep the term, intake rules, branches, courses and all three schedules in `src/data/timetable.ts`. Keep account resolution and elective filtering in `src/utils/published-timetable.ts`. The data migration leaves device sync and watch templates separate.

## Semester 2

- [chosen] The 2026 intake uses `(roll suffix % 5) + 1` in every branch. Maths and computing is `BMC`. Cyber security shares the computer science pages.
- [chosen] Batch 5 picks its `CAC121` and `MAC121` sections separately, because the page lists them as separate groups.
- [chosen] First years follow their own calendar: classes from 4 Jan to 8 Apr 2027.
- [chosen] Follow the printed rooms. `AC-302` is in old acad, because semester 2 uses `BC-302` at the same hours.
- "Adjunct 1 (TBD)" is kept as "To be announced". Weekly hours for every course were checked against the printed L-T-P.
- The calendar counts Sat 13 Feb and Sat 13 Mar as teaching days but does not say which weekday's classes run, so the app shows none.

## Class status

- [chosen] Keep the current class first in **Up next** until it ends. Show one green “Now” and dot, matching the soft green glow in the top-right corner of that card. Keep the course colour on both cards and give the day label the remaining row width to avoid clipping. Keep separate lecture and lab periods even when their course names match.

## Data checks

Poppler text positions were matched to each page’s day and period headers, including the extra 8:30 period for semester 6 cyber security. Adjacent shared lab periods on the semester 4 cyber security page use the corresponding section's lab span. Semester 8 double periods follow the printed span, with labs identified from practical hours. Identical pages reuse one schedule. With Machine Learning assigned by batch in semester 6 computer science and AI and data science, a local check enumerated 350 combinations across the four branch codes, including every batch and section, with no overlapping classes.

## Attendance changes

- [chosen] Compare original attendance times against the confirmed published timetable locally. Ignore reporting shifts of up to 30 minutes. Ask before changing any recurring class and let the student revisit saved decisions.
- [chosen] Suggest reciprocal exchanges within one week and repeated moves to the same weekday and time in two distinct weeks. Show the prompt on Timetable and retain decisions in its gear menu.
- Sync appends current courses after retained terms. Match the last entry for each course code so a previous semester cannot supply the current course identity.
- Keep attendance inference, manual course tracking, lunch breaks and unresolved choices separate. Verify the result through the shared slot list used by the dashboard, exports and watch sync.
