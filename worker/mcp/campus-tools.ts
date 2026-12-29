import { z } from "zod";
import { ACADEMIC_EVENTS, ACADEMIC_TERMS } from "../../src/data/acad-cal";
import { buildings, floors } from "../../src/data/campus-map";
import { faculties } from "../../src/data/faculty";
import { contactsSchema } from "../../src/services/attendance/contacts-schema";
import type { CampusPlace } from "../../src/types";
import { freeRooms } from "../../src/utils/campus-map/free-now";
import { campusRooms, placesFromText, searchEntries } from "../../src/utils/campus-map/places";
import { findRoute } from "../../src/utils/campus-map/route";
import { isClassDay } from "../../src/utils/class-days";
import { campusDate, campusDay, campusTime, fromCampusTime, timeText } from "./time";
import { answer, moment, parsed, READ, type ToolContext } from "./tool-kit";

const floorName = (id: keyof typeof floors): string => `${buildings[floors[id].building]}, ${floors[id].level}`;

const placeRow = (place: CampusPlace) => {
  const room = campusRooms.get(place.roomIds[0]);
  return { floor: room ? floorName(room.floor) : null, name: place.title, room: place.tag };
};

/** A room code, a professor or a named place such as "canteen". */
const findPlace = (text: string): CampusPlace | null => {
  const [room] = placesFromText(text);
  if (room) return room;
  const wanted = text.trim().toLowerCase();
  const { professors, rooms } = searchEntries();
  const entries = [...rooms, ...professors];
  const entry = entries.find(({ title }) => title.toLowerCase() === wanted) ?? entries.find(({ title }) => title.toLowerCase().includes(wanted));
  return entry?.places[0] ?? null;
};

export function addCampusTools({ origin, server, student }: ToolContext): void {
  server.registerTool("get_contacts", {
    annotations: READ,
    description: "The student's own faculty advisor, hostel wardens and head of department, with email, phone and room.",
  }, async () => {
    const { advisor, hod, hostel, wardens } = parsed(contactsSchema, await student.portal("/api/students/me/contacts"));
    const person = (contact: { email: string; name: string } | null) => {
      if (!contact) return null;
      const known = faculties.find((faculty) => faculty.contact.email?.toLowerCase() === contact.email.toLowerCase());
      return { ...contact, phone: known?.contact.phone, room: known?.contact.room };
    };
    return answer({ advisor: person(advisor), head_of_department: person(hod), hostel: hostel?.name ?? null, wardens: wardens.map(person) });
  });

  server.registerTool("get_free_rooms", {
    annotations: READ,
    description: "Classrooms with no timetabled class, now or at a given time, nearest to a room first. Bookings outside the timetable are unknown.",
    inputSchema: z.object({ at: moment.optional(), near: z.string().optional().describe("A room such as BC 302") }),
  }, ({ at, near }) => {
    const time = at ? fromCampusTime(at) : Date.now();
    const clock = campusDate(time);
    if (!isClassDay(campusDay(time), ACADEMIC_TERMS, ACADEMIC_EVENTS)) return answer({ at: campusTime(time), rooms: [], why: "There are no classes on this day, so the timetable says nothing about rooms." });
    const rooms = freeRooms(clock.getUTCDay(), clock.getUTCHours() * 60 + clock.getUTCMinutes(), near ? placesFromText(near)[0] ?? null : null);
    return answer({
      at: campusTime(time),
      rooms: rooms.slice(0, 15).map(({ place, until }) => ({ ...placeRow(place), free_until: until === null ? "the end of the day" : timeText(until) })),
    });
  });

  server.registerTool("get_directions", {
    annotations: READ,
    description: "Where a room, professor's cabin or place such as the canteen is, and the floors to pass on the way from another one. Includes a link to the map.",
    inputSchema: z.object({ from: z.string().optional(), to: z.string().min(2) }),
  }, ({ from, to }) => {
    const end = findPlace(to);
    if (!end) return answer({ error: `${to} is not on the campus map.` });
    const start = from ? findPlace(from) : null;
    if (from && !start) return answer({ error: `${from} is not on the campus map.` });
    const route = start ? findRoute(start.roomIds, end.roomIds) : null;
    return answer({
      map: `${origin}/campus-map?room=${encodeURIComponent(end.tag)}`,
      to: placeRow(end),
      way: route?.legs.map(({ floor }, index) => ({ floor: floorName(floor), then_take: route.links[index] ?? null })) ?? null,
    });
  });
}
