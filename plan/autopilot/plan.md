# Autopilot and Nunito

Settled with Noel on 29 Dec 2026.

## Font

- **[chosen]** Nunito across the whole app, one step bolder than Roboto was on Android: 500 draws SemiBold, 600 Bold, 700 ExtraBold. The font definitions in `app.config.ts` do this, so screens keep their usual weights.
- The web app gets Nunito from `src/web-styles.css`. Notifications, widgets and the watch keep their own fonts.
- Bold Nunito is wider. Long course names need a check on every screen.

## Autopilot

- **[chosen]** A sheet opened from Timetable's floating button, closest to the thumb. Off until the student turns it on. Android only.
- **[chosen]** Drag the sun along an arc to choose how early to wake. The arc runs from 2 hours before the first class to the class itself, 1 hour by default.
- **[chosen]** Skip tomorrow cancels only the next alarm.
- **[chosen]** After a break of 1 hour or more, lunch included, the phone only vibrates 10 min before the class and shows a full-screen notice with a cross. It never rings.
- **[chosen]** The morning alarm rings. Drag the sun up to stop it, or snooze 10 min.
- **[chosen]** Quiet in class uses a Do Not Disturb rule that belongs to Bunkialo. Alarms and a second call from the same person still come through.
- No alarm on holidays or outside a term's `classes` dates.

## How it works

- `src/utils/autopilot.ts` turns the timetable and calendar into the next 14 days of moments. `modules/autopilot` saves them and acts on time, so nothing depends on the app being open.
- Android 17 ignores ringer changes from the background, so quiet cannot use vibrate mode.
- New permissions: Do Not Disturb access, asked when quiet is turned on, and full-screen notifications, asked when Android has not granted them.

## Before release

- Test on a phone with the app closed: the alarm over the lock screen, the vibration, quiet turning on and off, and a reboot.
- Update the exact alarm form in Play Console from "Calendar" to mention alarms, and answer the full-screen notification and foreground service forms.
- After a reboot the alarm is set again only once the phone has been unlocked.
