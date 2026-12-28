import { TARGET, type Rewind } from "@/utils/rewind";
import { clamp, INK, noise, rise, type Dot, type Point, type Scene } from "./pen";

const TURN = Math.PI * 2;
const RINGS = [120, 107, 94];
const CENTER = { x: 150, y: 212 };

/** The part of the ring past what the institute asks for. */
const EXTRA = "#FFF0CF";

/** The semester's attendance as a ring of light. */
export function ringScene({ percent, term }: Rewind): Scene {
  const dots = RINGS.flatMap((radius, ring) => {
    const count = Math.round(radius * 0.86);
    return Array.from({ length: count }, (_, index) => {
      const share = index / count;
      const angle = share * TURN - Math.PI / 2;
      return { x: CENTER.x + radius * Math.cos(angle), y: CENTER.y + radius * Math.sin(angle), share, ring, on: share < percent / 100, extra: share >= TARGET / 100 };
    });
  });
  return {
    tint: INK.amber,
    dots: dots.map(({ x, y, on, extra }): Dot => [x, y, 3.6, on ? (extra ? EXTRA : INK.amber) : INK.dim]),
    draw: (pen, time) => {
      const burst = clamp(time / 1.5);
      for (let ray = 0; ray < 36 && burst < 1; ray += 1) {
        const angle = (ray / 36) * TURN;
        const [near, far] = [136 + 60 * rise(time, 0, 1.3), 136 + (100 + 40 * noise(ray)) * rise(time, 0, 0.9)];
        pen.line([
          [CENTER.x + near * Math.cos(angle), CENTER.y + near * Math.sin(angle)],
          [CENTER.x + far * Math.cos(angle), CENTER.y + far * Math.sin(angle)],
        ], 2, INK.amber, 0.6 * (1 - burst));
      }
      // A glint keeps running along the filled part.
      const glint = ((time / 5) % 1) * 1.3 - 0.15;
      for (const { x, y, share, on, ring, extra } of dots) {
        const light = on ? clamp(1 - Math.abs(share + ring * 0.012 - glint) * 14) : 0;
        const past = on && extra;
        if (light || past) pen.glow(x, y, 13, INK.amber, Math.max(0.5 * light, past ? 0.42 : 0));
        pen.circle(x, y, 3.6 + 1.2 * light, on ? (light > 0.45 || past ? EXTRA : INK.amber) : INK.dim);
      }
      const counted = rise(time, 0, 1.1);
      pen.text(`${counted < 1 ? Math.round(percent * counted) : percent}%`, CENTER.x, CENTER.y + 12, { size: 45, ink: INK.bright, bold: true, align: "center" });
      pen.text(term, CENTER.x, CENTER.y + 37, { size: 15, ink: INK.soft, align: "center" });
    },
  };
}

/** Star colours from the warm middle of the galaxy to its cold edge. */
const STARS = ["#FFF3D6", "#FFD9A0", "#FFB3A7", "#F49AD0", "#C59BFF", "#93A8FF", "#7CC9FF", "#A6E6FF"];
const ARMS = 2;
const REACH = 140;

/** One star for every class. The oldest ones sit in the middle. */
export function galaxyScene({ classes }: Rewind): Scene {
  const tilt = -0.45;
  // Arms open up as they go out, as in a real spiral.
  const armAngle = (share: number, arm: number) => (arm / ARMS) * TURN + Math.log(share * 9 + 0.6) * 2.7;
  const place = (radius: number, angle: number): Point => {
    const [x, y] = [radius * Math.cos(angle), radius * Math.sin(angle) * 0.66];
    return [CENTER.x + x * Math.cos(tilt) - y * Math.sin(tilt), CENTER.y + x * Math.sin(tilt) + y * Math.cos(tilt)];
  };
  const stars = Array.from({ length: classes }, (_, index) => {
    const share = 0.05 + 0.95 * ((index + 0.5) / classes) ** 0.72;
    // Three rolls added up keep most stars close to the spine of their arm.
    const stray = (noise(index) + noise(index + 300) + noise(index + 600)) / 1.5 - 1;
    const bright = noise(index + 500) ** 3;
    return {
      radius: share * REACH + stray * 20, angle: armAngle(share, index % ARMS) + stray * (1.25 - share * 0.55), size: 1.25 + bright * 2.3, bright,
      color: STARS[Math.min(STARS.length - 1, Math.floor((share + (noise(index + 700) - 0.5) * 0.2) * STARS.length))] ?? STARS[0],
      phase: noise(index + 900) * TURN,
    };
  });
  // Soft clouds fill the arms, so the stars read as one spiral. Only the sharp points are classes.
  const clouds = Array.from({ length: 44 }, (_, index) => {
    const share = 0.08 + 0.9 * (Math.floor(index / ARMS) / 21);
    return {
      radius: share * REACH, angle: armAngle(share, index % ARMS), size: 24 + 26 * share + 10 * noise(index),
      color: ["#FF9E7A", "#E8679F", "#9B5CF6", "#4F6BF0", "#2F8FE8"][Math.min(4, Math.floor(share * 5))], alpha: 0.3 - share * 0.13,
    };
  });
  const turned = (radius: number, angle: number, time: number) => place(radius, angle + time * 0.055);
  return {
    tint: "#5B3FC4",
    dots: stars.map(({ radius, angle, size, color }): Dot => [...place(radius, angle), size + 0.6, color]),
    draw: (pen, time) => {
      const open = rise(time, 0, 1.6);
      for (let index = 0; index < 60; index += 1) {
        pen.circle(noise(index + 40) * 340 - 20, noise(index + 80) * 460 - 20, 0.5 + 0.4 * noise(index + 160), INK.bright, 0.08 + 0.22 * noise(index + 120));
      }
      for (const { radius, angle, size, color, alpha } of clouds) pen.glow(...turned(radius, angle, time), size, color, alpha * open);
      pen.glow(CENTER.x, CENTER.y, 74, "#FFB98A", 0.42 * open);
      pen.glow(CENTER.x, CENTER.y, 36, "#FFE9C9", 0.8 * open);
      for (const { radius, angle, size, bright, color, phase } of stars) {
        const [x, y] = turned(radius, angle, time);
        const shine = 0.78 + 0.22 * Math.sin(time * 1.8 + phase);
        if (bright > 0.35) pen.glow(x, y, size * 4.2, color, 0.55 * shine);
        pen.circle(x, y, size, color, shine);
        if (bright < 0.62) continue;
        const ray = size * 3.1 * shine;
        pen.line([[x - ray, y], [x + ray, y]], 0.7, "#FFFFFF", 0.7);
        pen.line([[x, y - ray], [x, y + ray]], 0.7, "#FFFFFF", 0.7);
        pen.circle(x, y, size * 0.55, "#FFFFFF");
      }
      pen.glow(CENTER.x, CENTER.y, 13, "#FFFFFF", 0.95 * open);
    },
  };
}

const BEADS = 20;

/** Every course as twenty dots, one for each 5% of attendance. */
export function coursesScene({ courses }: Rewind): Scene {
  const gap = Math.min(58, 384 / courses.length);
  const radius = Math.min(4.7, gap * 0.11);
  const step = (252 - radius * 2) / (BEADS - 1);
  const letters = Math.min(15.5, gap * 0.33);
  const top = 210 - (courses.length * gap) / 2;
  const rows = courses.map(({ name, percent }, row) => ({
    // Rounded down, so only a real 100% fills the row.
    name, percent, y: top + (row + 0.36) * gap, lit: Math.floor((percent / 100) * BEADS), full: percent === 100,
  }));
  const beadX = (bead: number) => 24 + radius + bead * step;
  return {
    tint: "#2BB6A0",
    dots: rows.flatMap(({ y, lit, full }) => Array.from({ length: BEADS }, (_, bead): Dot => (
      [beadX(bead), y + gap * 0.32, radius, bead >= lit ? INK.dim : full ? INK.teal : "#3F8578"]
    ))),
    draw: (pen, time) => {
      rows.forEach(({ name, percent, y, lit, full }, row) => {
        const ink = full ? INK.bright : INK.soft;
        pen.text(name, 24, y, { size: letters, ink, bold: true }, 1, 200);
        pen.text(`${percent}%`, 276, y, { size: letters, ink, bold: true, align: "right" });
        for (let bead = 0; bead < BEADS; bead += 1) {
          const [x, center] = [beadX(bead), y + gap * 0.32];
          pen.circle(x, center, radius, INK.dim);
          const shown = rise(time, row * 0.05 + bead * 0.03, 0.3);
          if (bead >= lit || !shown) continue;
          // A glint runs along the perfect rows.
          const glint = full ? Math.max(0, Math.sin(time * 1.8 - bead * 0.28)) ** 10 : 0;
          if (full) pen.glow(x, center, radius * 3, INK.teal, 0.22 + 0.4 * glint);
          pen.circle(x, center, radius * (shown + glint * 0.15), full ? (glint > 0.6 ? "#D6FFF6" : INK.teal) : "#3F8578");
        }
      });
    },
  };
}

/** The months as a ridge at dusk, higher when attendance was better. */
export function monthsScene({ months }: Rewind): Scene {
  const values = months.map(({ percent }) => percent);
  const top = Math.max(...values);
  const span = Math.max(12, top - Math.min(...values));
  const step = months.length > 1 ? 208 / (months.length - 1) : 0;
  const peaks = months.map(({ percent }, index): Point => [46 + index * step, 140 + ((top - percent) / span) * 130]);
  const heightAt = (x: number) => {
    const at = clamp((x - 46) / 208) * (peaks.length - 1);
    const [from, to] = [peaks[Math.floor(at)], peaks[Math.ceil(at)]];
    const share = at - Math.floor(at);
    return from[1] + (to[1] - from[1]) * (share * share * (3 - 2 * share));
  };
  const ridge = Array.from({ length: 77 }, (_, index): Point => [-40 + index * 5, heightAt(-40 + index * 5)]);
  const floor = (points: Point[]): Point[] => [...points, [340, 480], [-40, 480]];
  return {
    tint: INK.amber,
    dots: ridge.flatMap(([x, y], index): Dot[] => (x < 0 || x > 300 ? [] : [0, 1, 2].map((row): Dot => (
      [x, y + row * (14 + noise(index) * 30), 2.6, row ? "#5F4A25" : INK.amber]
    )))),
    draw: (pen, time) => {
      pen.glow(232, 62, 60, "#FFE2A8", 0.35);
      pen.circle(232, 62, 17, ["#FFF6E0", INK.amber]);
      pen.shape(floor(ridge.map(([across, y], index): Point => [across, y - 34 - 22 * Math.sin(index * 0.24 + 1)])), ["#3A2A0E", "#000000"], 0.75);
      pen.shape(floor(ridge), ["#A87C34", "#000000"]);
      const shown = Math.max(2, Math.round(ridge.length * rise(time, 0, 1.4)));
      pen.line(ridge.slice(0, shown), 3, INK.amber);
      const x = ((time * 34) % 360) - 30;
      pen.glow(x, heightAt(x), 26, "#FFF0CF", 0.7);
      peaks.forEach(([x, y], index) => {
        const alpha = rise(time, 0.25 + index * 0.22, 0.5);
        const ink = months[index].percent === top ? INK.bright : "#D6D6D6";
        pen.circle(x, y, 6.5, INK.black, alpha);
        pen.circle(x, y, 4.5, ink, alpha);
        pen.text(`${months[index].percent}%`, x, y - 17, { size: 21, ink, bold: true, align: "center" }, alpha);
        pen.text(months.length > 5 ? months[index].name.slice(0, 3) : months[index].name, x, 404, { size: 13, ink: INK.soft, bold: true, align: "center" }, alpha);
      });
    },
  };
}
