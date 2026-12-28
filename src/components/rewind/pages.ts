import { dayText, TARGET, type Rewind } from "@/utils/rewind";
import { coursesScene, galaxyScene, monthsScene, ringScene } from "./scenes/attendance";
import { jarScene, tallyScene } from "./scenes/attended";
import { ghostsScene, hostelScene, lanternsScene, snakeScene } from "./scenes/bunks";
import { passesScene, roadScene } from "./scenes/leaves";
import { booksScene, hammockScene } from "./scenes/days";
import { bedScene, timeText } from "./scenes/time";
import { waitingScene } from "./scenes/waiting";
import type { Scene } from "./scenes/pen";

export interface RewindPage {
  key: string;
  title: string;
  note: string;
  scene: Scene;
}

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const SMALL = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

function coursesTitle({ courses }: Rewind) {
  const full = courses.filter(({ percent }) => percent === 100).length;
  if (full === courses.length) return "All at 100%";
  return full ? `${SMALL[full] ?? full} at 100%` : `Best at ${courses[0].percent}%`;
}

/** One idea a page, leaving out the ones with nothing to say. */
export function rewindPages(rewind: Rewind): RewindPage[] {
  const { classes, courses, months, streak, bunks, times, weekdays, longestDay, spare, lecturers, wait, freeHours, days, dutyMonths, trips, percent } = rewind;
  const madeIt = percent >= TARGET;
  const pages: RewindPage[] = [];
  const add = (key: string, title: string, note: string, scene: Scene) => pages.push({ key, title, note, scene });

  if (madeIt) {
    const extra = Number((percent - TARGET).toFixed(2));
    add("finish", "You made it", extra ? `${extra}% over the ${TARGET}% needed` : `Exactly the ${TARGET}% needed`, ringScene(rewind));
  }
  add("classes", `${classes} classes`, "Every star is one", galaxyScene(rewind));

  const lowest = courses[courses.length - 1];
  add("courses", coursesTitle(rewind), lowest.percent < 90 ? `Closest call: ${lowest.name}` : "", coursesScene(rewind));

  if (months.length > 1) {
    const [best, worst] = [months.reduce((a, b) => (b.percent > a.percent ? b : a)), months.reduce((a, b) => (b.percent < a.percent ? b : a))];
    const apart = best.percent - worst.percent >= 3;
    add("months", best.percent === 100 ? `${best.name} was perfect` : `${best.name} was your best`, apart ? `${worst.name}, not so much` : "", monthsScene(rewind));
  }
  if (streak.count >= 5) {
    add("streak", `${streak.count} in a row`, `No bunks, ${dayText(streak.from)} to ${dayText(streak.to)}`, snakeScene(rewind));
  }
  if (bunks >= 3) {
    const [most] = times;
    add("time", timeText(most.minute), `Your most bunked time, ${most.bunks} of ${bunks}`, bedScene(rewind));
    // On a tie, the day with fewer classes was bunked harder.
    const [day] = [...weekdays].sort((a, b) => b.bunks - a.bunks || a.held - b.held);
    add("weekday", `${day.name}s`, `Your most bunked day, ${plural(day.bunks, "time")}`, hammockScene(day.name.slice(0, 3)));
  }
  if (bunks) {
    const [most] = [...courses].sort((a, b) => b.bunks - a.bunks || a.held - b.held);
    add("bunked", most.lecturer ?? most.name, `Your most bunked class, ${plural(most.bunks, "time")}`, ghostsScene(rewind));
    if (freeHours) add("free", `${plural(freeHours, "hour")} to yourself`, `What your ${plural(bunks, "bunk")} gave you`, lanternsScene(rewind));
  }
  if (madeIt && spare >= 3) add("spare", `${spare} bunks unused`, "You could have, but didn't", jarScene(spare));
  if (lecturers.length && lecturers[0].classes >= 10) {
    add("lecturer", lecturers[0].name, `Saw you the most, ${lecturers[0].classes} times`, tallyScene(rewind));
  }
  if (longestDay.classes >= 5) {
    const { classes: most, dates } = longestDay;
    add("longest", `${most} classes in a day`, dates.length > 1 ? `Your longest day, ${dates.length === 2 ? "twice" : `${dates.length} times`}` : `Your longest day, ${dayText(dates[0])}`, booksScene(most));
  }
  if (wait && wait.to - wait.from >= 120) {
    add("wait", `${plural(Math.round((wait.to - wait.from) / 60), "hour")} waiting`, `For one more class, ${dayText(wait.date)}`, waitingScene(wait));
  }
  const perfect = days.filter((day) => day.perfect).length;
  if (perfect) add("days", plural(perfect, "perfect day"), "Lit windows had no bunks", hostelScene(rewind));
  if (dutyMonths.length) {
    const most = dutyMonths.reduce((a, b) => (b.count > a.count ? b : a));
    const count = dutyMonths.reduce((sum, month) => sum + month.count, 0);
    add("duty", `${count} on duty leave`, dutyMonths.length > 1 ? `${most.count} of them in ${most.name}` : "", passesScene(rewind));
  }
  if (trips.length) {
    add("trips", `${plural(trips.length, "trip")} away`, `${plural(trips.reduce((sum, trip) => sum + trip.days, 0), "day")} off campus`, roadScene(rewind));
  }
  if (!madeIt) add("finish", `${percent}% attendance`, `You needed ${TARGET}%`, ringScene(rewind));
  return pages;
}
