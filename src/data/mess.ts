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
  breakfast: "#62df15", // green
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
      "Puri Masala", "Pongal", "Groundnut podi", "Boiled Egg", "Sprouts", "Banana",
      "Bread (Normal/Brown)", "Jam", "Tea", "Milk",
    ],
    lunch: [
      "Kerala rice", "Rice", "Roti", "Carrot cabbage chana thoran", "Onion Dal Tadka",
      "Rasam", "Curd", "Coriander Tomato chutney", "Salad", "Drink: Sweet Lassi",
    ],
    snacks: [
      "Sweet Naan", "Bread", "Jam", "Butter", "Tea", "Milk",
    ],
    dinner: [
      "Chicken Biryani", "Paneer Biryani", "Veg Gravy", "Chicken Gravy", "Onion Chilli Raita",
      "Papad", "Salad", "Drink: Tang",
    ],
  }),
  makeDayMenu(1, { // Monday
    breakfast: [
      "Dosa", "Medu vada", "Aloo masala", "Sambar", "Coconut Chutney", "Bread (Normal/Brown)",
      "Jam", "Butter", "Tea", "Milk",
    ],
    lunch: [
      "Kerala rice", "Roti", "Parippu dal", "Beans Poriyal", "Rasam", "Kondattam", "Chips",
      "Salad", "Puliyinchi", "Curd", "Fruit: Watermelon",
    ],
    snacks: [
      "Cream bun", "Bread", "Jam", "Butter", "Coffee", "Milk",
    ],
    dinner: [
      "Rice", "Roti", "Boiled Egg", "Tomato Chilli Gravy", "Beetroot Thoran", "Dal", "Papad",
      "Curd", "Salad", "Drink: Buttermilk",
    ],
  }),
  makeDayMenu(2, { // Tuesday
    breakfast: [
      "Vada Pav", "Puttu", "Channa Curry", "Fried Chillies", "Onions", "Green Chutney",
      "Red Powdered Chutney", "Banana", "Bread (Normal/Brown)", "Jam", "Butter", "Coffee",
      "Milk",
    ],
    lunch: [
      "Rice", "Kerala rice", "Roti", "Chicken masala curry", "Paneer Butter masala",
      "Vegetable Raita", "Salad", "Drink: Tang",
    ],
    snacks: [
      "Pazhampuri", "Bread", "Jam", "Butter", "Tea", "Milk",
    ],
    dinner: [
      "Rice", "Roti", "Rajma curry", "Onion Dal Tadka", "Bottle gourd stir fry", "Rasam",
      "Chips", "Salad", "Curd", "Drink: Buttermilk",
    ],
  }),
  makeDayMenu(3, { // Wednesday
    breakfast: [
      "Idli", "Masala Idli", "Punugulu", "Sambar", "Groundnut Chutney", "Tomato chutney",
      "Bread (Normal/Brown)", "Jam", "Butter", "Tea", "Milk",
    ],
    lunch: [
      "Roti", "Rice", "Onion Dal Tadka", "Kerala rice", "Soya chunks dry", "Pulissery",
      "Pachi pulusu", "Curd", "Salad", "Sweet: Vermicelli Kesari",
    ],
    snacks: [
      "Sweetcorn (boiled)", "Bread", "Jam", "Butter", "Tea", "Milk",
    ],
    dinner: [
      "Rice", "Roti", "Tomato Dal", "Chilli potato", "Brinjal curry", "Salad", "Onion raita",
      "Drink: Sweet Lassi",
    ],
  }),
  makeDayMenu(4, { // Thursday
    breakfast: [
      "Pesarattu", "Ravva upma", "Groundnut Chutney", "Corn Flakes", "Puliyinchi",
      "Bread (Normal/Brown)", "Jam", "Butter", "Tea", "Milk",
    ],
    lunch: [
      "Rice", "Roti", "Mudda Pappu", "Pachi Pulusu", "Potato 65", "Curd", "Koottu curry",
      "Tomato chilli chutney", "Salad", "Fruit: Watermelon", "Drink: Buttermilk",
    ],
    snacks: [
      "Masala Puri Chaat", "Bread", "Jam", "Butter", "Coffee", "Milk",
    ],
    dinner: [
      "Egg fried Rice", "Veg fried rice", "Masala onion gravy", "Roti", "Green peas masala",
      "Onion raita", "Salad", "Drink: Passion Fruit",
    ],
  }),
  makeDayMenu(5, { // Friday
    breakfast: [
      "Pav Bhaji", "Lemons", "Onions", "Uggani (Puffed rice)", "Roasted chana Podi",
      "Bread (Normal/Brown)", "Jam", "Butter", "Coffee", "Milk",
    ],
    lunch: [
      "Ghee rice", "Chicken Roast (dry)", "Kadai Paneer", "Vegetable Raita", "Salad",
      "Drink: Pineapple/Mango drink",
    ],
    snacks: [
      "Samosa", "Bread", "Jam", "Butter", "Tea", "Milk",
    ],
    dinner: [
      "Rice", "Roti", "Aloo matar", "Spicy Dal Tadka", "Ivy Gourd Fry", "Kanji", "Chammanthi",
      "Rasam", "Salad", "Sweet: Vermicelli Payasam",
    ],
  }),
  makeDayMenu(6, { // Saturday
    breakfast: [
      "Idli", "Podi Idly/Vermicelli upma", "Corn Flakes", "Coconut Chutney", "Sambar",
      "Bread (Normal/Brown)", "Jam", "Butter", "Coffee", "Milk",
    ],
    lunch: [
      "Rice", "Kerala rice", "Roti", "Mudda Pappu", "Pachi pulusu", "Pulissery",
      "Cabbage thoran", "Chips", "Curd", "Salad", "Fruit: Watermelon",
    ],
    snacks: [
      "Bhel Puri", "Bread", "Jam", "Butter", "Coffee", "Milk",
    ],
    dinner: [
      "Jeera Rice", "Rice", "Roti", "Small Soya curry", "Sambar", "Coriander tomato chutney",
      "Chips", "Curd", "Salad", "Fruit: Banana", "Sweet: Ada Payasam",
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

export const getNearbyMeals = (
  now: Date,
): { meals: Meal[]; initialIndex: number } => {
  const dayMenu = getMenuForDay(now.getDay());
  if (!dayMenu) return { meals: [], initialIndex: 0 };

  const currentTime = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;

  let initialIndex = 0;
  for (let i = 0; i < dayMenu.meals.length; i++) {
    const meal = dayMenu.meals[i];
    if (currentTime >= meal.startTime && currentTime < meal.endTime) {
      initialIndex = i;
      break;
    } else if (currentTime < meal.startTime) {
      initialIndex = i;
      break;
    } else {
      initialIndex = i;
    }
  }

  return { meals: dayMenu.meals, initialIndex };
};
