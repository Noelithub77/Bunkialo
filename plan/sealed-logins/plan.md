# Sealed logins

Goal: students should not have to trust Bunkialo's server with their college passwords. Signing in, staying signed in, notices and AI assistants keep working as they do now. Status: proposed.

The Android app is not part of this. It signs in on the phone, keeps the login there and talks only to the college portals.

## What happens today (web app and assistants)

| Where a password is kept | Readable by |
| --- | --- |
| Browser, `localStorage` | any script that gets into the page |
| `UserSession`, one object for each browser | whoever can open the Cloudflare account |
| `McpStudent`, a second copy for assistants (the LMS password twice) | the same |
| Requests to `/api/desktop/*`, both passwords every time | the server |

- 659 `UserSession` objects exist. `logout` empties them but never calls `deleteAll`, so they stay.
- `DesktopDirectory` is written but never read. "Pair desktop" in the app no longer uses `/api/desktop/pair`.
- Older desktop plugins still call `/api/desktop/snapshot`: 434 times from Dec 22 to 29. They send both passwords each time, so nothing has to be kept for them.
- A Durable Object can be restored to any point in the last 30 days, so a deleted password is gone for good only after that.

## Measured limits

- The LMS has Moodle's app tokens and web services switched off. A new LMS session always needs the password.
- An LMS session ends after 8 hours without use.
- An attendance access token lasts 15 minutes. The refresh token is opaque and changes on every use. How long an unused one lasts is not known yet.

## Options

| | Password on our server | Assistants | Friction | Extra cost |
| --- | --- | --- | --- | --- |
| 1. Encrypt with a server secret | readable, the key is there too | work | none | none |
| 2. **Seal with a key only the student's browser or assistant holds** | unreadable at rest | work | none | none |
| 3. Never keep it, only sessions kept alive | none | stop when the college ends the session | sign in again now and then | a few alarms a day |
| 4. Browser encrypts straight to the college through a blind relay | never seen | impossible | slower first load | WebSocket traffic |

Recommended: 2, with one object for each student. 1 protects little. 3 and 4 break assistants, and 4 still trusts the code our server sends to the browser.

## Design

- One object for each student, named by roll number. `McpStudent` already is that, and already extends `UserSession`.
- At sign-in the object makes a random vault key, encrypts both passwords with it (AES-GCM) and forgets it. Each browser and each assistant gets its own wrapped copy.
  - Browser: the secret is in the `HttpOnly` cookie. The object stores only a hash of it and the wrapped key.
  - Assistant: the secret is in the grant's `props`, which the OAuth library encrypts with the assistant's own token.
- When a portal session has ended, the request that noticed brings the key, the object signs in again and forgets it.
- Background work never uses a password. Notices use the attendance token. If the portal refuses it, checks pause until the student opens Bunkialo or an assistant asks something.
- The browser stops keeping passwords in `localStorage`. Its password manager can still fill them in.
- Sealed logins last 180 days without use instead of 30, so a break between semesters does not sign anyone out. Background checks still stop after 30 days.
- All of a student's browsers share one college session. Signing out removes that browser. The last one out calls `deleteAll`.

What this does not do: during a sign-in the server still handles the password for a moment, and whoever deploys the server could change the code to keep it. The privacy policy must say so. The source is public.

## Cost

Sealing takes well under a millisecond and happens only at a sign-in. The objects and writes go down.

Notice checks are the only thing that grows. Measured now: 97 checks a day for each subscriber, about 8 rows written each.

| Subscribers | Now | Check only when it matters, about 38 a day and 2 rows each |
| --- | --- | --- |
| 500 | 48,500 checks, 388,000 rows | 19,000 checks, 38,000 rows |
| 2,000 | 194,000 checks, 1.55 million rows | 76,000 checks, 152,000 rows |

The free plan allows 100,000 requests and 100,000 rows written a day for the whole account. Android phones check by themselves, so only web subscribers count: 2 today, and about 1,300 would fit.

## Steps

1. Vault with unit tests: a wrong key, a changed box and another student's box must be refused.
2. One object for each student, new cookie, sealed logins for browsers.
3. Assistants: put the secret in `props`. Existing connections get theirs at their next daily token renewal.
4. Move old sessions when the browser next opens: seal the login, copy notices and reminders, `deleteAll` the old object. The rest end by themselves within 30 days.
5. Remove passwords from `localStorage`, after the move worked.
6. Fewer notice checks: class hours every 15 minutes, evenings less often, none at night.
7. `/api/desktop/snapshot` keeps answering older plugins, without saving the passwords they send. Remove `/api/desktop/pair` and `DesktopDirectory`. Remove the rest once the calls stop.
8. Privacy policy and `AGENTS.md`. After 30 days, delete the `UserSession` class.

Steps 2 and 3 accept old and new cookies and connections together, so nobody is signed out.
