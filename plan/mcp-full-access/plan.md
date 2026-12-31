# MCP with full access

An assistant can read everything Bunkialo can and prepare everything it can send. The student sees a preview and slides to confirm. Nothing else stands in between.

## The one rule

- Reading never asks.
- Anything that changes something on a college portal becomes a request with a preview. It runs once, after the student confirms.
- Submissions, replies and feedback are confirmed in a card inside the chat, or on the website where no card is shown. Leaves are confirmed on the website only. **[chosen]**
- The card holds a key the assistant never sees, so no tool sends by itself, and nothing is repeated after an unclear answer.

## Built

All five steps are live.

| Reads | Sends, after confirming |
| --- | --- |
| Today in one call, attendance, missed classes, leaves, notices | Submit an assignment, or replace one |
| Deadlines, courses, course files, assignments with the teacher's feedback, grades | Remove a submission |
| Announcements and forum posts, course feedback forms | Reply in a forum, send course feedback |
| The text of PDF, Word, Excel and PowerPoint files | Send a leave, withdraw a leave |
| Timetable, mess menu, calendar, faculty, own advisor and wardens, free rooms, directions | |

The confirm page opens each file, and says when work is late and which earlier files it replaces or keeps.

## Limits [chosen]

Costs need a ceiling that holds however many students connect.

- 120 requests a minute for each connected assistant in one Cloudflare location, checked before anything else that costs money.
- 60 portal requests a minute and 300 a day for each student.
- 60,000 portal requests a day for all students together (`MCP_DAILY_REQUESTS`). At that ceiling every day, the extra cost is about 2 dollars a month.

One `look_up` takes any number of reading tools and answers in full. **[chosen]** The portal limits above still count each request in it.

## Left out

- **Quizzes.** An assistant answering graded quizzes is cheating, and a mistake cannot be undone.
- **WiFix.** It needs the phone's own Wi-Fi connection.
- **Bunk notes, GPA entries and favourite dishes.** They are saved only on the student's device, so the server cannot see them.

## Open

- Students who sign in to attendance with a one-time code cannot use the attendance and leave tools.
