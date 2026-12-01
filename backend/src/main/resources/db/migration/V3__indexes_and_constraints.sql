-- ====================================================================
-- V3: Bổ sung index cho các cột FK hay lọc, ràng buộc voucher,
--     và DEFAULT now() cho created_at (lớp bảo vệ thêm ngoài @CreationTimestamp).
-- Không đổi cột/kiểu dữ liệu => entity giữ nguyên, ddl-auto=validate vẫn pass.
-- ====================================================================

-- 1. INDEX cho FK / truy vấn hay dùng --------------------------------
-- Hộp thư của PT (index cũ bắt đầu bằng client_id nên không dùng được)
CREATE INDEX IF NOT EXISTS idx_consultation_trainer ON public.consultation_messages (trainer_id, created_at);

CREATE INDEX IF NOT EXISTS idx_nutrition_plans_client ON public.nutrition_plans (client_id);
CREATE INDEX IF NOT EXISTS idx_nutrition_plans_trainer ON public.nutrition_plans (trainer_id);
CREATE INDEX IF NOT EXISTS idx_nutrition_plan_items_plan ON public.nutrition_plan_items (plan_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_workout_plans_client ON public.workout_plans (client_id);
CREATE INDEX IF NOT EXISTS idx_workout_plans_trainer ON public.workout_plans (trainer_id);
CREATE INDEX IF NOT EXISTS idx_workout_plan_exercises_day ON public.workout_plan_exercises (day_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_bookings_enrollment ON public.bookings (enrollment_id);
CREATE INDEX IF NOT EXISTS idx_checkins_enrollment ON public.checkins (enrollment_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_package ON public.package_enrollments (package_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_trainer ON public.package_enrollments (trainer_id);

-- 2. RÀNG BUỘC VOUCHER ------------------------------------------------
-- quantity = 0 nghĩa là KHÔNG GIỚI HẠN lượt dùng (xem VoucherService).
ALTER TABLE public.vouchers DROP CONSTRAINT IF EXISTS vouchers_counts_check;
ALTER TABLE public.vouchers ADD CONSTRAINT vouchers_counts_check
    CHECK (quantity >= 0 AND used_count >= 0 AND (quantity = 0 OR used_count <= quantity));

-- AdminVoucherService đã bắt buộc expiry_date > started_date
ALTER TABLE public.vouchers DROP CONSTRAINT IF EXISTS vouchers_dates_check;
ALTER TABLE public.vouchers ADD CONSTRAINT vouchers_dates_check
    CHECK (expiry_date > started_date);

-- 3. DEFAULT now() cho created_at -------------------------------------
ALTER TABLE public.bank_transactions     ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.body_records          ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.bookings              ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.consultation_messages ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.contact_leads         ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.diary_entries         ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.equipments            ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.notifications         ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.nutrition_plans       ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.orders                ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.package_enrollments   ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.packages              ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.payments              ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.products              ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.trainer_reviews       ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.trainers              ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.users                 ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.vouchers              ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.workout_plans         ALTER COLUMN created_at SET DEFAULT now();
