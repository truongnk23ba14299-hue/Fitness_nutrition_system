UPDATE meal_library
SET image_url = 'https://images.unsplash.com/photo-1654923064926-be7e64267a31'
WHERE id = 3 AND (image_url IS NULL OR image_url = 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae');

UPDATE meal_library SET image_url = 'https://images.unsplash.com/photo-1497581175344-8a5f1a0142a5' WHERE id = 5 AND image_url IS NULL;
UPDATE meal_library SET image_url = 'https://images.unsplash.com/photo-1775889184873-9d74b093e791' WHERE id = 6 AND image_url IS NULL;
UPDATE meal_library SET image_url = 'https://images.unsplash.com/photo-1651330395670-1680a92028bc' WHERE id = 7 AND image_url IS NULL;
UPDATE meal_library SET image_url = 'https://images.unsplash.com/photo-1764674963000-0d113663bc0d' WHERE id = 8 AND image_url IS NULL;
UPDATE meal_library SET image_url = 'https://images.unsplash.com/photo-1563372522-8e97eac82f62' WHERE id = 9 AND image_url IS NULL;
UPDATE meal_library SET image_url = 'https://images.unsplash.com/photo-1501959915551-4e8d30928317' WHERE id = 10 AND image_url IS NULL;
UPDATE meal_library SET image_url = 'https://images.unsplash.com/photo-1622818426197-d54f85b88690' WHERE id = 11 AND image_url IS NULL;
UPDATE meal_library SET image_url = 'https://images.unsplash.com/photo-1612347104559-9720d69b876a' WHERE id = 12 AND image_url IS NULL;