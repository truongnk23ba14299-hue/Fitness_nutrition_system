-- V8: English data keys for Nutrition, Workout Plan, Equipment, Diary, Body Metrics, Chat & Notification.
--
-- Runs after V7__translate_seed_data_en.sql (which translates the V2 seed rows by id).
-- 1) Data keys that the frontend matches on (meal slots, meal library categories) are mapped globally,
--    so rows created by users/trainers after the seed are converted too (V7 only touches seed rows).
-- 2) Seed content from V2 is translated only when the row still holds the original Vietnamese text
--    (WHERE id = ... AND <column> = '<original>'). After V7 these updates match nothing; they only
--    matter for databases where V7 did not translate that row.

-- ====================================================================
-- 1. DATA KEYS
-- ====================================================================

-- Meal slots in nutrition plans
UPDATE nutrition_plan_items SET meal_slot = CASE meal_slot
    WHEN 'Sáng'      THEN 'Breakfast'
    WHEN 'Phụ sáng'  THEN 'Morning snack'
    WHEN 'Trưa'      THEN 'Lunch'
    WHEN 'Phụ chiều' THEN 'Afternoon snack'
    WHEN 'Tối'       THEN 'Dinner'
    WHEN 'Phụ tối'   THEN 'Evening snack'
    ELSE meal_slot END
WHERE meal_slot IN ('Sáng', 'Phụ sáng', 'Trưa', 'Phụ chiều', 'Tối', 'Phụ tối');

-- Meal library categories
UPDATE meal_library SET category = CASE category
    WHEN 'Bữa sáng' THEN 'Breakfast'
    WHEN 'Bữa trưa' THEN 'Lunch'
    WHEN 'Bữa tối'  THEN 'Dinner'
    WHEN 'Ăn nhẹ'   THEN 'Snack'
    ELSE category END
WHERE category IN ('Bữa sáng', 'Bữa trưa', 'Bữa tối', 'Ăn nhẹ');

-- ====================================================================
-- 2. EQUIPMENTS (target_muscle must contain the frontend filter keys: Chest / Legs / Full Body / Cardio)
-- ====================================================================
UPDATE equipments SET name = 'Life Fitness Electric Treadmill',
    workout_guide = E'1. Step onto the side rails and clip the magnetic safety key to your clothing.\n2. Press Quick Start so the belt starts at a slow walking pace.\n3. Gradually increase Speed and Incline to reach your target heart rate.\n4. Keep your body upright, look ahead and land softly on the front half of your foot.\n5. Slow down to a walk for 3-5 minutes before stopping the machine.',
    target_muscle = 'Cardio & Full Body Fat Burn'
WHERE id = 1 AND name = 'Máy Chạy Bộ Điện Life Fitness';

UPDATE equipments SET name = '45° Linear Leg Press',
    workout_guide = E'1. Sit with your back and head against the pad, feet on the platform shoulder-width apart.\n2. Press the platform and release the safety handles on both sides.\n3. Inhale and slowly lower the sled until your knees reach 90 degrees (keep your glutes on the pad).\n4. Exhale and drive the platform up powerfully (do not lock your knees).',
    target_muscle = 'Quads, Hamstrings & Glutes (Legs)'
WHERE id = 2 AND name = 'Máy Đạp Đùi Nghiêng 45 Độ (Linear Leg Press)';

UPDATE equipments SET name = 'Dual Cable Lat Pulldown',
    workout_guide = E'1. Adjust the thigh pad so your lower body is locked in place.\n2. Grip the bar wider than shoulder-width, palms facing forward.\n3. Lift your chest slightly, exhale and pull the bar down to your upper chest / collarbone.\n4. Squeeze your lats for 1 second, then inhale and let the bar rise slowly to the start position.',
    target_muscle = 'Lats & Upper Back (Back)'
WHERE id = 3 AND name = 'Máy Kéo Xô Lưng Cáp Đôi (Lat Pulldown)';

UPDATE equipments SET name = 'Multi-purpose Smith Machine',
    workout_guide = E'1. Place the bar across your upper back (on the traps, not on your neck).\n2. Stand with feet shoulder-width apart and rotate your wrists to unhook the bar.\n3. Keep your back straight, brace your core and push your hips back to squat until your thighs are parallel to the floor.\n4. Drive through your feet to stand up, exhale and rotate your wrists to re-hook the bar.',
    target_muscle = 'Full Body, Legs & Glutes'
WHERE id = 4 AND name = 'Khung Gánh Tạ Đa Năng Smith Machine';

UPDATE equipments SET name = 'Seated Cable Row',
    workout_guide = E'1. Sit up straight with both feet on the footrest and knees slightly bent.\n2. Hold the V-handle, keep your chest open and shoulders down.\n3. Exhale and pull the handle to your upper stomach, squeezing your shoulder blades together.\n4. Inhale and extend your arms forward under control without rounding your back.',
    target_muscle = 'Mid Back & Lats (Back)'
WHERE id = 5 AND name = 'Máy Kéo Cáp Ngồi (Seated Cable Row)';

UPDATE equipments SET name = 'Machine Chest Press',
    workout_guide = E'1. Adjust the seat so the handles are level with the middle of your chest.\n2. Sit with your back against the pad, chest up and shoulder blades pulled back.\n3. Exhale and press the handles forward until your arms are almost straight (do not lock your elbows).\n4. Inhale and return slowly until you feel a stretch in your chest.',
    target_muscle = 'Chest & Triceps'
WHERE id = 6 AND name = 'Máy Đẩy Ngực Ngồi (Machine Chest Press)';

UPDATE equipments SET name = 'Leg Extension',
    workout_guide = E'1. Adjust the backrest so your knee joint lines up with the machine''s pivot.\n2. Place the pad just above your ankles and hold the side handles.\n3. Exhale, straighten your legs and squeeze your quads for 1 second at the top.\n4. Inhale and lower slowly over 2-3 seconds; do not drop the weight.',
    target_muscle = 'Quadriceps (Legs)'
WHERE id = 7 AND name = 'Máy Đá Đùi Trước (Leg Extension)';

UPDATE equipments SET name = 'Adjustable Bench & Dumbbells (Seated Shoulder Press)',
    workout_guide = E'1. Set the backrest almost upright and sit with your back against the pad.\n2. Raise the dumbbells to ear level, palms facing forward, elbows slightly in front of you.\n3. Exhale and press the dumbbells overhead without letting them touch.\n4. Inhale and lower the dumbbells slowly back to ear level.',
    target_muscle = 'Shoulders'
WHERE id = 8 AND name = 'Ghế Tập Đa Năng & Tạ Đơn (Đẩy Vai Ngồi)';

-- ====================================================================
-- 3. BODY RECORDS
-- ====================================================================
UPDATE body_records SET note = 'First measurement right after signing up for the VIP package'
WHERE id = 1 AND note = 'Lần đo đầu tiên khi mới đăng ký gói VIP';
UPDATE body_records SET note = 'After 2 weeks training with PT Hoang: less fat, slightly more muscle'
WHERE id = 2 AND note = 'Sau 2 tuần tập cùng PT Hoàng, mỡ giảm cơ tăng nhẹ';
UPDATE body_records SET note = 'Fitness goal on track, great progress'
WHERE id = 3 AND note = 'Mục tiêu thể hình đạt chuẩn rất tốt';

-- ====================================================================
-- 4. NUTRITION TARGETS / MEAL LIBRARY / NUTRITION PLANS
-- ====================================================================
UPDATE nutrition_targets SET recommendation = 'Split into 4 meals a day, prioritise chicken breast, oats and green vegetables; drink at least 2.5 litres of water.'
WHERE user_id = 7 AND recommendation = 'Chia 4 bữa trong ngày, ưu tiên ức gà, yến mạch và rau xanh; uống đủ 2.5 lít nước.';

UPDATE meal_library SET name = 'Herb-grilled chicken breast with sweet potato', serving = '200g chicken breast + 1 sweet potato', description = 'High-protein, low-fat fitness meal'
WHERE id = 1 AND name = 'Ức gà nướng thảo mộc kèm khoai lang';
UPDATE meal_library SET name = 'Tuna salad with roasted sesame dressing', serving = '1 large plate', description = 'Light and fresh, rich in heart-healthy Omega-3'
WHERE id = 2 AND name = 'Salad cá ngừ sốt mè rang';
UPDATE meal_library SET name = 'Banana oatmeal with peanut butter', serving = '1 bowl (350ml)', description = 'Slow-release carbs for steady morning energy'
WHERE id = 3 AND name = 'Cháo yến mạch chuối & bơ đậu phộng';
UPDATE meal_library SET name = 'Pan-seared beef steak with asparagus', serving = '180g beef tenderloin', description = 'Rich in zinc and natural creatine to support muscle growth'
WHERE id = 4 AND name = 'Bò bít tết áp chảo măng tây';
UPDATE meal_library SET name = 'Fried eggs & wholegrain toast', serving = '2 eggs + 2 slices of bread', description = 'Quick breakfast with enough protein and fibre'
WHERE id = 5 AND name = 'Trứng ốp la & bánh mì nguyên cám';
UPDATE meal_library SET name = 'Pan-seared salmon with brown rice', serving = '150g salmon + 1 bowl brown rice', description = 'Omega-3 and quality carbs to support post-workout recovery'
WHERE id = 6 AND name = 'Cơm gạo lứt cá hồi áp chảo';
UPDATE meal_library SET name = 'Chicken pho (less noodles, more chicken)', serving = '1 medium bowl', description = 'A Vietnamese classic with fewer noodles and extra chicken'
WHERE id = 7 AND name = 'Phở gà ít bánh nhiều thịt';
UPDATE meal_library SET name = 'Tofu in tomato sauce with boiled vegetables', serving = '200g tofu + vegetables', description = 'Light plant-based protein for dinner'
WHERE id = 8 AND name = 'Đậu hũ sốt cà chua & rau luộc';
UPDATE meal_library SET name = 'Steamed shrimp & broccoli', serving = '200g shrimp + 150g broccoli', description = 'Low calorie, high protein; ideal for a cutting phase'
WHERE id = 9 AND name = 'Tôm hấp & bông cải xanh';
UPDATE meal_library SET name = 'Greek yogurt & blueberries', serving = '1 cup (170g)', description = 'Protein- and probiotic-rich snack'
WHERE id = 10 AND name = 'Sữa chua Hy Lạp & việt quất';
UPDATE meal_library SET name = 'Whey protein shake & banana', serving = '1 scoop whey + 1 banana', description = 'Post-workout snack for muscle recovery'
WHERE id = 11 AND name = 'Whey protein pha nước & chuối';
UPDATE meal_library SET name = 'Dry-roasted almonds', serving = '30g (about 23 almonds)', description = 'Healthy fats that keep you full between meals'
WHERE id = 12 AND name = 'Hạt hạnh nhân rang mộc';

UPDATE nutrition_plans SET title = 'Fat-loss meal plan 2000 kcal/day'
WHERE id = 1 AND title = 'Thực đơn siết mỡ 2000 kcal/ngày';

UPDATE nutrition_plan_items SET custom_name = '1 bowl of brown rice'
WHERE id = 6 AND custom_name = '1 chén cơm gạo lứt';

-- ====================================================================
-- 5. WORKOUT PLANS
-- ====================================================================
UPDATE workout_plans SET title = 'Push/Pull/Legs plan, 4 sessions/week'
WHERE id = 1 AND title = 'Giáo án Push/Pull/Legs 4 buổi/tuần';
UPDATE workout_plans SET goal = 'Lose fat, keep muscle'
WHERE id = 1 AND goal = 'Giảm mỡ, giữ cơ';

UPDATE workout_plan_days SET focus = 'Chest, shoulders, triceps' WHERE id = 1 AND focus = 'Ngực, vai, tay sau';
UPDATE workout_plan_days SET focus = 'Lats, mid back'           WHERE id = 2 AND focus = 'Lưng xô, lưng giữa';
UPDATE workout_plan_days SET focus = 'Quads, hamstrings, glutes' WHERE id = 3 AND focus = 'Đùi trước, đùi sau, mông';
UPDATE workout_plan_days SET title = 'Cardio & recovery'         WHERE id = 4 AND title = 'Cardio & phục hồi';
UPDATE workout_plan_days SET focus = 'Cardio'                    WHERE id = 4 AND focus = 'Tim mạch';

UPDATE workout_plan_exercises SET note = 'Do not lock your elbows at the top'           WHERE id = 1 AND note = 'Không khóa khớp khuỷu ở đỉnh';
UPDATE workout_plan_exercises SET note = 'Pull to the upper chest, don''t lean back too far' WHERE id = 3 AND note = 'Kéo về ngực trên, không ngả người quá nhiều';
UPDATE workout_plan_exercises SET note = 'Squeeze your shoulder blades at the end'      WHERE id = 4 AND note = 'Ép hai bả vai ở cuối động tác';
UPDATE workout_plan_exercises SET note = 'Thighs parallel to the floor, back straight'  WHERE id = 5 AND note = 'Đùi song song sàn, lưng thẳng';
UPDATE workout_plan_exercises SET note = 'Lower slowly over 2-3 seconds'                WHERE id = 7 AND note = 'Hạ chậm 2-3 giây';
UPDATE workout_plan_exercises SET exercise_name = 'Incline Walk', reps = '30 min', note = 'Keep heart rate at 120-140 bpm'
WHERE id = 8 AND exercise_name = 'Chạy bộ dốc nhẹ (Incline Walk)';

-- ====================================================================
-- 6. CONSULTATION MESSAGES (chat)
-- ====================================================================
UPDATE consultation_messages SET content = 'Coach, I finish training late in the evening. What should I eat so I don''t gain fat?'
WHERE id = 1 AND content = 'Thầy ơi, tối em tập về muộn thì nên ăn gì để không tăng mỡ ạ?';
UPDATE consultation_messages SET content = 'Have dinner before 9 pm, focus on lean protein + vegetables (steamed shrimp, tofu) and cut down on carbs in the evening.'
WHERE id = 2 AND content = 'Em ăn bữa tối trước 21h, ưu tiên đạm nạc + rau (tôm hấp, đậu hũ), giảm tinh bột buổi tối nhé.';
UPDATE consultation_messages SET content = 'Thank you, coach! I''ll follow the new meal plan.'
WHERE id = 3 AND content = 'Dạ em cảm ơn thầy, em sẽ theo thực đơn mới.';

-- ====================================================================
-- 7. DIARY ENTRIES
-- ====================================================================
UPDATE diary_entries SET title = 'Banana oatmeal with peanut butter'             WHERE id = 1 AND title = 'Cháo yến mạch chuối & bơ đậu phộng';
UPDATE diary_entries SET title = 'Herb-grilled chicken breast with sweet potato' WHERE id = 2 AND title = 'Ức gà nướng thảo mộc kèm khoai lang';
UPDATE diary_entries SET title = 'Incline walk, 30 minutes'                      WHERE id = 3 AND title = 'Chạy bộ dốc nhẹ 30 phút';

-- ====================================================================
-- 8. NOTIFICATIONS
-- ====================================================================
UPDATE notifications SET title = 'PT session reminder for tomorrow', message = 'You have a training session with Coach Hoang from 08:00 to 09:30.'
WHERE id = 1 AND title = 'Nhắc lịch tập PT ngày mai';
UPDATE notifications SET title = 'New workout plan', message = 'Coach Tran Van Hoang has assigned you the workout plan "Push/Pull/Legs plan, 4 sessions/week".'
WHERE id = 2 AND title = 'Giáo án tập luyện mới';
UPDATE notifications SET title = 'New meal plan', message = 'Coach Tran Van Hoang has assigned you the meal plan "Fat-loss meal plan 2000 kcal/day".'
WHERE id = 3 AND title = 'Thực đơn dinh dưỡng mới';
UPDATE notifications SET title = 'Order delivered', message = 'Your Creatine Rule 1 order has been delivered.'
WHERE id = 4 AND title = 'Đơn hàng đã giao thành công';
UPDATE notifications SET title = 'Package expiring soon', message = 'Your 1-month Gym package has 20 days left.'
WHERE id = 5 AND title = 'Gói tập sắp hết hạn';
