import type { PublishedClass, PublishedSchedule, ScheduleChoice } from "@/types";

const cs1: PublishedClass[] = [
  [1, "09:30", "10:25", "regular", "CSE321", "EMG", "AA-111"],
  [1, "11:30", "13:25", "lab", "CSE322", "VP", "AA-111"],
  [2, "10:30", "11:25", "regular", "CSE322", "VP", "AA-111"],
  [2, "12:30", "13:25", "regular", "CSE321", "EMG", "AA-111"],
  [3, "09:30", "10:25", "regular", "CSE322", "VP", "AA-111"],
  [3, "10:30", "11:25", "regular", "CSS321", "BSP", "AA-111"],
  [3, "14:30", "16:25", "lab", "CSS321", "BSP", "AA-111"],
  [4, "09:30", "10:25", "regular", "CSS321", "BSP", "AA-111"],
  [4, "10:30", "11:25", "regular", "CSE321", "EMG", "AA-111"],
  [4, "11:30", "12:25", "regular", "CSS321", "BSP", "AA-111"],
  [4, "12:30", "13:25", "regular", "CSE322", "VP", "AA-111"],
  [4, "14:30", "16:25", "lab", "CSE321", "EMG", "AA-111"],
];

const ioe321: ScheduleChoice = {
  id: "ioe321",
  title: "Open elective",
  options: [
    { section: "B1", classes: [
      [2, "09:30", "10:25", "regular", "IOE321", "AKR", "AA-111"],
      [5, "10:30", "11:25", "regular", "IOE321", "AKR", "AA-111"],
      [5, "12:30", "13:25", "regular", "IOE321", "AKR", "AA-111"],
    ] },
    { section: "B2", classes: [
      [2, "09:30", "10:25", "regular", "IOE321", "UKN", "AA-103"],
      [5, "10:30", "11:25", "regular", "IOE321", "UKN", "AA-103"],
      [5, "12:30", "13:25", "regular", "IOE321", "UKN", "AA-103"],
    ] },
    { section: "B3", classes: [
      [2, "09:30", "10:25", "regular", "IOE324", "JPM", "AC-306"],
      [5, "10:30", "11:25", "regular", "IOE324", "JPM", "AC-306"],
      [5, "12:30", "13:25", "regular", "IOE324", "JPM", "AC-306"],
    ] },
    { section: "B4", classes: [
      [2, "09:30", "10:25", "regular", "IOE325", "RML + AS", "AB-211"],
      [5, "10:30", "11:25", "regular", "IOE325", "RML + AS", "AB-211"],
      [5, "12:30", "13:25", "regular", "IOE325", "RML + AS", "AB-211"],
    ] },
  ],
};

const css322: ScheduleChoice = {
  id: "css322",
  title: "Machine learning section",
  options: [
    { section: "B1", classes: [
      [2, "11:30", "12:25", "regular", "CSS322", "KSP", "AA-111"],
      [2, "14:30", "15:25", "regular", "CSS322", "KSP", "AA-111"],
      [3, "12:30", "13:25", "regular", "CSS322", "KSP", "AA-111"],
    ] },
    { section: "B2", classes: [
      [2, "11:30", "12:25", "regular", "CSS322", "PS", "AA-103"],
      [2, "14:30", "15:25", "regular", "CSS322", "PS", "AA-103"],
      [3, "12:30", "13:25", "regular", "CSS322", "PS", "AA-103"],
    ] },
    { section: "B3", classes: [
      [2, "11:30", "12:25", "regular", "CSS322", "MRC", "AC-306"],
      [2, "14:30", "15:25", "regular", "CSS322", "MRC", "AC-306"],
      [3, "12:30", "13:25", "regular", "CSS322", "MRC", "AC-306"],
    ] },
    { section: "B4", classes: [
      [2, "11:30", "12:25", "regular", "CSS322", "AKM", "AB-211"],
      [2, "14:30", "15:25", "regular", "CSS322", "AKM", "AB-211"],
      [3, "12:30", "13:25", "regular", "CSS322", "AKM", "AB-211"],
    ] },
  ],
};

const isc321: ScheduleChoice = {
  id: "isc321",
  title: "Science elective",
  options: [
    { section: "B1", classes: [
      [3, "16:30", "17:25", "regular", "ISC321", "JMA", "AA-111"],
      [5, "09:30", "10:25", "regular", "ISC321", "JMA", "AA-111"],
      [5, "11:30", "12:25", "regular", "ISC321", "JMA", "AA-111"],
    ] },
    { section: "B3", classes: [
      [3, "16:30", "17:25", "regular", "ISC323", "DSL", "AC-306"],
      [5, "09:30", "10:25", "regular", "ISC323", "DSL", "AC-306"],
      [5, "11:30", "12:25", "regular", "ISC323", "DSL", "AC-306"],
    ] },
    { section: "B4", classes: [
      [3, "16:30", "17:25", "regular", "ISC323", "CCK", "AB-211"],
      [5, "09:30", "10:25", "regular", "ISC323", "CCK", "AB-211"],
      [5, "11:30", "12:25", "regular", "ISC323", "CCK", "AB-211"],
    ] },
    { section: "B2", classes: [
      [3, "16:30", "17:25", "regular", "ISC324", "SP", "AA-103"],
      [5, "09:30", "10:25", "regular", "ISC324", "SP", "AA-103"],
      [5, "11:30", "12:25", "regular", "ISC324", "SP", "AA-103"],
    ] },
  ],
};

const cs1Schedule: PublishedSchedule = { classes: cs1, choices: [ioe321, css322, isc321] };

const cs2: PublishedClass[] = [
  [1, "09:30", "10:25", "regular", "CSS321", "SLS", "AA-103"],
  [1, "10:30", "11:25", "regular", "CSE321", "LNS", "AA-103"],
  [1, "11:30", "13:25", "lab", "CSS321", "SLS", "AA-103"],
  [1, "14:30", "16:25", "lab", "CSE322", "SR", "AA-103"],
  [2, "12:30", "13:25", "regular", "CSE321", "LNS", "AA-103"],
  [3, "09:30", "10:25", "regular", "CSE322", "SR", "AA-103"],
  [3, "10:30", "11:25", "regular", "CSS321", "SLS", "AA-103"],
  [3, "11:30", "12:25", "regular", "CSE322", "SR", "AA-103"],
  [3, "14:30", "16:25", "lab", "CSE321", "LNS", "AA-103"],
  [4, "09:30", "10:25", "regular", "CSE321", "LNS", "AA-103"],
  [4, "10:30", "11:25", "regular", "CSS321", "SLS", "AA-103"],
  [4, "12:30", "13:25", "regular", "CSE322", "SR", "AA-103"],
];

const cs2Schedule: PublishedSchedule = { classes: cs2, choices: [ioe321, css322, isc321] };

const cs3: PublishedClass[] = [
  [1, "09:30", "10:25", "regular", "CSE322", "MSS", "AC-306"],
  [1, "11:30", "12:25", "regular", "CSE321", "VPL", "AC-306"],
  [1, "12:30", "13:25", "regular", "CSE322", "MSS", "AC-306"],
  [1, "14:30", "15:25", "regular", "CSS321", "SSJ", "AC-306"],
  [2, "12:30", "13:25", "regular", "CSS321", "SSJ", "AC-306"],
  [2, "15:30", "16:25", "regular", "CSE321", "VPL", "AC-306"],
  [3, "09:30", "10:25", "regular", "CSS321", "SSJ", "AC-306"],
  [3, "10:30", "11:25", "regular", "CSE322", "MSS", "AC-306"],
  [3, "11:30", "12:25", "regular", "CSE321", "VPL", "AC-306"],
  [3, "14:30", "16:25", "lab", "CSE322", "MSS", "AC-306"],
  [4, "09:30", "11:25", "lab", "CSE321", "VPL", "AC-306"],
  [4, "11:30", "13:25", "lab", "CSS321", "SSJ", "AC-306"],
];

const cs3Schedule: PublishedSchedule = { classes: cs3, choices: [ioe321, css322, isc321] };

const cs4: PublishedClass[] = [
  [1, "09:30", "10:25", "regular", "CSE322", "MRC", "AB-211"],
  [1, "11:30", "13:25", "lab", "CSE322", "MRC", "AB-211"],
  [1, "14:30", "16:25", "lab", "CSS321", "CNJ", "AB-211"],
  [2, "10:30", "11:25", "regular", "CSS321", "CNJ", "AB-211"],
  [2, "12:30", "13:25", "regular", "CSS321", "CNJ", "AB-211"],
  [3, "09:30", "10:25", "regular", "CSE321", "DT", "AB-211"],
  [3, "10:30", "11:25", "regular", "CSE322", "MRC", "AB-211"],
  [3, "14:30", "16:25", "lab", "CSE321", "DT", "AB-211"],
  [4, "09:30", "10:25", "regular", "CSS321", "CNJ", "AB-211"],
  [4, "10:30", "11:25", "regular", "CSE321", "DT", "AB-211"],
  [4, "11:30", "12:25", "regular", "CSE322", "MRC", "AB-211"],
  [4, "12:30", "13:25", "regular", "CSE321", "DT", "AB-211"],
];

const cs4Schedule: PublishedSchedule = { classes: cs4, choices: [ioe321, css322, isc321] };

const cyber1: PublishedClass[] = [
  [1, "09:30", "10:25", "regular", "CBS321", "ES", "AA-127"],
  [1, "10:30", "11:25", "regular", "CBE323", "RMD", "AA-127"],
  [1, "11:30", "13:25", "lab", "CBS321", "ES", "AA-127"],
  [1, "14:30", "15:25", "regular", "CBE323", "RMD", "AA-127"],
  [2, "08:30", "09:25", "regular", "ISC322", "ATH", "AA-127"],
  [2, "09:30", "10:25", "regular", "CBE323", "RMD", "AA-127"],
  [2, "10:30", "11:25", "regular", "CBS321", "ES", "AA-127"],
  [2, "11:30", "13:25", "lab", "CBE323", "RMD", "AA-127"],
  [3, "08:30", "09:25", "regular", "ISC322", "ATH", "AA-127"],
  [3, "09:30", "10:25", "regular", "CBE321", "MBC", "AA-127"],
  [3, "11:30", "12:25", "regular", "CBE322", "AOP", "AA-127"],
  [4, "09:30", "11:25", "lab", "CBE322", "AOP", "AA-127"],
  [4, "12:30", "13:25", "regular", "CBE321", "MBC", "AA-127"],
  [5, "08:30", "09:25", "regular", "ISC322", "ATH", "AA-127"],
  [5, "09:30", "10:25", "regular", "CBE322", "AOP", "AA-127"],
  [5, "10:30", "11:25", "regular", "CBE322", "AOP", "AA-127"],
  [5, "11:30", "12:25", "regular", "CBS321", "ES", "AA-127"],
  [5, "12:30", "13:25", "regular", "CBE321", "MBC", "AA-127"],
];

const ioe322: ScheduleChoice = {
  id: "ioe322",
  title: "Open elective",
  options: [
    { section: "B1", classes: [
      [3, "10:30", "11:25", "regular", "IOE322", "MMM", "AA-126"],
      [3, "12:30", "13:25", "regular", "IOE322", "MMM", "AA-126"],
      [4, "11:30", "12:25", "regular", "IOE322", "MMM", "AA-126"],
    ] },
    { section: "B2", classes: [
      [3, "10:30", "11:25", "regular", "IOE326", "KLK", "AA-127"],
      [3, "12:30", "13:25", "regular", "IOE326", "KLK", "AA-127"],
      [4, "11:30", "12:25", "regular", "IOE326", "KLK", "AA-127"],
    ] },
  ],
};

const cyber1Schedule: PublishedSchedule = { classes: cyber1, choices: [ioe322] };

const cyber2: PublishedClass[] = [
  [1, "09:30", "10:25", "regular", "CBS321", "ES", "AA-127"],
  [1, "10:30", "11:25", "regular", "CBE323", "RMD", "AA-127"],
  [1, "11:30", "13:25", "lab", "CBS321", "ES", "AA-127"],
  [1, "14:30", "15:25", "regular", "CBE323", "RMD", "AA-127"],
  [2, "08:30", "09:25", "regular", "ISC322", "ATH", "AA-127"],
  [2, "09:30", "10:25", "regular", "CBE323", "RMD", "AA-127"],
  [2, "10:30", "11:25", "regular", "CBS321", "ES", "AA-127"],
  [2, "11:30", "13:25", "lab", "CBE323", "RMD", "AA-127"],
  [3, "08:30", "09:25", "regular", "ISC322", "ATH", "AA-127"],
  [3, "09:30", "10:25", "regular", "CBE321", "MBC", "AA-127"],
  [3, "11:30", "12:25", "regular", "CBE322", "AOP", "BD418"],
  [4, "09:30", "11:25", "lab", "CBE322", "AOP", "AA-127"],
  [4, "12:30", "13:25", "regular", "CBE321", "MBC", "AA-127"],
  [5, "08:30", "09:25", "regular", "ISC322", "ATH", "AA-127"],
  [5, "09:30", "10:25", "regular", "CBE322", "AOP", "BD418"],
  [5, "10:30", "11:25", "regular", "CBE322", "AOP", "BD418"],
  [5, "11:30", "12:25", "regular", "CBS321", "ES", "AA-127"],
  [5, "12:30", "13:25", "regular", "CBE321", "MBC", "AA-127"],
];

const cyber2Schedule: PublishedSchedule = { classes: cyber2, choices: [ioe322] };

const ec1: PublishedClass[] = [
  [1, "09:30", "10:25", "regular", "IOE323", "LM", "AB-226"],
  [1, "10:30", "11:25", "regular", "ISC325", "SKA", "AB-226"],
  [1, "11:30", "12:25", "regular", "IOE323", "LM", "AB-226"],
  [1, "12:30", "13:25", "regular", "ECE323", "DT", "AB-226"],
  [2, "09:30", "10:25", "regular", "ECE323", "DT", "AB-226"],
  [2, "10:30", "11:25", "regular", "ISC325", "SKA", "AB-226"],
  [2, "12:30", "13:25", "regular", "ECE323", "DT", "AB-226"],
  [3, "10:30", "11:25", "regular", "ISC325", "SKA", "AB-226"],
  [3, "11:30", "12:25", "regular", "ECE322", "SV", "AB-226"],
  [3, "14:30", "16:25", "lab", "ECE322", "SV", "LAB-ECE2"],
  [4, "11:30", "12:25", "regular", "ECE322", "SV", "AB-226"],
  [5, "09:30", "10:25", "regular", "ECE322", "SV", "AB-226"],
  [5, "10:30", "11:25", "regular", "IOE323", "LM", "AB-226"],
  [5, "11:30", "13:25", "lab", "ECE323", "DT", "LAB-ECE1"],
];

const ecs324: ScheduleChoice = {
  id: "ecs324",
  title: "Electronics elective",
  options: [
    { section: "B1", classes: [
      [1, "14:30", "15:25", "regular", "ECS324", "MAP + RBP", "AB-226"],
      [2, "15:30", "16:25", "regular", "ECS324", "MAP + RBP", "AB-226"],
      [3, "09:30", "10:25", "regular", "ECS324", "MAP + RBP", "AB-226"],
      [4, "12:30", "13:25", "regular", "ECS324", "MAP + RBP", "AB-226"],
    ] },
    { section: "B2", classes: [
      [1, "14:30", "15:25", "regular", "ECS325", "LNS", "AB-103"],
      [2, "15:30", "16:25", "regular", "ECS325", "LNS", "AB-103"],
      [3, "09:30", "10:25", "regular", "ECS325", "LNS", "AB-103"],
      [4, "12:30", "13:25", "regular", "ECS325", "LNS", "AB-103"],
    ] },
  ],
};

const ec1Schedule: PublishedSchedule = { classes: ec1, choices: [ecs324, css322] };

export const semester6 = {
  cs: { 1: cs1Schedule, 2: cs2Schedule, 3: cs3Schedule, 4: cs4Schedule },
  cyber: { 1: cyber1Schedule, 2: cyber2Schedule },
  ec: { 1: ec1Schedule, 2: ec1Schedule, 3: ec1Schedule, 4: ec1Schedule },
};
