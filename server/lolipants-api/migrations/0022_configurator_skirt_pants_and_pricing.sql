-- Skirt & pants configurator templates + tailor pricing backfill for skirt, pants, dress.

INSERT OR IGNORE INTO configurator_templates (
  id, name_en, name_ar, garment_type, region_tag, sort_order, is_active, required_slot_keys
) VALUES
  (
    'womens_skirt_v1',
    'Women''s skirt',
    'تنورة نسائية',
    'skirt',
    'women',
    2,
    1,
    '["silhouette","waistband","hem_length"]'
  ),
  (
    'womens_pants_v1',
    'Women''s pants',
    'بنطال نسائي',
    'pants',
    'women',
    3,
    1,
    '["leg_cut","waist_rise","hem_cuff"]'
  ),
  (
    'mens_pants_v1',
    'Men''s pants',
    'بنطال رجالي',
    'pants',
    'men',
    4,
    1,
    '["leg_cut","waist_rise","hem_cuff"]'
  );

INSERT OR IGNORE INTO configurator_slots (
  id, template_id, slot_key, title_en, title_ar, sort_order, is_active
) VALUES
  ('slot_skirt_silhouette', 'womens_skirt_v1', 'silhouette', 'Silhouette', 'القصة', 0, 1),
  ('slot_skirt_waistband', 'womens_skirt_v1', 'waistband', 'Waistband', 'الخصر', 1, 1),
  ('slot_skirt_hem', 'womens_skirt_v1', 'hem_length', 'Length', 'الطول', 2, 1),
  ('slot_skirt_detail', 'womens_skirt_v1', 'detail', 'Detail', 'التفاصيل', 3, 1),

  ('slot_wpants_leg', 'womens_pants_v1', 'leg_cut', 'Leg cut', 'قصة الأرجل', 0, 1),
  ('slot_wpants_waist', 'womens_pants_v1', 'waist_rise', 'Waistband', 'الخصر', 1, 1),
  ('slot_wpants_hem', 'womens_pants_v1', 'hem_cuff', 'Hem', 'الحافة', 2, 1),

  ('slot_mpants_leg', 'mens_pants_v1', 'leg_cut', 'Leg cut', 'قصة الأرجل', 0, 1),
  ('slot_mpants_waist', 'mens_pants_v1', 'waist_rise', 'Waistband', 'الخصر', 1, 1),
  ('slot_mpants_hem', 'mens_pants_v1', 'hem_cuff', 'Hem', 'الحافة', 2, 1);

INSERT OR IGNORE INTO configurator_options (
  id, slot_id, option_key, label_en, label_ar, asset_url, metadata_json, sort_order, is_active
) VALUES
  -- Women's skirt options
  ('opt_skirt_sil_aline', 'slot_skirt_silhouette', 'aline', 'A-line', 'قصة A-line', NULL, '{"layerZ":1,"tintRole":"primary"}', 0, 1),
  ('opt_skirt_sil_pleated', 'slot_skirt_silhouette', 'pleated', 'Pleated', 'بكسرات', NULL, '{"layerZ":1,"tintRole":"primary"}', 1, 1),
  ('opt_skirt_sil_pencil', 'slot_skirt_silhouette', 'pencil', 'Pencil', 'قلم ضيق', NULL, '{"layerZ":1,"tintRole":"primary"}', 2, 1),
  ('opt_skirt_sil_circle', 'slot_skirt_silhouette', 'circle', 'Full circle', 'دائري واسع', NULL, '{"layerZ":1,"tintRole":"primary"}', 3, 1),
  ('opt_skirt_sil_tiered', 'slot_skirt_silhouette', 'tiered', 'Tiered', 'طبقات', NULL, '{"layerZ":1,"tintRole":"primary"}', 4, 1),

  ('opt_skirt_waist_tailored', 'slot_skirt_waistband', 'tailored_high', 'High tailored', 'خصر عالٍ مفصّل', NULL, '{"layerZ":2,"tintRole":"primary"}', 0, 1),
  ('opt_skirt_waist_elastic', 'slot_skirt_waistband', 'elastic_gathered', 'Elasticated', 'خصر مطاطي', NULL, '{"layerZ":2,"tintRole":"primary"}', 1, 1),
  ('opt_skirt_waist_tie', 'slot_skirt_waistband', 'tie_belt', 'Tie belt', 'حزام رباط', NULL, '{"layerZ":2,"tintRole":"accent"}', 2, 1),

  ('opt_skirt_hem_midi', 'slot_skirt_hem', 'midi', 'Midi length', 'طول متوسط', NULL, '{"layerZ":0,"tintRole":"primary","skipLayerRender":true}', 0, 1),
  ('opt_skirt_hem_maxi', 'slot_skirt_hem', 'maxi', 'Ankle / Maxi', 'طويل ماكسي', NULL, '{"layerZ":0,"tintRole":"primary","skipLayerRender":true}', 1, 1),

  ('opt_skirt_det_none', 'slot_skirt_detail', 'clean', 'Clean finish', 'بدون إضافات', NULL, '{"layerZ":3,"tintRole":"none","skipLayerRender":true}', 0, 1),
  ('opt_skirt_det_slit', 'slot_skirt_detail', 'side_slit', 'Side slit', 'فتحة جانبية', NULL, '{"layerZ":3,"tintRole":"primary"}', 1, 1),
  ('opt_skirt_det_buttons', 'slot_skirt_detail', 'front_buttons', 'Button placket', 'أزرار أمامية', NULL, '{"layerZ":3,"tintRole":"accent"}', 2, 1),

  -- Women's pants options
  ('opt_wpants_leg_wide', 'slot_wpants_leg', 'wide_pleat', 'Wide-leg pleated', 'أرجل واسعة بكسرات', NULL, '{"layerZ":1,"tintRole":"primary"}', 0, 1),
  ('opt_wpants_leg_straight', 'slot_wpants_leg', 'straight', 'Straight tailored', 'مستقيم مفصّل', NULL, '{"layerZ":1,"tintRole":"primary"}', 1, 1),
  ('opt_wpants_leg_tapered', 'slot_wpants_leg', 'tapered', 'Tapered slim', 'ضيق متدرج', NULL, '{"layerZ":1,"tintRole":"primary"}', 2, 1),
  ('opt_wpants_leg_palazzo', 'slot_wpants_leg', 'palazzo', 'Palazzo flare', 'بالازو واسع', NULL, '{"layerZ":1,"tintRole":"primary"}', 3, 1),

  ('opt_wpants_waist_high', 'slot_wpants_waist', 'high_tailored', 'High waist', 'خصر عالٍ', NULL, '{"layerZ":2,"tintRole":"primary"}', 0, 1),
  ('opt_wpants_waist_tie', 'slot_wpants_waist', 'belted', 'Belted waist', 'خصر بحزام', NULL, '{"layerZ":2,"tintRole":"accent"}', 1, 1),
  ('opt_wpants_waist_elastic', 'slot_wpants_waist', 'drawstring', 'Elastic drawstring', 'خصر مطاطي برباط', NULL, '{"layerZ":2,"tintRole":"accent"}', 2, 1),

  ('opt_wpants_hem_full', 'slot_wpants_hem', 'full_clean', 'Full length', 'طول كامل', NULL, '{"layerZ":3,"tintRole":"primary","skipLayerRender":true}', 0, 1),
  ('opt_wpants_hem_cuffed', 'slot_wpants_hem', 'cuffed', 'Turn-up cuff', 'حافة مطوية', NULL, '{"layerZ":3,"tintRole":"primary"}', 1, 1),
  ('opt_wpants_hem_cropped', 'slot_wpants_hem', 'cropped', 'Cropped ankle', 'قصير للكاحل', NULL, '{"layerZ":3,"tintRole":"primary","skipLayerRender":true}', 2, 1),

  -- Men's pants options
  ('opt_mpants_leg_straight', 'slot_mpants_leg', 'straight', 'Straight tailored', 'مستقيم مفصّل', NULL, '{"layerZ":1,"tintRole":"primary"}', 0, 1),
  ('opt_mpants_leg_wide', 'slot_mpants_leg', 'wide_pleat', 'Wide-leg pleated', 'واسع بكسرات', NULL, '{"layerZ":1,"tintRole":"primary"}', 1, 1),
  ('opt_mpants_leg_tapered', 'slot_mpants_leg', 'tapered_chino', 'Tapered chino', 'شينو ضيق', NULL, '{"layerZ":1,"tintRole":"primary"}', 2, 1),
  ('opt_mpants_leg_jogger', 'slot_mpants_leg', 'jogger', 'Relaxed jogger', 'جوغر مريح', NULL, '{"layerZ":1,"tintRole":"primary"}', 3, 1),

  ('opt_mpants_waist_belt', 'slot_mpants_waist', 'belt_loops', 'Tailored belt-loop', 'حلقات حزام', NULL, '{"layerZ":2,"tintRole":"primary"}', 0, 1),
  ('opt_mpants_waist_drawstring', 'slot_mpants_waist', 'drawstring', 'Drawstring waist', 'رباط خصر', NULL, '{"layerZ":2,"tintRole":"accent"}', 1, 1),

  ('opt_mpants_hem_full', 'slot_mpants_hem', 'full_clean', 'Clean hem', 'حافة مستقيمة', NULL, '{"layerZ":3,"tintRole":"primary","skipLayerRender":true}', 0, 1),
  ('opt_mpants_hem_cuffed', 'slot_mpants_hem', 'cuffed', 'Turn-up cuff', 'حافة مطوية', NULL, '{"layerZ":3,"tintRole":"primary"}', 1, 1),
  ('opt_mpants_hem_cropped', 'slot_mpants_hem', 'cropped', 'Ankle cropped', 'قصير للكاحل', NULL, '{"layerZ":3,"tintRole":"primary","skipLayerRender":true}', 2, 1);

-- Backfill dress, skirt, and pants rows for existing active tailor price plans
INSERT OR IGNORE INTO tailor_garment_prices (
  id, plan_id, garment_type, fabric_quality, base_price, fabric_fee
)
SELECT
  lower(hex(randomblob(16))),
  p.id,
  g.garment_type,
  f.fabric_quality,
  350,
  f.fabric_fee
FROM tailor_price_plans p
CROSS JOIN (
  SELECT 'dress' AS garment_type
  UNION ALL SELECT 'skirt'
  UNION ALL SELECT 'pants'
) g
CROSS JOIN (
  SELECT 'standard' AS fabric_quality, 60 AS fabric_fee
  UNION ALL SELECT 'premium', 120
  UNION ALL SELECT 'suit_grade', 180
) f
WHERE p.is_active = 1;
