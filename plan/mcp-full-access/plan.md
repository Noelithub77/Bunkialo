# MCP with full access

An assistant can read everything Bunkialo can and prepare everything it can send. The student sees a preview and slides to confirm. Nothing else stands in between.

## The one rule

- Reading never asks.
- Anything that changes something on a college portal becomes a request with a preview. It runs once, after the student confirms on the website.
- No tool sends by itself, and nothing is repeated after an unclear answer.

## Working now

| Reads | Sends, after confirming |
| --- | --- |
| Attendance, missed classes, leaves, notices | Submit an assignment |
| Deadlines, courses, course files, one file, one assignment | Send a leave |
| Timetable, mess menu, calendar, faculty | Withdraw a leave |

Protection against heavy use is live since `ab5ee90`: shared sign-in, 30 second answers, timeouts, 60 portal requests a minute and 2,000 a day for each student.

## Steps

1. **A real preview.** Open every file on the confirm page before sending. Show the full answer text, whether it is late, and whether it replaces an earlier submission.
2. **Today in one call.** `get_today` returns classes, meals, deadlines, leaves and notices together. Most questions then need one call, which is faster and cheaper.
3. **Missing reads.** Advisor, warden and head of department. Course announcements and forum posts. Grades and feedback on submissions. Free classrooms and the way to a room. The text inside PDF, Word and PowerPoint files, because many assistants cannot open the file itself.
4. **Missing sends.** Course feedback forms, replies in course forums, and changing or removing a submission. Each with its own preview.
5. **Seeing problems.** Log each tool's name, time taken and result, without any student data. Show a clear message when a portal is down.

## Left out

- **Quizzes.** An assistant answering graded quizzes is cheating, and a mistake cannot be undone.
- **WiFix.** It needs the phone's own Wi-Fi connection.
- **Bunk notes, GPA entries and favourite dishes.** They are saved only on the student's device, so the server cannot see them.

## Open

- Which step comes first.
- Students who sign in to attendance with a one-time code cannot use the attendance and leave tools.
