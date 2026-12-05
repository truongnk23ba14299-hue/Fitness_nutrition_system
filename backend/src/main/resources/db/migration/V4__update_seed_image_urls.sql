-- ====================================================================
-- V4: Cập nhật URL ảnh trong dữ liệu mẫu (HLV, sản phẩm, thiết bị)
-- --------------------------------------------------------------------
-- Đồng bộ các thay đổi ảnh đã sửa trong database/gym_db.sql (commit
-- 27823a1, 2cd8701, fd8e00e) vào Flyway để mọi DB đều nhận được.
-- Điều kiện "AND <cột> = <URL cũ của V2>": chỉ thay ảnh còn là ảnh mẫu,
-- KHÔNG ghi đè ảnh mà admin đã tự đổi qua giao diện.
-- Lưu ý: KHÔNG sửa V1/V2/V3 (Flyway sẽ báo checksum mismatch).
-- ====================================================================

-- 4 ảnh đại diện HLV
UPDATE trainers SET avatar_url = 'https://htmediagroup.vn/wp-content/uploads/2022/11/Anh-Gymer-1-min-585x877.jpg'
    WHERE id = 1 AND avatar_url = 'https://images.unsplash.com/photo-1567013127542-490d757e51fc';
UPDATE trainers SET avatar_url = 'https://tse2.mm.bing.net/th/id/OIP.WjvriQbHLgX5zgDn9bC2ygHaLH?r=0&rs=1&pid=ImgDetMain&o=7&rm=3'
    WHERE id = 2 AND avatar_url = 'https://images.unsplash.com/photo-1518611012118-696072aa579a';
UPDATE trainers SET avatar_url = 'https://htmediagroup.vn/wp-content/uploads/2022/11/Anh-Gymer-8-min-585x878.jpg'
    WHERE id = 3 AND avatar_url = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb';
UPDATE trainers SET avatar_url = 'https://th.bing.com/th/id/OIP.r5ZJSOQVFJS91oUInRzkfwHaLH?w=135&h=187&c=7&r=0&o=7&dpr=3&pid=1.7&rm=3'
    WHERE id = 4 AND avatar_url = 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d';

-- 7 ảnh sản phẩm
UPDATE products SET image_url = 'https://down-my.img.susercontent.com/file/my-11134207-820ld-midsh20m9kw4e8'
    WHERE id = 2 AND image_url = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c';
UPDATE products SET image_url = 'https://down-vn.img.susercontent.com/file/vn-11134207-7ras8-m1e5bx2s38t40d'
    WHERE id = 3 AND image_url = 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd';
UPDATE products SET image_url = 'https://tse2.mm.bing.net/th/id/OIP.y5IjkecyiGUNlLukNTjZNAHaHa?r=0&rs=1&pid=ImgDetMain&o=7&rm=3'
    WHERE id = 5 AND image_url = 'https://images.unsplash.com/photo-1544816155-12df9643f363';
UPDATE products SET image_url = 'https://th.bing.com/th?id=OIF.%2frvnL9IX2uV2PPAhmFwAqw&w=189&h=189&c=7&r=0&o=7&dpr=3&pid=1.7&rm=3'
    WHERE id = 6 AND image_url = 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2';
UPDATE products SET image_url = 'https://th.bing.com/th/id/OIP.WK0_JgLu-naV5AEhR09bJQHaHa?w=219&h=219&c=7&r=0&o=7&dpr=3&pid=1.7&rm=3'
    WHERE id = 7 AND image_url = 'https://images.unsplash.com/photo-1598289431512-b97b0917affc';
UPDATE products SET image_url = 'https://tse3.mm.bing.net/th/id/OIP.3-Q0lFe91wzIezuuvoPEhQHaHa?r=0&rs=1&pid=ImgDetMain&o=7&rm=3'
    WHERE id = 8 AND image_url = 'https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f';
UPDATE products SET image_url = 'https://th.bing.com/th/id/OIP.WfSmH5Laf8Dpm0VStyPxBQHaHa?w=192&h=192&c=7&r=0&o=7&dpr=3&pid=1.7&rm=3'
    WHERE id = 9 AND image_url = 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd';

-- 8 ảnh thiết bị
UPDATE equipments SET image_url = 'https://images.unsplash.com/photo-1578874691223-64558a3ca096?w=1200&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D'
    WHERE id = 1 AND image_url = 'https://images.unsplash.com/photo-1576678927484-cc907957088c';
UPDATE equipments SET image_url = 'https://images.unsplash.com/photo-1434682772747-f16d3ea162c3?w=1200&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D'
    WHERE id = 2 AND image_url = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48';
UPDATE equipments SET image_url = 'https://images.unsplash.com/photo-1646072508097-0c8b3cbe44bc?w=1200&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D'
    WHERE id = 3 AND image_url = 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e';
UPDATE equipments SET image_url = 'https://plus.unsplash.com/premium_photo-1789228046440-e6b08e2039d7?w=1200&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D'
    WHERE id = 4 AND image_url = 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2';
UPDATE equipments SET image_url = 'https://plus.unsplash.com/premium_photo-1661596481527-83400e477159?w=1200&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D'
    WHERE id = 5 AND image_url = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48';
UPDATE equipments SET image_url = 'https://images.unsplash.com/photo-1598575435251-574ba3ba7ad3?w=1200&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D'
    WHERE id = 6 AND image_url = 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e';
UPDATE equipments SET image_url = 'https://images.unsplash.com/photo-1738524107966-23c49aa65ba3?w=1200&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D'
    WHERE id = 7 AND image_url = 'https://images.unsplash.com/photo-1576678927484-cc907957088c';
UPDATE equipments SET image_url = 'https://images.unsplash.com/photo-1546483875-ad9014c88eba?w=1200&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D'
    WHERE id = 8 AND image_url = 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd';
