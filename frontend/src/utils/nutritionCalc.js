/**
 * nutritionCalc.js
 * ------------------------------------------------------------------
 * Pure functions for estimating daily energy needs and
 * macro distribution.
 *
 *  - BMR: Mifflin-St Jeor equation (1990)
 *      Male  : 10 × weight(kg) + 6.25 × height(cm) − 5 × age + 5
 *      Female: 10 × weight(kg) + 6.25 × height(cm) − 5 × age − 161
 *  - TDEE = BMR × activity factor (1.2 / 1.375 / 1.55 / 1.725 / 1.9)
 *  - Target calories: fat loss = TDEE − 20%, maintenance = TDEE, muscle gain = TDEE + 10%
 *  - Macros:
 *      Protein = g/kg by goal (fat loss 2.2, maintenance 1.8, muscle gain 2.0)
 *      Fat     = 25% of target calories, minimum 0.8 g/kg
 *      Carbs   = remaining calories (never negative)
 *  - Water ≈ 35 ml/kg
 *
 * All results are estimates for reference only.
 * ------------------------------------------------------------------
 */

/** Energy per gram of each macro (kcal/g). */
export const KCAL_PER_GRAM = { protein: 4, carbs: 4, fat: 9 };

/** Valid ranges for input data. */
export const INPUT_LIMITS = {
  age: { min: 14, max: 80, label: 'Age', unit: 'years old' },
  heightCm: { min: 120, max: 230, label: 'Height', unit: 'cm' },
  weightKg: { min: 30, max: 250, label: 'Weight', unit: 'kg' },
};

/** Supported sexes. */
export const GENDERS = [
  { id: 'MALE', label: 'Nam' },
  { id: 'FEMALE', label: 'Female' },
];

/** Activity levels and their TDEE multipliers. */
export const ACTIVITY_LEVELS = [
  { id: 'SEDENTARY', factor: 1.2, label: 'Sedentary', description: 'Desk job, little or no exercise' },
  { id: 'LIGHT', factor: 1.375, label: 'Lightly active', description: 'Light exercise 1–3 times/week' },
  { id: 'MODERATE', factor: 1.55, label: 'Moderately active', description: 'Moderate exercise 3–5 times/week' },
  { id: 'ACTIVE', factor: 1.725, label: 'Very active', description: 'Hard exercise 6–7 times/week' },
  { id: 'VERY_ACTIVE', factor: 1.9, label: 'Extremely active', description: 'Training twice a day or heavy manual work' },
];

/** Body goals: calorie adjustment vs. TDEE and protein intake (g/kg). */
export const NUTRITION_GOALS = [
  { id: 'FAT_LOSS', label: 'Fat loss', calorieAdjustment: -0.2, proteinPerKg: 2.2, description: '20% deficit from TDEE' },
  { id: 'MAINTAIN', label: 'Maintain', calorieAdjustment: 0, proteinPerKg: 1.8, description: 'Eat at TDEE' },
  { id: 'MUSCLE_GAIN', label: 'Muscle gain', calorieAdjustment: 0.1, proteinPerKg: 2.0, description: '10% surplus over TDEE' },
];

/** Share of calories from fat and the per-kg minimum. */
export const FAT_CALORIE_RATIO = 0.25;
export const FAT_MIN_PER_KG = 0.8;
/** Recommended water intake (ml) per kg of body weight. */
export const WATER_ML_PER_KG = 35;

export const DEFAULT_ACTIVITY_LEVEL = 'MODERATE';
export const DEFAULT_GOAL = 'MAINTAIN';

/** Find an activity level by id (default: moderate). */
export const getActivityLevel = (id) =>
  ACTIVITY_LEVELS.find((a) => a.id === id) || ACTIVITY_LEVELS.find((a) => a.id === DEFAULT_ACTIVITY_LEVEL);

/** Find a goal by id (default: maintenance). */
export const getGoal = (id) =>
  NUTRITION_GOALS.find((g) => g.id === id) || NUTRITION_GOALS.find((g) => g.id === DEFAULT_GOAL);

const toNumber = (value) => {
  if (value === null || value === undefined || value === '') return NaN;
  const n = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

/** Round to the nearest multiple of `step`. */
const roundTo = (value, step = 1) => Math.round(value / step) * step;

/**
 * Validate input data.
 * @param {{gender?: string, age?: number|string, heightCm?: number|string, weightKg?: number|string}} input
 * @returns {{valid: boolean, errors: Record<string, string>}} per-field error messages
 */
export const validateNutritionInput = (input = {}) => {
  const errors = {};

  if (!GENDERS.some((g) => g.id === input.gender)) {
    errors.gender = 'Choose a sex';
  }

  Object.entries(INPUT_LIMITS).forEach(([field, { min, max, label, unit }]) => {
    const n = toNumber(input[field]);
    if (Number.isNaN(n)) {
      errors[field] = `Enter ${label.toLowerCase()}`;
    } else if (n < min || n > max) {
      errors[field] = `${label} must be between ${min} and ${max} ${unit}`;
    }
  });

  return { valid: Object.keys(errors).length === 0, errors };
};

/**
 * BMR via Mifflin-St Jeor (kcal/day, rounded to an integer).
 * @param {{gender: 'MALE'|'FEMALE', age: number, heightCm: number, weightKg: number}} p
 */
export const calculateBMR = ({ gender, age, heightCm, weightKg }) => {
  const base = 10 * toNumber(weightKg) + 6.25 * toNumber(heightCm) - 5 * toNumber(age);
  return Math.round(gender === 'FEMALE' ? base - 161 : base + 5);
};

/**
 * TDEE = BMR × activity factor (kcal/day, rounded to an integer).
 * @param {number} bmr
 * @param {string} activityLevelId
 */
export const calculateTDEE = (bmr, activityLevelId) => Math.round(bmr * getActivityLevel(activityLevelId).factor);

/**
 * Target calories for the body goal (rounded to 10 kcal).
 * @param {number} tdee
 * @param {string} goalId
 */
export const calculateTargetCalories = (tdee, goalId) => roundTo(tdee * (1 + getGoal(goalId).calorieAdjustment), 10);

/**
 * Macro split (grams rounded to integers, % of total macro energy).
 * @param {{targetCalories: number, weightKg: number, goalId: string}} p
 * @returns {{protein: Macro, carbs: Macro, fat: Macro, totalKcal: number}}
 *   Macro = { grams, kcal, percent, perKg }
 */
export const calculateMacros = ({ targetCalories, weightKg, goalId }) => {
  const kg = toNumber(weightKg);
  const goal = getGoal(goalId);

  const proteinG = Math.round(kg * goal.proteinPerKg);
  const fatG = Math.round(Math.max((targetCalories * FAT_CALORIE_RATIO) / KCAL_PER_GRAM.fat, kg * FAT_MIN_PER_KG));
  const remainingKcal = targetCalories - proteinG * KCAL_PER_GRAM.protein - fatG * KCAL_PER_GRAM.fat;
  const carbsG = Math.max(0, Math.round(remainingKcal / KCAL_PER_GRAM.carbs));

  const kcal = {
    protein: proteinG * KCAL_PER_GRAM.protein,
    carbs: carbsG * KCAL_PER_GRAM.carbs,
    fat: fatG * KCAL_PER_GRAM.fat,
  };
  const totalKcal = kcal.protein + kcal.carbs + kcal.fat;

  // Round percentages; the remainder goes to carbs so the total is always 100%.
  const pPct = totalKcal ? Math.round((kcal.protein / totalKcal) * 100) : 0;
  const fPct = totalKcal ? Math.round((kcal.fat / totalKcal) * 100) : 0;
  const cPct = totalKcal ? Math.max(0, 100 - pPct - fPct) : 0;

  const perKg = (g) => (kg ? Math.round((g / kg) * 10) / 10 : 0);

  return {
    protein: { grams: proteinG, kcal: kcal.protein, percent: pPct, perKg: perKg(proteinG) },
    carbs: { grams: carbsG, kcal: kcal.carbs, percent: cPct, perKg: perKg(carbsG) },
    fat: { grams: fatG, kcal: kcal.fat, percent: fPct, perKg: perKg(fatG) },
    totalKcal,
  };
};

/**
 * Recommended water intake (~35 ml/kg), rounded to 50 ml.
 * @param {number} weightKg
 * @returns {{ml: number, liters: number}}
 */
export const calculateWater = (weightKg) => {
  const ml = roundTo(toNumber(weightKg) * WATER_ML_PER_KG, 50);
  return { ml, liters: Math.round(ml / 100) / 10 };
};

/**
 * Compute everything: BMR, TDEE, target calories, macros, water.
 * @param {{gender: string, age: number|string, heightCm: number|string, weightKg: number|string,
 *          activityLevel?: string, goal?: string}} input
 * @returns {{valid: false, errors: Record<string,string>} |
 *           {valid: true, errors: {}, bmr: number, tdee: number, targetCalories: number,
 *            macros: object, water: {ml: number, liters: number}, warnings: string[], input: object}}
 */
export const calculateNutrition = (input = {}) => {
  const { valid, errors } = validateNutritionInput(input);
  if (!valid) return { valid, errors };

  const normalized = {
    gender: input.gender,
    age: Math.round(toNumber(input.age)),
    heightCm: Math.round(toNumber(input.heightCm) * 10) / 10,
    weightKg: Math.round(toNumber(input.weightKg) * 10) / 10,
    activityLevel: getActivityLevel(input.activityLevel).id,
    goal: getGoal(input.goal).id,
  };

  const bmr = calculateBMR(normalized);
  const tdee = calculateTDEE(bmr, normalized.activityLevel);
  const targetCalories = calculateTargetCalories(tdee, normalized.goal);
  const macros = calculateMacros({ targetCalories, weightKg: normalized.weightKg, goalId: normalized.goal });
  const water = calculateWater(normalized.weightKg);

  const warnings = [];
  if (targetCalories < bmr) {
    warnings.push('Target calories are below your BMR — reduce the deficit or consult a nutritionist.');
  }
  if (macros.totalKcal > targetCalories + 50) {
    warnings.push('Minimum protein and fat already exceed the calorie target, so carbs are set to the minimum.');
  }

  return { valid: true, errors: {}, bmr, tdee, targetCalories, macros, water, warnings, input: normalized };
};

/**
 * Convert the calculation result into a "nutrition target" object for saving.
 * @param {ReturnType<typeof calculateNutrition>} result
 */
export const toNutritionTarget = (result) => ({
  targetCalories: result.targetCalories,
  protein: result.macros.protein.grams,
  carbs: result.macros.carbs.grams,
  fat: result.macros.fat.grams,
  waterMl: result.water.ml,
  bmr: result.bmr,
  tdee: result.tdee,
  ...result.input,
});

/** Compute age from a date of birth (ISO string / Date). Returns '' if invalid. */
export const ageFromBirthDate = (birthDate) => {
  if (!birthDate) return '';
  const d = new Date(birthDate);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age > 0 ? age : '';
};

/** Normalize sex values from the backend (MALE/FEMALE, legacy Vietnamese NAM/NỮ, ...). */
export const normalizeGender = (value) => {
  if (!value) return '';
  const v = String(value).trim().toUpperCase();
  if (['MALE', 'M', 'NAM', 'MAN'].includes(v)) return 'MALE';
  if (['FEMALE', 'F', 'NỮ', 'NU', 'WOMAN'].includes(v)) return 'FEMALE';
  return '';
};

/**
 * Build calculator prefill values from the user profile and saved target.
 * Priority: saved target (sex, age, activity, goal) → profile (height, latest weight).
 */
export const buildCalculatorPrefill = (profile = {}, savedTarget = null) => {
  const p = profile || {};
  const s = savedTarget || {};
  return {
    gender: normalizeGender(p.gender) || normalizeGender(s.gender) || 'MALE',
    age: s.age || ageFromBirthDate(p.dateOfBirth || p.birthDate || p.dob) || '',
    heightCm: p.heightCm || s.heightCm || '',
    weightKg: p.weightKg || s.weightKg || '',
    activityLevel: s.activityLevel || DEFAULT_ACTIVITY_LEVEL,
    goal: s.goal || DEFAULT_GOAL,
  };
};
