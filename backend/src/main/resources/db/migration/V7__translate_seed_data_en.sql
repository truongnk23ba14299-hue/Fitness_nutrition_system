-- V7: Translate seed data (V2) into English while keeping image URLs from V4/V5 intact.

-- 1. USERS (keep proper names, translate trainer role tags)
UPDATE users SET full_name = 'Nguyen Khac Truong', address = 'Hanoi' WHERE id = 1;
UPDATE users SET full_name = 'Nguyen Thu Trang', address = 'Hanoi' WHERE id = 2;
UPDATE users SET full_name = 'Tran Van Hoang (PT)', address = 'Ho Chi Minh City' WHERE id = 3;
UPDATE users SET full_name = 'Le Thi Mai (Yoga PT)', address = 'Da Nang' WHERE id = 4;
UPDATE users SET full_name = 'Nguyen Quoc Cuong (Calisthenics PT)', address = 'Hanoi' WHERE id = 5;
UPDATE users SET full_name = 'Do Hai Dang (Classic PT)', address = 'Ho Chi Minh City' WHERE id = 6;
UPDATE users SET full_name = 'Cao Tuan', address = 'Hai Phong' WHERE id = 7;
UPDATE users SET full_name = 'Tran Minh Duc', address = 'Da Nang' WHERE id = 8;

-- 2. PACKAGES
UPDATE packages SET
  title = 'Daily Trial Pass',
  description = 'Unlimited access to all workout zones, sauna room, and VIP lockers for 1 day.',
  benefits = 'Free smart locker, drinking water, workout towel, and 1 free InBody scan',
  schedule_details = 'Valid all day from 05:30 to 21:30 on the registered date'
WHERE id = 1;

UPDATE packages SET
  title = 'Standard Gym (1 Month)',
  description = 'Unlimited gym access every day of the week.',
  benefits = 'Free locker, drinking water, hot & cold shower',
  schedule_details = 'Daily from 05:30 to 21:30'
WHERE id = 2;

UPDATE packages SET
  title = 'Complete Wellness (6 Months)',
  description = 'Includes Gym + Yoga classes + international-standard dry Sauna.',
  benefits = 'Includes 2 trial PT sessions and VIP locker access',
  schedule_details = 'Unlimited hours',
  trainer_info = 'Choose a Yoga or Gym trainer upon enrollment'
WHERE id = 3;

UPDATE packages SET
  title = 'VIP All-Access Membership (12 Months)',
  description = 'Unlimited premium access across all club facilities and services.',
  benefits = 'Includes 5 private 1-on-1 PT sessions and monthly InBody scans',
  schedule_details = 'Full 24/7 access',
  trainer_info = 'Personal coach for custom workout & nutrition plans'
WHERE id = 4;

-- 3. TRAINERS
UPDATE trainers SET
  full_name = 'Tran Van Hoang (PT)',
  bio = 'Former national bodybuilding athlete with CSCS certification. Specializes in rapid muscle gain, fat loss, and injury recovery.',
  specialty = 'Muscle Gain & Fat Loss'
WHERE id = 1;

UPDATE trainers SET
  full_name = 'Le Thi Mai (Yoga PT)',
  bio = '500h Master Yoga Alliance certified in Rishikesh, India. Specializes in Vinyasa, Yin Yoga, and body toning.',
  specialty = 'Advanced Yoga & Toning'
WHERE id = 2;

UPDATE trainers SET
  full_name = 'Nguyen Quoc Cuong (Calisthenics PT)',
  bio = 'Calisthenics & Street Workout specialist focused on bodyweight strength, mobility, and balance.',
  specialty = 'Calisthenics & Core Strength'
WHERE id = 3;

UPDATE trainers SET
  full_name = 'Do Hai Dang (Classic PT)',
  bio = 'Classic Physique coach specializing in Clean Eating meal plans and macro coaching for athletes.',
  specialty = 'Classic Physique & Nutrition'
WHERE id = 4;

-- 4. PACKAGE_ENROLLMENTS
UPDATE package_enrollments SET notes = 'Annual VIP member, includes 5 private PT sessions' WHERE id = 1;
UPDATE package_enrollments SET notes = '1-month trial membership paid in cash at front desk' WHERE id = 2;

-- 5. PRODUCTS
UPDATE products SET
  name = 'Whey Gold Standard Protein 5lbs',
  description = 'Pure Whey Protein Isolate supporting optimal muscle recovery and growth after intense workouts.',
  category = 'Supplements'
WHERE id = 1;

UPDATE products SET
  name = 'Rule 1 Creatine Monohydrate (300g)',
  description = 'Boosts muscle ATP for explosive strength and endurance on heavy lifts.',
  category = 'Supplements'
WHERE id = 2;

UPDATE products SET
  name = 'Mutant Geaar BCAA + EAA (30 Servings)',
  description = 'Supplies 9 essential amino acids to prevent muscle breakdown and reduce soreness.',
  category = 'Supplements'
WHERE id = 3;

UPDATE products SET
  name = 'Animal Pak Multivitamin & Minerals (44 Packs)',
  description = 'Comprehensive athlete vitamin pack supporting immunity and energy metabolism.',
  category = 'Vitamins & Minerals'
WHERE id = 4;

UPDATE products SET
  name = 'FitLife Gym Shaker Bottle 700ml (Stainless Mixer)',
  description = 'BPA-free Tritan plastic with a leak-proof cap and stainless steel mixing ball.',
  category = 'Gym Accessories'
WHERE id = 5;

UPDATE products SET
  name = 'Aolikes Padded Gym Gloves with Wrist Wraps',
  description = 'Cushioned palm protection and supportive wrist wraps for heavy pressing.',
  category = 'Gym Accessories'
WHERE id = 6;

UPDATE products SET
  name = 'Liveup Fabric Resistance Miniband Set (5 Levels)',
  description = '5 progressive resistance bands ideal for glute activation, kickbacks, and squats.',
  category = 'Gym Accessories'
WHERE id = 7;

UPDATE products SET
  name = 'TPE 8mm Alignment Yoga Mat (Non-Slip)',
  description = 'High-elasticity TPE rubber mat with alignment lines for accurate yoga posture.',
  category = 'Yoga Accessories'
WHERE id = 8;

UPDATE products SET
  name = 'Valeo Leather Deadlift & Squat Lifting Belt',
  description = 'Supports lumbar stability and core bracing during heavy squats and deadlifts.',
  category = 'Gym Accessories'
WHERE id = 9;

-- 6. EQUIPMENTS
UPDATE equipments SET
  name = 'Life Fitness Electric Treadmill',
  target_muscle = 'Cardio & Full Body Fat Burn',
  workout_guide = E'1. Step onto the side rails and clip the magnetic safety key to your shirt.\n2. Press Quick Start to begin at a slow walking pace.\n3. Gradually raise speed and incline to your target heart rate.\n4. Keep your torso upright, look forward, and land lightly on your midfoot.\n5. Cool down at a slow walk for 3-5 minutes before stopping.'
WHERE id = 1;

UPDATE equipments SET
  name = '45-Degree Linear Leg Press',
  target_muscle = 'Quads, Hamstrings & Glutes (Legs)',
  workout_guide = E'1. Press your back and head flat against the pad; place feet shoulder-width apart on the platform.\n2. Push slightly to release the side safety locks.\n3. Inhale and lower the sled until knees reach 90 degrees without lifting your hips.\n4. Exhale and press up smoothly without locking out your knees.'
WHERE id = 2;

UPDATE equipments SET
  name = 'Dual Cable Lat Pulldown Machine',
  target_muscle = 'Lats & Upper Back',
  workout_guide = E'1. Adjust the thigh pad snugly to stabilize your lower body.\n2. Grip the bar slightly wider than shoulder width with palms facing forward.\n3. Lift your chest, exhale, and pull the bar down toward your upper collarbone.\n4. Squeeze your lats for 1 second, then inhale and return with control.'
WHERE id = 3;

UPDATE equipments SET
  name = 'Smith Machine Multi-Rack',
  target_muscle = 'Full Body, Legs & Glutes',
  workout_guide = E'1. Rest the bar across your upper traps (not directly on your neck).\n2. Stand shoulder-width apart and rotate your wrists to unhook the bar.\n3. Brace your core and sit your hips back into a squat until thighs are parallel to the floor.\n4. Drive through your heels to stand, exhale, and rotate the bar back onto the safety hooks.'
WHERE id = 4;

UPDATE equipments SET
  name = 'Seated Cable Row Machine',
  target_muscle = 'Mid Back & Lats',
  workout_guide = E'1. Sit upright with feet planted on the footplate and knees slightly bent.\n2. Hold the V-handle with shoulders down and chest open.\n3. Exhale and row the handle toward your upper abdomen, squeezing shoulder blades together.\n4. Inhale and extend your arms under control without rounding your back.'
WHERE id = 5;

UPDATE equipments SET
  name = 'Seated Chest Press Machine',
  target_muscle = 'Chest & Triceps',
  workout_guide = E'1. Adjust the seat so handles align with mid-chest.\n2. Press your back firmly into the pad and retract your shoulder blades.\n3. Exhale and press forward just short of elbow lockout.\n4. Inhale and return slowly until you feel a controlled chest stretch.'
WHERE id = 6;

UPDATE equipments SET
  name = 'Leg Extension Machine',
  target_muscle = 'Quadriceps (Legs)',
  workout_guide = E'1. Align your knee joint with the machine pivot point.\n2. Position the roller pad just above your ankles and grip the side handles.\n3. Exhale, extend your legs fully, and squeeze the quads for 1 second at the top.\n4. Inhale and lower slowly over 2-3 seconds without dropping the weight stack.'
WHERE id = 7;

UPDATE equipments SET
  name = 'Adjustable Bench & Dumbbells (Shoulder Press)',
  target_muscle = 'Shoulders',
  workout_guide = E'1. Set the backrest nearly upright and sit firmly against the pad.\n2. Raise dumbbells to ear height with palms facing forward and elbows slightly tucked.\n3. Exhale and press straight overhead without clanging the weights.\n4. Inhale and lower slowly back to ear level.'
WHERE id = 8;

-- 7. ORDERS & ORDER_ITEMS
UPDATE orders SET receiver_name = 'Cao Tuan', shipping_address = 'Hai Phong', note = 'Deliver during office hours, call ahead' WHERE id = 1;
UPDATE orders SET receiver_name = 'Tran Minh Duc', shipping_address = 'Da Nang' WHERE id = 2;
UPDATE orders SET receiver_name = 'Cao Tuan', shipping_address = 'Hai Phong', note = 'Completed order - delivered' WHERE id = 3;

UPDATE order_items SET product_name = 'Whey Gold Standard Protein 5lbs' WHERE id = 1;
UPDATE order_items SET product_name = 'FitLife Gym Shaker Bottle 700ml (Stainless Mixer)' WHERE id = 2;
UPDATE order_items SET product_name = 'Valeo Leather Deadlift & Squat Lifting Belt' WHERE id = 3;
UPDATE order_items SET product_name = 'Mutant Geaar BCAA + EAA (30 Servings)' WHERE id = 4;
UPDATE order_items SET product_name = 'Rule 1 Creatine Monohydrate (300g)' WHERE id = 5;

-- 8. VOUCHERS
UPDATE vouchers SET title = 'New Member Welcome - 10% Off' WHERE id = 1;
UPDATE vouchers SET title = 'VIP Privilege - 200K VND Off' WHERE id = 2;
UPDATE vouchers SET title = 'Energy Boost - 50K VND Off' WHERE id = 3;
UPDATE vouchers SET title = 'Supplements Promo - 15% Off' WHERE id = 4;

-- 9. BOOKINGS & TRAINER_REVIEWS
UPDATE bookings SET note = '4-week Chest & Triceps hypertrophy course' WHERE id = 1;
UPDATE bookings SET
  note = 'Legs & Glutes session',
  trainer_note = 'Client completed the session strongly, reached 80kg squat.'
WHERE id = 2;
UPDATE bookings SET note = '4-week foundational Yoga course request' WHERE id = 3;

UPDATE trainer_reviews SET
  comment = 'Coach Hoang explains cues clearly and fixed my squat form so my lower back no longer hurts!'
WHERE id = 1;

-- 10. BODY_RECORDS
UPDATE body_records SET note = 'Baseline measurement upon VIP enrollment' WHERE id = 1;
UPDATE body_records SET note = 'After 2 weeks with PT Hoang: body fat down, lean mass up' WHERE id = 2;
UPDATE body_records SET note = 'Body composition target in great shape' WHERE id = 3;

-- 11. NUTRITION_TARGETS
UPDATE nutrition_targets SET
  recommendation = 'Split into 4 meals daily, prioritize chicken breast, oats, and greens; drink 2.5L of water.'
WHERE user_id = 7;

-- 12. MEAL_LIBRARY
UPDATE meal_library SET name = 'Herb Grilled Chicken Breast & Sweet Potato', category = 'Lunch', serving = '200g chicken breast + 1 sweet potato', description = 'High-protein, low-fat fitness staple meal' WHERE id = 1;
UPDATE meal_library SET name = 'Tuna Salad with Roasted Sesame Dressing', category = 'Dinner', serving = '1 large bowl', description = 'Fresh salad rich in heart-healthy Omega-3' WHERE id = 2;
UPDATE meal_library SET name = 'Oatmeal with Banana & Peanut Butter', category = 'Breakfast', serving = '1 bowl (350ml)', description = 'Slow-digesting carbs for sustained morning energy' WHERE id = 3;
UPDATE meal_library SET name = 'Pan-Seared Beef Steak & Asparagus', category = 'Lunch', serving = '180g sirloin steak', description = 'Rich in zinc and natural creatine for muscle growth' WHERE id = 4;
UPDATE meal_library SET name = 'Fried Eggs & Whole-Wheat Toast', category = 'Breakfast', serving = '2 eggs + 2 slices toast', description = 'Quick breakfast balanced in protein and fiber' WHERE id = 5;
UPDATE meal_library SET name = 'Pan-Seared Salmon & Brown Rice', category = 'Lunch', serving = '150g salmon + 1 cup brown rice', description = 'Rich in Omega-3 and complex carbs for post-workout recovery' WHERE id = 6;
UPDATE meal_library SET name = 'High-Protein Chicken Pho (Light Noodles)', category = 'Breakfast', serving = '1 medium bowl', description = 'Lighter noodle portion with extra shredded chicken breast' WHERE id = 7;
UPDATE meal_library SET name = 'Tofu in Tomato Sauce & Boiled Greens', category = 'Dinner', serving = '200g tofu + greens', description = 'Light plant-based protein dinner option' WHERE id = 8;
UPDATE meal_library SET name = 'Steamed Shrimp & Broccoli', category = 'Dinner', serving = '200g shrimp + 150g broccoli', description = 'Low-calorie, high-protein meal ideal for cutting' WHERE id = 9;
UPDATE meal_library SET name = 'Greek Yogurt & Blueberries', category = 'Snack', serving = '1 cup (170g)', description = 'High-protein snack rich in probiotics' WHERE id = 10;
UPDATE meal_library SET name = 'Whey Protein Shake & Banana', category = 'Snack', serving = '1 scoop whey + 1 banana', description = 'Fast-absorbing post-workout recovery snack' WHERE id = 11;
UPDATE meal_library SET name = 'Dry-Roasted Almonds', category = 'Snack', serving = '30g (~23 almonds)', description = 'Healthy fats to keep you full between meals' WHERE id = 12;

-- 13. NUTRITION_PLANS & ITEMS
UPDATE nutrition_plans SET title = 'Fat Loss Meal Plan 2000 kcal/day' WHERE id = 1;
UPDATE nutrition_plan_items SET meal_slot = 'Breakfast' WHERE id = 1;
UPDATE nutrition_plan_items SET meal_slot = 'Morning snack' WHERE id = 2;
UPDATE nutrition_plan_items SET meal_slot = 'Lunch' WHERE id = 3;
UPDATE nutrition_plan_items SET meal_slot = 'Afternoon snack' WHERE id = 4;
UPDATE nutrition_plan_items SET meal_slot = 'Dinner' WHERE id = 5;
UPDATE nutrition_plan_items SET meal_slot = 'Dinner', custom_name = '1 cup steamed brown rice' WHERE id = 6;

-- 14. WORKOUT_PLANS
UPDATE workout_plans SET title = 'Push/Pull/Legs 4 Days/Week', goal = 'Fat loss & muscle retention' WHERE id = 1;
UPDATE workout_plan_days SET title = 'Push', focus = 'Chest, shoulders, triceps' WHERE id = 1;
UPDATE workout_plan_days SET title = 'Pull', focus = 'Lats & mid back' WHERE id = 2;
UPDATE workout_plan_days SET title = 'Legs', focus = 'Quads, hamstrings, glutes' WHERE id = 3;
UPDATE workout_plan_days SET title = 'Cardio & Recovery', focus = 'Cardiovascular endurance' WHERE id = 4;

UPDATE workout_plan_exercises SET note = 'Avoid locking out elbows at the top' WHERE id = 1;
UPDATE workout_plan_exercises SET note = 'Pull to upper chest without leaning back excessively' WHERE id = 3;
UPDATE workout_plan_exercises SET note = 'Squeeze shoulder blades together at peak contraction' WHERE id = 4;
UPDATE workout_plan_exercises SET note = 'Lower until thighs are parallel, keep spine neutral' WHERE id = 5;
UPDATE workout_plan_exercises SET note = 'Lower slowly over 2-3 seconds' WHERE id = 7;
UPDATE workout_plan_exercises SET exercise_name = 'Incline Treadmill Walk', reps = '30 min', note = 'Maintain heart rate at 120-140 bpm' WHERE id = 8;

-- 15. CONSULTATION_MESSAGES
UPDATE consultation_messages SET content = 'Coach, if I finish training late at night, what should I eat without gaining fat?' WHERE id = 1;
UPDATE consultation_messages SET content = 'Have dinner before 9 PM, prioritize lean protein and vegetables (steamed shrimp, tofu) and keep evening carbs light.' WHERE id = 2;
UPDATE consultation_messages SET content = 'Got it coach, I will follow the new meal plan.' WHERE id = 3;

-- 16. DIARY_ENTRIES
UPDATE diary_entries SET title = 'Oatmeal with Banana & Peanut Butter' WHERE id = 1;
UPDATE diary_entries SET title = 'Herb Grilled Chicken Breast & Sweet Potato' WHERE id = 2;
UPDATE diary_entries SET title = 'Incline Treadmill Walk 30 min' WHERE id = 3;

-- 17. NOTIFICATIONS
UPDATE notifications SET
  title = 'PT session reminder tomorrow',
  message = 'You have a PT session booked with Coach Hoang at 08:00-09:30.'
WHERE id = 1;

UPDATE notifications SET
  title = 'New workout plan assigned',
  message = 'Coach Tran Van Hoang assigned you "Push/Pull/Legs 4 Days/Week".'
WHERE id = 2;

UPDATE notifications SET
  title = 'New nutrition plan assigned',
  message = 'Coach Tran Van Hoang assigned you "Fat Loss Meal Plan 2000 kcal/day".'
WHERE id = 3;

UPDATE notifications SET
  title = 'Order delivered successfully',
  message = 'Your order for Rule 1 Creatine has been delivered.'
WHERE id = 4;

UPDATE notifications SET
  title = 'Membership expiring soon',
  message = 'Your 1-month Standard Gym package has 20 days remaining.'
WHERE id = 5;