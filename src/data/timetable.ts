import type { PublishedClass, PublishedSchedule, ScheduleChoice } from "@/types";

export const term = {
  id: "even-2027",
  label: "Even 2027",
  startsOn: "2026-12-21",
  endsOn: "2027-06-30",
} as const;

export const intakes = [
  { year: 2026, semester: 2, batchCount: 5 },
  { year: 2025, semester: 4, batchCount: 4 },
  { year: 2024, semester: 6, batchCount: 4 },
  { year: 2023, semester: 8, batchCount: 3 },
] as const;

export const branches = {
  BCS: { name: "Computer science", programme: "cs" },
  BCD: { name: "AI and data science", programme: "cs" },
  BEC: { name: "Electronics", programme: "ec" },
  BCY: { name: "Cyber security", programme: "cyber" },
  BMC: { name: "Maths and computing", programme: "maths" },
} as const;

export function isTimetableBranch(code: string): code is keyof typeof branches {
  return Object.prototype.hasOwnProperty.call(branches, code);
}

export const branchCodes = Object.keys(branches).filter(isTimetableBranch);
export const semesters = intakes.map(({ semester }) => semester);

// The period headers on every batch page place lunch between these times.
export const lunchPeriods = {
  2: { startTime: "12:00", endTime: "13:00" },
  4: { startTime: "13:00", endTime: "14:00" },
  6: { startTime: "13:25", endTime: "14:30" },
  8: { startTime: "14:00", endTime: "15:00" },
} satisfies Record<(typeof semesters)[number], { startTime: string; endTime: string }>;

type Programme = (typeof branches)[keyof typeof branches]["programme"];
// Not every branch has reached every semester. Maths and computing began with the 2026 intake.
type SemesterPages = Partial<Record<Programme, Record<number, PublishedSchedule>>>;

export const courses = {
  CAC121: "Artificial Intelligence",
  CSC121: "Data Structures",
  CSC122: "Computer Organization",
  CSC123: "Object Oriented Programming",
  CSL121: "Data Structures Lab",
  CSL122: "Object Oriented Programming Lab",
  ECC121: "Electronic Devices and Circuits",
  ECC122: "Solid State Devices",
  ECL121: "Electronic Devices and Circuits Lab",
  HMC121: "Personality Development & Soft Skills",
  MAC121: "Discrete Mathematics",
  MAC122: "Modern Algebra",
  MAC123: "Real and Complex Analysis",
  MAC124: "Vector Calculus and Applications",
  ICS221: "Operating Systems",
  ICS222: "Object-Oriented Analysis and Design",
  ICS223: "Compiler Design",
  ICS224: "Computer Networks",
  ICS225: "Data Structures III",
  IHS221: "Fundamentals of Economics",
  IHS222: "Principles of Management",
  IMA221: "Differential Equations and Transforms",
  ICS226: "Secure Software Engineering",
  IHS223: "Risk Management",
  IEC221: "Digital Design with Hardware Description Languages",
  IEC222: "Digital Communication",
  IEC223: "Electromagnetic Theory",
  CSE321: "Embedded Systems Design",
  CSE322: "Cloud Computing",
  CSS321: "Data Warehousing and Data Mining",
  CSS322: "Machine Learning",
  IOE321: "Blockchain Technology and Applications",
  IOE324: "Introduction to DevOps and Microservices",
  IOE325: "Introduction to Quantum Machine Learning",
  ISC321: "High Performance and Scientific Computing",
  ISC323: "Introduction to Network Science Analytics",
  ISC324: "Fuzzy Mathematics and Intelligent Systems",
  CBE321: "Machine Learning and Cyber Security",
  CBE322: "Digital Forensics",
  CBE323: "Cryptography",
  CBS321: "Cloud Computing and Security",
  IOE322: "Information Security Standards, Policies, Strategies & Audits",
  IOE326: "Agentic AI for Cyber Security",
  ISC322: "Criminal Psychology and Behavior Intelligence",
  ECE322: "Embedded Systems",
  ECE323: "Internet of Things",
  ECS324: "Advanced Digital Signal Processing",
  ECS325: "VLSI Testing and Verification",
  IOE323: "Computer Vision",
  ISC325: "Control Systems",
  CSS421: "Edge Computing",
  CSS423: "Internet of Things",
  CSS424: "Time Series Analytics",
  CSS425: "Scientific Machine Learning",
  CSS426: "Machine Learning Operations (MLOps)",
  IOE421: "Large Language Models",
  IOE424: "Generative Artificial Intelligence Techniques",
  CBS421: "Cyber Ethics, Privacy and Legal Issues",
  CBS422: "Biometric Security",
  IOE422: "Lightweight Cryptography",
  IOE423: "Large Language Models Security and Prompt Engineering",
  ECS421: "Design of Digital Integrated Circuits",
  ECS423: "Robotics and Automation",
};

// Pinned to the instructors in the published course legends. Short names can be ambiguous.
export const facultyProfileIds: Readonly<Partial<Record<string, string>>> = {
  Abin: "dr-abin-oommen-philip",
  Alkha: "dr-alkha-mohan",
  Amit: "dr-amit-kumar-roy",
  Anandhu: "dr-anandhu-mohan",
  Ananth: "dr-ananth-a",
  Angel: "dr-angel-thomas",
  Anitha: "ms-anitha-ambat",
  Ansith: "dr-ansith-s",
  Anu: "dr-anu-maria-sebastian",
  Asha: "dr-asha-sebastian",
  Athira: "dr-athira-b",
  Bakkyaraj: "dr-bakkyaraj-t",
  Balasubramanian: "dr-balasubramanian-p",
  Binu: "dr-binu-m",
  Chakradhar: "dr-chakradhar-padamutham",
  Chinju: "dr-chinju-john",
  Christina: "dr-christina-terese-joseph",
  Cinu: "dr-cinu-c-kiliroor",
  Debabrata: "mr-debabrata-dalai",
  Debarati: "dr-debarati-ganguly",
  Deepak: "dr-deepak-jose",
  Della: "dr-della-thomas",
  Dhakshayani: "dr-dhakshayani-j",
  Dhanyamol: "dr-dhanyamol-m-v",
  Divya: "dr-divya-sindhu-lekha",
  Ebin: "dr-ebin-deni-raj",
  Emy: "dr-emy-mariam-george",
  Fasila: "dr-fasila-k-a",
  Gayathri: "dr-gayathri-g-r",
  Goutam: "dr-goutam-mali",
  Guravaiah: "dr-koppala-guravaiah",
  Jai: "dr-s-jai-ganesh",
  Jaisooraj: "dr-jaisooraj-j",
  Jalaja: "dr-jalaja-m-j",
  Jayakrushna: "dr-jayakrushna-sahoo",
  Jeena: "dr-jeena-thomas",
  Jobin: "dr-jobin-jose",
  John: "dr-john-paul-martin",
  Josit: "dr-josit-mariya",
  Kala: "dr-kala-s",
  Kanchan: "dr-kanchan-lata-kashyap",
  Krishnendhu: "dr-krishnendhu-s-p",
  Kumaresan: "dr-kumaresan-g",
  Lakshmi: "dr-lakshmi-n-s",
  Lavanya: "dr-lavanya-settipalli",
  Leena: "dr-leena-mary",
  Lidiya: "dr-lidiya-lilly-thampi",
  Mahima: "dr-mahima-mary-mathews",
  Manjith: "dr-manjith-b-c",
  Manu: "dr-manu-madhavan",
  Mathew: "dr-mathew-c-d",
  Milind: "dr-milind-thomas-themalil",
  Minu: "dr-minu-a-pillai",
  Mirothali: "dr-mirothali-chand-c",
  Murugan: "dr-murugan-d",
  Nandini: "dr-nandini-j-warrier",
  Nayana: "dr-nayana-p-g",
  Nisha: "dr-nisha-j-s",
  Panchami: "dr-panchami-v",
  Prajeesh: "dr-a-v-prajeesh",
  Priyadarshini: "dr-priyadharshini-s",
  Rajesh: "dr-rajesh-g",
  Ram: "prof-ram-bilas-pachori",
  Reetha: "dr-reetha-thomas",
  Renu: "dr-renu-mary-daniel",
  Riyasudheen: "dr-riyasudheen-t-k",
  Rosebell: "dr-rosebell-paul",
  Rubell: "dr-rubell-marion-lincy-g",
  Santhos: "dr-santhos-kumar-a",
  Sara: "dr-sara-renjit",
  Shajulin: "dr-shajulin-benedict",
  Silambarasan: "dr-e-silambarasan",
  Sivaiah: "dr-sivaiah-bellamkonda",
  Sreeja: "dr-sreeja-m-u",
  Suchithra: "dr-suchithra-m-s",
  Suriya: "dr-suriyapriya-k",
  Sushitha: "dr-sushitha-susan-joseph",
  Syamala: "dr-syamala-s",
  Unnikrishnan: "dr-unnikrishnan-k-n",
  Venkatesh: "dr-venkatesh-s",
  Victer: "dr-p-victer-paul",
  Vineeth: "dr-vineeth-palliyembil",
};

// Each class lists weekday (Monday = 1), start, end, session, course, instructor and room.

function semester2(): SemesterPages {
  const cs1: PublishedClass[] = [
    [1, "08:00", "08:55", "regular", "CSC123", "Dhakshayani", "BC-301B"],
    [1, "09:00", "09:55", "regular", "CSC121", "Amit", "BC-301B"],
    [1, "10:05", "11:00", "regular", "CSC123", "Dhakshayani", "BC-301B"],
    [1, "11:05", "12:00", "regular", "CSC121", "Amit", "BC-301B"],
    [1, "13:00", "13:55", "regular", "CSC122", "Emy", "BC-301B"],
    [2, "08:00", "08:55", "regular", "CSC122", "Emy", "BC-301B"],
    [2, "09:00", "09:55", "regular", "HMC121", "Josit & Renjitha", "BC-301B"],
    [2, "10:05", "11:00", "tutorial", "CSC122", "Emy", "BC-301B"],
    [2, "11:05", "12:00", "tutorial", "CSC121", "Amit", "BC-301B"],
    [2, "13:00", "14:55", "lab", "CSL122", "Dhakshayani", "BC-301B"],
    [3, "08:00", "08:55", "regular", "CSC121", "Amit", "BC-301B"],
    [3, "09:00", "09:55", "regular", "CAC121", "Prajeesh", "BC-301B"],
    [3, "10:05", "11:00", "tutorial", "MAC121", "Suriya", "BC-301B"],
    [3, "11:05", "12:00", "regular", "CSC122", "Emy", "BC-301B"],
    [3, "13:00", "13:55", "regular", "MAC121", "Suriya", "BC-301B"],
    [4, "08:00", "08:55", "regular", "HMC121", "Josit & Renjitha", "BC-301B"],
    [4, "09:00", "09:55", "regular", "CAC121", "Prajeesh", "BC-301B"],
    [4, "10:05", "11:00", "regular", "MAC121", "Suriya", "BC-301B"],
    [4, "11:05", "12:00", "regular", "HMC121", "Josit & Renjitha", "BC-301B"],
    [4, "13:00", "13:55", "tutorial", "CSC123", "Dhakshayani", "BC-301B"],
    [4, "14:00", "14:55", "regular", "MAC121", "Suriya", "BC-301B"],
    [5, "09:00", "11:00", "lab", "CSL121", "Chakradhar", "BC-301B"],
    [5, "11:05", "12:00", "regular", "CAC121", "Prajeesh", "BC-301B"],
  ];

  const cs2: PublishedClass[] = [
    [1, "09:00", "11:00", "lab", "CSL122", "Sivaiah", "BC-302"],
    [1, "11:05", "12:00", "regular", "CSC122", "Debarati", "BC-302"],
    [1, "13:00", "13:55", "regular", "HMC121", "Gayathri & Renjitha", "BC-302"],
    [1, "14:00", "14:55", "regular", "CSC122", "Debarati", "BC-302"],
    [2, "08:00", "08:55", "tutorial", "CSC122", "Debarati", "BC-302"],
    [2, "09:00", "11:00", "lab", "CSL121", "Jobin", "BC-302"],
    [2, "11:05", "12:00", "regular", "HMC121", "Gayathri & Renjitha", "BC-302"],
    [2, "13:00", "13:55", "tutorial", "CSC123", "Sivaiah", "BC-302"],
    [3, "08:00", "08:55", "regular", "HMC121", "Gayathri & Renjitha", "BC-302"],
    [3, "09:00", "09:55", "regular", "CAC121", "Manju", "BC-302"],
    [3, "10:05", "11:00", "tutorial", "MAC121", "Dhanyamol & Riyasudheen", "BC-302"],
    [3, "11:05", "12:00", "regular", "CSC121", "Ansith", "BC-302"],
    [3, "13:00", "13:55", "regular", "MAC121", "Dhanyamol & Riyasudheen", "BC-302"],
    [4, "08:00", "08:55", "regular", "CSC121", "Ansith", "BC-302"],
    [4, "09:00", "09:55", "regular", "CAC121", "Manju", "BC-302"],
    [4, "10:05", "11:00", "regular", "MAC121", "Dhanyamol & Riyasudheen", "BC-302"],
    [4, "11:05", "12:00", "tutorial", "CSC121", "Ansith", "BC-302"],
    [4, "13:00", "13:55", "regular", "CSC123", "Sivaiah", "BC-302"],
    [4, "14:00", "14:55", "regular", "MAC121", "Dhanyamol & Riyasudheen", "BC-302"],
    [5, "08:00", "08:55", "regular", "CSC123", "Sivaiah", "BC-302"],
    [5, "09:00", "09:55", "regular", "CSC122", "Debarati", "BC-302"],
    [5, "10:05", "11:00", "regular", "CSC121", "Ansith", "BC-302"],
    [5, "11:05", "12:00", "regular", "CAC121", "Manju", "BC-302"],
  ];

  const cs3: PublishedClass[] = [
    [1, "09:00", "11:00", "lab", "CSL122", "Guravaiah", "BC-303"],
    [1, "11:05", "12:00", "regular", "CSC121", "Prajeesh", "BC-303"],
    [1, "13:00", "14:55", "lab", "CSL121", "Lavanya", "BC-303"],
    [2, "08:00", "08:55", "regular", "CSC121", "Prajeesh", "BC-303"],
    [2, "09:00", "09:55", "regular", "HMC121", "To be announced & Anjali", "BC-303"],
    [2, "10:05", "11:00", "regular", "CSC121", "Prajeesh", "BC-303"],
    [2, "11:05", "12:00", "regular", "HMC121", "To be announced & Anjali", "BC-303"],
    [3, "08:00", "08:55", "regular", "CSC122", "Nisha", "BC-303"],
    [3, "09:00", "09:55", "regular", "CAC121", "Anu", "BC-303"],
    [3, "10:05", "11:00", "tutorial", "MAC121", "Nayana", "BC-303"],
    [3, "11:05", "12:00", "regular", "CSC122", "Nisha", "BC-303"],
    [3, "13:00", "13:55", "regular", "MAC121", "Nayana", "BC-303"],
    [3, "14:00", "14:55", "tutorial", "CSC123", "Goutam", "BC-303"],
    [4, "08:00", "08:55", "regular", "HMC121", "To be announced & Anjali", "BC-303"],
    [4, "09:00", "09:55", "regular", "CAC121", "Anu", "BC-303"],
    [4, "10:05", "11:00", "regular", "MAC121", "Nayana", "BC-303"],
    [4, "11:05", "12:00", "regular", "CSC122", "Nisha", "BC-303"],
    [4, "13:00", "13:55", "regular", "CSC123", "Goutam", "BC-303"],
    [4, "14:00", "14:55", "regular", "MAC121", "Nayana", "BC-303"],
    [5, "08:00", "08:55", "regular", "CSC123", "Goutam", "BC-303"],
    [5, "09:00", "09:55", "tutorial", "CSC121", "Prajeesh", "BC-303"],
    [5, "10:05", "11:00", "tutorial", "CSC122", "Nisha", "BC-303"],
    [5, "11:05", "12:00", "regular", "CAC121", "Anu", "BC-303"],
  ];

  const cs4: PublishedClass[] = [
    [1, "08:00", "08:55", "regular", "HMC121", "Gayathri & Anjali", "BB-201B"],
    [1, "09:00", "09:55", "regular", "CSC121", "Krishnendhu", "BB-201B"],
    [1, "10:05", "11:00", "regular", "CSC123", "Jeena", "BB-201B"],
    [1, "11:05", "12:00", "regular", "CSC122", "Jalaja", "BB-201B"],
    [1, "13:00", "13:55", "regular", "CSC121", "Krishnendhu", "BB-201B"],
    [2, "08:00", "08:55", "tutorial", "CSC121", "Krishnendhu", "BB-201B"],
    [2, "09:00", "09:55", "regular", "CSC122", "Jalaja", "BB-201B"],
    [2, "10:05", "11:00", "regular", "CSC121", "Krishnendhu", "BB-201B"],
    [2, "11:05", "12:00", "tutorial", "CSC122", "Jalaja", "BB-201B"],
    [2, "13:00", "14:55", "lab", "CSL122", "Anitha", "BB-201B"],
    [3, "08:00", "08:55", "regular", "CSC122", "Jalaja", "BB-201B"],
    [3, "09:00", "09:55", "regular", "CAC121", "Suchithra", "BB-201B"],
    [3, "10:05", "11:00", "tutorial", "MAC121", "Anandhu", "BB-201B"],
    [3, "11:05", "12:00", "regular", "HMC121", "Gayathri & Anjali", "BB-201B"],
    [3, "13:00", "13:55", "regular", "MAC121", "Anandhu", "BB-201B"],
    [4, "09:00", "09:55", "regular", "CAC121", "Suchithra", "BB-201B"],
    [4, "10:05", "11:00", "regular", "MAC121", "Anandhu", "BB-201B"],
    [4, "11:05", "12:00", "regular", "HMC121", "Gayathri & Anjali", "BB-201B"],
    [4, "13:00", "13:55", "tutorial", "CSC123", "Jeena", "BB-201B"],
    [4, "14:00", "14:55", "regular", "MAC121", "Anandhu", "BB-201B"],
    [5, "08:00", "08:55", "regular", "CSC123", "Jeena", "BB-201B"],
    [5, "09:00", "11:00", "lab", "CSL121", "Kumaresan", "BB-201B"],
    [5, "11:05", "12:00", "regular", "CAC121", "Suchithra", "BB-201B"],
  ];

  // Batch 5 has no section of its own for these two courses and joins batches 1 to 4.
  const cac121: ScheduleChoice = {
    id: "cac121",
    title: "Artificial intelligence section",
    options: [
      { section: "B1", classes: [
        [3, "09:00", "09:55", "regular", "CAC121", "Prajeesh", "BC-301B"],
        [4, "09:00", "09:55", "regular", "CAC121", "Prajeesh", "BC-301B"],
        [5, "11:05", "12:00", "regular", "CAC121", "Prajeesh", "BC-301B"],
      ] },
      { section: "B2", classes: [
        [3, "09:00", "09:55", "regular", "CAC121", "Manju", "BC-302"],
        [4, "09:00", "09:55", "regular", "CAC121", "Manju", "BC-302"],
        [5, "11:05", "12:00", "regular", "CAC121", "Manju", "BC-302"],
      ] },
      { section: "B3", classes: [
        [3, "09:00", "09:55", "regular", "CAC121", "Anu", "BC-303"],
        [4, "09:00", "09:55", "regular", "CAC121", "Anu", "BC-303"],
        [5, "11:05", "12:00", "regular", "CAC121", "Anu", "BC-303"],
      ] },
      { section: "B4", classes: [
        [3, "09:00", "09:55", "regular", "CAC121", "Suchithra", "BB-201B"],
        [4, "09:00", "09:55", "regular", "CAC121", "Suchithra", "BB-201B"],
        [5, "11:05", "12:00", "regular", "CAC121", "Suchithra", "BB-201B"],
      ] },
    ],
  };

  const mac121: ScheduleChoice = {
    id: "mac121",
    title: "Discrete mathematics section",
    options: [
      { section: "B1", classes: [
        [3, "10:05", "11:00", "tutorial", "MAC121", "Suriya", "BC-301B"],
        [3, "13:00", "13:55", "regular", "MAC121", "Suriya", "BC-301B"],
        [4, "10:05", "11:00", "regular", "MAC121", "Suriya", "BC-301B"],
        [4, "14:00", "14:55", "regular", "MAC121", "Suriya", "BC-301B"],
      ] },
      { section: "B2", classes: [
        [3, "10:05", "11:00", "tutorial", "MAC121", "Dhanyamol & Riyasudheen", "BC-302"],
        [3, "13:00", "13:55", "regular", "MAC121", "Dhanyamol & Riyasudheen", "BC-302"],
        [4, "10:05", "11:00", "regular", "MAC121", "Dhanyamol & Riyasudheen", "BC-302"],
        [4, "14:00", "14:55", "regular", "MAC121", "Dhanyamol & Riyasudheen", "BC-302"],
      ] },
      { section: "B3", classes: [
        [3, "10:05", "11:00", "tutorial", "MAC121", "Nayana", "BC-303"],
        [3, "13:00", "13:55", "regular", "MAC121", "Nayana", "BC-303"],
        [4, "10:05", "11:00", "regular", "MAC121", "Nayana", "BC-303"],
        [4, "14:00", "14:55", "regular", "MAC121", "Nayana", "BC-303"],
      ] },
      { section: "B4", classes: [
        [3, "10:05", "11:00", "tutorial", "MAC121", "Anandhu", "BB-201B"],
        [3, "13:00", "13:55", "regular", "MAC121", "Anandhu", "BB-201B"],
        [4, "10:05", "11:00", "regular", "MAC121", "Anandhu", "BB-201B"],
        [4, "14:00", "14:55", "regular", "MAC121", "Anandhu", "BB-201B"],
      ] },
    ],
  };

  const cs5: PublishedClass[] = [
    [1, "08:00", "08:55", "regular", "HMC121", "To be announced & Renjitha", "BB-202"],
    [1, "09:00", "09:55", "regular", "CSC122", "Milind", "BB-202"],
    [1, "10:05", "11:00", "regular", "CSC123", "Nandini", "BB-202"],
    [1, "11:05", "12:00", "regular", "CSC121", "Cinu", "BB-202"],
    [1, "13:00", "14:55", "lab", "CSL121", "Lidiya", "BB-202"],
    [2, "08:00", "08:55", "tutorial", "CSC121", "Cinu", "BB-202"],
    [2, "09:00", "09:55", "tutorial", "CSC122", "Milind", "BB-202"],
    [2, "10:05", "11:00", "regular", "CSC121", "Cinu", "BB-202"],
    [2, "11:05", "12:00", "regular", "CSC122", "Milind", "BB-202"],
    [2, "13:00", "14:55", "lab", "CSL122", "Manu", "BB-202"],
    [3, "11:05", "12:00", "regular", "HMC121", "To be announced & Renjitha", "BB-202"],
    [4, "11:05", "12:00", "regular", "CSC121", "Cinu", "BB-202"],
    [4, "13:00", "13:55", "tutorial", "CSC123", "Nandini", "BB-202"],
    [5, "08:00", "08:55", "regular", "CSC123", "Nandini", "BB-202"],
    [5, "09:00", "09:55", "regular", "HMC121", "To be announced & Renjitha", "BB-202"],
    [5, "10:05", "11:00", "regular", "CSC122", "Milind", "BB-202"],
  ];

  const ec1: PublishedClass[] = [
    [1, "09:00", "09:55", "regular", "CSC121", "Amit", "BC-301B"],
    [1, "10:05", "11:00", "regular", "ECC122", "Minu", "BC-301A"],
    [1, "11:05", "12:00", "regular", "CSC121", "Amit", "BC-301B"],
    [1, "13:00", "13:55", "regular", "CSC122", "Emy", "BC-301B"],
    [2, "08:00", "08:55", "regular", "CSC122", "Emy", "BC-301B"],
    [2, "09:00", "09:55", "regular", "HMC121", "Josit & Renjitha", "BC-301B"],
    [2, "10:05", "11:00", "tutorial", "CSC122", "Emy", "BC-301B"],
    [2, "11:05", "12:00", "tutorial", "CSC121", "Amit", "BC-301B"],
    [2, "13:00", "14:55", "lab", "ECL121", "Rajesh & Minu", "LAB-ECE1"],
    [3, "08:00", "08:55", "regular", "CSC121", "Amit", "BC-301B"],
    [3, "09:00", "09:55", "regular", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [3, "10:05", "11:00", "tutorial", "MAC124", "Murugan", "BB-202"],
    [3, "11:05", "12:00", "regular", "CSC122", "Emy", "BC-301B"],
    [3, "13:00", "13:55", "regular", "MAC124", "Murugan", "BB-202"],
    [3, "14:00", "14:55", "tutorial", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [4, "08:00", "08:55", "regular", "HMC121", "Josit & Renjitha", "BC-301B"],
    [4, "09:00", "09:55", "regular", "ECC122", "Minu", "BC-301A"],
    [4, "10:05", "11:00", "regular", "MAC124", "Murugan", "BB-202"],
    [4, "11:05", "12:00", "regular", "HMC121", "Josit & Renjitha", "BC-301B"],
    [4, "13:00", "13:55", "regular", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [4, "14:00", "14:55", "regular", "MAC124", "Murugan", "BB-202"],
    [5, "08:00", "08:55", "regular", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [5, "09:00", "11:00", "lab", "CSL121", "Chakradhar", "BC-301B"],
    [5, "11:05", "12:00", "regular", "ECC122", "Minu", "BC-301A"],
  ];

  const ec2: PublishedClass[] = [
    [1, "10:05", "11:00", "regular", "ECC122", "Minu", "BC-301A"],
    [1, "11:05", "12:00", "regular", "CSC122", "Debarati", "BC-302"],
    [1, "13:00", "13:55", "regular", "HMC121", "Gayathri & Renjitha", "BC-302"],
    [1, "14:00", "14:55", "regular", "CSC122", "Debarati", "BC-302"],
    [2, "08:00", "08:55", "tutorial", "CSC122", "Debarati", "BC-302"],
    [2, "09:00", "11:00", "lab", "CSL121", "Jobin", "BC-302"],
    [2, "11:05", "12:00", "regular", "HMC121", "Gayathri & Renjitha", "BC-302"],
    [2, "13:00", "14:55", "lab", "ECL121", "Rajesh & Minu", "LAB-ECE1"],
    [3, "08:00", "08:55", "regular", "HMC121", "Gayathri & Renjitha", "BC-302"],
    [3, "09:00", "09:55", "regular", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [3, "10:05", "11:00", "tutorial", "MAC124", "Murugan", "BB-202"],
    [3, "11:05", "12:00", "regular", "CSC121", "Ansith", "BC-302"],
    [3, "13:00", "13:55", "regular", "MAC124", "Murugan", "BB-202"],
    [3, "14:00", "14:55", "tutorial", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [4, "08:00", "08:55", "regular", "CSC121", "Ansith", "BC-302"],
    [4, "09:00", "09:55", "regular", "ECC122", "Minu", "BC-301A"],
    [4, "10:05", "11:00", "regular", "MAC124", "Murugan", "BB-202"],
    [4, "11:05", "12:00", "tutorial", "CSC121", "Ansith", "BC-302"],
    [4, "13:00", "13:55", "regular", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [4, "14:00", "14:55", "regular", "MAC124", "Murugan", "BB-202"],
    [5, "08:00", "08:55", "regular", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [5, "09:00", "09:55", "regular", "CSC122", "Debarati", "BC-302"],
    [5, "10:05", "11:00", "regular", "CSC121", "Ansith", "BC-302"],
    [5, "11:05", "12:00", "regular", "ECC122", "Minu", "BC-301A"],
  ];

  const ec3: PublishedClass[] = [
    [1, "10:05", "11:00", "regular", "ECC122", "Minu", "BC-301A"],
    [1, "11:05", "12:00", "regular", "CSC121", "Prajeesh", "BC-303"],
    [1, "13:00", "14:55", "lab", "CSL121", "Lavanya", "BC-303"],
    [2, "08:00", "08:55", "regular", "CSC121", "Prajeesh", "BC-303"],
    [2, "09:00", "09:55", "regular", "HMC121", "To be announced & Anjali", "BC-303"],
    [2, "10:05", "11:00", "regular", "CSC121", "Prajeesh", "BC-303"],
    [2, "11:05", "12:00", "regular", "HMC121", "To be announced & Anjali", "BC-303"],
    [2, "13:00", "14:55", "lab", "ECL121", "Rajesh & Minu", "LAB-ECE1"],
    [3, "08:00", "08:55", "regular", "CSC122", "Nisha", "BC-303"],
    [3, "09:00", "09:55", "regular", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [3, "10:05", "11:00", "tutorial", "MAC124", "Murugan", "BB-202"],
    [3, "11:05", "12:00", "regular", "CSC122", "Nisha", "BC-303"],
    [3, "13:00", "13:55", "regular", "MAC124", "Murugan", "BB-202"],
    [3, "14:00", "14:55", "tutorial", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [4, "08:00", "08:55", "regular", "HMC121", "To be announced & Anjali", "BC-303"],
    [4, "09:00", "09:55", "regular", "ECC122", "Minu", "BC-301A"],
    [4, "10:05", "11:00", "regular", "MAC124", "Murugan", "BB-202"],
    [4, "11:05", "12:00", "regular", "CSC122", "Nisha", "BC-303"],
    [4, "13:00", "13:55", "regular", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [4, "14:00", "14:55", "regular", "MAC124", "Murugan", "BB-202"],
    [5, "08:00", "08:55", "regular", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [5, "09:00", "09:55", "tutorial", "CSC121", "Prajeesh", "BC-303"],
    [5, "10:05", "11:00", "tutorial", "CSC122", "Nisha", "BC-303"],
    [5, "11:05", "12:00", "regular", "ECC122", "Minu", "BC-301A"],
  ];

  const ec4: PublishedClass[] = [
    [1, "08:00", "08:55", "regular", "HMC121", "Gayathri & Anjali", "BB-201B"],
    [1, "09:00", "09:55", "regular", "CSC121", "Krishnendhu", "BB-201B"],
    [1, "10:05", "11:00", "regular", "ECC122", "Minu", "BC-301A"],
    [1, "11:05", "12:00", "regular", "CSC122", "Jalaja", "BB-201B"],
    [1, "13:00", "13:55", "regular", "CSC121", "Krishnendhu", "BB-201B"],
    [2, "08:00", "08:55", "tutorial", "CSC121", "Krishnendhu", "BB-201B"],
    [2, "09:00", "09:55", "regular", "CSC122", "Jalaja", "BB-201B"],
    [2, "10:05", "11:00", "regular", "CSC121", "Krishnendhu", "BB-201B"],
    [2, "11:05", "12:00", "tutorial", "CSC122", "Jalaja", "BB-201B"],
    [2, "13:00", "14:55", "lab", "ECL121", "Rajesh & Minu", "LAB-ECE1"],
    [3, "08:00", "08:55", "regular", "CSC122", "Jalaja", "BB-201B"],
    [3, "09:00", "09:55", "regular", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [3, "10:05", "11:00", "tutorial", "MAC124", "Murugan", "BB-202"],
    [3, "11:05", "12:00", "regular", "HMC121", "Gayathri & Anjali", "BB-201B"],
    [3, "13:00", "13:55", "regular", "MAC124", "Murugan", "BB-202"],
    [3, "14:00", "14:55", "tutorial", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [4, "09:00", "09:55", "regular", "ECC122", "Minu", "BC-301A"],
    [4, "10:05", "11:00", "regular", "MAC124", "Murugan", "BB-202"],
    [4, "11:05", "12:00", "regular", "HMC121", "Gayathri & Anjali", "BB-201B"],
    [4, "13:00", "13:55", "regular", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [4, "14:00", "14:55", "regular", "MAC124", "Murugan", "BB-202"],
    [5, "08:00", "08:55", "regular", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [5, "09:00", "11:00", "lab", "CSL121", "Kumaresan", "BB-201B"],
    [5, "11:05", "12:00", "regular", "ECC122", "Minu", "BC-301A"],
  ];

  const ec5: PublishedClass[] = [
    [1, "08:00", "08:55", "regular", "HMC121", "To be announced & Renjitha", "BB-202"],
    [1, "09:00", "09:55", "regular", "CSC122", "Milind", "BB-202"],
    [1, "10:05", "11:00", "regular", "ECC122", "Minu", "BC-301A"],
    [1, "11:05", "12:00", "regular", "CSC121", "Cinu", "BB-202"],
    [1, "13:00", "14:55", "lab", "CSL121", "Lidiya", "BB-202"],
    [2, "08:00", "08:55", "tutorial", "CSC121", "Cinu", "BB-202"],
    [2, "09:00", "09:55", "tutorial", "CSC122", "Milind", "BB-202"],
    [2, "10:05", "11:00", "regular", "CSC121", "Cinu", "BB-202"],
    [2, "11:05", "12:00", "regular", "CSC122", "Milind", "BB-202"],
    [2, "13:00", "14:55", "lab", "ECL121", "Rajesh & Minu", "LAB-ECE1"],
    [3, "09:00", "09:55", "regular", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [3, "10:05", "11:00", "tutorial", "MAC124", "Murugan", "BB-202"],
    [3, "11:05", "12:00", "regular", "HMC121", "To be announced & Renjitha", "BB-202"],
    [3, "13:00", "13:55", "regular", "MAC124", "Murugan", "BB-202"],
    [3, "14:00", "14:55", "tutorial", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [4, "09:00", "09:55", "regular", "ECC122", "Minu", "BC-301A"],
    [4, "10:05", "11:00", "regular", "MAC124", "Murugan", "BB-202"],
    [4, "11:05", "12:00", "regular", "CSC121", "Cinu", "BB-202"],
    [4, "13:00", "13:55", "regular", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [4, "14:00", "14:55", "regular", "MAC124", "Murugan", "BB-202"],
    [5, "08:00", "08:55", "regular", "ECC121", "Rajesh & Ananth", "BC-301A"],
    [5, "09:00", "09:55", "regular", "HMC121", "To be announced & Renjitha", "BB-202"],
    [5, "10:05", "11:00", "regular", "CSC122", "Milind", "BB-202"],
    [5, "11:05", "12:00", "regular", "ECC122", "Minu", "BC-301A"],
  ];

  const mc1: PublishedClass[] = [
    [1, "09:00", "09:55", "regular", "CSC121", "Amit", "BC-301B"],
    [1, "10:05", "11:00", "regular", "MAC123", "Riyasudheen", "BB-201A"],
    [1, "11:05", "12:00", "regular", "CSC121", "Amit", "BC-301B"],
    [1, "13:00", "13:55", "regular", "CSC122", "Emy", "BC-301B"],
    [2, "08:00", "08:55", "regular", "CSC122", "Emy", "BC-301B"],
    [2, "09:00", "09:55", "regular", "HMC121", "Josit & Renjitha", "BC-301B"],
    [2, "10:05", "11:00", "tutorial", "CSC122", "Emy", "BC-301B"],
    [2, "11:05", "12:00", "tutorial", "CSC121", "Amit", "BC-301B"],
    [2, "13:00", "13:55", "regular", "MAC123", "Riyasudheen", "BB-201A"],
    [3, "08:00", "08:55", "regular", "CSC121", "Amit", "BC-301B"],
    [3, "09:00", "09:55", "regular", "MAC122", "Bakkyaraj & Reetha", "BB-201A"],
    [3, "10:05", "11:00", "tutorial", "MAC124", "Murugan", "BB-202"],
    [3, "11:05", "12:00", "regular", "CSC122", "Emy", "BC-301B"],
    [3, "13:00", "13:55", "regular", "MAC124", "Murugan", "BB-202"],
    [4, "08:00", "08:55", "regular", "HMC121", "Josit & Renjitha", "BC-301B"],
    [4, "09:00", "09:55", "regular", "MAC122", "Bakkyaraj & Reetha", "BB-201A"],
    [4, "10:05", "11:00", "regular", "MAC124", "Murugan", "BB-202"],
    [4, "11:05", "12:00", "regular", "HMC121", "Josit & Renjitha", "BC-301B"],
    [4, "13:00", "13:55", "regular", "MAC122", "Bakkyaraj & Reetha", "BB-201A"],
    [4, "14:00", "14:55", "regular", "MAC124", "Murugan", "BB-202"],
    [5, "08:00", "08:55", "regular", "MAC123", "Riyasudheen", "BB-201A"],
    [5, "09:00", "11:00", "lab", "CSL121", "Chakradhar", "BC-301B"],
    [5, "11:05", "12:00", "tutorial", "MAC123", "Riyasudheen", "BB-201A"],
  ];

  const mc2: PublishedClass[] = [
    [1, "10:05", "11:00", "regular", "MAC123", "Riyasudheen", "BB-201A"],
    [1, "11:05", "12:00", "regular", "CSC122", "Debarati", "BC-302"],
    [1, "13:00", "13:55", "regular", "HMC121", "Gayathri & Renjitha", "BC-302"],
    [1, "14:00", "14:55", "regular", "CSC122", "Debarati", "BC-302"],
    [2, "08:00", "08:55", "tutorial", "CSC122", "Debarati", "BC-302"],
    [2, "09:00", "11:00", "lab", "CSL121", "Jobin", "BC-302"],
    [2, "11:05", "12:00", "regular", "HMC121", "Gayathri & Renjitha", "BC-302"],
    [2, "13:00", "13:55", "regular", "MAC123", "Riyasudheen", "BB-201A"],
    [3, "08:00", "08:55", "regular", "HMC121", "Gayathri & Renjitha", "BC-302"],
    [3, "09:00", "09:55", "regular", "MAC122", "Bakkyaraj & Reetha", "BB-201A"],
    [3, "10:05", "11:00", "tutorial", "MAC124", "Murugan", "BB-202"],
    [3, "11:05", "12:00", "regular", "CSC121", "Ansith", "BC-302"],
    [3, "13:00", "13:55", "regular", "MAC124", "Murugan", "BB-202"],
    [4, "08:00", "08:55", "regular", "CSC121", "Ansith", "BC-302"],
    [4, "09:00", "09:55", "regular", "MAC122", "Bakkyaraj & Reetha", "BB-201A"],
    [4, "10:05", "11:00", "regular", "MAC124", "Murugan", "BB-202"],
    [4, "11:05", "12:00", "tutorial", "CSC121", "Ansith", "BC-302"],
    [4, "13:00", "13:55", "regular", "MAC122", "Bakkyaraj & Reetha", "BB-201A"],
    [4, "14:00", "14:55", "regular", "MAC124", "Murugan", "BB-202"],
    [5, "08:00", "08:55", "regular", "MAC123", "Riyasudheen", "BB-201A"],
    [5, "09:00", "09:55", "regular", "CSC122", "Debarati", "BC-302"],
    [5, "10:05", "11:00", "regular", "CSC121", "Ansith", "BC-302"],
    [5, "11:05", "12:00", "tutorial", "MAC123", "Riyasudheen", "BB-201A"],
  ];

  const mc3: PublishedClass[] = [
    [1, "10:05", "11:00", "regular", "MAC123", "Riyasudheen", "BB-201A"],
    [1, "11:05", "12:00", "regular", "CSC121", "Prajeesh", "BC-303"],
    [1, "13:00", "14:55", "lab", "CSL121", "Lavanya", "BC-303"],
    [2, "08:00", "08:55", "regular", "CSC121", "Prajeesh", "BC-303"],
    [2, "09:00", "09:55", "regular", "HMC121", "To be announced & Anjali", "BC-303"],
    [2, "10:05", "11:00", "regular", "CSC121", "Prajeesh", "BC-303"],
    [2, "11:05", "12:00", "regular", "HMC121", "To be announced & Anjali", "BC-303"],
    [2, "13:00", "13:55", "regular", "MAC123", "Riyasudheen", "BB-201A"],
    [3, "08:00", "08:55", "regular", "CSC122", "Nisha", "BC-303"],
    [3, "09:00", "09:55", "regular", "MAC122", "Bakkyaraj & Reetha", "BB-201A"],
    [3, "10:05", "11:00", "tutorial", "MAC124", "Murugan", "BB-202"],
    [3, "11:05", "12:00", "regular", "CSC122", "Nisha", "BC-303"],
    [3, "13:00", "13:55", "regular", "MAC124", "Murugan", "BB-202"],
    [4, "08:00", "08:55", "regular", "HMC121", "To be announced & Anjali", "BC-303"],
    [4, "09:00", "09:55", "regular", "MAC122", "Bakkyaraj & Reetha", "BB-201A"],
    [4, "10:05", "11:00", "regular", "MAC124", "Murugan", "BB-202"],
    [4, "11:05", "12:00", "regular", "CSC122", "Nisha", "BC-303"],
    [4, "13:00", "13:55", "regular", "MAC122", "Bakkyaraj & Reetha", "BB-201A"],
    [4, "14:00", "14:55", "regular", "MAC124", "Murugan", "BB-202"],
    [5, "08:00", "08:55", "regular", "MAC123", "Riyasudheen", "BB-201A"],
    [5, "09:00", "09:55", "tutorial", "CSC121", "Prajeesh", "BC-303"],
    [5, "10:05", "11:00", "tutorial", "CSC122", "Nisha", "BC-303"],
    [5, "11:05", "12:00", "tutorial", "MAC123", "Riyasudheen", "BB-201A"],
  ];

  const mc4: PublishedClass[] = [
    [1, "08:00", "08:55", "regular", "HMC121", "Gayathri & Anjali", "BB-201B"],
    [1, "09:00", "09:55", "regular", "CSC121", "Krishnendhu", "BB-201B"],
    [1, "10:05", "11:00", "regular", "MAC123", "Riyasudheen", "BB-201A"],
    [1, "11:05", "12:00", "regular", "CSC122", "Jalaja", "BB-201B"],
    [1, "13:00", "13:55", "regular", "CSC121", "Krishnendhu", "BB-201B"],
    [2, "08:00", "08:55", "tutorial", "CSC121", "Krishnendhu", "BB-201B"],
    [2, "09:00", "09:55", "regular", "CSC122", "Jalaja", "BB-201B"],
    [2, "10:05", "11:00", "regular", "CSC121", "Krishnendhu", "BB-201B"],
    [2, "11:05", "12:00", "tutorial", "CSC122", "Jalaja", "BB-201B"],
    [2, "13:00", "13:55", "regular", "MAC123", "Riyasudheen", "BB-201A"],
    [3, "08:00", "08:55", "regular", "CSC122", "Jalaja", "BB-201B"],
    [3, "09:00", "09:55", "regular", "MAC122", "Bakkyaraj & Reetha", "BB-201A"],
    [3, "10:05", "11:00", "tutorial", "MAC124", "Murugan", "BB-202"],
    [3, "11:05", "12:00", "regular", "HMC121", "Gayathri & Anjali", "BB-201B"],
    [3, "13:00", "13:55", "regular", "MAC124", "Murugan", "BB-202"],
    [4, "09:00", "09:55", "regular", "MAC122", "Bakkyaraj & Reetha", "BB-201A"],
    [4, "10:05", "11:00", "regular", "MAC124", "Murugan", "BB-202"],
    [4, "11:05", "12:00", "regular", "HMC121", "Gayathri & Anjali", "BB-201B"],
    [4, "13:00", "13:55", "regular", "MAC122", "Bakkyaraj & Reetha", "BB-201A"],
    [4, "14:00", "14:55", "regular", "MAC124", "Murugan", "BB-202"],
    [5, "08:00", "08:55", "regular", "MAC123", "Riyasudheen", "BB-201A"],
    [5, "09:00", "11:00", "lab", "CSL121", "Kumaresan", "BB-201B"],
    [5, "11:05", "12:00", "tutorial", "MAC123", "Riyasudheen", "BB-201A"],
  ];

  const mc5: PublishedClass[] = [
    [1, "08:00", "08:55", "regular", "HMC121", "To be announced & Renjitha", "BB-202"],
    [1, "09:00", "09:55", "regular", "CSC122", "Milind", "BB-202"],
    [1, "10:05", "11:00", "regular", "MAC123", "Riyasudheen", "BB-201A"],
    [1, "11:05", "12:00", "regular", "CSC121", "Cinu", "BB-202"],
    [1, "13:00", "14:55", "lab", "CSL121", "Lidiya", "BB-202"],
    [2, "08:00", "08:55", "tutorial", "CSC121", "Cinu", "BB-202"],
    [2, "09:00", "09:55", "tutorial", "CSC122", "Milind", "BB-202"],
    [2, "10:05", "11:00", "regular", "CSC121", "Cinu", "BB-202"],
    [2, "11:05", "12:00", "regular", "CSC122", "Milind", "BB-202"],
    [2, "13:00", "13:55", "regular", "MAC123", "Riyasudheen", "BB-201A"],
    [3, "09:00", "09:55", "regular", "MAC122", "Bakkyaraj & Reetha", "BB-201A"],
    [3, "10:05", "11:00", "tutorial", "MAC124", "Murugan", "BB-202"],
    [3, "11:05", "12:00", "regular", "HMC121", "To be announced & Renjitha", "BB-202"],
    [3, "13:00", "13:55", "regular", "MAC124", "Murugan", "BB-202"],
    [4, "09:00", "09:55", "regular", "MAC122", "Bakkyaraj & Reetha", "BB-201A"],
    [4, "10:05", "11:00", "regular", "MAC124", "Murugan", "BB-202"],
    [4, "11:05", "12:00", "regular", "CSC121", "Cinu", "BB-202"],
    [4, "13:00", "13:55", "regular", "MAC122", "Bakkyaraj & Reetha", "BB-201A"],
    [4, "14:00", "14:55", "regular", "MAC124", "Murugan", "BB-202"],
    [5, "08:00", "08:55", "regular", "MAC123", "Riyasudheen", "BB-201A"],
    [5, "09:00", "09:55", "regular", "HMC121", "To be announced & Renjitha", "BB-202"],
    [5, "10:05", "11:00", "regular", "CSC122", "Milind", "BB-202"],
    [5, "11:05", "12:00", "tutorial", "MAC123", "Riyasudheen", "BB-201A"],
  ];

  return {
    cs: {
      1: { classes: cs1, choices: [] },
      2: { classes: cs2, choices: [] },
      3: { classes: cs3, choices: [] },
      4: { classes: cs4, choices: [] },
      5: { classes: cs5, choices: [cac121, mac121] },
    },
    cyber: {
      1: { classes: cs1, choices: [] },
      2: { classes: cs2, choices: [] },
      3: { classes: cs3, choices: [] },
      4: { classes: cs4, choices: [] },
      5: { classes: cs5, choices: [cac121, mac121] },
    },
    ec: {
      1: { classes: ec1, choices: [] },
      2: { classes: ec2, choices: [] },
      3: { classes: ec3, choices: [] },
      4: { classes: ec4, choices: [] },
      5: { classes: ec5, choices: [] },
    },
    maths: {
      1: { classes: mc1, choices: [] },
      2: { classes: mc2, choices: [] },
      3: { classes: mc3, choices: [] },
      4: { classes: mc4, choices: [] },
      5: { classes: mc5, choices: [] },
    },
  };
}

function semester4(): SemesterPages {
  const cs1: PublishedClass[] = [
    [1, "09:00", "09:55", "regular", "ICS222", "Anitha", "AC-302"],
    [1, "10:00", "10:55", "regular", "IMA221", "Asha", "AC-302"],
    [1, "12:05", "13:00", "regular", "ICS223", "Priyadarshini", "AC-302"],
    [1, "14:00", "15:55", "lab", "ICS223", "Priyadarshini", "AC-302"],
    [1, "16:00", "16:55", "tutorial", "IMA221", "Asha", "AC-302"],
    [2, "09:00", "09:55", "regular", "ICS224", "Guravaiah", "AC-302"],
    [2, "10:00", "10:55", "regular", "ICS221", "Syamala", "AC-302"],
    [2, "11:05", "12:00", "regular", "IMA221", "Asha", "AC-302"],
    [2, "12:05", "13:00", "tutorial", "ICS221", "Syamala", "AC-302"],
    [2, "14:00", "15:55", "lab", "ICS224", "Guravaiah", "AC-302"],
    [3, "09:00", "09:55", "regular", "IMA221", "Asha", "AC-302"],
    [3, "10:00", "10:55", "regular", "ICS223", "Priyadarshini", "AC-302"],
    [3, "11:05", "12:00", "regular", "IHS221", "To be announced", "AC-302"],
    [3, "12:05", "13:00", "regular", "ICS221", "Syamala", "AC-302"],
    [3, "14:00", "15:55", "lab", "ICS225", "Dhakshayani", "AC-302"],
    [4, "09:00", "09:55", "regular", "ICS222", "Anitha", "AC-302"],
    [4, "10:00", "10:55", "regular", "IHS222", "Mathew", "AC-302"],
    [4, "11:05", "12:00", "regular", "ICS223", "Priyadarshini", "AC-302"],
    [4, "12:05", "13:00", "regular", "ICS224", "Guravaiah", "AC-302"],
    [4, "14:00", "14:55", "regular", "ICS221", "Syamala", "AC-302"],
    [4, "15:00", "16:55", "lab", "ICS222", "Anitha", "AC-302"],
    [5, "10:00", "10:55", "regular", "ICS222", "Anitha", "AC-302"],
    [5, "11:05", "12:00", "regular", "ICS224", "Guravaiah", "AC-302"],
    [5, "12:05", "13:00", "regular", "ICS225", "Dhakshayani", "AC-302"],
  ];

  const cs1Schedule: PublishedSchedule = { classes: cs1, choices: [] };

  const cs2: PublishedClass[] = [
    [1, "09:00", "09:55", "regular", "ICS222", "Nandini", "BD-401"],
    [1, "10:00", "10:55", "regular", "ICS224", "Debabrata", "BD-401"],
    [1, "11:05", "12:00", "regular", "ICS221", "Athira", "BD-401"],
    [1, "12:05", "13:00", "regular", "ICS224", "Debabrata", "BD-401"],
    [1, "14:00", "15:55", "lab", "ICS223", "Alkha", "BD-401"],
    [2, "09:00", "09:55", "regular", "IMA221", "Binu", "BD-401"],
    [2, "10:00", "10:55", "regular", "ICS221", "Athira", "BD-401"],
    [2, "11:05", "12:00", "tutorial", "IMA221", "Binu", "BD-401"],
    [2, "12:05", "13:00", "tutorial", "ICS221", "Athira", "BD-401"],
    [2, "14:00", "15:55", "lab", "ICS224", "Debabrata", "BD-401"],
    [3, "09:00", "09:55", "regular", "ICS224", "Debabrata", "BD-401"],
    [3, "10:00", "10:55", "regular", "ICS223", "Alkha", "BD-401"],
    [3, "11:05", "12:00", "regular", "IHS222", "Mathew", "BD-401"],
    [3, "12:05", "13:00", "regular", "ICS221", "Athira", "BD-401"],
    [3, "14:00", "15:55", "lab", "ICS225", "Rosebell", "BD-401"],
    [4, "09:00", "09:55", "regular", "ICS222", "Nandini", "BD-401"],
    [4, "10:00", "10:55", "regular", "IMA221", "Binu", "BD-401"],
    [4, "11:05", "12:00", "regular", "ICS223", "Alkha", "BD-401"],
    [4, "12:05", "13:00", "regular", "IHS221", "To be announced", "BD-401"],
    [4, "14:00", "14:55", "regular", "ICS223", "Alkha", "BD-401"],
    [4, "15:00", "16:55", "lab", "ICS222", "Nandini", "BD-401"],
    [5, "10:00", "10:55", "regular", "ICS222", "Nandini", "BD-401"],
    [5, "11:05", "12:00", "regular", "ICS225", "Rosebell", "BD-401"],
    [5, "12:05", "13:00", "regular", "IMA221", "Binu", "BD-401"],
  ];

  const cs2Schedule: PublishedSchedule = { classes: cs2, choices: [] };

  const cs3: PublishedClass[] = [
    [1, "09:00", "09:55", "regular", "ICS222", "Manu", "BD-402"],
    [1, "10:00", "10:55", "regular", "ICS224", "Lidiya", "BD-402"],
    [1, "11:05", "12:00", "regular", "ICS221", "Debarati", "BD-402"],
    [1, "12:05", "13:00", "regular", "IHS222", "To be announced", "BD-402"],
    [1, "14:00", "15:55", "lab", "ICS223", "Unnikrishnan", "BD-402"],
    [2, "09:00", "09:55", "regular", "ICS225", "Silambarasan", "BD-402"],
    [2, "11:05", "12:00", "regular", "IHS221", "To be announced", "BD-402"],
    [2, "12:05", "13:00", "regular", "ICS223", "Unnikrishnan", "BD-402"],
    [2, "14:00", "15:55", "lab", "ICS224", "Lidiya", "BD-402"],
    [2, "16:00", "16:55", "tutorial", "IMA221", "Murugan", "BD-402"],
    [3, "09:00", "09:55", "regular", "IMA221", "Murugan", "BD-402"],
    [3, "10:00", "10:55", "regular", "ICS221", "Debarati", "BD-402"],
    [3, "11:05", "12:00", "regular", "ICS224", "Lidiya", "BD-402"],
    [3, "12:05", "13:00", "tutorial", "ICS221", "Debarati", "BD-402"],
    [3, "14:00", "15:55", "lab", "ICS225", "Silambarasan", "BD-402"],
    [4, "09:00", "09:55", "regular", "ICS222", "Manu", "BD-402"],
    [4, "10:00", "10:55", "regular", "ICS223", "Unnikrishnan", "BD-402"],
    [4, "11:05", "12:00", "regular", "ICS221", "Debarati", "BD-402"],
    [4, "12:05", "13:00", "regular", "IMA221", "Murugan", "BD-402"],
    [4, "14:00", "14:55", "regular", "ICS223", "Unnikrishnan", "BD-402"],
    [4, "15:00", "16:55", "lab", "ICS222", "Manu", "BD-402"],
    [5, "10:00", "10:55", "regular", "ICS222", "Manu", "BD-402"],
    [5, "11:05", "12:00", "regular", "ICS224", "Lidiya", "BD-402"],
    [5, "12:05", "13:00", "regular", "IMA221", "Murugan", "BD-402"],
  ];

  const cs3Schedule: PublishedSchedule = { classes: cs3, choices: [] };

  const cs4: PublishedClass[] = [
    [1, "10:00", "10:55", "regular", "IHS222", "To be announced", "BA-101C"],
    [1, "11:05", "12:00", "regular", "ICS221", "Chinju", "BA-101C"],
    [1, "12:05", "13:00", "regular", "ICS225", "Sivaiah", "BA-101C"],
    [1, "14:00", "15:55", "lab", "ICS223", "Jeena", "BA-101C"],
    [2, "09:00", "09:55", "regular", "IHS221", "To be announced", "BA-101C"],
    [2, "10:00", "10:55", "regular", "ICS223", "Jeena", "BA-101C"],
    [2, "11:05", "12:00", "regular", "IMA221", "Nayana", "BA-101C"],
    [2, "12:05", "13:00", "regular", "ICS223", "Jeena", "BA-101C"],
    [2, "14:00", "15:55", "lab", "ICS225", "Sivaiah", "BA-101C"],
    [3, "09:00", "09:55", "tutorial", "IMA221", "Nayana", "BA-101C"],
    [3, "10:00", "10:55", "tutorial", "ICS221", "Chinju", "BA-101C"],
    [3, "11:05", "12:00", "regular", "ICS224", "Deepak", "BA-101C"],
    [3, "12:05", "13:00", "regular", "ICS221", "Chinju", "BA-101C"],
    [3, "14:00", "15:55", "lab", "ICS224", "Deepak", "BA-101C"],
    [4, "10:00", "10:55", "regular", "ICS224", "Deepak", "BA-101C"],
    [4, "11:05", "12:00", "regular", "ICS223", "Jeena", "BA-101C"],
    [4, "12:05", "13:00", "regular", "IMA221", "Nayana", "BA-101C"],
    [4, "14:00", "14:55", "regular", "ICS221", "Chinju", "BA-101C"],
    [5, "11:05", "12:00", "regular", "IMA221", "Nayana", "BA-101C"],
    [5, "12:05", "13:00", "regular", "ICS224", "Deepak", "BA-101C"],
  ];

  const ics222: ScheduleChoice = {
    id: "ics222",
    title: "Object-oriented analysis section",
    options: [
      { section: "B1", classes: [
        [1, "09:00", "09:55", "regular", "ICS222", "Anitha", "AC-302"],
        [4, "09:00", "09:55", "regular", "ICS222", "Anitha", "AC-302"],
        [4, "15:00", "16:55", "lab", "ICS222", "Anitha", "AC-302"],
        [5, "10:00", "10:55", "regular", "ICS222", "Anitha", "AC-302"],
      ] },
      { section: "B2", classes: [
        [1, "09:00", "09:55", "regular", "ICS222", "Nandini", "BD-401"],
        [4, "09:00", "09:55", "regular", "ICS222", "Nandini", "BD-401"],
        [4, "15:00", "16:55", "lab", "ICS222", "Nandini", "BD-401"],
        [5, "10:00", "10:55", "regular", "ICS222", "Nandini", "BD-401"],
      ] },
      { section: "B3", classes: [
        [1, "09:00", "09:55", "regular", "ICS222", "Manu", "BD-402"],
        [4, "09:00", "09:55", "regular", "ICS222", "Manu", "BD-402"],
        [4, "15:00", "16:55", "lab", "ICS222", "Manu", "BD-402"],
        [5, "10:00", "10:55", "regular", "ICS222", "Manu", "BD-402"],
      ] },
    ],
  };

  const cs4Schedule: PublishedSchedule = { classes: cs4, choices: [ics222] };

  const cyber3: PublishedClass[] = [
    [1, "09:00", "09:55", "regular", "ICS226", "Jobin", "AB-202"],
    [3, "16:00", "16:55", "regular", "ICS226", "Jobin", "AB-202"],
    [4, "15:00", "16:55", "lab", "ICS226", "Jobin", "AB-202"],
    [5, "09:00", "09:55", "regular", "IHS223", "Panchami", "AB-202"],
    [5, "10:00", "10:55", "regular", "ICS226", "Jobin", "AB-202"],
  ];

  const shared: ScheduleChoice = {
    id: "shared",
    title: "Shared section",
    options: [
      { section: "B1", classes: [
        [1, "10:00", "10:55", "regular", "IMA221", "Asha", "AC-302"],
        [1, "12:05", "13:00", "regular", "ICS223", "Priyadarshini", "AC-302"],
        [1, "14:00", "15:55", "lab", "ICS223", "Priyadarshini", "AC-302"],
        [1, "16:00", "16:55", "tutorial", "IMA221", "Asha", "AC-302"],
        [3, "09:00", "09:55", "regular", "IMA221", "Asha", "AC-302"],
        [3, "10:00", "10:55", "regular", "ICS223", "Priyadarshini", "AC-302"],
        [3, "11:05", "12:00", "regular", "IHS221", "To be announced", "AC-302"],
        [3, "12:05", "13:00", "regular", "ICS221", "Syamala", "AC-302"],
        [3, "14:00", "15:55", "lab", "ICS225", "Dhakshayani", "AC-302"],
        [4, "11:05", "12:00", "regular", "ICS223", "Priyadarshini", "AC-302"],
        [4, "12:05", "13:00", "regular", "ICS224", "Guravaiah", "AC-302"],
        [4, "14:00", "14:55", "regular", "ICS221", "Syamala", "AC-302"],
        [5, "11:05", "12:00", "regular", "ICS224", "Guravaiah", "AC-302"],
        [5, "12:05", "13:00", "regular", "ICS225", "Dhakshayani", "AC-302"],
      ] },
      { section: "B2", classes: [
        [1, "10:00", "10:55", "regular", "ICS224", "Debabrata", "BD-401"],
        [1, "11:05", "12:00", "regular", "ICS221", "Athira", "BD-401"],
        [1, "12:05", "13:00", "regular", "ICS224", "Debabrata", "BD-401"],
        [1, "14:00", "15:55", "lab", "ICS223", "Alkha", "BD-401"],
        [3, "09:00", "09:55", "regular", "ICS224", "Debabrata", "BD-401"],
        [3, "10:00", "10:55", "regular", "ICS223", "Alkha", "BD-401"],
        [3, "12:05", "13:00", "regular", "ICS221", "Athira", "BD-401"],
        [3, "14:00", "15:55", "lab", "ICS225", "Rosebell", "BD-401"],
        [4, "10:00", "10:55", "regular", "IMA221", "Binu", "BD-401"],
        [4, "11:05", "12:00", "regular", "ICS223", "Alkha", "BD-401"],
        [4, "12:05", "13:00", "regular", "IHS221", "To be announced", "BD-401"],
        [4, "14:00", "14:55", "regular", "ICS223", "Alkha", "BD-401"],
        [5, "11:05", "12:00", "regular", "ICS225", "Rosebell", "BD-401"],
        [5, "12:05", "13:00", "regular", "IMA221", "Binu", "BD-401"],
      ] },
      { section: "B3", classes: [
        [1, "10:00", "10:55", "regular", "ICS224", "Lidiya", "BD-402"],
        [1, "11:05", "12:00", "regular", "ICS221", "Debarati", "BD-402"],
        [1, "14:00", "15:55", "lab", "ICS223", "Unnikrishnan", "BD-402"],
        [3, "09:00", "09:55", "regular", "IMA221", "Murugan", "BD-402"],
        [3, "10:00", "10:55", "regular", "ICS221", "Debarati", "BD-402"],
        [3, "11:05", "12:00", "regular", "ICS224", "Lidiya", "BD-402"],
        [3, "12:05", "13:00", "tutorial", "ICS221", "Debarati", "BD-402"],
        [3, "14:00", "15:55", "lab", "ICS225", "Silambarasan", "BD-402"],
        [4, "10:00", "10:55", "regular", "ICS223", "Unnikrishnan", "BD-402"],
        [4, "11:05", "12:00", "regular", "ICS221", "Debarati", "BD-402"],
        [4, "12:05", "13:00", "regular", "IMA221", "Murugan", "BD-402"],
        [4, "14:00", "14:55", "regular", "ICS223", "Unnikrishnan", "BD-402"],
        [5, "11:05", "12:00", "regular", "ICS224", "Lidiya", "BD-402"],
        [5, "12:05", "13:00", "regular", "IMA221", "Murugan", "BD-402"],
      ] },
      { section: "B4", classes: [
        [1, "11:05", "12:00", "regular", "ICS221", "Chinju", "BA-101C"],
        [1, "12:05", "13:00", "regular", "ICS225", "Sivaiah", "BA-101C"],
        [1, "14:00", "15:55", "lab", "ICS223", "Jeena", "BA-101C"],
        [3, "09:00", "09:55", "tutorial", "IMA221", "Nayana", "BA-101C"],
        [3, "10:00", "10:55", "tutorial", "ICS221", "Chinju", "BA-101C"],
        [3, "11:05", "12:00", "regular", "ICS224", "Deepak", "BA-101C"],
        [3, "12:05", "13:00", "regular", "ICS221", "Chinju", "BA-101C"],
        [3, "14:00", "15:55", "lab", "ICS224", "Deepak", "BA-101C"],
        [4, "10:00", "10:55", "regular", "ICS224", "Deepak", "BA-101C"],
        [4, "11:05", "12:00", "regular", "ICS223", "Jeena", "BA-101C"],
        [4, "12:05", "13:00", "regular", "IMA221", "Nayana", "BA-101C"],
        [4, "14:00", "14:55", "regular", "ICS221", "Chinju", "BA-101C"],
        [5, "11:05", "12:00", "regular", "IMA221", "Nayana", "BA-101C"],
        [5, "12:05", "13:00", "regular", "ICS224", "Deepak", "BA-101C"],
      ] },
    ],
  };

  const cyber3Schedule: PublishedSchedule = { classes: cyber3, choices: [shared] };

  const ec1: PublishedClass[] = [
    [1, "09:00", "09:55", "regular", "IEC222", "Ananth", "AB-227"],
    [1, "10:00", "10:55", "regular", "IMA221", "Asha", "AC-302"],
    [1, "11:05", "12:00", "regular", "IEC223", "Milind", "AB-227"],
    [1, "14:00", "15:55", "lab", "IEC221", "Kala", "AB-227"],
    [1, "16:00", "16:55", "tutorial", "IMA221", "Asha", "AC-302"],
    [2, "09:00", "09:55", "regular", "ICS224", "Guravaiah", "AC-302"],
    [2, "10:00", "10:55", "regular", "IEC223", "Milind", "AB-227"],
    [2, "11:05", "12:00", "regular", "IMA221", "Asha", "AC-302"],
    [2, "12:05", "13:00", "tutorial", "IEC223", "Milind", "AB-227"],
    [2, "14:00", "15:55", "lab", "ICS224", "Guravaiah", "AC-302"],
    [3, "09:00", "09:55", "regular", "IMA221", "Asha", "AC-302"],
    [3, "10:00", "10:55", "regular", "IEC222", "Ananth", "AB-227"],
    [3, "11:05", "12:00", "regular", "IHS221", "To be announced", "AC-302"],
    [3, "12:05", "13:00", "regular", "IEC221", "Kala", "AB-227"],
    [3, "14:00", "15:55", "lab", "ICS225", "Dhakshayani", "AC-302"],
    [4, "09:00", "09:55", "regular", "IEC221", "Kala", "AB-227"],
    [4, "10:00", "10:55", "regular", "IHS222", "Mathew", "AC-302"],
    [4, "11:05", "12:00", "regular", "IEC222", "Ananth", "AB-227"],
    [4, "12:05", "13:00", "regular", "ICS224", "Guravaiah", "AC-302"],
    [4, "14:00", "15:55", "lab", "IEC222", "Ananth", "AB-227"],
    [5, "09:00", "09:55", "regular", "IEC223", "Milind", "AB-227"],
    [5, "10:00", "10:55", "regular", "IEC221", "Kala", "AB-227"],
    [5, "11:05", "12:00", "regular", "ICS224", "Guravaiah", "AC-302"],
    [5, "12:05", "13:00", "regular", "ICS225", "Dhakshayani", "AC-302"],
  ];

  const ec1Schedule: PublishedSchedule = { classes: ec1, choices: [] };

  const ec2: PublishedClass[] = [
    [1, "09:00", "09:55", "regular", "IEC222", "Ananth", "AB-227"],
    [1, "10:00", "10:55", "regular", "ICS224", "Debabrata", "BD-401"],
    [1, "11:05", "12:00", "regular", "IEC223", "Milind", "AB-227"],
    [1, "12:05", "13:00", "regular", "ICS224", "Debabrata", "BD-401"],
    [1, "14:00", "15:55", "lab", "IEC221", "Kala", "AB-227"],
    [2, "09:00", "09:55", "regular", "IMA221", "Binu", "BD-401"],
    [2, "10:00", "10:55", "regular", "IEC223", "Milind", "AB-227"],
    [2, "11:05", "12:00", "tutorial", "IMA221", "Binu", "BD-401"],
    [2, "12:05", "13:00", "tutorial", "IEC223", "Milind", "AB-227"],
    [2, "14:00", "15:55", "lab", "ICS224", "Debabrata", "BD-401"],
    [3, "09:00", "09:55", "regular", "ICS224", "Debabrata", "BD-401"],
    [3, "10:00", "10:55", "regular", "IEC222", "Ananth", "AB-227"],
    [3, "11:05", "12:00", "regular", "IHS222", "Mathew", "BD-401"],
    [3, "12:05", "13:00", "regular", "IEC221", "Kala", "AB-227"],
    [3, "14:00", "15:55", "lab", "ICS225", "Rosebell", "BD-401"],
    [4, "09:00", "09:55", "regular", "IEC221", "Kala", "AB-227"],
    [4, "10:00", "10:55", "regular", "IMA221", "Binu", "BD-401"],
    [4, "11:05", "12:00", "regular", "IEC222", "Ananth", "AB-227"],
    [4, "12:05", "13:00", "regular", "IHS221", "To be announced", "BD-401"],
    [4, "14:00", "15:55", "lab", "IEC222", "Ananth", "AB-227"],
    [5, "09:00", "09:55", "regular", "IEC223", "Milind", "AB-227"],
    [5, "10:00", "10:55", "regular", "IEC221", "Kala", "AB-227"],
    [5, "11:05", "12:00", "regular", "ICS225", "Rosebell", "BD-401"],
    [5, "12:05", "13:00", "regular", "IMA221", "Binu", "BD-401"],
  ];

  const ec2Schedule: PublishedSchedule = { classes: ec2, choices: [] };

  const ec3: PublishedClass[] = [
    [1, "09:00", "09:55", "regular", "IEC222", "Ananth", "AB-227"],
    [1, "10:00", "10:55", "regular", "ICS224", "Lidiya", "BD-402"],
    [1, "11:05", "12:00", "regular", "IEC223", "Milind", "AB-227"],
    [1, "12:05", "13:00", "regular", "IHS222", "To be announced", "BD-402"],
    [1, "14:00", "15:55", "lab", "IEC221", "Kala", "AB-227"],
    [2, "09:00", "09:55", "regular", "ICS225", "Silambarasan", "BD-402"],
    [2, "10:00", "10:55", "regular", "IEC223", "Milind", "AB-227"],
    [2, "11:05", "12:00", "regular", "IHS221", "To be announced", "BD-402"],
    [2, "12:05", "13:00", "tutorial", "IEC223", "Milind", "AB-227"],
    [2, "14:00", "15:55", "lab", "ICS224", "Lidiya", "BD-402"],
    [2, "16:00", "16:55", "tutorial", "IMA221", "Murugan", "BD-402"],
    [3, "09:00", "09:55", "regular", "IMA221", "Murugan", "BD-402"],
    [3, "10:00", "10:55", "regular", "IEC222", "Ananth", "AB-227"],
    [3, "11:05", "12:00", "regular", "ICS224", "Lidiya", "BD-402"],
    [3, "12:05", "13:00", "regular", "IEC221", "Kala", "AB-227"],
    [3, "14:00", "15:55", "lab", "ICS225", "Silambarasan", "BD-402"],
    [4, "09:00", "09:55", "regular", "IEC221", "Kala", "AB-227"],
    [4, "11:05", "12:00", "regular", "IEC222", "Ananth", "AB-227"],
    [4, "12:05", "13:00", "regular", "IMA221", "Murugan", "BD-402"],
    [4, "14:00", "15:55", "lab", "IEC222", "Ananth", "AB-227"],
    [5, "09:00", "09:55", "regular", "IEC223", "Milind", "AB-227"],
    [5, "10:00", "10:55", "regular", "IEC221", "Kala", "AB-227"],
    [5, "11:05", "12:00", "regular", "ICS224", "Lidiya", "BD-402"],
    [5, "12:05", "13:00", "regular", "IMA221", "Murugan", "BD-402"],
  ];

  const ec3Schedule: PublishedSchedule = { classes: ec3, choices: [] };

  const ec4: PublishedClass[] = [
    [1, "09:00", "09:55", "regular", "IEC222", "Ananth", "AB-227"],
    [1, "10:00", "10:55", "regular", "IHS222", "To be announced", "BA-101C"],
    [1, "11:05", "12:00", "regular", "IEC223", "Milind", "AB-227"],
    [1, "12:05", "13:00", "regular", "ICS225", "Sivaiah", "BA-101C"],
    [1, "14:00", "15:55", "lab", "IEC221", "Kala", "AB-227"],
    [2, "09:00", "09:55", "regular", "IHS221", "To be announced", "BA-101C"],
    [2, "10:00", "10:55", "regular", "IEC223", "Milind", "AB-227"],
    [2, "11:05", "12:00", "regular", "IMA221", "Nayana", "BA-101C"],
    [2, "12:05", "13:00", "tutorial", "IEC223", "Milind", "AB-227"],
    [2, "14:00", "15:55", "lab", "ICS225", "Sivaiah", "BA-101C"],
    [3, "09:00", "09:55", "tutorial", "IMA221", "Nayana", "BA-101C"],
    [3, "10:00", "10:55", "regular", "IEC222", "Ananth", "AB-227"],
    [3, "11:05", "12:00", "regular", "ICS224", "Deepak", "BA-101C"],
    [3, "12:05", "13:00", "regular", "IEC221", "Kala", "AB-227"],
    [3, "14:00", "15:55", "lab", "ICS224", "Deepak", "BA-101C"],
    [4, "09:00", "09:55", "regular", "IEC221", "Kala", "AB-227"],
    [4, "10:00", "10:55", "regular", "ICS224", "Deepak", "BA-101C"],
    [4, "11:05", "12:00", "regular", "IEC222", "Ananth", "AB-227"],
    [4, "12:05", "13:00", "regular", "IMA221", "Nayana", "BA-101C"],
    [4, "14:00", "15:55", "lab", "IEC222", "Ananth", "AB-227"],
    [5, "09:00", "09:55", "regular", "IEC223", "Milind", "AB-227"],
    [5, "10:00", "10:55", "regular", "IEC221", "Kala", "AB-227"],
    [5, "11:05", "12:00", "regular", "IMA221", "Nayana", "BA-101C"],
    [5, "12:05", "13:00", "regular", "ICS224", "Deepak", "BA-101C"],
  ];

  const ec4Schedule: PublishedSchedule = { classes: ec4, choices: [] };

  return {
    cs: { 1: cs1Schedule, 2: cs2Schedule, 3: cs3Schedule, 4: cs4Schedule },
    cyber: { 3: cyber3Schedule },
    ec: { 1: ec1Schedule, 2: ec2Schedule, 3: ec3Schedule, 4: ec4Schedule },
  };
}

function semester6(): SemesterPages {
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
    title: "Elective",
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

  return {
    cs: { 1: cs1Schedule, 2: cs2Schedule, 3: cs3Schedule, 4: cs4Schedule },
    cyber: { 1: cyber1Schedule, 2: cyber2Schedule },
    ec: { 1: ec1Schedule, 2: ec1Schedule, 3: ec1Schedule, 4: ec1Schedule },
  };
}

function semester8(): SemesterPages {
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

  return {
    cs: { 1: cs1Schedule, 2: cs1Schedule, 3: cs1Schedule },
    cyber: { 1: cyber1Schedule },
    ec: { 1: ec1Schedule },
  };
}

export const schedules: Record<(typeof semesters)[number], SemesterPages> = {
  2: semester2(),
  4: semester4(),
  6: semester6(),
  8: semester8(),
};
