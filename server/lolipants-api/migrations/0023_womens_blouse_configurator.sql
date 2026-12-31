-- Add a women's blouse template and its first slot to the configurator.
INSERT OR IGNORE INTO configurator_templates (
  id, name_en, name_ar, garment_type, region_tag, sort_order, is_active
) VALUES (
  'womens_blouse_v1', 'Women''s blouse', 'بلوزة نسائية', 'blouse', 'women', 2, 1
);

INSERT OR IGNORE INTO configurator_slots (
  id, template_id, slot_key, title_en, title_ar, sort_order, is_active
) VALUES (
  'slot_womens_blouse', 'womens_blouse_v1', 'blouse', 'Blouse', 'بلوزة', 0, 1
);
