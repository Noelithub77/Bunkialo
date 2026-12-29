# Web logins and requests

Goal: a student signs in once, assistants keep working, and each visit costs as few Cloudflare requests as possible. The Android app is not part of this: it talks only to the college portals.

## Decisions

- **Encrypt with a key in Cloudflare Secrets Store** [chosen]. Passwords, cookies and tokens are locked in the Durable Object. The key cannot be read back from the dashboard or the API.
- Seal with a key only the student's browser holds: dropped. The server has to see the password at every new LMS session anyway, because browsers cannot call the college portals (CORS) and Moodle's app tokens are switched off.
- **No notice checks on the server** [chosen]. They were 97 a day for each subscriber, day and night. Notices come with each sync. Reminders for deadlines stay, because each one wakes the server only when it is due.
- Sessions and assistant connections last 400 days after the last use instead of 30.

What this does not do: the server can still open the logins, so whoever can deploy the Worker could too. Rows saved in plain text before are locked when their object next wakes, at the latest when it lapses 30 days after its last use. Cloudflare can restore older storage for 30 days.

## Requests

Counted on Dec 29, 2026 in the built app against stand-in portals with one course. Before, each further course added a call for its classes at every opening and one for its files every few hours. Now a course costs a call only when it is opened. The club calendar, one of the calls, has since been kept in the browser for 6 hours, and leaves are asked for every 6 hours unless one is live.

One `/api/*` call counts once for the Worker and once for the Durable Object.

| | Before | After |
| --- | --- | --- |
| First sign-in | 18 calls | 4 |
| Opening it hours later | 15 | 4 |
| Opening it again at once | 12 | 3 |
| Notices, for each subscriber | 97 object requests a day | 0 |
| One assistant tool | 1 Worker and mostly 1 object request | the same |

The free plan allows 100,000 Worker and 100,000 object requests a day for the whole account.
