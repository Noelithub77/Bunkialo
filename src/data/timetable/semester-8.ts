import type { PublishedClass, PublishedSchedule, ScheduleChoice } from "@/types";

const css423: ScheduleChoice = {
  id: "css423",
  title: "Lab elective",
  options: [
    { section: "B1", classes: [
      [1, "15:00", "15:55", "regular", "CSS423", "Rajesh", "BB-204"],
      [2, "10:00", "10:55", "regular", "CSS423", "Rajesh", "BB-204"],
      [3, "10:00", "10:55", "regular", "CSS423", "Rajesh", "BB-204"],
      [4, "15:00", "16:55", "lab", "CSS423", "Rajesh", "BB-204"],
    ] },
    { section: "B2", classes: [
      [1, "15:00", "15:55", "regular", "CSS423", "Vineeth", "BC-304"],
      [2, "10:00", "10:55", "regular", "CSS423", "Vineeth", "BC-304"],
      [3, "10:00", "10:55", "regular", "CSS423", "Vineeth", "BC-304"],
      [4, "15:00", "16:55", "lab", "CSS423", "Vineeth", "BC-304"],
    ] },
    { section: "B3", classes: [
      [1, "15:00", "15:55", "regular", "CSS426", "Anu", "BD-404"],
      [2, "10:00", "10:55", "regular", "CSS426", "Anu", "BD-404"],
      [3, "10:00", "10:55", "regular", "CSS426", "Anu", "BD-404"],
      [4, "15:00", "16:55", "lab", "CSS426", "Anu", "BD-404"],
    ] },
  ],
};

const css421: ScheduleChoice = {
  id: "css421",
  title: "Department elective",
  options: [
    { section: "B1", classes: [
      [2, "12:05", "13:00", "regular", "CSS421", "Shajulin", "BB-204"],
      [4, "11:00", "11:55", "regular", "CSS421", "Shajulin", "BB-204"],
      [5, "10:00", "10:55", "regular", "CSS421", "Shajulin", "BB-204"],
    ] },
    { section: "B2", classes: [
      [2, "12:05", "13:00", "regular", "CSS424", "Debabrata", "BC-304"],
      [4, "11:00", "11:55", "regular", "CSS424", "Debabrata", "BC-304"],
      [5, "10:00", "10:55", "regular", "CSS424", "Debabrata", "BC-304"],
    ] },
    { section: "B3", classes: [
      [2, "12:05", "13:00", "regular", "CSS425", "Reetha", "BD-404"],
      [4, "11:00", "11:55", "regular", "CSS425", "Reetha", "BD-404"],
      [5, "10:00", "10:55", "regular", "CSS425", "Reetha", "BD-404"],
    ] },
  ],
};

const ioe421: ScheduleChoice = {
  id: "ioe421",
  title: "Open elective",
  options: [
    { section: "B1", classes: [
      [3, "11:00", "11:55", "regular", "IOE421", "Athira", "BB-204"],
      [4, "12:05", "14:00", "lab", "IOE421", "Athira", "BB-204"],
      [5, "11:00", "11:55", "regular", "IOE421", "Athira", "BB-204"],
    ] },
    { section: "B2", classes: [
      [3, "11:00", "11:55", "regular", "IOE421", "Jayakrushna & Ebin", "BC-304"],
      [4, "12:05", "14:00", "lab", "IOE421", "Jayakrushna & Ebin", "BC-304"],
      [5, "11:00", "11:55", "regular", "IOE421", "Jayakrushna & Ebin", "BC-304"],
    ] },
    { section: "B3", classes: [
      [3, "11:00", "11:55", "regular", "IOE424", "Christina & Sreeja", "BD-404"],
      [4, "12:05", "14:00", "regular", "IOE424", "Christina & Sreeja", "BD-404"],
      [5, "11:00", "11:55", "regular", "IOE424", "Christina & Sreeja", "BD-404"],
    ] },
  ],
};

const cs1Schedule: PublishedSchedule = { classes: [], choices: [css423, css421, ioe421] };

const cyber1: PublishedClass[] = [
  [1, "12:05", "14:00", "lab", "CBS422", "Lavanya", "BD418"],
  [2, "13:05", "14:00", "regular", "CBS422", "Lavanya", "AC-322"],
  [3, "10:00", "10:55", "regular", "CBS422", "Lavanya", "AC-322"],
  [3, "11:00", "11:55", "regular", "CBS421", "Jaisooraj", "AC-322"],
  [3, "12:05", "13:00", "regular", "IOE422", "Fasila", "AC-322"],
  [3, "13:05", "14:00", "regular", "CBS422", "Lavanya", "AC-322"],
  [4, "10:00", "10:55", "regular", "IOE423", "Jai & Renu", "AA-126"],
  [4, "11:00", "11:55", "regular", "CBS421", "Jaisooraj", "AC-322"],
  [4, "12:05", "13:00", "regular", "IOE422", "Fasila", "AC-322"],
  [4, "13:05", "14:00", "regular", "IOE423", "Jai & Renu", "AA-126"],
  [5, "10:00", "10:55", "regular", "IOE422", "Fasila", "AC-322"],
  [5, "11:00", "11:55", "regular", "IOE423", "Jai & Renu", "AA-126"],
  [5, "13:05", "14:00", "regular", "CBS421", "Jaisooraj", "AC-322"],
];

const cyber1Schedule: PublishedSchedule = { classes: cyber1, choices: [] };

const ec1: PublishedClass[] = [
  [1, "11:00", "11:55", "regular", "ECS421", "Kala", "AB-201"],
  [1, "13:05", "14:00", "tutorial", "ECS423", "Santhos", "AB-201"],
  [2, "13:05", "14:00", "regular", "ECS421", "Kala", "AB-201"],
  [3, "13:05", "14:00", "regular", "ECS423", "Santhos", "AB-201"],
  [4, "11:00", "11:55", "regular", "ECS423", "Santhos", "AB-201"],
  [5, "12:05", "13:00", "regular", "ECS421", "Kala", "AB-201"],
  [5, "13:05", "14:00", "regular", "ECS423", "Santhos", "AB-201"],
];

const ec1Schedule: PublishedSchedule = { classes: ec1, choices: [ioe421] };

export const semester8 = {
  cs: { 1: cs1Schedule, 2: cs1Schedule, 3: cs1Schedule },
  cyber: { 1: cyber1Schedule },
  ec: { 1: ec1Schedule },
};
