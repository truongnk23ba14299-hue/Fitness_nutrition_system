package com.fitness.config;

import org.springframework.boot.autoconfigure.flyway.FlywayConfigurationCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Cấu hình Flyway (quản lý phiên bản schema DB).
 *
 * Migration nằm ở src/main/resources/db/migration:
 *   - V1__init_schema.sql : schema chuẩn (28 bảng)
 *   - V2__seed_data.sql   : dữ liệu mẫu (giống database/gym_db.sql)
 *   - beforeBaseline.sql  : callback tự nâng cấp DB cũ lên schema V1, giữ nguyên dữ liệu
 *
 * Cách Flyway xử lý khi khởi động:
 *   - DB trống                -> chạy V1 + V2.
 *   - DB cũ đã có bảng + dữ liệu (gym_db tạo bằng ddl-auto=update / gym_db.sql),
 *     chưa có bảng flyway_schema_history
 *                             -> chạy beforeBaseline.sql, rồi đánh dấu DB ở version 2
 *                                (bỏ qua V1, V2 => KHÔNG ghi đè dữ liệu đang có).
 *   - DB đã dùng Flyway       -> chỉ chạy các file V3, V4... mới.
 *
 * Cấu hình đặt ở đây (thay vì application.properties) để các máy đang tự sửa
 * application.properties (mật khẩu DB...) vẫn git pull bình thường, không bị xung đột.
 *
 * Quy tắc: file V* đã push thì KHÔNG sửa; muốn đổi schema => tạo V<n+1>__mo_ta.sql mới.
 */
@Configuration
public class FlywayConfig {

    @Bean
    public FlywayConfigurationCustomizer flywayBaselineCustomizer() {
        return configuration -> configuration
                .baselineOnMigrate(true)
                .baselineVersion("2");
    }
}
