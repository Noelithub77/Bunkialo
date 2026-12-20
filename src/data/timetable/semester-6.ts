import type { PublishedClass, PublishedSchedule, ScheduleChoice } from "@/types";

const cs1: PublishedClass[] = [
  [1, "09:30", "10:25", "regular", "CSE321", "Emy", "AA-111"],
  [1, "11:30", "13:25", "lab", "CSE322", "Victer", "AA-111"],
  [2, "10:30", "11:25", "regular", "CSE322", "Victer", "AA-111"],
  [2, "12:30", "13:25", "regular", "CSE321", "Emy", "AA-111"],
  [3, "09:30", "10:25", "regular", "CSE322", "Victer", "AA-111"],
  [3, "10:30", "11:25", "regular", "CSS321", "Balasubramanian", "AA-111"],
  [3, "14:30", "16:25", "lab", "CSS321", "Balasubramanian", "AA-111"],
  [4, "09:30", "10:25", "regular", "CSS321", "Balasubramanian", "AA-111"],
  [4, "10:30", "11:25", "regular", "CSE321", "Emy", "AA-111"],
  [4, "11:30", "12:25", "regular", "CSS321", "Balasubramanian", "AA-111"],
  [4, "12:30", "13:25", "regular", "CSE322", "Victer", "AA-111"],
  [4, "14:30", "16:25", "lab", "CSE321", "Emy", "AA-111"],
];

const ioe321: ScheduleChoice = {
  id: "ioe321",
  title: "Open elective",
  options: [
    { section: "B1", classes: [
      [2, "09:30", "10:25", "regular", "IOE321", "Amit", "AA-111"],
      [5, "10:30", "11:25", "regular", "IOE321", "Amit", "AA-111"],
      [5, "12:30", "13:25", "regular", "IOE321", "Amit", "AA-111"],
    ] },
    { section: "B2", classes: [
      [2, "09:30", "10:25", "regular", "IOE321", "Unnikrishnan", "AA-103"],
      [5, "10:30", "11:25", "regular", "IOE321", "Unnikrishnan", "AA-103"],
      [5, "12:30", "13:25", "regular", "IOE321", "Unnikrishnan", "AA-103"],
    ] },
    { section: "B3", classes: [
      [2, "09:30", "10:25", "regular", "IOE324", "John", "AC-306"],
      [5, "10:30", "11:25", "regular", "IOE324", "John", "AC-306"],
      [5, "12:30", "13:25", "regular", "IOE324", "John", "AC-306"],
    ] },
    { section: "B4", classes: [
      [2, "09:30", "10:25", "regular", "IOE325", "Rubell & Asha", "AB-211"],
      [5, "10:30", "11:25", "regular", "IOE325", "Rubell & Asha", "AB-211"],
      [5, "12:30", "13:25", "regular", "IOE325", "Rubell & Asha", "AB-211"],
    ] },
  ],
};

const css322: ScheduleChoice = {
  id: "css322",
  title: "Machine learning section",
  options: [
    { section: "B1", classes: [
      [2, "11:30", "12:25", "regular", "CSS322", "Krishnendhu", "AA-111"],
      [2, "14:30", "15:25", "regular", "CSS322", "Krishnendhu", "AA-111"],
      [3, "12:30", "13:25", "regular", "CSS322", "Krishnendhu", "AA-111"],
    ] },
    { section: "B2", classes: [
      [2, "11:30", "12:25", "regular", "CSS322", "Priyadarshini", "AA-103"],
      [2, "14:30", "15:25", "regular", "CSS322", "Priyadarshini", "AA-103"],
      [3, "12:30", "13:25", "regular", "CSS322", "Priyadarshini", "AA-103"],
    ] },
    { section: "B3", classes: [
      [2, "11:30", "12:25", "regular", "CSS322", "Mirothali", "AC-306"],
      [2, "14:30", "15:25", "regular", "CSS322", "Mirothali", "AC-306"],
      [3, "12:30", "13:25", "regular", "CSS322", "Mirothali", "AC-306"],
    ] },
    { section: "B4", classes: [
      [2, "11:30", "12:25", "regular", "CSS322", "Alkha", "AB-211"],
      [2, "14:30", "15:25", "regular", "CSS322", "Alkha", "AB-211"],
      [3, "12:30", "13:25", "regular", "CSS322", "Alkha", "AB-211"],
    ] },
  ],
};

const isc321: ScheduleChoice = {
  id: "isc321",
  title: "Science elective",
  options: [
    { section: "B1", classes: [
      [3, "16:30", "17:25", "regular", "ISC321", "Joms", "AA-111"],
      [5, "09:30", "10:25", "regular", "ISC321", "Joms", "AA-111"],
      [5, "11:30", "12:25", "regular", "ISC321", "Joms", "AA-111"],
    ] },
    { section: "B3", classes: [
      [3, "16:30", "17:25", "regular", "ISC323", "Divya", "AC-306"],
      [5, "09:30", "10:25", "regular", "ISC323", "Divya", "AC-306"],
      [5, "11:30", "12:25", "regular", "ISC323", "Divya", "AC-306"],
    ] },
    { section: "B4", classes: [
      [3, "16:30", "17:25", "regular", "ISC323", "Cinu", "AB-211"],
      [5, "09:30", "10:25", "regular", "ISC323", "Cinu", "AB-211"],
      [5, "11:30", "12:25", "regular", "ISC323", "Cinu", "AB-211"],
    ] },
    { section: "B2", classes: [
      [3, "16:30", "17:25", "regular", "ISC324", "Suriya", "AA-103"],
      [5, "09:30", "10:25", "regular", "ISC324", "Suriya", "AA-103"],
      [5, "11:30", "12:25", "regular", "ISC324", "Suriya", "AA-103"],
    ] },
  ],
};

const cs1Schedule: PublishedSchedule = { classes: [...cs1, ...css322.options[0].classes], choices: [ioe321, isc321] };

const cs2: PublishedClass[] = [
  [1, "09:30", "10:25", "regular", "CSS321", "Syamala", "AA-103"],
  [1, "10:30", "11:25", "regular", "CSE321", "Lakshmi", "AA-103"],
  [1, "11:30", "13:25", "lab", "CSS321", "Syamala", "AA-103"],
  [1, "14:30", "16:25", "lab", "CSE322", "Sara", "AA-103"],
  [2, "12:30", "13:25", "regular", "CSE321", "Lakshmi", "AA-103"],
  [3, "09:30", "10:25", "regular", "CSE322", "Sara", "AA-103"],
  [3, "10:30", "11:25", "regular", "CSS321", "Syamala", "AA-103"],
  [3, "11:30", "12:25", "regular", "CSE322", "Sara", "AA-103"],
  [3, "14:30", "16:25", "lab", "CSE321", "Lakshmi", "AA-103"],
  [4, "09:30", "10:25", "regular", "CSE321", "Lakshmi", "AA-103"],
  [4, "10:30", "11:25", "regular", "CSS321", "Syamala", "AA-103"],
  [4, "12:30", "13:25", "regular", "CSE322", "Sara", "AA-103"],
];

const cs2Schedule: PublishedSchedule = { classes: [...cs2, ...css322.options[1].classes], choices: [ioe321, isc321] };

const cs3: PublishedClass[] = [
  [1, "09:30", "10:25", "regular", "CSE322", "Suchithra", "AC-306"],
  [1, "11:30", "12:25", "regular", "CSE321", "Vineeth", "AC-306"],
  [1, "12:30", "13:25", "regular", "CSE322", "Suchithra", "AC-306"],
  [1, "14:30", "15:25", "regular", "CSS321", "Sushitha", "AC-306"],
  [2, "12:30", "13:25", "regular", "CSS321", "Sushitha", "AC-306"],
  [2, "15:30", "16:25", "regular", "CSE321", "Vineeth", "AC-306"],
  [3, "09:30", "10:25", "regular", "CSS321", "Sushitha", "AC-306"],
  [3, "10:30", "11:25", "regular", "CSE322", "Suchithra", "AC-306"],
  [3, "11:30", "12:25", "regular", "CSE321", "Vineeth", "AC-306"],
  [3, "14:30", "16:25", "lab", "CSE322", "Suchithra", "AC-306"],
  [4, "09:30", "11:25", "lab", "CSE321", "Vineeth", "AC-306"],
  [4, "11:30", "13:25", "lab", "CSS321", "Sushitha", "AC-306"],
];

const cs3Schedule: PublishedSchedule = { classes: [...cs3, ...css322.options[2].classes], choices: [ioe321, isc321] };

const cs4: PublishedClass[] = [
  [1, "09:30", "10:25", "regular", "CSE322", "Mirothali", "AB-211"],
  [1, "11:30", "13:25", "lab", "CSE322", "Mirothali", "AB-211"],
  [1, "14:30", "16:25", "lab", "CSS321", "Chinju", "AB-211"],
  [2, "10:30", "11:25", "regular", "CSS321", "Chinju", "AB-211"],
  [2, "12:30", "13:25", "regular", "CSS321", "Chinju", "AB-211"],
  [3, "09:30", "10:25", "regular", "CSE321", "Della", "AB-211"],
  [3, "10:30", "11:25", "regular", "CSE322", "Mirothali", "AB-211"],
  [3, "14:30", "16:25", "lab", "CSE321", "Della", "AB-211"],
  [4, "09:30", "10:25", "regular", "CSS321", "Chinju", "AB-211"],
  [4, "10:30", "11:25", "regular", "CSE321", "Della", "AB-211"],
  [4, "11:30", "12:25", "regular", "CSE322", "Mirothali", "AB-211"],
  [4, "12:30", "13:25", "regular", "CSE321", "Della", "AB-211"],
];

const cs4Schedule: PublishedSchedule = { classes: [...cs4, ...css322.options[3].classes], choices: [ioe321, isc321] };

const cyber1: PublishedClass[] = [
  [1, "09:30", "10:25", "regular", "CBS321", "Silambarasan", "AA-127"],
  [1, "10:30", "11:25", "regular", "CBE323", "Renu", "AA-127"],
  [1, "11:30", "13:25", "lab", "CBS321", "Silambarasan", "AA-127"],
  [1, "14:30", "15:25", "regular", "CBE323", "Renu", "AA-127"],
  [2, "08:30", "09:25", "regular", "ISC322", "Angel", "AA-127"],
  [2, "09:30", "10:25", "regular", "CBE323", "Renu", "AA-127"],
  [2, "10:30", "11:25", "regular", "CBS321", "Silambarasan", "AA-127"],
  [2, "11:30", "13:25", "lab", "CBE323", "Renu", "AA-127"],
  [3, "08:30", "09:25", "regular", "ISC322", "Angel", "AA-127"],
  [3, "09:30", "10:25", "regular", "CBE321", "Manjith", "AA-127"],
  [3, "11:30", "12:25", "regular", "CBE322", "Abin", "AA-127"],
  [4, "09:30", "11:25", "lab", "CBE322", "Abin", "AA-127"],
  [4, "12:30", "13:25", "regular", "CBE321", "Manjith", "AA-127"],
  [5, "08:30", "09:25", "regular", "ISC322", "Angel", "AA-127"],
  [5, "09:30", "10:25", "regular", "CBE322", "Abin", "AA-127"],
  [5, "10:30", "11:25", "regular", "CBE322", "Abin", "AA-127"],
  [5, "11:30", "12:25", "regular", "CBS321", "Silambarasan", "AA-127"],
  [5, "12:30", "13:25", "regular", "CBE321", "Manjith", "AA-127"],
];

const ioe322: ScheduleChoice = {
  id: "ioe322",
  title: "Open elective",
  options: [
    { section: "B1", classes: [
      [3, "10:30", "11:25", "regular", "IOE322", "Mahima", "AA-126"],
      [3, "12:30", "13:25", "regular", "IOE322", "Mahima", "AA-126"],
      [4, "11:30", "12:25", "regular", "IOE322", "Mahima", "AA-126"],
    ] },
    { section: "B2", classes: [
      [3, "10:30", "11:25", "regular", "IOE326", "Kanchan", "AA-127"],
      [3, "12:30", "13:25", "regular", "IOE326", "Kanchan", "AA-127"],
      [4, "11:30", "12:25", "regular", "IOE326", "Kanchan", "AA-127"],
    ] },
  ],
};

const cyber1Schedule: PublishedSchedule = { classes: cyber1, choices: [ioe322] };

const cyber2: PublishedClass[] = [
  [1, "09:30", "10:25", "regular", "CBS321", "Silambarasan", "AA-127"],
  [1, "10:30", "11:25", "regular", "CBE323", "Renu", "AA-127"],
  [1, "11:30", "13:25", "lab", "CBS321", "Silambarasan", "AA-127"],
  [1, "14:30", "15:25", "regular", "CBE323", "Renu", "AA-127"],
  [2, "08:30", "09:25", "regular", "ISC322", "Angel", "AA-127"],
  [2, "09:30", "10:25", "regular", "CBE323", "Renu", "AA-127"],
  [2, "10:30", "11:25", "regular", "CBS321", "Silambarasan", "AA-127"],
  [2, "11:30", "13:25", "lab", "CBE323", "Renu", "AA-127"],
  [3, "08:30", "09:25", "regular", "ISC322", "Angel", "AA-127"],
  [3, "09:30", "10:25", "regular", "CBE321", "Manjith", "AA-127"],
  [3, "11:30", "12:25", "regular", "CBE322", "Abin", "BD418"],
  [4, "09:30", "11:25", "lab", "CBE322", "Abin", "AA-127"],
  [4, "12:30", "13:25", "regular", "CBE321", "Manjith", "AA-127"],
  [5, "08:30", "09:25", "regular", "ISC322", "Angel", "AA-127"],
  [5, "09:30", "10:25", "regular", "CBE322", "Abin", "BD418"],
  [5, "10:30", "11:25", "regular", "CBE322", "Abin", "BD418"],
  [5, "11:30", "12:25", "regular", "CBS321", "Silambarasan", "AA-127"],
  [5, "12:30", "13:25", "regular", "CBE321", "Manjith", "AA-127"],
];

const cyber2Schedule: PublishedSchedule = { classes: cyber2, choices: [ioe322] };

const ec1: PublishedClass[] = [
  [1, "09:30", "10:25", "regular", "IOE323", "Leena", "AB-226"],
  [1, "10:30", "11:25", "regular", "ISC325", "Santhos", "AB-226"],
  [1, "11:30", "12:25", "regular", "IOE323", "Leena", "AB-226"],
  [1, "12:30", "13:25", "regular", "ECE323", "Della", "AB-226"],
  [2, "09:30", "10:25", "regular", "ECE323", "Della", "AB-226"],
  [2, "10:30", "11:25", "regular", "ISC325", "Santhos", "AB-226"],
  [2, "12:30", "13:25", "regular", "ECE323", "Della", "AB-226"],
  [3, "10:30", "11:25", "regular", "ISC325", "Santhos", "AB-226"],
  [3, "11:30", "12:25", "regular", "ECE322", "Venkatesh", "AB-226"],
  [3, "14:30", "16:25", "lab", "ECE322", "Venkatesh", "LAB-ECE2"],
  [4, "11:30", "12:25", "regular", "ECE322", "Venkatesh", "AB-226"],
  [5, "09:30", "10:25", "regular", "ECE322", "Venkatesh", "AB-226"],
  [5, "10:30", "11:25", "regular", "IOE323", "Leena", "AB-226"],
  [5, "11:30", "13:25", "lab", "ECE323", "Della", "LAB-ECE1"],
];

const ecs324: ScheduleChoice = {
  id: "ecs324",
  title: "Electronics elective",
  options: [
    { section: "B1", classes: [
      [1, "14:30", "15:25", "regular", "ECS324", "Minu & Ram", "AB-226"],
      [2, "15:30", "16:25", "regular", "ECS324", "Minu & Ram", "AB-226"],
      [3, "09:30", "10:25", "regular", "ECS324", "Minu & Ram", "AB-226"],
      [4, "12:30", "13:25", "regular", "ECS324", "Minu & Ram", "AB-226"],
    ] },
    { section: "B2", classes: [
      [1, "14:30", "15:25", "regular", "ECS325", "Lakshmi", "AB-103"],
      [2, "15:30", "16:25", "regular", "ECS325", "Lakshmi", "AB-103"],
      [3, "09:30", "10:25", "regular", "ECS325", "Lakshmi", "AB-103"],
      [4, "12:30", "13:25", "regular", "ECS325", "Lakshmi", "AB-103"],
    ] },
  ],
};

const ec1Schedule: PublishedSchedule = { classes: ec1, choices: [ecs324, css322] };

export const semester6 = {
  cs: { 1: cs1Schedule, 2: cs2Schedule, 3: cs3Schedule, 4: cs4Schedule },
  cyber: { 1: cyber1Schedule, 2: cyber2Schedule },
  ec: { 1: ec1Schedule, 2: ec1Schedule, 3: ec1Schedule, 4: ec1Schedule },
};
