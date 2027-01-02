# AGENTS.md - Project Guide

## Project Overview

use pnpm as package manager; keep Expo workflows consistent
ALWAYS USE NATIVEWIND (TAILWIND FOR REACT NATIVE) and preffer it over stylesheets
**Bunkialo** - React Native (Expo) app that scrapes attendance and assignments from IIIT Kottayam Moodle LMS.

**LMS**: `https://lmsug24.iiitkottayam.ac.in`

**Key Features**: Secure auth, Dashboard with timeline, Attendance tracking, Bunk management, Timetable generation, Mess menu, Academic calendar, GPA calculator, Background refresh, Local notifications, Offline cache, ICS export.

## Supported Targets

- Android is the only native app target.
- Web/PWA is the iOS experience; support iPhone and iPad browsers and installed PWAs.
- The web app and the landing page (`bunkialo-landing/`) share `https://bunkialo.allpyq.in`. The Worker answers `/` with the app when the session cookie is present and with the landing page otherwise. `/home` is always the landing page, and the logo links there. Only a sign-in may create the session cookie.
- Static files skip the Worker and are free. Add a path to `runWorkerFirst` in `cloudflare.config.ts` only when code must answer it, and set headers in `public/_headers`.
- The web app uses Nunito everywhere and draws laptops at 105% (`src/web-styles.css`) and phones at 87.5% (`src/utils/page-scale.ts`). Use `useLayoutSize` when a position or size comes from the window.
- Pages and tabs move on the web as on Android, with browser transitions that stay smooth while a page loads: `src/components/navigation/root-stack.web.tsx` for pages and `useTabSlide` in `src/app/(tabs)/_layout.web.tsx` for tabs. Give a new root screen its look from `useStackLooks`.
- Do not build, publish, or add native iOS features unless the user explicitly changes this target policy.
- Publish Android updates locally for the latest Play Store runtime only. See [Publishing Android updates](#publishing-android-updates).
- Validate UI and notification work on Android and web. Android periodic background work has a 15-minute minimum and is OS-controlled; browser timers stop when the page is suspended, so closed-page web push needs server scheduling.

## Dark mode design

- Design for AMOLED displays. Use pure black (`#000000`) as the base for screens, cards, sheets and popups. Keep most of each surface black.
- Fade a soft accent gradient from an edge or behind a focal point into pure black. Avoid solid color fills across cards and gray or blue-tinted backgrounds.
- Separate content with spacing and readable text before outlines. On a card with a glow or photo use `RiseCard`: the light fades evenly into black and there is no outline. Only a plain `RiseCard` keeps a thin one. The leave and WiFi lines on the dashboard are soft `#141414` pills without an outline, because bare lines on black looked loose. Build long fades with `fadeStops`, because a few straight stops leave a band. Reserve stronger color for small accents, selected controls and status indicators. Pair status colors with a label or icon.
- Use soft gray for repeated details such as dish names and times. Keep titles brighter. In Upcoming, keep yellow date dots, soft category colors and muted event titles. Show the day once per group. Keep class and meal summaries independent from the event layout.
- The one yellow is `Colors.accent` (`#FFC562`), solid with dark ink (`onAmber`) on buttons and selected controls. Do not use darker yellow or brown fills on black.
- In attendance and leave, good news (approved, present, bunks left) is `goodInk`, a soft teal, never green.
- Keep light mode independent. Follow the Mess cards and About popup for examples of gradients over black.

## Tech Stack

- **Framework**: Expo SDK 58 + Expo Router (matching SDK)
- **Language**: TypeScript (strict, no `any`)
- **State**: Zustand + AsyncStorage
- **HTTP**: Axios with cookie interceptors
- **Parser**: htmlparser2
- **Storage**: expo-secure-store (credentials), AsyncStorage (cache)
- **Notifications**: expo-notifications
- **Calendar**: react-native-calendars, expo-calendar
- **Date Utils**: small helpers in `src/utils/clock.ts`, `date-format.ts` and `leave.ts`. `date-fns` is not installed.
- **UI**: react-native-paper (Material Design) + NativeWind (Tailwind)
- **Search**: fuse.js (fuzzy search)
- **Background tasks**: expo-background-task, expo-task-manager (portal notifications, dashboard)

## Project Structure

```
app/                    # Expo Router screens
  ├── _layout.tsx      # Root layout, auth routing
  ├── login.tsx        # Login screen
  ├── settings.tsx     # Settings screen
  ├── (fab-group)/     # Modal routes (acad-cal, campus-map, friends, gpa, more, rewind, wifix)
  ├── faculty/         # Faculty detail page
  │   └── [id].tsx     # Dynamic route for faculty details
  └── (tabs)/
      ├── index.tsx     # Dashboard - Timeline & Overdue assignments (Default)
      ├── attendance.tsx # Attendance list with bunk management
      ├── timetable.tsx # Published schedules and attendance fallback
      ├── faculty.tsx   # Faculty directory
      ├── mess.tsx      # Mess menu display
      └── _layout.tsx   # Tab navigator config

screens/                # Lazy-loaded screen bundles
  ├── acad-cal-screen.tsx
  ├── campus-map-screen.tsx
  ├── gpa-screen.tsx
  └── wifix-screen.tsx

components/            # React components organized by tab
  ├── acad-cal/
  ├── attendance/
  ├── campus-map/      # Floor drawings, route card and place picker
  ├── dashboard/
  ├── faculty/
  ├── leave/           # Leave tickets, day slider and confirmation (Leave segment in Bunks)
  ├── mess/
  ├── timetable/
  ├── wifix/           # WiFix log modal + exports
  ├── shared/
  ├── ui/
  ├── modals/
  ├── themed-text.tsx
  ├── themed-view.tsx
  ├── index.ts
  └── README.md

hooks/                 # Custom React hooks
services/              # Business logic (NO React)
background/            # Background tasks (dashboard refresh, WiFix hand-over)
stores/                # Zustand stores (includes wifix-store, wifix-log-store)
data/                  # Static data (acad-cal, campus-map, credits, faculty, mess)
types/                 # TypeScript types (domain-split, central index)
utils/                 # Utilities (html-parser, debug, notifications, ics-export)
constants/             # App constants (theme)
scripts/               # Node utilities (generate-icons, test-scraper, test-dashboard, test-timetable)
assets/                # Images/icons
src/global.css         # Web baseline
tests/e2e/hosted/       # Hosted web auth-state setup and route checks
```

## Key Types (`types/index.ts`)

Types are organized by domain in separate files and re-exported from `types/index.ts`:

```typescript
// Core (types/attendance.ts)
type AttendanceStatus = "Present" | "Absent" | "Late" | "Excused";
interface AttendanceRecord {
  date;
  description;
  status;
  points;
  remarks;
}
interface CourseAttendance {
  courseId;
  courseName;
  totalSessions;
  attended;
  percentage;
  records;
}

// Academic Calendar (types/academic-calendar.ts)
type AcademicTermId = "even-2025-26" | "odd-2026-27" | "even-2026-27";
type AcademicEventCategory = "academic" | "exam" | "holiday" | "committee" | "project" | "sports" | "festival" | "admin" | "result";
interface AcademicTermInfo {
  id;
  title;
  shortTitle;
  semesterLabel;
  startDate;
  endDate;
}
interface AcademicEvent {
  id;
  title;
  date;
  endDate?;
  category;
  termId;
  note?;
  isTentative?;
}

// GPA Calculator (types/gpa.ts)
type GradeLetter = "A" | "A-" | "B" | "B-" | "C" | "C-" | "D" | "F";
interface SemesterGpaEntry {
  id;
  label;
  sgpa;
  credits;
}
interface GpaCourseItem {
  courseId;
  courseName;
  courseCode;
  credits;
  grade;
}

// Dashboard (types/dashboard.ts)
interface TimelineEvent {
  id;
  name;
  activityname;
  timesort;
  overdue;
  url;
  course;
}
interface DashboardLog {
  id;
  timestamp;
  message;
  type: "info" | "success" | "error";
}
interface DashboardSettings {
  refreshIntervalMinutes;
  reminders: number[];
  notificationsEnabled;
}

// Mess Menu (types/common.ts)
type MealType = "breakfast" | "lunch" | "snacks" | "dinner";
interface Meal {
  type: MealType;
  name: string;
  items: string[];
  startTime: string;
  endTime: string;
}
interface DayMenu {
  day: number; // 0=Sun, 1=Mon, etc
  meals: Meal[];
}

// Moodle API (types/lms.ts)
interface MoodleAjaxRequest {
  index;
  methodname;
  args;
}
interface MoodleAjaxResponse<T> {
  error;
  exception?;
  data: T;
}

// WiFix (types/wifix.ts)
interface WifixStatus {
  state: "no-wifi" | "online" | "captive" | "offline";
  campus: boolean; // the campus portal answers on this Wi-Fi
  problem: "no-account" | "rejected" | "unreachable" | "vpn" | "signed-out" | "open" | null;
}
```

**Rule**: Never use `any`. Always import types from `types/index.ts`.

## Component Organization

Components are organized by the tab they belong to:

### Directory Structure

```
components/
├── acad-cal/          # Components used in Academic Calendar (FAB)
├── dashboard/          # Components used in Dashboard tab
├── attendance/         # Components used in Attendance tab (includes bunk management)
├── timetable/          # Components used in Timetable tab
├── faculty/            # Components used in Faculty tab
├── mess/              # Components used in Mess tab
├── shared/            # Shared components used across multiple tabs
├── ui/                # Base UI components
├── modals/            # All modal components re-exported
├── themed-text.tsx    # Theme components (kept at root)
├── themed-view.tsx    # Theme components (kept at root)
└── index.ts           # Main export file
```

### Import Guidelines

1. **Tab-specific imports**: Import directly from the tab's directory

   ```tsx
   import { EventCard } from "@/components/dashboard";
   ```

2. **FAB feature imports**: Import from acad-cal directory

   ```tsx
   import { ChangesModal } from "@/components/acad-cal";
   ```

3. **Shared dialogs**: Import from the modals directory

   ```tsx
   import { ConfirmModal } from "@/components/modals";
   ```

4. **UI components**: Import from ui directory

   ```tsx
   import { Button } from "@/components/ui";
   ```

5. **Convenience imports**: Use the main index for multiple imports
   ```tsx
   import { EventCard, TimelineSection, Button } from "@/components";
   ```

### Notes

- Bunk management functionality is part of the `attendance` directory as it's accessed from the Attendance tab
- Academic Calendar, GPA Calculator, and WiFix are accessed via FAB (Floating Action Button) modal routes
- Among the tabs, the dashboard and Timetable have a floating button. Bunks keeps its actions behind the options icon in the header. Render `FabMenu` inside its page, never in a `Portal`, so it moves with the page when tabs switch.
- Modal components are re-exported from the `modals` directory for convenience
- Theme components (`themed-text.tsx`, `themed-view.tsx`) remain at the root as they're fundamental utilities

## Implementation Flow

### Dashboard & Timeline

1. GET `/my/` → extract `sesskey`
2. POST to Moodle AJAX API (`core_calendar_get_action_events_by_timesort`):
   - **Upcoming**: `timesortfrom: now`
   - **Overdue**: `timesortto: now, timesortfrom: now - 30 days`
3. Background Refresh: Interval based, schedules local notifications for upcoming deadlines.

### Course & Attendance

1. Fetch enrolled courses via `core_course_get_enrolled_courses_by_timeline_classification: inprogress`.
2. Scrape `/mod/attendance/view.php?id={id}&view=5` for user report.
3. Parse metrics: Total Sessions, Attended, Percentage.
4. The attendance portal decides the current term (`src/utils/current-term.ts`), never calendar dates. Courses from earlier terms stay saved but hidden in Bunks and left out of GPA; they can be restored from Changes.

### Course page

1. A card in Bunks opens `/course/[courseid]?tab=attendance`. The page has two tabs, Attendance and Files, in `src/course/components`. The dashboard and assignments open it on Files. A custom course has only Attendance, with a plus to add a bunk by hand.
2. Keep a card to its ring, name, count, one number and the chevron. The ring is the attendance in the course colour. The icon at the top right of the course page opens the attendance portal, or the LMS on Files. Tapping the number switches every course between bunks left this semester and distance from 80%.
3. The page does not take the course colour. The arc, glow and selected tab use the accent. A missed class is red, duty leave blue and present teal (`src/utils/missed-class.ts`), and each kind of file has its own colour (`module-looks.ts`).
4. `MissedClassRow` is the one sliding row for a missed class, here and in All bunks. Its arrows and undo do the same as the slide.
5. Bunks stays mounted under the page, so the page keeps its own dialogs and never uses the shared `activeModal`.

### LMS Resources Tree + Authenticated Downloads

1. Scrape course resources from `/course/view.php?id={courseId}` into section -> activity hierarchy.
2. Parse folder file nodes from `/mod/folder/view.php?id=...` (`.foldertree a[href]`).
3. Open course resource overview route: `app/course/[courseid].tsx`.
4. For protected files, use `services/lms-download.ts`:
   - validate/refresh session via `checkSession()` + `tryAutoLogin()`
   - fetch with cookies + manual redirect handling (Moodle resource redirects)
   - reject login-page HTML responses as auth failures
   - surface progress updates to UI/toast.

### Removing submitted work

1. The assignment page shows a bin on each submitted file, only while the LMS offers its own remove button. A submission without files gets one "Remove submission" row.
2. `removeFromSubmission` deletes the file from a fresh draft first, then saves the form. Moodle refuses an empty save, so the last file removes the whole submission instead.
3. Saving again gives the submission a new time. After the due date the confirmation says it will count as late.
4. Never try this on a real account.

### Scanning pages (Android)

1. Scan on the assignment page opens `/scan`, a black page that starts Google's scanner (`modules/document-scanner`). Google does the camera, crop and its own filters. Then `src/screens/scan-screen.tsx` shows Bunkialo's filters, and Done adds one PDF to the files that wait for Submit. It never submits by itself.
2. Never import the module directly. `src/scan/scanner-native.ts` returns null on builds without it, and the button then stays hidden. The web has no scanner.
3. `src/scan/filters.ts` holds one shader for the preview and the PDF. It divides the photo by the bare paper around the ink, which removes shadows, creases and yellowing. Keep `page-image.ts` free of a Skia import, so scripts can run it with CanvasKit on a test photo.
4. `pdf.ts` stores each page as its JPEG. `save-scan.ts` makes a smaller PDF only when the assignment's size limit asks for it.

### Timetable Generation

The phone and web app resolve the even 2026–27 timetable from the signed-in
roll number and local overrides in `src/utils/published-timetable.ts`. Maintain
the term, intake and batch rules, branch mappings, courses and schedules in
`src/data/timetable.ts`. Keep undecided sections in
the day view until selected. Only confirmed classes belong in the shared slots
used by the dashboard, calendar export, widgets and phone-to-watch sync.
See [semester, batch and section rules](docs/timetable.md) for the intake mapping,
profile overrides and term rollover checklist. Keep custom course tracking in Bunks.
Ignore legacy manual slots and keep them out of generated schedules.

Attendance inference remains selectable and is the default for unknown rolls.

1. Parse attendance records to extract day, time, and session type.
2. Generate timetable slots from attendance data.
3. Support for regular, lab, and tutorial sessions.
4. **Auto-detection**: 2-hour slots (≥110 minutes) are automatically marked as labs, regardless of description.

### Faculty Directory

1. Faculty data stored in `data/faculty.ts`.
2. Search functionality with recent searches.
3. Faculty cards with contact details and courses.
4. The portal names the student's advisor, wardens, hostel and head of department (`/api/students/me/contacts`). `portal-contacts-store.ts` keeps them for a week. They are matched to the faculty list by email. The first answer and a later hostel move pick the group in the Faculty tab, so a hostel chosen by hand after that stays.
5. While a leave waits, Mail opens a ready email to whoever has it (`use-reviewer-mail.tsx`). The student picks one when there are several wardens, and sends it from their own mail app.

### Campus Map

1. Floor plans come from [Nearbe](https://www.nearbe.tech/campus-map) with permission. Keep the "Map by Nearbe" credit on the map and its popup.
2. Rooms, corridor nodes and paths live in `src/data/campus-map/floors.ts`, scaled so the floors of a building line up. Buildings, stairs, lifts, the bridge and room aliases live in `src/data/campus-map/index.ts`.
3. The bridge joins old acad's ground floor (AA) to new acad's 3rd floor (BC). Floor names follow the first digit of the room numbers.
4. `places.ts` turns printed codes such as `AC-306` or `AA 113/AB 216` into rooms. AC 302 in old acad and BC 302 in new acad are different rooms. Add later corrections to `roomAliases`.
5. The start defaults to the classroom the timetable uses most, skipping the destination. It never follows the current or last class. Faculty cabins open `/campus-map` with `faculty` and `room` params, and a class's room chip opens it with `room`.
6. Amber marks only the route and destination. The start is white (dark in light mode). Both ends carry a tag with the name shown in the from/to card, such as "Your classroom" and the professor; plain rings mark only floor changes. A walk between buildings puts new acad behind on the right and old acad in front on the left, as they stand; within a building the higher floor is always drawn higher, whichever way you walk. Arrows on the stairs, lift and bridge chips give the direction. A rail beside each building names it once, with a stop for each floor, and shares its colour with the outlines of that building's floors: mint for new acad, lilac for old acad, blue for Admin. Room colours show the room type. Keep the from/to card and popup button flat, without gradients.
7. Before a destination is chosen, a row lists classrooms with no class now (`free-now.ts`). It and the "Teaching now" card on faculty pages read every published timetable, so a class or booking outside those is unknown. Both show on class days only.
8. In a free hour between classes the dashboard class card says until when you are free and names a classroom that stays empty until then (`roomUntil`). It shows the last classroom when that one is free. The map data loads only then, so it stays out of app start.
9. Run `pnpm exec vitest run tests/unit/utils/campus-map` after a data edit. It checks that every room is reachable and every published classroom is on the map.

### Free Together

1. `/friends` compares timetables shared by link. `src/utils/free-together.ts` packs the term, the sender's institute email and class times into the link itself, so there is no server copy. The email comes from the attendance login, or the roll number when attendance is not connected; never ask for a name. Never add courses or rooms.
2. A link belongs to one term. After a rollover, friends from the old term ask for a new link.
3. A link shows the friend's free time at once, with no sign-in, on the web page and in the app. "Compare with mine" then needs the reader's own timetable. Keep `/friends` reachable without signing in, and deploy the web app before changing the link format.
4. Builds after 2.0.0 (73) open these links directly through the `intentFilters` in `app.config.ts` and `public/.well-known/assetlinks.json`, which holds Play's signing certificate. Older builds are opened from the web page with an `intent://` address.

### Bunkialo Rewind

1. Rewind looks back on the last semester whose classes have ended, never the running one. The portal answers for an older term only when `termId` is sent, for the course list and for each course's sessions. `rewind-source.ts` reads it once and `rewind-store.ts` keeps it, because a finished semester no longer changes. A copy from the last days is read again after a day.
2. `src/utils/rewind.ts` turns that into numbers. Dates decide the term. The portal holds a few afternoon classes as 3:30 am, so hours before 8 count as afternoon.
3. `pages.ts` picks the pages and their words. At 80% or more it opens on "You made it" with how far above 80% the student is, from the exact percentage; below that it ends on the plain percentage. Lecturers come before subjects. A page with nothing to say is left out. Trips show the reason but never the address or phone number.
4. Each page is a small moving scene in `scenes/`, drawn with the few strokes in `pen.ts`. `skia-pen.ts` draws them on Android and `canvas-pen.ts` in browsers, so a new stroke needs both. `player.ts` breaks one scene into dots that land as the next.
5. Words and scene labels use Nunito (`font-files.ts`). Skia cannot see fonts loaded by `expo-font`, so `use-rewind-fonts.ts` loads the files for both. `student.ts` holds the student who acts out several pages.
6. Rewind is black in light mode too. Each page holds one idea and is shared as a picture. Keep buttons outside the captured view.
7. For three weeks after classes end, the dashboard loads it and opens it by itself once (`rewind-opening.ts`). Other popups then wait for the next time the app opens. Until it has been seen, a card offers it too. A notice goes out at 6 pm on the last day of classes. When that evening was missed, for example because the term has no `classes` range, the background check sends it once between 9 am and 9 pm. More always has it.
8. The first page is a thin dial with a tick for every percent. Only the ticks past 80% are gold. Keep it quiet: no glow, rays or running shine.

### Autopilot (Android)

1. A sheet from Timetable's floating button. It rings before the first class, vibrates 10 min before a class that follows a break of an hour or more, and keeps the phone quiet in class. It is off until the student turns it on. After a break it never rings.
2. `src/utils/autopilot.ts` turns the timetable and calendar into the next 14 days of moments. `modules/autopilot` saves them and acts on time while the app is closed. Decide what happens in the plan; keep the native side to timing, sound and drawing.
3. Never import the module directly. `src/utils/autopilot-native.ts` returns null on builds without it, and the button then stays hidden.
4. Quiet is a Do Not Disturb rule of Bunkialo's own, because Android 17 ignores ringer changes from the background. It is switched only when a class starts or ends, so a student who ends it early keeps the sound.
5. Each alarm carries its class in its intent. Keep the alarms set before the quiet rule in `Autopilot.refresh`, so a phone that refuses the rule still rings.
6. `class-source.ts` holds the classes, class days and names that Autopilot and the live bar share.
7. Try the alarms without the app: `./gradlew :autopilot:assembleDebugAndroidTest` in `android`, install the APK and send the broadcast described in `TestCommands.kt`. Allow Do Not Disturb with `adb shell cmd notification allow_dnd expo.modules.autopilot.test`. Plan moments at least 6 seconds ahead, because Android fires exact alarms no sooner.

### Leave

1. The Leave segment in Bunks reads and sends leave requests on the attendance portal. The dashboard's floating button and leave line jump there with `openLeaveTab`. Rules live in `src/utils/leave.ts`, the calls in `src/services/attendance/leave-api.ts`, and the last answer in `src/stores/leave-store.ts`. The web app needs the paths in the Worker's `ATTENDANCE_PATHS`.
2. A request is real: the advisor calls the parents. Send only after the student slides to confirm the whole request in `ConfirmLeave`, never resend one automatically, and never send, withdraw or repeat a leave on a real account while testing.
3. After an unclear failure, read the list again before saying whether the request arrived.
4. `day-slider.tsx` is the picker: the yellow block is the trip and its ends slide through days and hours. The height maths is in `src/utils/leave-slider.ts`. Animated views there use plain styles because class names do not reach them.
5. The portal allows leaving the evening before the first leave day and returning the morning after the last, so `leaveDates` leaves those days out.
6. `leave-line.tsx` shows the leave on its way on the dashboard: who has it now, or Scan once everyone has agreed. It asks the portal only while a leave is live, and otherwise every six hours. With no leave on its way, `weekend-line.tsx` offers the coming weekend the day before it starts: on Thursday, or earlier when a holiday touches it.

### Mess Menu

1. To change dishes, meal times or dish photos, follow [`bunkialo-mess-menu`](.agents/skills/bunkialo-mess-menu/SKILL.md). The menu lives in `src/data/mess.ts`. The CLI reads this file and `src/data/timetable.ts` from GitHub main for laptops (`bunkialo desktop`), with a small parser for their literal style: keep to plain consts, objects, arrays, spreads and simple calls, and run `cargo test --manifest-path cli/Cargo.toml` after a data edit. Wear OS generates its own resource at build time.
2. Helper functions to get current/next meal based on time.
3. Carousel display for upcoming meals with expandable items.
4. Daily schedule view with timeline visualization.
5. Dish photos live once in `src/assets/meals`. `src/utils/dishes.ts` picks the best dish and its photo, and `src/data/meal-photos.ts` holds the plate circle. On the dashboard and Mess tab the photo fills the card and melts into frosted glass behind the words (`dish-glass.tsx`), from copies made by `scripts/frost-dish-photos.ts`; a dish without a photo keeps the meal's glow. The widget shows the plate and the live lunch card the whole photo. See [`photos.md`](.agents/skills/bunkialo-mess-menu/photos.md).
6. Tapping a dish makes it a favourite (Android only). `src/services/favourite-dishes.ts` keeps the next 10 days of reminders scheduled: an hour before the meal, or 9 pm the evening before breakfast. Term dates in `src/data/acad-cal.ts` stop them between terms.

### Academic Calendar

1. Academic terms and events stored in `data/acad-cal.ts`.
2. Two sub-tabs: Calendar view and Up Next view.
3. Event categories with color coding and icons.
4. Event editing modal with date range support.
5. ICS export functionality for calendar apps.
6. Term-based filtering (Even/Odd semesters).

### GPA Calculator

1. Semester-based GPA entry with course breakdown.
2. Grade letters: A, A-, B, B-, C, C-, D, F.
3. Credit-weighted GPA calculation.
4. Automatic CGPA computation from all semesters.
5. Use one-tap grade rows and a subtle amber glow over black. Tap the summary for the all-A comparison. Confirm before resetting current grades and preserve previous semesters.

### AI assistants (MCP)

1. `https://bunkialo.allpyq.in/mcp` lets Claude, ChatGPT and other MCP clients work for a student. The code is in `worker/mcp`: `oauth.ts` holds the sign-in, `server.ts`, `course-tools.ts` and `campus-tools.ts` the tools, `tool-kit.ts` what they share, `student-object.ts` one student's login and approvals, `lms-sends.ts` everything that changes the LMS, `routes.ts` the website's side. `shared/assistant.ts` holds the types both sides use.
2. Signing in uses the two existing logins and nothing else. `/connect` shows Allow at once when the browser is already signed in.
3. A tool that changes anything only saves a request. The Worker runs it once, after the same student slides to confirm. Submissions, replies and feedback are confirmed in a card inside the chat (`confirm-card.html`, an MCP App) or at `/approve/<id>`. Leaves are confirmed only on the website. The card answers with a key that travels in `_meta`, which chat apps keep from the assistant, so an assistant cannot confirm by itself. Never put that key in a tool's text, never add a tool that writes directly, and never repeat a leave after an unclear answer. `src/utils/approval-words.ts` holds the wording for both.
4. Tools reuse the app's own parsers and data (`course-page.ts`, `assignment-page.ts`, `src/data`), so keep those free of React Native imports. The Worker runs in UTC; use `worker/mcp/time.ts` for campus time.
5. `student-object.ts` protects the college portals and the bill: equal reads within 30 seconds share one request, one sign-in serves every call that needs it, a refused password pauses sign-ins for 5 minutes, and a student gets 60 portal requests a minute and 300 a day. All students together get `MCP_DAILY_REQUESTS` (`cloudflare.config.ts`), which is the ceiling on the monthly cost. Put every new portal read behind `countRequest`. Sending always reads fresh pages. Moodle's session key, the course list and the contacts are kept for longer. `get_today` answers most questions in one call, so add daily facts there.
6. The router decodes a query twice. Take an assistant's request from `window.location.search`, never from route params.
7. `serverInfo.icons` announces `/icons/icon-192.png`. Keep `/icons/*` readable from other sites in `public/_headers`, or assistants cannot show the logo.
8. Settings and `/connect` show the same rows (`assistant-rows.tsx`): Add, or Connected with Disconnect. Claude opens with everything filled in. ChatGPT has no such link, so `chatgpt-steps.tsx` shows what to press, copies the address and opens its Plugins page in the browser. It needs ChatGPT Plus. Its labels are ChatGPT's own, so check them when that page changes.
   The Android app never sends anything to our server about the student, so its rows only offer to add, and "Connected assistants" opens the website.
   Mark each tool that only reads with `READ`, so chat apps can run it without asking. A server cannot switch that on for the student.
9. `cloud-note.tsx` says beside the "AI assistants" heading, so it covers all of them, that they connect through our cloud, and its question mark explains how the password is kept. Keep it true when the server changes.
10. Register a tool that only reads with `reads(...)` and answer with `tell` (`tool-kit.ts`). `look_up` then runs it beside any number of others in one call. `telling.ts` writes answers as short text with tables, and escapes or sets in line breaks from pages so their text cannot pass for another answer. Tools that send, and the card's own, use `server.registerTool` and the JSON `answer`, because the card reads it. `look_up` must never reach them.
11. `look_up` has no limit of its own on lookups or length. The portal limits in 5 still hold and name what was left out. Cloudflare opens six connections at a time, so `student-object.ts` sends 5 portal requests at once, and the rest wait before their 25 seconds start. A Worker has 128 MB of memory, so `read_file` opens 3 files at once and one call hands over at most 12 MB of pictures and file text.
12. Run `pnpm run test:mcp` after a change. It uses stand-in portals. Never test writes on a real account.

### WiFix (Captive Portal Auto Login)

Everything that talks to the campus FortiGate lives in Kotlin, in `modules/wifix-network`. The app, the tile, Android's sign-in screen and the background work all call `Wifix`, one at a time.

1. Trust only a fresh request over Wi-Fi. Android's own "validated" and "captive" flags can be minutes old. After each look `WifiLink.report` tells Android when it is wrong, so the phone moves between Wi-Fi and mobile data soon. With private DNS that check can still take 40 seconds, so the engine tells an open page about a new answer itself.
2. The portal answers a wrong password with HTTP 200 too, after about 7 seconds. `PortalPages` reads the page instead: a jump to `/keepalive` is a sign-in, the login form again is a refusal. A refused password stops auto reconnect until the student signs in by hand or changes it.
3. Release builds block `http://`, and only a plain request shows a captive portal, so `WifiLink` uses its own sockets. It asks the Wi-Fi's DNS servers directly, because the portal's name exists only there and private DNS hides it. The login goes only to the portal, over verified TLS.
4. Auto reconnect and the sign-in notification default to on. `SignInNotice` posts that notification from the engine, so it also comes while the app is closed. It pops up for a sign-in someone waits for and stays quiet when a session is only renewed or the app itself was asked. `WifixWatch` asks Android to wake the app when it finds Wi-Fi captive. Android fires that request once and then drops every request with an equal intent, so each registration has its own address and waits until the Wi-Fi is fine again. A sign-out by hand holds until Wi-Fi reconnects, and the next look then signs in. At some places or hours campus Wi-Fi lets everyone online without the portal, also a phone it has never seen. The FortiGate then still answers its logout page, but closes its login page without a reply. A sign-out changes nothing there, so the engine looks again and answers `open`.
5. Android does not notice when the portal ends a session on Wi-Fi that stays connected. The portal's keepalive page has a 3 hour countdown and a session ends 8 hours after the sign-in, so auto reconnect works by those clocks. A look every 15 minutes catches the rest. Each `WifixWatch.start` gives that look a fresh system job, because it has lost its own before.
6. `PortalSignInActivity` opens from Android's "Sign in to network". It signs in and closes, and hands any other portal to the phone's own screen. It is off until the app has a campus login. With two apps for this, Android asks once which to use.
7. The quick settings tile signs in by itself, also on the lock screen. It looks before it acts, because the drawn state can be old, and opens the app only when Wi-Fi works or there is no login.
8. The app hands the LMS login to the module in `syncWifix`, which keeps a copy encrypted by the phone's keystore. Signing out of Bunkialo removes it.
9. `useWifixStatus` is the one shown state, for the dashboard line and `src/screens/wifix-screen.tsx`. `connection-status.ts` holds the wording. Never show raw errors. Connection logs say what happened and why in plain words: the engine records facts and what set them off (`WifixEvent`), and `wifix-event.ts` turns them into sentences. The copy button there takes the technical log for a developer or an AI (`debug-log.ts`, `WifixStore.trace`). Keep portal addresses out of both, because they carry session tokens.
10. Android refuses to tie a request to Wi-Fi for an app behind a VPN, even one that has no interest in the campus network. `WifiLink.route` decides how each request goes: straight over Wi-Fi, along the VPN's own routes, or not at all. The internet, the portal and the Wi-Fi are three questions there, and Android's captive flag answers the last, because its own check looks past a VPN. Call the VPN a problem only when a sign-in waits or nothing answers. With mobile data on, a VPN such as Tailscale moves to it while the Wi-Fi waits, and then Android lets no other app onto that Wi-Fi. WiFix waits and signs in once mobile data or the VPN is off, or at once when the VPN leaves Bunkialo out. Past a VPN, look names up at the Wi-Fi's own DNS server first: a Wi-Fi that waits for a sign-in blocks private DNS such as AdGuard.
11. `src/services/wifix/older-builds.ts` serves 2.0.0 and earlier, whose module only carries requests. Delete it with their runtime.
12. Run `./gradlew :wifix-network:testDebugUnitTest` in `android` after changing how a page is read. Run `pnpm run test:wifix:android` with a phone on campus Wi-Fi after changing the engine. It drives the engine in its own small test app, so no screen or popup of Bunkialo gets in the way, and prints how long each step takes. Turn off auto reconnect in the installed Bunkialo first. On an emulator with root (`google_apis` image) the same command uses a stand-in portal (`tests/integration/wifix/fake-portal.ts`), so it works away from campus and never sends the real login. `pnpm run test:wifix:android wholeLogin --stand-in` does the same for a real phone: the laptop's hotspot (the `noel.hotspot` plugin, `laptop-hotspot.ts`) acts like hostel Wi-Fi and blocks everything until the sign-in. It needs `sudo`, and someone may have to allow notifications on the phone. Check screens on a release build, because debug builds allow `http://`.
13. The Android screen centers the WiFix logo above one status and one action, with the website link below. The logo is drawn in code and its waves show that WiFix is busy, so there is no spinner. `wifix-logo.tsx`, `WifixLogo.kt` and the notification's `wifix_signed_in_logo.xml` hold the same drawing; change all three. Web redirects to the dashboard.

### Wear OS timetable extension

1. The native Wear OS Gradle app lives under `wear-os/` and uses the same Play
   Store application ID as the phone app: `com.codialo.Bunkialo2`. Its internal
   Kotlin namespace remains `com.codialo.bunkialo`.
2. The built-in timetable in `wear-os/app/src/main/java/com/codialo/bunkialo/schedule/Timetable.kt`
   is the default and reset target.
3. The phone-side `modules/wear-timetable` Expo module sends only the selected timetable
   display snapshot through the Wear OS Data Layer; never send LMS credentials or session data.
4. The phone sends the confirmed account timetable or restores the built-in template. The watch opens the phone timetable screen
   with the `bunkialo://timetable?wear=1` deep link.
5. Build or install the watch app from `wear-os/` with the scripts in `wear-os/scripts/`;
   refresh active ADB devices immediately before any installation.
   The Data Layer only connects apps signed with the same certificate. The Play phone app
   carries Play's app signing key, so the watch only syncs with it when the watch build is
   also Play-signed. Build `:app:bundleRelease` with the EAS keystore from `credentials.json`,
   upload it to the Wear OS track in Play Console and sideload the "Signed, universal APK"
   from the app bundle explorer. Debug, benchmark and upload-key builds never receive phone syncs.
   The watch also reads the latest sync item when it opens, so a fresh install picks up the
   last phone sync without a new push.
6. The Wear OS mess menu is generated from `src/data/mess.ts` by
   `scripts/generate-wear-mess-menu.ts` during Gradle builds. Do not maintain a
   separate hand-edited Android menu JSON.

## Live bar and notification looks

- The live bar is Android only and on by default, and Settings turns it off. An app cannot turn on Android's own live updates switch, so one popup asks for it, only while that switch is off. Tapping the row in Settings opens the same popup. It shows the current or next class, the next meal, a deadline's last 30 minutes and a morning summary.
- `src/utils/live-updates/plan.ts` turns the timetable, mess menu and deadlines into a plan of cards. `modules/live-updates` saves that plan and posts it from alarms, so cards change while the app is closed. Decide what shows in the plan; keep the native side to drawing and timing.
- Show cards only on class days. A term's `classes` range in `src/data/acad-cal.ts` marks when classes start and end, and holidays switch the day off. Set `classes` for every new term, and `semesterClasses` for a semester with other dates, such as first years. Read both through `useStudentCalendar` or `calendarFor`. Without them the live bar stays silent for the whole term.
- Send the walking map only when a class is outside its usual room. Never send it for the usual room.
- `src/components/campus-map/walk-picture.ts` draws that map: the stops as one line, then only the floor the walk ends on. The orange room matches the orange tag, so do not name it twice.
- Check that an assignment is still due before its countdown and drop the card once it is submitted.
- Lunch shows as two cards, because Android allows no picture on a card with a status bar timer. The next class counts down through the break, and the menu shows its best dish over a photo.
- During a class the progress line is the whole day, each class in its colour and long gaps in grey, and the ring shows bunks left. Once attendance is in, from the course records or a portal notice, the card turns green with a tick and the new percentage (`marked.ts`). It never asks the LMS for this.
- Notifications and widgets cannot read bundled images while the app is closed, so `savePhoto` in the native module writes each dish photo to a file once. Raise `PHOTO_SET` when a photo changes.
- Every card uses the Bunkialo logo. A marker on the progress line shows what is happening: walking to class, in class or running out of time.
- Each card has its own group so Android does not stack them. Swiping a card away keeps it away; "Hide today" clears the day.
- Settings, Test notifications, sends a sample of every notice and live card. Add new ones to `src/services/test-notifications.ts`, built with the same code as the real notice. Live samples come from the real plan for a made-up day (`samples.ts`) and end by themselves.
- Never import from `modules/live-updates` in `src`. Use `src/utils/live-updates/native.ts`, which returns null on builds without the module.
- The plan also wakes a sync when a class starts or ends and every half hour between (`class-checks.ts`), for the LMS, attendance and portal notices. Each phone waits its own 1 to 5 minutes, so a batch does not ask the college at once. It needs the live bar on. Keep the checks on the card that ends last, because the phone drops a card's checks when it ends.
- After a background sync, an assignment that left the list before its due time is checked once on the LMS. If it was submitted, a green tick notice says so (`submitted-notice.ts`).
- Deadline and attendance notifications use one colour per type, group by type, and open the matching page on tap. Write titles as plain sentences such as "Assignment 3 is due in 30 min". Leave out what the card already implies, such as "Lunch is open". Pictures need expo-notifications 58.1.12 in the installed build, and are ignored before that.

## Web server: logins and requests

- `worker/session-object.ts` holds one browser's logins. Passwords, cookies and tokens are encrypted by `setValue` with `LOGIN_KEY` from Cloudflare Secrets Store (`worker/security/secret-box.ts`). Add a new secret value to `SECRETS`. Replacing the key makes every saved login unreadable.
- For `pnpm run worker:dev`, create the key once: `pnpm exec cf secrets-store secrets create <store-id> --local`, with the store and name from `cloudflare.config.ts` and 32 random bytes in base64.
- A student signs in once. The server signs in again when a portal ends its session (`openLms`, `signIn`), so the web app never asks whether a session is valid. Browser sessions and assistants last 400 days after the last use.
- Each request to `/api/*` is billed twice, for the Worker and for the Durable Object. What the server reads from the portals inside one request adds nothing, so put new data into `/api/sync` instead of a new path. It brings deadlines, attendance, notices, leaves and the waiting reminder IDs, and the club events when the browser's copy is six hours old.
- Signing in is 2 requests: the attendance answer carries the first sync (`early-sync.ts`). Opening the app is 1, and none within 5 minutes. Rewind adds one after a semester (`/api/rewind`). New or dropped reminders go out together in one request.
- `/` runs the Worker to choose between the landing page and the app. Once a student is signed in, the service worker opens the app from `/login`, a free file (`app-shell.web.ts`).
- The server signs in to the college only while it answers the student or their assistant, never on a timer.
- The server never checks for notices by itself. The web app gets them with a sync and shows them itself. Only a reminder that is due wakes the server. `push-memory.ts` keeps the browser from repeating what the server knows.

## Popups that open by themselves

- They share one queue: attendance login, Rewind, web install, then the newest notice from `src/data/popups.ts`. The order is `AUTO_POPUPS` in `src/services/popup-queue.ts`, and `useAutoPopups` on the dashboard decides once each time the app opens. Each shows once; only a sign-out lets the attendance login ask again.
- Add a new one to that list. Never open a popup from its own effect.
- A notice also goes out as a notification with a picture (`notice-notification.ts`). Put a 1024 by 576 `public/notices/<popup id>.webp` there, with the subject in the middle, and add it to `notice-picture.ts`. Android shows it small up to 2.2.0 (79). Later builds show it wide through `patches/expo-notifications`, which needs that library in `buildFromSource`.

## Background Tasks & Notifications

- On Android, poll the attendance notification endpoint independently of LMS sync every 15 minutes, with a stale-data check when the app resumes.
- Expo shares one Android worker among tasks: keep every native registration at a 15-minute minimum and throttle longer preferences inside the relevant handler.
- WorkManager survives normal restarts and reboots; Doze, battery saver, manufacturer restrictions, force-stop and denied notification permission can still delay or block delivery. Never promise a guaranteed 15-minute cadence or silently request battery exemptions. Keep the user-controlled battery settings shortcut available.
- `modules/live-updates` declares the exact alarm permission for the whole app, because inexact reminders can arrive up to an hour late. Google Play allows it only for alarm, timer and calendar apps with event reminders, so the build needs the exact alarm declaration in Play Console. It is declared as "Calendar" (App content, Exact alarms). Play shows that form only while a draft release holds a build with the permission.
- Persist stable notification IDs, pending deliveries and successful receipts. Retry failures without alerting again for successful deliveries.
- Schedule calendar reminders locally on Android and on the server for subscribed PWAs. Respect event deadlines and alarm data; otherwise remind 30 minutes before the event. Never schedule private, hidden or tentative calendar entries.

```typescript
// background/dashboard-background.ts
startBackgroundRefresh(); // Starts setInterval for sync
scheduleAllEventNotifications(); // schedules reminders before deadlines
```

## Debug Logging

```typescript
import { debug } from "@/utils/debug";
debug.scraper("Dashboard refresh triggered", data);
```

## Constraints

1. **Native WiFix** - WiFix lives in the local `modules/wifix-network` Expo module. It therefore requires an Android development
   or production build; the rest of the app should remain Expo Go-compatible where possible.
2. **No Node.js imports** - Use htmlparser2
3. **No `any` types**
4. **Initial Route** - `index` (dashboard) is the default tab
5. **Functional components only**
6. **FAB Routes** - Academic Calendar, Campus Map, GPA Calculator, WiFix are modal routes accessed via FAB

## Common Errors

| Error                     | Fix                                            |
| ------------------------- | ---------------------------------------------- |
| "Alert.prompt not found"  | Prefer app `Toast` for notices; use `Alert.alert` only for confirmations |
| "Index signature missing" | Remove unnecessary type assertions in API args |

## Font

- The app uses Nunito. Import `Text` from `@/components/ui/text`, never from `react-native`. Give `TextInput`, `Animated.Text` and `SvgText` the `appFont` style from the same file.
- The Android build draws each weight one step bolder (`app.config.ts`), so keep the usual `font-medium`, `font-semibold` and `font-bold`. `appFont` is empty on builds without the font, because naming a missing font there turns medium and semibold into regular.
- Nunito is wider than Roboto. Check long course and professor names.

## Days and months

- Always show days and months as three letters: Wed, Feb, "Wed 3 Feb". Never show Wednesday or February, in the app, widgets, notifications, watch, web, shared pictures or mockups. "Today" and "Tomorrow" are fine.
- Use `getDayName` or the helpers in `src/utils/date-format.ts`. The shared `Calendar` in `src/components/ui/lazy-calendar.tsx` already shows short months.

## UI Feedback Rule

- Prefer the app toast system for non-blocking feedback (copied, saved, error, etc.): wrap the app with `ToastProviderWithViewport` and use `Toast.show(...)` or `useToast()` from `@/components`.
- Use `PullRefresh` instead of React Native's `RefreshControl`, which draws a white disc on Android. Show one spinner at a time.
- Avoid `Alert.alert` for simple notifications; reserve it for destructive confirmations or when you need multiple action buttons.

## Keyboard-aware inputs

- Every screen or modal that contains input boxes must wrap its form content in `KeyboardAwareScrollView` from `react-native-keyboard-controller`.
- Set `keyboardShouldPersistTaps="handled"` and a suitable `bottomOffset` so the focused input stays visible while the keyboard is open on Android and mobile web.
- Keep `KeyboardProvider` mounted at the app root and do not use a plain `ScrollView` as the container for an interactive form.

## Android development and emulators

For Android and Wear OS setup, emulator use, and native build steps, read
[`bunkialo-android-development`](.agents/skills/bunkialo-android-development/SKILL.md)
and the installed Android CLI skills under `.agents/skills/`. Use the existing
checkout; do not create a Git worktree.

This repository has two Android targets:

- The Expo SDK 58 phone app builds against Android API 37 and React Native 0.88 uses
  NDK `27.1.12297006`.
- The native Compose watch app is in `wear-os/`, compiles against API 37, and
  uses the Wear OS Android 37.0 system image for emulator checks.

The cloud setup keeps Android SDK files, AVD data, Gradle caches, and Expo
state under `/workspace`. Set `ANDROID_HOME` and `ANDROID_SDK_ROOT` to
`/workspace/android-sdk`, `ANDROID_USER_HOME` and `ANDROID_EMULATOR_HOME` to
`/workspace/.android`, `ANDROID_AVD_HOME` to `/workspace/.android/avd`,
`JAVA_HOME` to `/workspace/jdk21`, and `GRADLE_USER_HOME` to
`/workspace/.gradle`. Gradle must use the managed HTTP proxy via JVM options
`-Dhttp.proxyHost=proxy -Dhttp.proxyPort=8080` and
`-Dhttps.proxyHost=proxy -Dhttps.proxyPort=8080`, plus
`-Djavax.net.ssl.trustStore=/workspace/java-cacerts` and
`-Djavax.net.ssl.trustStorePassword=changeit`. This trust store includes the
runtime-provided proxy CA; keep TLS verification enabled. Set
`EXPO_NO_TELEMETRY=1` when invoking Expo CLI in
the managed container.

Run the checks that match the target being changed:

```bash
pnpm test
pnpm run lint
pnpm run typecheck
(cd android && ./gradlew :app:assembleDebug -PreactNativeArchitectures=x86_64)
(cd wear-os && ./gradlew :app:assembleDebug)
```

To start the phone emulator, use `emulator -avd Bunkialo_Phone_API_36`. For the
watch, use `emulator -avd Bunkialo_Wear_API_37`. In a headless container add
`-no-window -no-audio -no-boot-anim -no-snapshot -no-metrics -gpu software`;
add `-accel off` when `/dev/kvm` is unavailable. Wait for
`adb shell getprop sys.boot_completed` to return `1` before installing an APK.

The cloud host has no `/dev/kvm`; AVD profiles are configured, but software
emulation did not reach boot completion during setup. Use a KVM-enabled host
for interactive app testing.

Use the Wear OS emulator for watch layouts and install checks. Building the APK
does not test phone/watch Data Layer pairing; that check needs both emulators
running with Google Play services.

## Testing

```bash
# Unit tests for real app modules
pnpm test
# Live LMS/portal integration checks
pnpm run test:lms-scraper
pnpm run test:dashboard
pnpm run test:resources
pnpm run test:downloads
pnpm run test:attendance-live

# Hosted web tests. Credentials are read locally from .env and the session is saved under artifacts/.
pnpm run test:e2e:hosted-auth
pnpm run test:e2e:hosted-timetable
# Add --headed to the auth command when visually debugging the hosted flow.
pnpm run test:e2e:hosted-auth -- --headed
```

## Publishing Android updates

Publish over-the-air updates locally from the repository root.

```sh
pnpm run ota -- --message "<summary>"
```

- Publish locally by default. Run the `OTA Update (production)` workflow instead when the working tree holds someone else's edits or the PC should stay free. It publishes what is on main.
- Build Play releases on GitHub, never on this PC. `Full Update (Build + Publish)` submits to the public track by itself, so run it only when the user wants that.
- Check which app changes are present before publishing. Metro bundles the working directory, including uncommitted app edits. Keep unrelated work out of the release.
- Run the checks appropriate to the change during development. For an update-only request, go straight to the local command. Avoid repeating tests, type checks or builds as part of publishing.
- [The publisher](scripts/ota-publish.ts) exports Android once and sends that bundle to the `production` branch with `eas update --skip-bundler`. Report its runtime, update group and elapsed time. Use `--dry-run` only for an export without publication.
- The runtime comes from the package version as `<version>-sdk58-widgets-pdf-v1`. When a new version waits for review, add `--also <version>` to send the same export to the build that is live on Google Play. `COMPATIBLE_VERSIONS` in the publisher lists the builds this is safe for; check that no native code changed since that build. Users on other older builds should update through the Play Store. Leave the package version and runtime unchanged for over-the-air updates.
- Changes that require new native code need a new Android build with a matching runtime. Never set `OTA_RUNTIME_VERSION` for native builds.
- Keep the optional AttachmentPreview fallback for builds without native PDF rendering and public Android Downloads. Use an external viewer and persistent app-local downloads there.

## Script Session Utility

- Reuse `tests/helpers/lms-session.ts` in LMS test scripts.
- Do not duplicate cookie jar/login/redirect code in each script.
- Prefer `fetchWithSession()` (auto re-login + retry on login-page responses) for protected LMS endpoints.
- Use `loadEnvFromRoot()` to read `.env` in scripts.
- Hosted web tests use Playwright storage state at `artifacts/playwright/hosted-auth.json`; never commit this file or add production login bypasses.
- Refresh hosted auth state with `pnpm run test:e2e:hosted-auth` when the saved Worker session expires.

---

**Expo SDK**: 58 | **React Native**: 0.88.0-rc.3 | **TypeScript**: 6.0.3 (strict) | **React**: 19.3.0 | **Preferred package manager**: pnpm
