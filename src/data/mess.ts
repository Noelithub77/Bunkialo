const mealOrder = ["breakfast", "lunch", "snacks", "dinner"] as const;
export type MealType = (typeof mealOrder)[number];

export interface Meal {
  type: MealType;
  name: string;
  items: string[];
  startTime: string;
  endTime: string;
}

export interface DayMenu {
  day: 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0=Sun, 1=Mon, etc
  meals: Meal[];
}

export const MEAL_COLORS: Record<MealType, string> = {
  breakfast: "#F2645A", // sunrise coral
  lunch: "#1be7a3", // emerald
  snacks: "#b16d07", // orange
  dinner: "#6d20b0", // purple
};

export const MEAL_TIMES: Record<MealType, { start: string; end: string; name: string }> = {
  breakfast: { start: "07:00", end: "09:30", name: "Breakfast" },
  lunch: { start: "12:00", end: "14:30", name: "Lunch" },
  snacks: { start: "16:00", end: "18:00", name: "Snacks" },
  dinner: { start: "19:00", end: "20:30", name: "Dinner" },
};

function makeDayMenu(day: DayMenu["day"], items: Record<MealType, string[]>): DayMenu {
  return {
    day,
    meals: mealOrder.map((type) => {
      const { name, start, end } = MEAL_TIMES[type];
      return { type, name, items: items[type], startTime: start, endTime: end };
    }),
  };
}

export const MESS_MENU: DayMenu[] = [
  makeDayMenu(0, { // Sunday
    breakfast: [
      "Puri Masala", "Boiled Egg", "Sprouts", "Bread", "Butter", "Jam", "Tea", "Milk",
    ],
    lunch: [
      "Rice", "Kerala rice", "Chapati", "Beetroot Mezhukkupuratti", "Pulissery", "Rasam",
      "Vanpayar thoran", "Curd",
    ],
    snacks: [
      "Sweet Naan", "Bread", "Butter", "Jam", "Tea", "Milk",
    ],
    dinner: [
      "Chicken Biryani", "Paneer Biryani", "Raita", "Papad", "Salad", "Drink: Mango",
    ],
  }),
  makeDayMenu(1, { // Monday
    breakfast: [
      "Idli", "Sambar", "Coconut Chutney", "Medu vada", "Bread", "Butter", "Jam", "Tea", "Milk",
    ],
    lunch: [
      "Rice", "Kerala rice", "Chapati", "Avial", "Dal", "Beans thoran", "Sweet: Semiya Payasam",
      "Salad", "Papad", "Drink: Buttermilk",
    ],
    snacks: [
      "Sweetcorn (boiled)", "Bread", "Butter", "Jam", "Coffee", "Milk",
    ],
    dinner: [
      "Rice", "Chapati", "Vegetable Kuruma", "Rasam", "Soya Dry Fry", "Salad", "Curd",
    ],
  }),
  makeDayMenu(2, { // Tuesday
    breakfast: [
      "Pav Bhaji", "Ravva upma", "Banana", "Lemons", "Onions", "Groundnut Chutney", "Bread",
      "Butter", "Jam", "Tea", "Milk",
    ],
    lunch: [
      "Butter Chicken", "Paneer Butter masala", "Vegetable pulao", "Chapati", "Raita",
      "Fruit: Watermelon",
    ],
    snacks: [
      "Pazhampuri", "Bread", "Butter", "Jam", "Tea", "Milk",
    ],
    dinner: [
      "Rice", "Chapati", "Brinjal curry", "Dal", "Cabbage carrot thoran", "Sweet: Rava Kesari",
      "Curd",
    ],
  }),
  makeDayMenu(3, { // Wednesday
    breakfast: [
      "Dosa", "Sambar", "Coconut Chutney", "Corn Flakes (flavoured)", "Bread", "Butter", "Jam",
      "Tea", "Milk",
    ],
    lunch: [
      "Chilli Chicken", "Chilli Paneer", "Fried rice", "Chapati", "Raita", "Salad",
      "Drink: Passion Fruit",
    ],
    snacks: [
      "Masala Puri Chaat", "Bread", "Butter", "Jam", "Tea", "Milk",
    ],
    dinner: [
      "Rice", "Chapati", "Vendakka fry", "Rasam", "Chole curry", "Sweet: Palada Payasam",
      "Curd",
    ],
  }),
  makeDayMenu(4, { // Thursday
    breakfast: [
      "Vada Pav", "Mint chutney", "Puttu", "Kadala curry", "Cherupayar", "Papad", "Bread",
      "Butter", "Jam", "Tea", "Milk",
    ],
    lunch: [
      "Rice", "Kerala rice", "Chapati", "Sambar", "Cabbage thoran", "Green peas curry", "Chips",
      "Drink: Buttermilk",
    ],
    snacks: [
      "Aloo Bonda", "Bread", "Butter", "Jam", "Coffee", "Milk",
    ],
    dinner: [
      "Rice", "Chapati", "Boiled Egg", "Tomato Chilli Gravy", "Beetroot Thoran",
      "Cherupayar curry", "Curd",
    ],
  }),
  makeDayMenu(5, { // Friday
    breakfast: [
      "Idli", "Chutney Powder", "Punugulu", "Sambar", "Groundnut Chutney", "Bread", "Butter",
      "Jam", "Coffee", "Milk",
    ],
    lunch: [
      "Chicken Roast", "Kadai Paneer", "Ghee rice", "Chapati", "Papad", "Raita",
      "Drink: Orange",
    ],
    snacks: [
      "Cream bun", "Bread", "Butter", "Jam", "Tea", "Milk",
    ],
    dinner: [
      "Rice", "Chapati", "Kanji", "Cherupayar", "Chammanthi", "Papad", "Sambar", "Curd",
    ],
  }),
  makeDayMenu(6, { // Saturday
    breakfast: [
      "Semiya Upma", "Poha", "Groundnut Chutney", "Banana", "Chocos", "Bread", "Butter", "Jam",
      "Coffee", "Milk",
    ],
    lunch: [
      "Rice", "Kerala rice", "Chapati", "Dal", "Kovakka fry", "Bottle gourd thoran (aloo mix)",
      "Kondattam mulaku", "Curd",
    ],
    snacks: [
      "Samosa", "Bread", "Butter", "Jam", "Coffee", "Milk",
    ],
    dinner: [
      "Rice", "Chapati", "Aloo Roast", "Pulissery", "Coriander tomato chutney", "Curd",
      "Drink: Mango",
    ],
  }),
];

export const getMenuForDay = (dayOfWeek: number): DayMenu | undefined =>
  MESS_MENU.find((menu) => menu.day === dayOfWeek);

export const getCurrentMeal = (
  now: Date,
): { current: Meal | null; next: Meal | null } => {
  const dayMenu = getMenuForDay(now.getDay());
  if (!dayMenu) return { current: null, next: null };

  const currentTime = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;

  let current: Meal | null = null;
  let next: Meal | null = null;

  for (const meal of dayMenu.meals) {
    if (currentTime >= meal.startTime && currentTime < meal.endTime) {
      current = meal;
    } else if (currentTime < meal.startTime && !next) {
      next = meal;
    }
  }

  if (!current && !next) {
    const tomorrowMenu = getMenuForDay((now.getDay() + 1) % 7);
    next = tomorrowMenu?.meals[0] || null;
  }

  return { current, next };
};

/** Today's meals with the one to look at first, or tomorrow's once dinner is over. */
export const getNearbyMeals = (
  now: Date,
): { meals: Meal[]; initialIndex: number; tomorrow: boolean } => {
  const currentTime = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
  const today = getMenuForDay(now.getDay())?.meals ?? [];
  const index = today.findIndex((meal) => currentTime < meal.endTime);
  if (index >= 0) return { meals: today, initialIndex: index, tomorrow: false };
  return { meals: getMenuForDay((now.getDay() + 1) % 7)?.meals ?? [], initialIndex: 0, tomorrow: true };
};
