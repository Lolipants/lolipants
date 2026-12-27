-- Add Skirt, Long sleeve, Short sleeve, and Pants to configurator_slots dropdown.
INSERT OR IGNORE INTO configurator_slots (
  id, template_id, slot_key, title_en, title_ar, sort_order, is_active
) VALUES
  ('slot_west_skirt', 'western_dress_v1', 'skirt', 'Skirt', 'تنورة', 2, 1),
  ('slot_west_long_sleeve', 'western_dress_v1', 'long_sleeve', 'Long sleeve', 'كم طويل', 3, 1),
  ('slot_west_short_sleeve', 'western_dress_v1', 'short_sleeve', 'Short sleeve', 'كم قصير', 4, 1),
  ('slot_west_pants', 'western_dress_v1', 'pants', 'Pants', 'بنطال', 5, 1);
