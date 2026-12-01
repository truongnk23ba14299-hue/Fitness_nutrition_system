-- ====================================================================
-- FITLIFE — DỮ LIỆU MẪU (SEED) CHO DATABASE gym_db (PostgreSQL)
-- --------------------------------------------------------------------
-- Quy trình chuẩn (Hibernate làm nguồn chân lý cho schema):
--   1. Chạy Backend 1 lần để Hibernate (ddl-auto=update) tự tạo đủ 28 bảng,
--      khóa ngoại, CHECK constraint và @Index từ các @Entity (com.fitness.model.*).
--   2. Tắt Backend, sau đó nạp file này để đồng bộ những phần Hibernate không tự
--      chỉnh trên PostgreSQL và nạp lại dữ liệu mẫu sạch:
--        psql -U postgres -d gym_db -f database/gym_db.sql
--
-- Lưu ý:
--   - Tất cả 8 tài khoản mẫu dùng chung mật khẩu: 123456
--   - Chạy lại bao nhiêu lần cũng được (idempotent), nằm gọn trong 1 transaction
--     (BEGIN ... COMMIT): lỗi giữa chừng sẽ rollback sạch.
-- ====================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- ====================================================================
-- 0. ĐỒNG BỘ PHẦN POSTGRESQL MÀ HIBERNATE ddl-auto=update KHÔNG TỰ LÀM
-- ====================================================================

-- Dọn bảng/cột/index thừa từ phiên bản cũ (nếu còn sót)
DROP TABLE IF EXISTS password_reset_tokens;
DROP INDEX IF EXISTS uk_users_phone;
ALTER TABLE users DROP COLUMN IF EXISTS updated_at;

-- ddl-auto=update không tự bỏ NOT NULL hoặc nới rộng VARCHAR trên cột đã có sẵn
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE products ALTER COLUMN description TYPE VARCHAR(2000);

-- Partial unique index không phân biệt hoa/thường (JPA @Index không khai báo được WHERE ... IS NOT NULL)
CREATE UNIQUE INDEX IF NOT EXISTS uk_users_email_lower ON users (LOWER(email)) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_users_username_lower ON users (LOWER(username)) WHERE username IS NOT NULL;

-- ====================================================================
-- 1. LÀM SẠCH DỮ LIỆU & RESET SEQUENCE VỀ 1 (28 BẢNG)
-- ====================================================================

TRUNCATE TABLE
    bank_transactions,
    consultation_messages,
    nutrition_plan_items,
    nutrition_plans,
    workout_plan_exercises,
    workout_plan_days,
    workout_plans,
    diary_entries,
    notifications,
    payments,
    order_items,
    orders,
    trainer_reviews,
    bookings,
    trainer_blocked_slots,
    checkins,
    body_records,
    nutrition_targets,
    package_enrollments,
    contact_leads,
    vouchers,
    meal_library,
    equipments,
    products,
    trainers,
    packages,
    system_settings,
    users
RESTART IDENTITY CASCADE;

-- ====================================================================
-- 2. DỮ LIỆU MẪU (SEED) ĐỒNG BỘ 100% ENTITY & NGHIỆP VỤ
-- ====================================================================

-- 2.1. USERS — 4 role, 8 tài khoản (mật khẩu mặc định: 123456)
INSERT INTO users (id, full_name, email, username, auth_provider, password_hash, must_change_password, role, status, phone, phone_verified, phone_verified_at, address, gender, date_of_birth, height_cm, weight_kg, created_at) VALUES
                                                                                                                                                                                                                                     (1, 'Nguyễn Khắc Trường', 'admin@gym.com', 'admin', 'LOCAL', '$2a$10$S/Do9GNmyWs2/uz.oEQk2e4afTCVyozeyVoTbc2apA7wOE1A6U2te', FALSE, 'ROLE_ADMIN', 'ACTIVE', '0988111222', TRUE, NOW(), 'Hà Nội', 'MALE', '1990-03-12', 175.0, 72.0, NOW() - INTERVAL '120 days'),
                                                                                                                                                                                                                                     (2, 'Nguyễn Thu Trang', 'staff@gym.com', 'staff', 'LOCAL', '$2a$10$S/Do9GNmyWs2/uz.oEQk2e4afTCVyozeyVoTbc2apA7wOE1A6U2te', FALSE, 'ROLE_STAFF', 'ACTIVE', '0933221100', TRUE, NOW(), 'Hà Nội', 'FEMALE', '1998-07-21', 162.0, 48.0, NOW() - INTERVAL '120 days'),
                                                                                                                                                                                                                                     (3, 'Trần Văn Hoàng (PT)', 'pt_hoang@gym.com', 'pt_hoang', 'LOCAL', '$2a$10$S/Do9GNmyWs2/uz.oEQk2e4afTCVyozeyVoTbc2apA7wOE1A6U2te', FALSE, 'ROLE_TRAINER', 'ACTIVE', '0912345678', TRUE, NOW(), 'Hồ Chí Minh', 'MALE', '1992-01-05', 180.0, 80.0, NOW() - INTERVAL '120 days'),
                                                                                                                                                                                                                                     (4, 'Lê Thị Mai (PT Yoga)', 'pt_mai@gym.com', 'pt_mai', 'LOCAL', '$2a$10$S/Do9GNmyWs2/uz.oEQk2e4afTCVyozeyVoTbc2apA7wOE1A6U2te', FALSE, 'ROLE_TRAINER', 'ACTIVE', '0922334455', TRUE, NOW(), 'Đà Nẵng', 'FEMALE', '1994-09-18', 165.0, 52.0, NOW() - INTERVAL '120 days'),
                                                                                                                                                                                                                                     (5, 'Nguyễn Quốc Cường (PT Calisthenics)', 'pt_cuong@gym.com', 'pt_cuong', 'LOCAL', '$2a$10$S/Do9GNmyWs2/uz.oEQk2e4afTCVyozeyVoTbc2apA7wOE1A6U2te', FALSE, 'ROLE_TRAINER', 'ACTIVE', '0933445566', TRUE, NOW(), 'Hà Nội', 'MALE', '1996-11-02', 178.0, 75.0, NOW() - INTERVAL '120 days'),
                                                                                                                                                                                                                                     (6, 'Đỗ Hải Đăng (PT Classic)', 'pt_dang@gym.com', 'pt_dang', 'LOCAL', '$2a$10$S/Do9GNmyWs2/uz.oEQk2e4afTCVyozeyVoTbc2apA7wOE1A6U2te', FALSE, 'ROLE_TRAINER', 'ACTIVE', '0944556677', TRUE, NOW(), 'Hồ Chí Minh', 'MALE', '1989-04-27', 182.0, 85.0, NOW() - INTERVAL '120 days'),
                                                                                                                                                                                                                                     (7, 'Cao Tuấn', 'caotuan@gmail.com', 'caotuan', 'LOCAL', '$2a$10$S/Do9GNmyWs2/uz.oEQk2e4afTCVyozeyVoTbc2apA7wOE1A6U2te', FALSE, 'ROLE_CLIENT', 'ACTIVE', '0977889900', TRUE, NOW(), 'Hải Phòng', 'MALE', '2001-06-15', 170.0, 65.5, NOW() - INTERVAL '40 days'),
                                                                                                                                                                                                                                     (8, 'Trần Minh Đức', 'minhduc@gmail.com', 'minhduc', 'LOCAL', '$2a$10$S/Do9GNmyWs2/uz.oEQk2e4afTCVyozeyVoTbc2apA7wOE1A6U2te', FALSE, 'ROLE_CLIENT', 'ACTIVE', '0966554433', TRUE, NOW(), 'Đà Nẵng', 'MALE', '2003-02-08', 172.0, 68.0, NOW() - INTERVAL '12 days');

-- 2.2. PACKAGES — Gói tập & vé ngày
INSERT INTO packages (id, title, description, price, duration_months, duration_days, pt_sessions, image_url, benefits, schedule_details, trainer_info, is_active, created_at) VALUES
                                                                                                                                                                                  (1, 'Gói Vé Tập Trải Nghiệm Trong Ngày (Daily Pass)', 'Trải nghiệm không giới hạn tất cả các khu vực máy tập, phòng xông hơi Sauna và tủ đồ VIP trong 01 ngày.', 50000.00, 0, 1, 0, 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd', 'Sử dụng miễn phí tủ đồ thông minh, nước uống, khăn tập, đo InBody miễn phí 1 lần', 'Áp dụng toàn bộ khung giờ từ 05:30 đến 21:30 trong ngày đăng ký', NULL, TRUE, NOW()),
                                                                                                                                                                                  (2, 'Gói Gym Tiêu Chuẩn (1 Tháng)', 'Tập luyện không giới hạn khung giờ tất cả các ngày trong tuần tại phòng tập.', 500000.00, 1, NULL, 0, 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48', 'Miễn phí tủ đồ, nước uống, phòng tắm nóng lạnh', 'Từ 05:30 đến 21:30 hàng ngày', NULL, TRUE, NOW()),
                                                                                                                                                                                  (3, 'Gói Khỏe Đẹp Toàn Diện (6 Tháng)', 'Bao gồm Gym + Lớp Yoga + Phòng xông hơi khô Sauna chuẩn quốc tế.', 2400000.00, 6, NULL, 2, 'https://images.unsplash.com/photo-1518611012118-696072aa579a', 'Tặng 2 buổi tập thử cùng PT chuyên nghiệp, tủ đồ VIP', 'Không giới hạn thời gian', 'Có thể chọn HLV Yoga hoặc Gym khi đăng ký', TRUE, NOW()),
                                                                                                                                                                                  (4, 'Gói Hội Viên VIP Thượng Hạng (12 Tháng)', 'Trải nghiệm đỉnh cao không giới hạn mọi dịch vụ trên toàn hệ thống phòng tập.', 4200000.00, 12, NULL, 5, 'https://images.unsplash.com/photo-1540497077202-7c8a3999166f', 'Tặng 5 buổi PT riêng, đo chỉ số InBody miễn phí hàng tháng', 'Full 24/7', 'Kèm HLV cá nhân thiết kế giáo án & thực đơn riêng', TRUE, NOW());

-- 2.3. TRAINERS — Hồ sơ HLV
INSERT INTO trainers (id, user_id, full_name, avatar_url, bio, experience_years, specialty, rating, max_classes, is_active, created_at, updated_at) VALUES
                                                                                                                                                        (1, 3, 'Trần Văn Hoàng (PT)', 'https://images.unsplash.com/photo-1567013127542-490d757e51fc', 'Cựu vận động viên thể hình quốc gia, chứng chỉ cử tạ quốc tế CSCS. Chuyên sâu Tăng cơ - Giảm mỡ cấp tốc và phục hồi chấn thương.', 6, 'Tăng cơ chuyên sâu & Giảm mỡ', 5.0, 5, TRUE, NOW(), NOW()),
                                                                                                                                                        (2, 4, 'Lê Thị Mai (PT Yoga)', 'https://images.unsplash.com/photo-1518611012118-696072aa579a', 'Master Yoga Alliance 500h tại Rishikesh Ấn Độ. Huấn luyện viên Yoga Vinyasa, Yin Yoga và Thon gọn vóc dáng cho nữ giới.', 5, 'Yoga Nâng Cao & Thon Gọn', 4.9, 5, TRUE, NOW(), NOW()),
                                                                                                                                                        (3, 5, 'Nguyễn Quốc Cường (PT Calisthenics)', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb', 'Chuyên gia Calisthenics & Street Workout. Tăng cường sức mạnh bền bỉ từ trọng lượng cơ thể và thăng bằng đỉnh cao.', 4, 'Calisthenics & Sức mạnh cốt lõi', 4.8, 5, TRUE, NOW(), NOW()),
                                                                                                                                                        (4, 6, 'Đỗ Hải Đăng (PT Classic)', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d', 'HLV Thể hình cổ điển (Classic Physique), chuyên gia thiết kế thực đơn siết cơ Eat Clean và Macro dinh dưỡng cho VĐV.', 7, 'Thể hình Cổ Điển & Dinh Dưỡng', 5.0, 5, TRUE, NOW(), NOW());

-- 2.4. PACKAGE_ENROLLMENTS — Hợp đồng gói tập
INSERT INTO package_enrollments (id, user_id, package_id, trainer_id, subtotal, discount_amount, voucher_code, total_price, payment_method, start_date, end_date, status, notes, pt_sessions_total, pt_sessions_remaining, created_at) VALUES
                                                                                                                                                                                                                                           (1, 7, 4, 1, 4200000.00, 200000.00, 'VIP2026', 4000000.00, 'VIETQR', CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE + INTERVAL '335 days', 'ACTIVE', 'Hội viên VIP đóng tiền cả năm, tặng 5 buổi PT riêng', 5, 4, NOW() - INTERVAL '30 days'),
                                                                                                                                                                                                                                           (2, 8, 2, 2, 500000.00, 50000.00, 'FITLIFE50', 450000.00, 'CASH', CURRENT_DATE - INTERVAL '10 days', CURRENT_DATE + INTERVAL '20 days', 'ACTIVE', 'Đăng ký tập thử 1 tháng, thanh toán tiền mặt tại quầy', 0, 0, NOW() - INTERVAL '10 days');

-- 2.5. PRODUCTS — Thực phẩm bổ sung & phụ kiện
INSERT INTO products (id, name, description, category, brand, price, stock_quantity, weight_kg, image_url, status, created_at, updated_at) VALUES
                                                                                                                                               (1, 'Sữa Tăng Cơ Whey Gold Standard 5Lbs', 'Whey Protein Isolate tinh khiết hỗ trợ phục hồi và phát triển cơ bắp tối ưu sau mỗi buổi tập nặng.', 'Thực phẩm bổ sung', 'Optimum Nutrition', 1850000.00, 50, 2.27, 'https://images.unsplash.com/photo-1593095948071-474c5cc2989d', 'ACTIVE', NOW(), NOW()),
                                                                                                                                               (2, 'Creatine Monohydrate Tăng Sức Mạnh Rule 1 (300g)', 'Tăng cường ATP cơ bắp, hỗ trợ tăng sức mạnh và sức bền bùng nổ khi nâng tạ nặng.', 'Thực phẩm bổ sung', 'Rule 1', 520000.00, 80, 0.30, 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c', 'ACTIVE', NOW(), NOW()),
                                                                                                                                               (3, 'BCAA + EAA Phục Hồi Chống Mệt Mỏi Mutant Geaar 30 Servings', 'Cung cấp 9 axit amin thiết yếu ngăn ngừa dị hóa cơ bắp và chống đau mỏi sau tập.', 'Thực phẩm bổ sung', 'Mutant', 680000.00, 35, 0.40, 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd', 'ACTIVE', NOW(), NOW()),
                                                                                                                                               (4, 'Vitamin Tổng Hợp & Khoáng Chất Animal Pak (44 Gói)', 'Gói vitamin chuyên dụng cho VĐV thể hình, nâng cao hệ miễn dịch và thúc đẩy chuyển hóa năng lượng.', 'Vitamin & Khoáng chất', 'Universal', 890000.00, 25, 0.50, 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae', 'ACTIVE', NOW(), NOW()),
                                                                                                                                               (5, 'Bình Lắc Tập Gym Shaker 700ml Có Con Lắc Inox', 'Chất liệu nhựa Tritan an toàn cho sức khỏe, nắp đậy chống rò rỉ nước tuyệt đối.', 'Phụ kiện tập gym', 'FitLife Gear', 120000.00, 150, 0.15, 'https://images.unsplash.com/photo-1544816155-12df9643f363', 'ACTIVE', NOW(), NOW()),
                                                                                                                                               (6, 'Găng Tay Tập Gym Nam Nữ Có Quấn Cổ Tay Trợ Lực', 'Đệm mút lòng bàn tay chống chai tay, dây quấn bảo vệ khớp cổ tay khi đẩy ngực nặng.', 'Phụ kiện tập gym', 'Aolikes', 180000.00, 100, 0.10, 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2', 'ACTIVE', NOW(), NOW()),
                                                                                                                                               (7, 'Dây Kháng Lực Đàn Hồi Miniband Tập Mông Đùi (Set 5 Dây)', 'Nhiều mức kháng lực từ nhẹ đến siêu nặng, chuyên dụng cho bài tập Kickback, Squat mông.', 'Phụ kiện tập gym', 'Liveup', 160000.00, 120, 0.20, 'https://images.unsplash.com/photo-1598289431512-b97b0917affc', 'ACTIVE', NOW(), NOW()),
                                                                                                                                               (8, 'Thảm Tập Yoga Định Tuyến Chống Trượt TPE 8mm', 'Chất liệu cao su non TPE đàn hồi cao, vạch định tuyến chuẩn xác giúp tư thế Yoga không bị lệch.', 'Phụ kiện Yoga', 'Liforme Style', 350000.00, 40, 0.90, 'https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f', 'ACTIVE', NOW(), NOW()),
                                                                                                                                               (9, 'Đai Lưng Cứng Deadlift & Squat Da Bò Valeo', 'Bảo vệ cột sống thắt lưng, tăng áp lực ổ bụng khi gánh đùi Squat và Deadlift tạ nặng.', 'Phụ kiện tập gym', 'Valeo', 450000.00, 60, 0.80, 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd', 'ACTIVE', NOW(), NOW());

-- 2.6. EQUIPMENTS — Máy tập + hướng dẫn
INSERT INTO equipments (id, name, brand, image_url, video_url, workout_guide, target_muscle, created_at) VALUES
                                                                                                             (1, 'Máy Chạy Bộ Điện Life Fitness', 'Life Fitness', 'https://images.unsplash.com/photo-1576678927484-cc907957088c', 'https://www.youtube.com/watch?v=knDDV76wOxc', E'1. Bước lên hai thanh đỡ hai bên, kẹp khóa an toàn từ tính vào vạt áo.\n2. Bấm Quick Start để băng chạy khởi động ở tốc độ đi bộ chậm.\n3. Tăng dần tốc độ (Speed) và độ dốc (Incline) theo nhịp tim mục tiêu.\n4. Giữ thân người thẳng, nhìn về phía trước, tiếp đất nhẹ bằng nửa bàn chân trước.\n5. Giảm tốc độ đi bộ 3-5 phút trước khi dừng máy.', 'Tim mạch & Đốt mỡ toàn thân (Cardio)', NOW()),
                                                                                                             (2, 'Máy Đạp Đùi Nghiêng 45 Độ (Linear Leg Press)', 'Hammer Strength', 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48', 'https://www.youtube.com/watch?v=VFk3RzndUEc', E'1. Ngồi áp sát lưng và đầu vào đệm, đặt hai chân lên bàn đạp rộng bằng vai.\n2. Đạp bàn chân mở khóa an toàn hai bên hông.\n3. Hít vào, từ từ hạ mâm tạ xuống đến khi đầu gối tạo góc 90 độ (không nhấc mông khỏi đệm).\n4. Thở ra, đạp mạnh chân đẩy bàn tạ lên (không khóa khớp gối).', 'Cơ Đùi Trước, Đùi Sau & Cơ Mông (Legs)', NOW()),
                                                                                                             (3, 'Máy Kéo Xô Lưng Cáp Đôi (Lat Pulldown)', 'Life Fitness', 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e', 'https://www.youtube.com/watch?v=0lNuPeUdKpk', E'1. Chỉnh đệm kê đùi vừa vặn để cố định thân dưới.\n2. Hai tay nắm thanh xô rộng hơn vai, lòng bàn tay hướng về trước.\n3. Hơi ưỡn ngực, thở ra và kéo thanh xô xuống sát xương quai xanh ngực trên.\n4. Giữ siết cơ xô lưng 1 giây rồi hít vào, thả tay chậm rãi lên vị trí ban đầu.', 'Cơ Lưng Xô (Lats & Upper Back)', NOW()),
                                                                                                             (4, 'Khung Gánh Tạ Đa Năng Smith Machine', 'Technogym', 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2', 'https://www.youtube.com/watch?v=jPrzu4kp47o', E'1. Đặt thanh đòn ngang vai sau (phần cơ cầu vai, không tì vào đốt sống cổ).\n2. Hai chân đứng rộng bằng vai, xoay cổ tay mở khóa tạ.\n3. Giữ lưng thẳng, siết chặt cơ bụng và từ từ đẩy hông ra sau hạ người xuống tư thế Squat đến khi đùi song song sàn.\n4. Đạp mạnh chân đứng thẳng dậy, thở ra và xoay cổ tay khóa móc an toàn.', 'Toàn thân & Cơ Đùi Mông (Legs & Glutes)', NOW()),
                                                                                                             (5, 'Máy Kéo Cáp Ngồi (Seated Cable Row)', 'Life Fitness', 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48', 'https://www.youtube.com/watch?v=oFtfkSElE0s', E'1. Ngồi thẳng lưng, đặt hai bàn chân lên bệ tì, gối hơi chùng.\n2. Nắm tay cầm chữ V, giữ ngực mở và vai hạ xuống.\n3. Thở ra, kéo tay cầm về sát bụng trên, ép hai bả vai vào nhau.\n4. Hít vào, duỗi tay về phía trước có kiểm soát, không gù lưng.', 'Cơ Lưng Giữa & Xô (Mid Back)', NOW()),
                                                                                                             (6, 'Máy Đẩy Ngực Ngồi (Machine Chest Press)', 'Hammer Strength', 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e', 'https://www.youtube.com/watch?v=B-zyH8OTlsg', E'1. Chỉnh ghế để tay cầm ngang giữa ngực.\n2. Ngồi áp lưng vào đệm, ưỡn ngực, kéo bả vai ra sau.\n3. Thở ra, đẩy tay cầm về phía trước đến gần duỗi thẳng (không khóa khuỷu).\n4. Hít vào, hạ về chậm cho đến khi cảm nhận ngực được kéo giãn.', 'Cơ Ngực & Tay Sau (Chest & Triceps)', NOW()),
                                                                                                             (7, 'Máy Đá Đùi Trước (Leg Extension)', 'Technogym', 'https://images.unsplash.com/photo-1576678927484-cc907957088c', 'https://www.youtube.com/watch?v=ECt7bZ9zc4c', E'1. Chỉnh lưng ghế để khớp gối thẳng hàng với trục xoay của máy.\n2. Đặt đệm chặn ngay trên cổ chân, hai tay nắm tay vịn.\n3. Thở ra, duỗi thẳng chân và siết cơ đùi trước 1 giây ở đỉnh.\n4. Hít vào, hạ chân chậm 2-3 giây, không thả rơi tạ.', 'Cơ Đùi Trước (Quadriceps)', NOW()),
                                                                                                             (8, 'Ghế Tập Đa Năng & Tạ Đơn (Đẩy Vai Ngồi)', 'FitLife Gear', 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd', 'https://www.youtube.com/watch?v=WKEl69bIGus', E'1. Dựng lưng ghế gần thẳng đứng, ngồi áp lưng vào đệm.\n2. Đưa tạ đơn lên ngang tai, lòng bàn tay hướng về trước, khuỷu tay hơi chếch về trước.\n3. Thở ra, đẩy tạ thẳng lên trên đầu, không chạm hai quả tạ.\n4. Hít vào, hạ tạ chậm về ngang tai.', 'Cơ Vai (Shoulders)', NOW());

-- 2.7. ORDERS & ORDER_ITEMS — Đơn hàng shop
INSERT INTO orders (id, user_id, receiver_name, phone, shipping_address, note, subtotal, discount_amount, voucher_code, total_amount, payment_method, payment_status, order_status, created_at, updated_at) VALUES
                                                                                                                                                                                                                (1, 7, 'Cao Tuấn', '0977889900', 'Hải Phòng', 'Giao giờ hành chính, gọi trước khi giao', 2540000.00, 0.00, NULL, 2540000.00, 'COD', 'UNPAID', 'PENDING', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '3 hours'),
                                                                                                                                                                                                                (2, 8, 'Trần Minh Đức', '0966554433', 'Đà Nẵng', NULL, 680000.00, 0.00, NULL, 680000.00, 'VIETQR', 'PAID', 'CONFIRMED', NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days'),
                                                                                                                                                                                                                (3, 7, 'Cao Tuấn', '0977889900', 'Hải Phòng', 'Đơn đã hoàn tất - đã nhận hàng', 520000.00, 0.00, NULL, 520000.00, 'COD', 'PAID', 'COMPLETED', NOW() - INTERVAL '5 days', NOW() - INTERVAL '1 day');

INSERT INTO order_items (id, order_id, product_id, product_name, quantity, unit_price, sub_total) VALUES
                                                                                                      (1, 1, 1, 'Sữa Tăng Cơ Whey Gold Standard 5Lbs', 1, 1850000.00, 1850000.00),
                                                                                                      (2, 1, 5, 'Bình Lắc Tập Gym Shaker 700ml Có Con Lắc Inox', 2, 120000.00, 240000.00),
                                                                                                      (3, 1, 9, 'Đai Lưng Cứng Deadlift & Squat Da Bò Valeo', 1, 450000.00, 450000.00),
                                                                                                      (4, 2, 3, 'BCAA + EAA Phục Hồi Chống Mệt Mỏi Mutant Geaar 30 Servings', 1, 680000.00, 680000.00),
                                                                                                      (5, 3, 2, 'Creatine Monohydrate Tăng Sức Mạnh Rule 1 (300g)', 1, 520000.00, 520000.00);

-- 2.8. PAYMENTS — Hóa đơn thanh toán
INSERT INTO payments (id, invoice_no, payment_code, user_id, ref_type, ref_id, amount, method, status, gateway, created_at, paid_at) VALUES
                                                                                                                                         (1, 'INV-PKG-1', 'FLPKG1', 7, 'ENROLLMENT', 1, 4000000.00, 'VIETQR', 'PAID', 'SEPAY', NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days'),
                                                                                                                                         (2, 'INV-PKG-2', 'FLPKG2', 8, 'ENROLLMENT', 2, 450000.00, 'CASH', 'PAID', 'CASH', NOW() - INTERVAL '10 days', NOW() - INTERVAL '10 days'),
                                                                                                                                         (3, 'INV-ORD-2', 'FLORD2', 8, 'ORDER', 2, 680000.00, 'VIETQR', 'PAID', 'SEPAY', NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days'),
                                                                                                                                         (4, 'INV-ORD-3', 'FLORD3', 7, 'ORDER', 3, 520000.00, 'COD', 'PAID', 'COD', NOW() - INTERVAL '5 days', NOW() - INTERVAL '1 day');

-- 2.9. VOUCHERS — Mã giảm giá
INSERT INTO vouchers (id, code, title, discount_type, discount_value, max_discount, min_order_value, scope, is_active, started_date, expiry_date, quantity, used_count, created_at, updated_at) VALUES
                                                                                                                                                                                                    (1, 'NEWMEMBER', 'Ưu đãi Hội viên mới - Giảm 10%', 'PERCENT', 10, 300000, 300000, 'ALL', TRUE, NOW() - INTERVAL '60 days', '2027-12-31 23:59:59', 100, 0, NOW(), NOW()),
                                                                                                                                                                                                    (2, 'VIP2026', 'Đặc quyền VIP - Giảm ngay 200K', 'FIXED', 200000, 200000, 1500000, 'ALL', TRUE, NOW() - INTERVAL '60 days', '2027-12-31 23:59:59', 100, 1, NOW(), NOW()),
                                                                                                                                                                                                    (3, 'FITLIFE50', 'Trợ giá năng lượng - Giảm 50K', 'FIXED', 50000, 50000, 400000, 'ALL', TRUE, NOW() - INTERVAL '60 days', '2027-12-31 23:59:59', 100, 1, NOW(), NOW()),
                                                                                                                                                                                                    (4, 'SUPPLEMENT15', 'Ưu đãi Dinh dưỡng - Giảm 15%', 'PERCENT', 15, 250000, 600000, 'PRODUCT', TRUE, NOW() - INTERVAL '60 days', '2027-12-31 23:59:59', 100, 0, NOW(), NOW());

-- 2.10. BOOKINGS & TRAINER_REVIEWS — Lịch khóa tập PT & đánh giá
INSERT INTO bookings (id, user_id, trainer_id, booking_datetime, time_slot, schedule_days, duration_weeks, end_date, note, status, completed_at, trainer_note, reject_reason, approved_by_id, enrollment_id, created_at, updated_at) VALUES
                                                                                                                                                                                                                                         (1, 7, 1, CURRENT_DATE + INTERVAL '1 day' + TIME '08:00:00', '08:00-09:30', 'MON,WED,FRI', 4, CURRENT_DATE + INTERVAL '29 days', 'Khóa tăng cơ Ngực & Tay sau 4 tuần', 'CONFIRMED', NULL, NULL, NULL, 3, 1, NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day'),
                                                                                                                                                                                                                                         (2, 7, 1, CURRENT_DATE - INTERVAL '2 days' + TIME '14:00:00', '14:00-15:30', 'TUE,THU,SAT', 4, CURRENT_DATE - INTERVAL '2 days', 'Buổi tập Chân & Mông', 'COMPLETED', CURRENT_DATE - INTERVAL '2 days' + TIME '15:30:00', 'Học viên hoàn thành giáo án xuất sắc, mức tạ Squat đạt 80kg.', NULL, 3, 1, NOW() - INTERVAL '4 days', NOW() - INTERVAL '2 days'),
                                                                                                                                                                                                                                         (3, 8, 2, CURRENT_DATE + INTERVAL '2 days' + TIME '18:00:00', '18:00-19:30', 'MON,WED,FRI', 4, CURRENT_DATE + INTERVAL '30 days', 'Đăng ký khóa Yoga cơ bản 4 tuần', 'PENDING', NULL, NULL, NULL, NULL, 2, NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours');

INSERT INTO trainer_reviews (id, booking_id, trainer_id, user_id, rating, comment, created_at, updated_at) VALUES
    (1, 2, 1, 7, 5, 'HLV Hoàng hướng dẫn rất tận tình, chỉnh form Squat rất chuẩn giúp mình không còn bị đau lưng dưới!', NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days');

-- 2.11. CHECKINS — Lượt quét thẻ vào phòng tập
INSERT INTO checkins (id, user_id, enrollment_id, method, staff_id, checked_in_at) VALUES
                                                                                       (1, 7, 1, 'QR', 2, CURRENT_DATE - INTERVAL '2 days' + TIME '13:55:00'),
                                                                                       (2, 7, 1, 'QR', 2, CURRENT_DATE - INTERVAL '1 day' + TIME '17:30:00'),
                                                                                       (3, 8, 2, 'MANUAL', 2, CURRENT_DATE - INTERVAL '1 day' + TIME '06:10:00');

-- 2.12. BODY_RECORDS — Tiến độ đo InBody
INSERT INTO body_records (id, user_id, record_date, weight_kg, height_cm, body_fat_pct, muscle_kg, bmi, note, created_at) VALUES
                                                                                                                              (1, 7, CURRENT_DATE - INTERVAL '30 days', 68.0, 170.0, 20.5, 30.2, 23.5, 'Lần đo đầu tiên khi mới đăng ký gói VIP', NOW() - INTERVAL '30 days'),
                                                                                                                              (2, 7, CURRENT_DATE - INTERVAL '15 days', 66.8, 170.0, 19.2, 30.8, 23.1, 'Sau 2 tuần tập cùng PT Hoàng, mỡ giảm cơ tăng nhẹ', NOW() - INTERVAL '15 days'),
                                                                                                                              (3, 7, CURRENT_DATE, 65.5, 170.0, 17.8, 31.5, 22.7, 'Mục tiêu thể hình đạt chuẩn rất tốt', NOW());

-- 2.13. NUTRITION_TARGETS — Mục tiêu BMR/TDEE & macro
INSERT INTO nutrition_targets (user_id, gender, age, height_cm, weight_kg, activity_level, goal, bmr, tdee, target_calories, protein_g, carbs_g, fat_g, water_ml, recommendation, source, set_by_trainer_id, updated_at) VALUES
    (7, 'MALE', 25, 170.0, 65.5, 'MODERATE', 'FAT_LOSS', 1620, 2250, 2000, 150, 220, 55, 2500, 'Chia 4 bữa trong ngày, ưu tiên ức gà, yến mạch và rau xanh; uống đủ 2.5 lít nước.', 'TRAINER', 1, NOW());

-- 2.14. MEAL_LIBRARY — Thư viện món ăn Eat Clean
INSERT INTO meal_library (id, name, category, calories, protein_g, carbs_g, fat_g, serving, image_url, description, is_active) VALUES
                                                                                                                                   (1, 'Ức gà nướng thảo mộc kèm khoai lang', 'Bữa trưa', 420, 45.0, 40.0, 6.0, '200g ức gà + 1 củ khoai', 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c', 'Món ăn giàu đạm ít mỡ chuẩn fitness', TRUE),
                                                                                                                                   (2, 'Salad cá ngừ sốt mè rang', 'Bữa tối', 310, 32.0, 15.0, 12.0, '1 đĩa lớn', 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd', 'Thanh mát, giàu Omega-3 tốt cho tim mạch', TRUE),
                                                                                                                                   (3, 'Cháo yến mạch chuối & bơ đậu phộng', 'Bữa sáng', 380, 16.0, 55.0, 10.0, '1 bát 350ml', 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae', 'Cung cấp năng lượng tinh bột chậm cho buổi sáng', TRUE),
                                                                                                                                   (4, 'Bò bít tết áp chảo măng tây', 'Bữa trưa', 490, 48.0, 12.0, 22.0, '180g thăn bò', 'https://images.unsplash.com/photo-1558030006-450675393462', 'Giàu kẽm và Creatine tự nhiên giúp phát triển cơ bắp', TRUE),
                                                                                                                                   (5, 'Trứng ốp la & bánh mì nguyên cám', 'Bữa sáng', 350, 20.0, 30.0, 15.0, '2 trứng + 2 lát bánh mì', NULL, 'Bữa sáng nhanh gọn, đủ đạm và chất xơ', TRUE),
                                                                                                                                   (6, 'Cơm gạo lứt cá hồi áp chảo', 'Bữa trưa', 560, 38.0, 55.0, 18.0, '150g cá hồi + 1 chén gạo lứt', NULL, 'Giàu Omega-3 và tinh bột tốt, hỗ trợ phục hồi sau tập', TRUE),
                                                                                                                                   (7, 'Phở gà ít bánh nhiều thịt', 'Bữa sáng', 420, 32.0, 50.0, 8.0, '1 tô vừa', NULL, 'Món Việt quen thuộc, giảm bánh phở tăng thịt gà', TRUE),
                                                                                                                                   (8, 'Đậu hũ sốt cà chua & rau luộc', 'Bữa tối', 290, 18.0, 20.0, 14.0, '200g đậu hũ + rau', NULL, 'Lựa chọn đạm thực vật nhẹ bụng cho bữa tối', TRUE),
                                                                                                                                   (9, 'Tôm hấp & bông cải xanh', 'Bữa tối', 260, 35.0, 12.0, 5.0, '200g tôm + 150g bông cải', NULL, 'Ít calo, nhiều đạm, phù hợp giai đoạn siết mỡ', TRUE),
                                                                                                                                   (10, 'Sữa chua Hy Lạp & việt quất', 'Ăn nhẹ', 180, 15.0, 20.0, 4.0, '1 hũ 170g', NULL, 'Bữa phụ giàu đạm và probiotic', TRUE),
                                                                                                                                   (11, 'Whey protein pha nước & chuối', 'Ăn nhẹ', 230, 26.0, 28.0, 2.0, '1 muỗng whey + 1 quả chuối', NULL, 'Bữa phụ ngay sau tập để phục hồi cơ', TRUE),
                                                                                                                                   (12, 'Hạt hạnh nhân rang mộc', 'Ăn nhẹ', 170, 6.0, 6.0, 15.0, '30g (khoảng 23 hạt)', NULL, 'Chất béo tốt, giữ no lâu giữa các bữa', TRUE);

-- 2.15. NUTRITION_PLANS & ITEMS — Thực đơn HLV Hoàng giao cho Cao Tuấn
INSERT INTO nutrition_plans (id, client_id, trainer_id, title, goal, status, created_at) VALUES
    (1, 7, 1, 'Thực đơn siết mỡ 2000 kcal/ngày', 'FAT_LOSS', 'ACTIVE', NOW() - INTERVAL '7 days');

INSERT INTO nutrition_plan_items (id, plan_id, meal_slot, meal_id, custom_name, calories, sort_order) VALUES
                                                                                                          (1, 1, 'Sáng', 3, NULL, 380, 0),
                                                                                                          (2, 1, 'Phụ sáng', 10, NULL, 180, 1),
                                                                                                          (3, 1, 'Trưa', 1, NULL, 420, 2),
                                                                                                          (4, 1, 'Phụ chiều', 11, NULL, 230, 3),
                                                                                                          (5, 1, 'Tối', 9, NULL, 260, 4),
                                                                                                          (6, 1, 'Tối', NULL, '1 chén cơm gạo lứt', 220, 5);

-- 2.16. WORKOUT_PLANS — Giáo án tập luyện
INSERT INTO workout_plans (id, client_id, trainer_id, title, goal, status, start_date, end_date, created_at) VALUES
    (1, 7, 1, 'Giáo án Push/Pull/Legs 4 buổi/tuần', 'Giảm mỡ, giữ cơ', 'ACTIVE', CURRENT_DATE - INTERVAL '7 days', CURRENT_DATE + INTERVAL '21 days', NOW() - INTERVAL '7 days');

INSERT INTO workout_plan_days (id, plan_id, day_index, title, focus) VALUES
                                                                         (1, 1, 1, 'Push', 'Ngực, vai, tay sau'),
                                                                         (2, 1, 3, 'Pull', 'Lưng xô, lưng giữa'),
                                                                         (3, 1, 5, 'Legs', 'Đùi trước, đùi sau, mông'),
                                                                         (4, 1, 6, 'Cardio & phục hồi', 'Tim mạch');

INSERT INTO workout_plan_exercises (id, day_id, equipment_id, exercise_name, sets, reps, rest_seconds, note, sort_order) VALUES
                                                                                                                             (1, 1, 6, 'Machine Chest Press', 4, '8-10', 90, 'Không khóa khớp khuỷu ở đỉnh', 0),
                                                                                                                             (2, 1, 8, 'Seated Dumbbell Shoulder Press', 3, '10-12', 75, NULL, 1),
                                                                                                                             (3, 2, 3, 'Lat Pulldown', 4, '10', 90, 'Kéo về ngực trên, không ngả người quá nhiều', 0),
                                                                                                                             (4, 2, 5, 'Seated Cable Row', 3, '12', 75, 'Ép hai bả vai ở cuối động tác', 1),
                                                                                                                             (5, 3, 4, 'Smith Machine Squat', 4, '8', 120, 'Đùi song song sàn, lưng thẳng', 0),
                                                                                                                             (6, 3, 2, 'Leg Press 45°', 3, '12', 90, NULL, 1),
                                                                                                                             (7, 3, 7, 'Leg Extension', 3, '15', 60, 'Hạ chậm 2-3 giây', 2),
                                                                                                                             (8, 4, 1, 'Chạy bộ dốc nhẹ (Incline Walk)', 1, '30 phút', NULL, 'Giữ nhịp tim 120-140', 0);

-- 2.17. CONSULTATION_MESSAGES — Tư vấn dinh dưỡng
INSERT INTO consultation_messages (id, client_id, trainer_id, sender_role, content, created_at, read_at) VALUES
                                                                                                             (1, 7, 1, 'CLIENT', 'Thầy ơi, tối em tập về muộn thì nên ăn gì để không tăng mỡ ạ?', NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days' + INTERVAL '30 minutes'),
                                                                                                             (2, 7, 1, 'TRAINER', 'Em ăn bữa tối trước 21h, ưu tiên đạm nạc + rau (tôm hấp, đậu hũ), giảm tinh bột buổi tối nhé.', NOW() - INTERVAL '2 days' + INTERVAL '30 minutes', NOW() - INTERVAL '2 days' + INTERVAL '1 hour'),
                                                                                                             (3, 7, 1, 'CLIENT', 'Dạ em cảm ơn thầy, em sẽ theo thực đơn mới.', NOW() - INTERVAL '2 days' + INTERVAL '1 hour', NULL);

-- 2.18. DIARY_ENTRIES — Nhật ký calo hôm nay
INSERT INTO diary_entries (id, user_id, entry_date, entry_type, title, calories, logged_time, created_at) VALUES
                                                                                                              (1, 7, CURRENT_DATE, 'MEAL', 'Cháo yến mạch chuối & bơ đậu phộng', 380, '07:30', NOW()),
                                                                                                              (2, 7, CURRENT_DATE, 'MEAL', 'Ức gà nướng thảo mộc kèm khoai lang', 420, '12:15', NOW()),
                                                                                                              (3, 7, CURRENT_DATE, 'WORKOUT', 'Chạy bộ dốc nhẹ 30 phút', 280, '17:45', NOW());

-- 2.19. SYSTEM_SETTINGS — Cấu hình hệ thống
INSERT INTO system_settings (setting_key, setting_value, updated_at) VALUES
                                                                         ('gym_name', 'FitLife Fitness & Nutrition Club', NOW()),
                                                                         ('cancel_hours_limit', '4', NOW()),
                                                                         ('daily_pass_price', '50000', NOW()),
                                                                         ('auto_approve_bookings', 'false', NOW()),
                                                                         ('default_trainer_max_classes', '5', NOW());

-- 2.20. NOTIFICATIONS — Thông báo mẫu
INSERT INTO notifications (id, user_id, type, severity, title, message, link, is_read, created_at) VALUES
                                                                                                       (1, 7, 'BOOKING', 'INFO', 'Nhắc lịch tập PT ngày mai', 'Bạn có lịch khóa tập cùng HLV Hoàng vào khung giờ 08:00-09:30.', '/client/my-bookings', FALSE, NOW()),
                                                                                                       (2, 7, 'SYSTEM', 'INFO', 'Giáo án tập luyện mới', 'HLV Trần Văn Hoàng vừa giao cho bạn giáo án "Giáo án Push/Pull/Legs 4 buổi/tuần".', '/client/workout-plan', FALSE, NOW() - INTERVAL '7 days'),
                                                                                                       (3, 7, 'SYSTEM', 'INFO', 'Thực đơn dinh dưỡng mới', 'HLV Trần Văn Hoàng vừa giao cho bạn thực đơn "Thực đơn siết mỡ 2000 kcal/ngày".', '/client/nutrition-plan', TRUE, NOW() - INTERVAL '7 days'),
                                                                                                       (4, 7, 'ORDER', 'INFO', 'Đơn hàng đã giao thành công', 'Đơn hàng Creatine Rule 1 đã được giao tới bạn.', '/client/my-orders', TRUE, NOW() - INTERVAL '1 day'),
                                                                                                       (5, 8, 'ENROLLMENT', 'WARNING', 'Gói tập sắp hết hạn', 'Gói Gym 1 tháng của bạn còn 20 ngày hiệu lực.', '/client/my-packages', FALSE, NOW());

-- ====================================================================
-- 3. ĐỒNG BỘ SEQUENCE ID (CHO TẤT CẢ CÁC BẢNG ĐÃ CHÈN ID TƯỜNG MINH)
-- ====================================================================
SELECT setval(pg_get_serial_sequence('users', 'id'), (SELECT COALESCE(MAX(id), 1) FROM users), TRUE);
SELECT setval(pg_get_serial_sequence('packages', 'id'), (SELECT COALESCE(MAX(id), 1) FROM packages), TRUE);
SELECT setval(pg_get_serial_sequence('trainers', 'id'), (SELECT COALESCE(MAX(id), 1) FROM trainers), TRUE);
SELECT setval(pg_get_serial_sequence('package_enrollments', 'id'), (SELECT COALESCE(MAX(id), 1) FROM package_enrollments), TRUE);
SELECT setval(pg_get_serial_sequence('products', 'id'), (SELECT COALESCE(MAX(id), 1) FROM products), TRUE);
SELECT setval(pg_get_serial_sequence('equipments', 'id'), (SELECT COALESCE(MAX(id), 1) FROM equipments), TRUE);
SELECT setval(pg_get_serial_sequence('orders', 'id'), (SELECT COALESCE(MAX(id), 1) FROM orders), TRUE);
SELECT setval(pg_get_serial_sequence('order_items', 'id'), (SELECT COALESCE(MAX(id), 1) FROM order_items), TRUE);
SELECT setval(pg_get_serial_sequence('payments', 'id'), (SELECT COALESCE(MAX(id), 1) FROM payments), TRUE);
SELECT setval(pg_get_serial_sequence('vouchers', 'id'), (SELECT COALESCE(MAX(id), 1) FROM vouchers), TRUE);
SELECT setval(pg_get_serial_sequence('bookings', 'id'), (SELECT COALESCE(MAX(id), 1) FROM bookings), TRUE);
SELECT setval(pg_get_serial_sequence('trainer_reviews', 'id'), (SELECT COALESCE(MAX(id), 1) FROM trainer_reviews), TRUE);
SELECT setval(pg_get_serial_sequence('checkins', 'id'), (SELECT COALESCE(MAX(id), 1) FROM checkins), TRUE);
SELECT setval(pg_get_serial_sequence('body_records', 'id'), (SELECT COALESCE(MAX(id), 1) FROM body_records), TRUE);
SELECT setval(pg_get_serial_sequence('meal_library', 'id'), (SELECT COALESCE(MAX(id), 1) FROM meal_library), TRUE);
SELECT setval(pg_get_serial_sequence('nutrition_plans', 'id'), (SELECT COALESCE(MAX(id), 1) FROM nutrition_plans), TRUE);
SELECT setval(pg_get_serial_sequence('nutrition_plan_items', 'id'), (SELECT COALESCE(MAX(id), 1) FROM nutrition_plan_items), TRUE);
SELECT setval(pg_get_serial_sequence('workout_plans', 'id'), (SELECT COALESCE(MAX(id), 1) FROM workout_plans), TRUE);
SELECT setval(pg_get_serial_sequence('workout_plan_days', 'id'), (SELECT COALESCE(MAX(id), 1) FROM workout_plan_days), TRUE);
SELECT setval(pg_get_serial_sequence('workout_plan_exercises', 'id'), (SELECT COALESCE(MAX(id), 1) FROM workout_plan_exercises), TRUE);
SELECT setval(pg_get_serial_sequence('consultation_messages', 'id'), (SELECT COALESCE(MAX(id), 1) FROM consultation_messages), TRUE);
SELECT setval(pg_get_serial_sequence('diary_entries', 'id'), (SELECT COALESCE(MAX(id), 1) FROM diary_entries), TRUE);
SELECT setval(pg_get_serial_sequence('notifications', 'id'), (SELECT COALESCE(MAX(id), 1) FROM notifications), TRUE);

COMMIT;

