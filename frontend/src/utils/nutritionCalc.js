/**
 * nutritionCalc.js
 * ------------------------------------------------------------------
 * Các hàm thuần (pure functions) để ước tính nhu cầu năng lượng và
 * phân bổ macro hằng ngày.
 *
 *  - BMR: công thức Mifflin-St Jeor (1990)
 *      Nam: 10 × cân nặng(kg) + 6.25 × chiều cao(cm) − 5 × tuổi + 5
 *      Nữ : 10 × cân nặng(kg) + 6.25 × chiều cao(cm) − 5 × tuổi − 161
 *  - TDEE = BMR × hệ số vận động (1.2 / 1.375 / 1.55 / 1.725 / 1.9)
 *  - Calo mục tiêu: giảm mỡ = TDEE − 20%, giữ cân = TDEE, tăng cơ = TDEE + 10%
 *  - Macro:
 *      Protein = g/kg theo mục tiêu (giảm mỡ 2.2, giữ cân 1.8, tăng cơ 2.0)
 *      Fat     = 25% calo mục tiêu, tối thiểu 0.8 g/kg
 *      Carbs   = phần calo còn lại (không bao giờ âm)
 *  - Nước ≈ 35 ml/kg
 *
 * Tất cả kết quả chỉ mang tính ước tính tham khảo.
 * ------------------------------------------------------------------
 */

/** Năng lượng mỗi gram macro (kcal/g). */
export const KCAL_PER_GRAM = { protein: 4, carbs: 4, fat: 9 };

/** Giới hạn hợp lệ cho dữ liệu đầu vào. */
export const INPUT_LIMITS = {
  age: { min: 14, max: 80, label: 'Age', unit: 'years old' },
  heightCm: { min: 120, max: 230, label: 'Height', unit: 'cm' },
  weightKg: { min: 30, max: 250, label: 'Weight', unit: 'kg' },
};

/** Giới tính hỗ trợ. */
export const GENDERS = [
  { id: 'MALE', label: 'Nam' },
  { id: 'FEMALE', label: 'Female' },
];

/** Mức độ vận động và hệ số nhân TDEE tương ứng. */
export const ACTIVITY_LEVELS = [
  { id: 'SEDENTARY', factor: 1.2, label: 'Sedentary', description: 'Desk job, little or no exercise' },
  { id: 'LIGHT', factor: 1.375, label: 'Lightly active', description: 'Light exercise 1–3 times/week' },
  { id: 'MODERATE', factor: 1.55, label: 'Moderately active', description: 'Moderate exercise 3–5 times/week' },
  { id: 'ACTIVE', factor: 1.725, label: 'Very active', description: 'Hard exercise 6–7 times/week' },
  { id: 'VERY_ACTIVE', factor: 1.9, label: 'Extremely active', description: 'Training twice a day or heavy manual work' },
];

/** Mục tiêu hình thể: điều chỉnh calo so với TDEE và lượng protein (g/kg). */
export const NUTRITION_GOALS = [
  { id: 'FAT_LOSS', label: 'Fat loss', calorieAdjustment: -0.2, proteinPerKg: 2.2, description: '20% deficit from TDEE' },
  { id: 'MAINTAIN', label: 'Maintain', calorieAdjustment: 0, proteinPerKg: 1.8, description: 'Eat at TDEE' },
  { id: 'MUSCLE_GAIN', label: 'Muscle gain', calorieAdjustment: 0.1, proteinPerKg: 2.0, description: '10% surplus over TDEE' },
];

/** Tỷ lệ calo từ chất béo và mức tối thiểu theo cân nặng. */
export const FAT_CALORIE_RATIO = 0.25;
export const FAT_MIN_PER_KG = 0.8;
/** Lượng nước khuyến nghị (ml) trên mỗi kg cân nặng. */
export const WATER_ML_PER_KG = 35;

export const DEFAULT_ACTIVITY_LEVEL = 'MODERATE';
export const DEFAULT_GOAL = 'MAINTAIN';

/** Tìm mức vận động theo id (mặc định: vận động vừa). */
export const getActivityLevel = (id) =>
  ACTIVITY_LEVELS.find((a) => a.id === id) || ACTIVITY_LEVELS.find((a) => a.id === DEFAULT_ACTIVITY_LEVEL);

/** Tìm mục tiêu theo id (mặc định: giữ cân). */
export const getGoal = (id) =>
  NUTRITION_GOALS.find((g) => g.id === id) || NUTRITION_GOALS.find((g) => g.id === DEFAULT_GOAL);

const toNumber = (value) => {
  if (value === null || value === undefined || value === '') return NaN;
  const n = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

/** Làm tròn tới bội số gần nhất của `step`. */
const roundTo = (value, step = 1) => Math.round(value / step) * step;

/**
 * Kiểm tra dữ liệu đầu vào.
 * @param {{gender?: string, age?: number|string, heightCm?: number|string, weightKg?: number|string}} input
 * @returns {{valid: boolean, errors: Record<string, string>}} errors theo từng trường (tiếng Việt)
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
 * BMR theo Mifflin-St Jeor (kcal/ngày, làm tròn số nguyên).
 * @param {{gender: 'MALE'|'FEMALE', age: number, heightCm: number, weightKg: number}} p
 */
export const calculateBMR = ({ gender, age, heightCm, weightKg }) => {
  const base = 10 * toNumber(weightKg) + 6.25 * toNumber(heightCm) - 5 * toNumber(age);
  return Math.round(gender === 'FEMALE' ? base - 161 : base + 5);
};

/**
 * TDEE = BMR × hệ số vận động (kcal/ngày, làm tròn số nguyên).
 * @param {number} bmr
 * @param {string} activityLevelId
 */
export const calculateTDEE = (bmr, activityLevelId) => Math.round(bmr * getActivityLevel(activityLevelId).factor);

/**
 * Calo mục tiêu theo mục tiêu hình thể (làm tròn tới 10 kcal).
 * @param {number} tdee
 * @param {string} goalId
 */
export const calculateTargetCalories = (tdee, goalId) => roundTo(tdee * (1 + getGoal(goalId).calorieAdjustment), 10);

/**
 * Phân bổ macro (gram làm tròn số nguyên, % tính trên tổng năng lượng từ macro).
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

  // Phần trăm làm tròn, phần dư dồn vào carbs để tổng luôn = 100%.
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
 * Lượng nước khuyến nghị (~35 ml/kg), làm tròn tới 50 ml.
 * @param {number} weightKg
 * @returns {{ml: number, liters: number}}
 */
export const calculateWater = (weightKg) => {
  const ml = roundTo(toNumber(weightKg) * WATER_ML_PER_KG, 50);
  return { ml, liters: Math.round(ml / 100) / 10 };
};

/**
 * Tính toàn bộ: BMR, TDEE, calo mục tiêu, macro, nước.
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
 * Chuyển kết quả tính toán thành object "mục tiêu dinh dưỡng" để lưu.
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

/** Tính tuổi từ ngày sinh (chuỗi ISO / Date). Trả về '' nếu không hợp lệ. */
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

/** Chuẩn hoá giá trị giới tính từ backend (MALE/FEMALE, Nam/Nữ, ...). */
export const normalizeGender = (value) => {
  if (!value) return '';
  const v = String(value).trim().toUpperCase();
  if (['MALE', 'M', 'NAM', 'MAN'].includes(v)) return 'MALE';
  if (['FEMALE', 'F', 'NỮ', 'NU', 'WOMAN'].includes(v)) return 'FEMALE';
  return '';
};

/**
 * Dựng giá trị điền sẵn cho máy tính từ hồ sơ người dùng và mục tiêu đã lưu.
 * Ưu tiên: mục tiêu đã lưu (giới tính, tuổi, vận động, mục tiêu) → hồ sơ (chiều cao, cân nặng mới nhất).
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
