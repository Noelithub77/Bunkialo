# Even semester 2026–27

- [chosen] Bundle the three supplied schedules locally. Default to semesters 8, 6 and 4 for the 2023, 2024 and 2025 intakes. Use the computer science pages for AI and data science.
- [chosen] For three batches in 2023 use `(roll suffix % 3) + 1`. For four batches in 2024 and 2025 use `(roll suffix % 4) + 1`. Keep saved overrides. Ask for the 2024 cyber security batch. Use the sole page for single-batch cohorts.
- [chosen] Keep the defaults editable. Ask for elective groups and shared sections separately. Only include listed periods for that section. Semester 4 cyber security has no Tuesday row.
- [chosen] Preserve attendance as a selectable backup and as the default outside known roll numbers. Retain manual classes and course overrides.
- [chosen] Use the day view for unresolved electives and sections. Only prompt automatically for a missing batch. Keep profile details inside timetable settings.
- [chosen] Fix the concurrent tab bar's invalid event prop if still present. The installed router exposes `emitter` for both tab events.

## Data checks

Poppler text positions were matched to each page’s day and period headers, including the extra 8:30 period for semester 6 cyber security. Adjacent shared lab periods on the semester 4 cyber security page use the corresponding section's lab span. Semester 8 double periods follow the printed span, with labs identified from practical hours. Identical pages reuse one schedule. A local check enumerated 734 combinations across the four branch codes, including every batch and section, with no overlapping classes.
