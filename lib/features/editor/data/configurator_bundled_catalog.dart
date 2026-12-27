import 'package:lolipants/features/editor/models/configurator_catalog.dart';
import 'package:lolipants/features/editor/utils/layer_tint.dart';

/// Offline fallback when `GET /configurator/templates` is unavailable or MVP-sized.
ConfiguratorCatalog bundledConfiguratorCatalog() {
  return ConfiguratorCatalog.fromApi(_bundledJson);
}

/// Merges API catalogue with bundled templates by template id.
///
/// Preserves bundled fallback slots/options for templates that only have the
/// minimal MVP DB seed while keeping all CMS edits and newly added templates
/// (such as skirt or pants) regardless of total option count.
ConfiguratorCatalog mergeConfiguratorCatalog(ConfiguratorCatalog api) {
  final bundled = bundledConfiguratorCatalog();
  if (api.templates.isEmpty) return bundled;

  final bundledById = {
    for (final t in bundled.templates) t.id: t,
  };
  final merged = <ConfiguratorTemplate>[];
  final seenIds = <String>{};

  for (final apiTpl in api.templates) {
    seenIds.add(apiTpl.id);
    final bundledTpl = bundledById[apiTpl.id];
    merged.add(
      bundledTpl == null
          ? apiTpl
          : _mergeTemplate(bundled: bundledTpl, api: apiTpl),
    );
  }

  for (final bundledTpl in bundled.templates) {
    if (!seenIds.contains(bundledTpl.id)) {
      merged.add(bundledTpl);
    }
  }

  merged.sort((a, b) {
    final bySort = a.sortOrder.compareTo(b.sortOrder);
    return bySort != 0 ? bySort : a.nameEn.compareTo(b.nameEn);
  });
  return ConfiguratorCatalog(templates: merged);
}

ConfiguratorTemplate _mergeTemplate({
  required ConfiguratorTemplate bundled,
  required ConfiguratorTemplate api,
}) {
  final apiSlotsByKey = {
    for (final s in api.slots) s.slotKey: s,
  };
  final seenSlotKeys = <String>{};
  final mergedSlots = <ConfiguratorSlot>[];

  for (final bSlot in bundled.slots) {
    seenSlotKeys.add(bSlot.slotKey);
    final aSlot = apiSlotsByKey[bSlot.slotKey];
    mergedSlots.add(
      aSlot == null ? bSlot : _mergeSlot(bundled: bSlot, api: aSlot),
    );
  }

  for (final aSlot in api.slots) {
    if (!seenSlotKeys.contains(aSlot.slotKey)) {
      mergedSlots.add(aSlot);
    }
  }

  mergedSlots.sort((a, b) => a.sortOrder.compareTo(b.sortOrder));

  final requiredKeys = <String>[
    ...(api.requiredSlotKeys.length >= bundled.requiredSlotKeys.length
        ? api.requiredSlotKeys
        : bundled.requiredSlotKeys),
  ];
  for (final key in api.requiredSlotKeys) {
    if (!requiredKeys.contains(key)) requiredKeys.add(key);
  }

  return ConfiguratorTemplate(
    id: api.id,
    nameEn: api.nameEn.isNotEmpty ? api.nameEn : bundled.nameEn,
    nameAr: api.nameAr.isNotEmpty ? api.nameAr : bundled.nameAr,
    garmentType:
        api.garmentType.isNotEmpty ? api.garmentType : bundled.garmentType,
    regionTag: api.regionTag.isNotEmpty ? api.regionTag : bundled.regionTag,
    sortOrder: api.sortOrder,
    requiredSlotKeys: requiredKeys,
    slots: mergedSlots,
    layerTintEnabled: api.layerTintEnabled,
  );
}

ConfiguratorSlot _mergeSlot({
  required ConfiguratorSlot bundled,
  required ConfiguratorSlot api,
}) {
  final apiOptionsByKey = {
    for (final o in api.options) o.optionKey: o,
  };
  final seenOptionKeys = <String>{};
  final mergedOptions = <ConfiguratorOption>[];

  for (final bOpt in bundled.options) {
    seenOptionKeys.add(bOpt.optionKey);
    final aOpt = apiOptionsByKey[bOpt.optionKey];
    if (aOpt == null) {
      mergedOptions.add(bOpt);
    } else {
      final mergedMeta = Map<String, dynamic>.from(bOpt.metadata)
        ..addAll(aOpt.metadata);
      final apiUrl = aOpt.assetUrl?.trim();
      mergedOptions.add(
        ConfiguratorOption(
          id: aOpt.id,
          optionKey: aOpt.optionKey,
          labelEn: aOpt.labelEn.isNotEmpty ? aOpt.labelEn : bOpt.labelEn,
          labelAr: aOpt.labelAr.isNotEmpty ? aOpt.labelAr : bOpt.labelAr,
          assetUrl: (apiUrl != null && apiUrl.isNotEmpty) ? apiUrl : bOpt.assetUrl,
          metadata: mergedMeta,
          sortOrder: aOpt.sortOrder,
        ),
      );
    }
  }

  for (final aOpt in api.options) {
    if (!seenOptionKeys.contains(aOpt.optionKey)) {
      mergedOptions.add(aOpt);
    }
  }

  mergedOptions.sort((a, b) => a.sortOrder.compareTo(b.sortOrder));

  return ConfiguratorSlot(
    id: api.id.isNotEmpty ? api.id : bundled.id,
    slotKey: api.slotKey,
    titleEn: api.titleEn.isNotEmpty ? api.titleEn : bundled.titleEn,
    titleAr: api.titleAr.isNotEmpty ? api.titleAr : bundled.titleAr,
    sortOrder: api.sortOrder,
    options: mergedOptions,
  );
}

const _cfgBase = 'assets/images/configurator';

Map<String, dynamic> _cfgOption({
  required String id,
  required String optionKey,
  required String labelEn,
  required String labelAr,
  String? stem,
  required int layerZ,
  required int sortOrder,
  Map<String, String>? visibleWhen,
  List<String>? excludesOptionKeys,
  List<String>? suppressesSlotKeys,
  bool requiresSleeveless = false,
  bool skipLayerRender = false,
  ConfiguratorTintRole tintRole = ConfiguratorTintRole.primary,
}) {
  final metadata = <String, dynamic>{
    if (stem != null && stem.isNotEmpty) 'assetPath': '$_cfgBase/$stem.png',
    'layerZ': layerZ,
    'tintRole': switch (tintRole) {
      ConfiguratorTintRole.accent => 'accent',
      ConfiguratorTintRole.none => 'none',
      ConfiguratorTintRole.primary => 'primary',
    },
  };
  if (visibleWhen != null) metadata['visibleWhen'] = visibleWhen;
  if (excludesOptionKeys != null && excludesOptionKeys.isNotEmpty) {
    metadata['excludesOptionKeys'] = excludesOptionKeys;
  }
  if (suppressesSlotKeys != null && suppressesSlotKeys.isNotEmpty) {
    metadata['suppressesSlotKeys'] = suppressesSlotKeys;
  }
  if (requiresSleeveless) metadata['requiresSleeveless'] = true;
  if (skipLayerRender) metadata['skipLayerRender'] = true;
  return {
    'id': id,
    'optionKey': optionKey,
    'labelEn': labelEn,
    'labelAr': labelAr,
    'metadata': metadata,
    'sortOrder': sortOrder,
  };
}

Map<String, dynamic> _slot({
  required String id,
  required String slotKey,
  required String titleEn,
  required String titleAr,
  required int sortOrder,
  required List<Map<String, dynamic>> options,
}) {
  return {
    'id': id,
    'slotKey': slotKey,
    'titleEn': titleEn,
    'titleAr': titleAr,
    'sortOrder': sortOrder,
    'options': options,
  };
}

final List<Map<String, dynamic>> _bundledJson = [
  {
    'id': 'modest_abaya_v1',
    'nameEn': 'Modest abaya',
    'nameAr': 'عباءة محتشمة',
    'garmentType': 'abaya',
    'regionTag': 'modest',
    'sortOrder': 0,
    'layerTintEnabled': true,
    'requiredSlotKeys': [
      'sleeve_length',
      'collar_style',
      'hem_length',
      'closure',
      'overlay_panel',
    ],
    'slots': [
      _slot(
        id: 'slot_modest_sleeve',
        slotKey: 'sleeve_length',
        titleEn: 'Sleeves',
        titleAr: 'الأكمام',
        sortOrder: 0,
        options: [
          _cfgOption(
            id: 'opt_mod_sleeve_bell',
            optionKey: 'wide_bell',
            labelEn: 'Wide bell',
            labelAr: 'جرس واسع',
            stem: 'cfg_mod_sleeve_bell_NEUTRAL',
            layerZ: 2,
            sortOrder: 0,
          ),
          _cfgOption(
            id: 'opt_mod_sleeve_fitted',
            optionKey: 'fitted',
            labelEn: 'Fitted',
            labelAr: 'ضيق',
            stem: 'cfg_mod_sleeve_fitted_NEUTRAL',
            layerZ: 2,
            sortOrder: 1,
          ),
          _cfgOption(
            id: 'opt_mod_sleeve_kimono',
            optionKey: 'kimono',
            labelEn: 'Kimono',
            labelAr: 'كيمونو',
            stem: 'cfg_mod_sleeve_kimono_NEUTRAL',
            layerZ: 2,
            sortOrder: 2,
          ),
          _cfgOption(
            id: 'opt_mod_sleeve_batwing',
            optionKey: 'batwing',
            labelEn: 'Batwing',
            labelAr: 'خفاشي',
            stem: 'cfg_mod_sleeve_batwing_NEUTRAL',
            layerZ: 2,
            sortOrder: 3,
          ),
          _cfgOption(
            id: 'opt_mod_sleeve_pleated',
            optionKey: 'pleated',
            labelEn: 'Pleated volume',
            labelAr: 'كسرات',
            stem: 'cfg_mod_sleeve_pleated_NEUTRAL',
            layerZ: 2,
            sortOrder: 4,
          ),
          _cfgOption(
            id: 'opt_mod_sleeve_cuffed',
            optionKey: 'cuffed',
            labelEn: 'Cuffed tailored',
            labelAr: 'مكبّل',
            stem: 'cfg_mod_sleeve_cuffed_NEUTRAL',
            layerZ: 2,
            sortOrder: 5,
          ),
          _cfgOption(
            id: 'opt_mod_sleeve_cape',
            optionKey: 'cape',
            labelEn: 'Cape overlay',
            labelAr: 'كيب',
            stem: 'cfg_mod_sleeve_cape_NEUTRAL',
            layerZ: 2,
            sortOrder: 6,
          ),
          _cfgOption(
            id: 'opt_mod_sleeve_3q',
            optionKey: 'three_quarter',
            labelEn: 'Three-quarter',
            labelAr: 'ثلاثة أرباع',
            stem: 'cfg_mod_sleeve_3q_NEUTRAL',
            layerZ: 2,
            sortOrder: 7,
          ),
        ],
      ),
      _slot(
        id: 'slot_modest_collar',
        slotKey: 'collar_style',
        titleEn: 'Collar',
        titleAr: 'الياقة',
        sortOrder: 1,
        options: [
          _cfgOption(
            id: 'opt_mod_collar_high',
            optionKey: 'high_neck',
            labelEn: 'High neck band',
            labelAr: 'ياقة عالية',
            stem: 'cfg_mod_collar_high_NEUTRAL',
            layerZ: 3,
            sortOrder: 0,
          ),
          _cfgOption(
            id: 'opt_mod_collar_open',
            optionKey: 'open_front',
            labelEn: 'Open cardigan',
            labelAr: 'أمام مفتوح',
            stem: 'cfg_mod_collar_open_NEUTRAL',
            layerZ: 3,
            sortOrder: 1,
          ),
          _cfgOption(
            id: 'opt_mod_collar_mandarin',
            optionKey: 'mandarin',
            labelEn: 'Mandarin band',
            labelAr: 'ماندرين',
            stem: 'cfg_mod_collar_mandarin_NEUTRAL',
            layerZ: 3,
            sortOrder: 2,
          ),
          _cfgOption(
            id: 'opt_mod_collar_shawl',
            optionKey: 'shawl',
            labelEn: 'Shawl wrap',
            labelAr: 'شال',
            stem: 'cfg_mod_collar_shawl_NEUTRAL',
            layerZ: 3,
            sortOrder: 3,
          ),
          _cfgOption(
            id: 'opt_mod_collar_placket',
            optionKey: 'placket',
            labelEn: 'Button placket',
            labelAr: 'سحّاب',
            stem: 'cfg_mod_collar_placket_NEUTRAL',
            layerZ: 3,
            sortOrder: 4,
          ),
          _cfgOption(
            id: 'opt_mod_collar_inner',
            optionKey: 'inner_contrast',
            labelEn: 'Contrast inner',
            labelAr: 'داخلية متباينة',
            stem: 'cfg_mod_collar_inner_NEUTRAL',
            layerZ: 3,
            sortOrder: 5,
          ),
          _cfgOption(
            id: 'opt_mod_collar_square',
            optionKey: 'square_navy',
            labelEn: 'Square neck',
            labelAr: 'ياقة مربعة',
            stem: 'cfg_mod_collar_square_NEUTRAL',
            layerZ: 3,
            sortOrder: 6,
          ),
          _cfgOption(
            id: 'opt_mod_collar_gold',
            optionKey: 'gold_trim',
            labelEn: 'Gold trim',
            labelAr: 'حافة ذهبية',
            stem: 'cfg_mod_collar_gold_black',
            layerZ: 3,
            sortOrder: 7,
            tintRole: ConfiguratorTintRole.none,
          ),
        ],
      ),
      _slot(
        id: 'slot_modest_hem',
        slotKey: 'hem_length',
        titleEn: 'Hem',
        titleAr: 'الطول',
        sortOrder: 2,
        options: [
          _cfgOption(
            id: 'opt_mod_hem_floor',
            optionKey: 'floor',
            labelEn: 'Floor length',
            labelAr: 'طول أرضي',
            stem: 'cfg_mod_hem_floor_NEUTRAL',
            layerZ: 1,
            sortOrder: 0,
          ),
          _cfgOption(
            id: 'opt_mod_hem_ankle',
            optionKey: 'ankle',
            labelEn: 'Ankle length',
            labelAr: 'طول كاحل',
            stem: 'cfg_mod_hem_ankle_NEUTRAL',
            layerZ: 1,
            sortOrder: 1,
          ),
          _cfgOption(
            id: 'opt_mod_hem_slit',
            optionKey: 'slit_guard',
            labelEn: 'Slit guard',
            labelAr: 'فتحة جانبية',
            stem: 'cfg_mod_hem_slit_panel_NEUTRAL',
            layerZ: 1,
            sortOrder: 2,
          ),
        ],
      ),
      _slot(
        id: 'slot_modest_closure',
        slotKey: 'closure',
        titleEn: 'Closure',
        titleAr: 'الإغلاق',
        sortOrder: 3,
        options: [
          _cfgOption(
            id: 'opt_mod_closure_snap',
            optionKey: 'snap',
            labelEn: 'Snap strip',
            labelAr: 'أزرار كبس',
            stem: 'cfg_mod_closure_snap_NEUTRAL',
            layerZ: 4,
            sortOrder: 0,
            tintRole: ConfiguratorTintRole.accent,
          ),
          _cfgOption(
            id: 'opt_mod_waist_tie',
            optionKey: 'tie_belt',
            labelEn: 'Tie belt',
            labelAr: 'حزام رباط',
            stem: 'cfg_mod_waist_tie_NEUTRAL',
            layerZ: 4,
            sortOrder: 1,
            tintRole: ConfiguratorTintRole.accent,
          ),
        ],
      ),
      _slot(
        id: 'slot_modest_overlay',
        slotKey: 'overlay_panel',
        titleEn: 'Overlay',
        titleAr: 'طبقة صدر',
        sortOrder: 4,
        options: [
          _cfgOption(
            id: 'opt_mod_overlay_chest',
            optionKey: 'chest_maroon',
            labelEn: 'Chest panel',
            labelAr: 'لوحة صدر',
            stem: 'cfg_mod_overlay_chest_NEUTRAL',
            layerZ: 0,
            sortOrder: 0,
          ),
        ],
      ),
    ],
  },
  {
    'id': 'western_dress_v1',
    'nameEn': 'Western dress',
    'nameAr': 'فستان غربي',
    'garmentType': 'dress',
    'regionTag': 'western',
    'sortOrder': 1,
    'layerTintEnabled': true,
    'requiredSlotKeys': ['bodice', 'sleeve', 'skirt', 'waistline'],
    'slots': [
      _slot(
        id: 'slot_west_bodice',
        slotKey: 'bodice',
        titleEn: 'Bodice',
        titleAr: 'الصدر',
        sortOrder: 0,
        options: [
          _cfgOption(
            id: 'opt_west_bodice_tiffany',
            optionKey: 'classic_tiffany',
            labelEn: 'Classic Tiffany',
            labelAr: 'تيفاني كلاسيك',
            stem: 'cfg_west_bodice_tiffany_NEUTRAL',
            layerZ: 1,
            sortOrder: 0,
          ),
          _cfgOption(
            id: 'opt_west_bodice_sweetheart',
            optionKey: 'sweetheart',
            labelEn: 'Sweetheart',
            labelAr: 'ياقة قلب',
            stem: 'cfg_west_bodice_sweetheart_NEUTRAL',
            layerZ: 1,
            sortOrder: 1,
          ),
          _cfgOption(
            id: 'opt_west_bodice_square',
            optionKey: 'square',
            labelEn: 'Square neck',
            labelAr: 'ياقة مربعة',
            stem: 'cfg_west_bodice_square_NEUTRAL',
            layerZ: 1,
            sortOrder: 2,
          ),
          _cfgOption(
            id: 'opt_west_bodice_halter',
            optionKey: 'halter',
            labelEn: 'Halter',
            labelAr: 'هالتر',
            stem: 'cfg_west_bodice_halter_NEUTRAL',
            layerZ: 1,
            sortOrder: 3,
            requiresSleeveless: true,
          ),
          _cfgOption(
            id: 'opt_west_bodice_corset',
            optionKey: 'corset',
            labelEn: 'Corset seamed',
            labelAr: 'كورسيه',
            stem: 'cfg_west_bodice_corset_NEUTRAL',
            layerZ: 1,
            sortOrder: 4,
          ),
          _cfgOption(
            id: 'opt_west_bodice_surplice',
            optionKey: 'surplice',
            labelEn: 'Surplice wrap',
            labelAr: 'متداخل',
            stem: 'cfg_west_bodice_surplice_NEUTRAL',
            layerZ: 1,
            sortOrder: 5,
          ),
          _cfgOption(
            id: 'opt_west_bodice_bardot',
            optionKey: 'bardot',
            labelEn: 'Off-shoulder',
            labelAr: 'كاشف الكتف',
            stem: 'cfg_west_bodice_bardot_NEUTRAL',
            layerZ: 1,
            sortOrder: 6,
            requiresSleeveless: true,
          ),
          _cfgOption(
            id: 'opt_west_bodice_plunge',
            optionKey: 'plunge_panel',
            labelEn: 'Plunge panel',
            labelAr: 'لوحة عميقة',
            stem: 'cfg_west_bodice_plunge_panel_NEUTRAL',
            layerZ: 1,
            sortOrder: 7,
          ),
        ],
      ),
      _slot(
        id: 'slot_west_sleeve',
        slotKey: 'sleeve',
        titleEn: 'Sleeve',
        titleAr: 'الكم',
        sortOrder: 1,
        options: [
          _cfgOption(
            id: 'opt_west_sleeve_none',
            optionKey: 'sleeveless',
            labelEn: 'No sleeves',
            labelAr: 'بدون أكمام',
            stem: 'cfg_west_sleeve_none_NEUTRAL',
            layerZ: 2,
            sortOrder: 0,
            skipLayerRender: true,
          ),
          _cfgOption(
            id: 'opt_west_sleeve_cap',
            optionKey: 'cap',
            labelEn: 'Cap sleeve',
            labelAr: 'كم قصير',
            stem: 'cfg_west_sleeve_cap_NEUTRAL',
            layerZ: 2,
            sortOrder: 1,
          ),
          _cfgOption(
            id: 'opt_west_sleeve_puff',
            optionKey: 'puff',
            labelEn: 'Short puff',
            labelAr: 'منفوخ قصير',
            stem: 'cfg_west_sleeve_puff_NEUTRAL',
            layerZ: 2,
            sortOrder: 2,
          ),
          _cfgOption(
            id: 'opt_west_sleeve_3q',
            optionKey: 'three_quarter',
            labelEn: 'Three-quarter',
            labelAr: 'ثلاثة أرباع',
            stem: 'cfg_west_sleeve_3q_NEUTRAL',
            layerZ: 2,
            sortOrder: 3,
          ),
          _cfgOption(
            id: 'opt_west_sleeve_bishop',
            optionKey: 'bishop',
            labelEn: 'Bishop',
            labelAr: 'أسقف',
            stem: 'cfg_west_sleeve_bishop_NEUTRAL',
            layerZ: 2,
            sortOrder: 4,
          ),
          _cfgOption(
            id: 'opt_west_sleeve_flutter',
            optionKey: 'flutter',
            labelEn: 'Flutter',
            labelAr: 'رفرف',
            stem: 'cfg_west_sleeve_flutter_NEUTRAL',
            layerZ: 2,
            sortOrder: 5,
          ),
          _cfgOption(
            id: 'opt_west_sleeve_long',
            optionKey: 'long_wine',
            labelEn: 'Long sleeve',
            labelAr: 'كم طويل',
            stem: 'cfg_west_sleeve_long_NEUTRAL',
            layerZ: 2,
            sortOrder: 6,
          ),
          _cfgOption(
            id: 'opt_west_sleeve_cold',
            optionKey: 'cold_shoulder',
            labelEn: 'Cold-shoulder',
            labelAr: 'كتف مكشوف',
            stem: 'cfg_west_sleeve_cold_NEUTRAL',
            layerZ: 2,
            sortOrder: 7,
          ),
        ],
      ),
      _slot(
        id: 'slot_west_skirt',
        slotKey: 'skirt',
        titleEn: 'Skirt',
        titleAr: 'التنورة',
        sortOrder: 2,
        options: [
          _cfgOption(
            id: 'opt_west_skirt_aline',
            optionKey: 'aline',
            labelEn: 'A-line midi',
            labelAr: 'A-line',
            stem: 'cfg_west_skirt_aline_NEUTRAL',
            layerZ: 0,
            sortOrder: 0,
          ),
          _cfgOption(
            id: 'opt_west_skirt_circle',
            optionKey: 'circle',
            labelEn: 'Full circle',
            labelAr: 'دائري',
            stem: 'cfg_west_skirt_circle_NEUTRAL',
            layerZ: 0,
            sortOrder: 1,
          ),
          _cfgOption(
            id: 'opt_west_skirt_pencil',
            optionKey: 'pencil',
            labelEn: 'Pencil',
            labelAr: 'قلم',
            stem: 'cfg_west_skirt_pencil_NEUTRAL',
            layerZ: 0,
            sortOrder: 2,
          ),
          _cfgOption(
            id: 'opt_west_skirt_tiered',
            optionKey: 'tiered',
            labelEn: 'Tiered ruffle',
            labelAr: 'طبقات',
            stem: 'cfg_west_skirt_tiered_NEUTRAL',
            layerZ: 0,
            sortOrder: 3,
          ),
          _cfgOption(
            id: 'opt_west_skirt_highlow',
            optionKey: 'highlow',
            labelEn: 'High-low',
            labelAr: 'عالي-منخفض',
            stem: 'cfg_west_skirt_highlow_NEUTRAL',
            layerZ: 0,
            sortOrder: 4,
          ),
          _cfgOption(
            id: 'opt_west_skirt_pleated',
            optionKey: 'pleated_maxi',
            labelEn: 'Pleated maxi',
            labelAr: 'كسرات ماكسي',
            stem: 'cfg_west_skirt_pleated_NEUTRAL',
            layerZ: 0,
            sortOrder: 5,
          ),
        ],
      ),
      _slot(
        id: 'slot_west_waistline',
        slotKey: 'waistline',
        titleEn: 'Waistline',
        titleAr: 'خط الخصر',
        sortOrder: 3,
        options: [
          _cfgOption(
            id: 'opt_west_waist_empire',
            optionKey: 'empire',
            labelEn: 'Empire waist',
            labelAr: 'خصر إمبراطوري',
            stem: 'cfg_west_waist_empire_NEUTRAL',
            layerZ: 3,
            sortOrder: 0,
          ),
          _cfgOption(
            id: 'opt_west_waist_natural',
            optionKey: 'natural',
            labelEn: 'Natural waist',
            labelAr: 'خصر طبيعي',
            stem: 'cfg_west_waist_natural_NEUTRAL',
            layerZ: 3,
            sortOrder: 1,
          ),
        ],
      ),
    ],
  },
  {
    'id': 'womens_skirt_v1',
    'nameEn': "Women's skirt",
    'nameAr': 'تنورة نسائية',
    'garmentType': 'skirt',
    'regionTag': 'women',
    'sortOrder': 2,
    'layerTintEnabled': true,
    'requiredSlotKeys': ['silhouette', 'waistband', 'hem_length'],
    'slots': [
      _slot(
        id: 'slot_skirt_silhouette',
        slotKey: 'silhouette',
        titleEn: 'Silhouette',
        titleAr: 'القصة',
        sortOrder: 0,
        options: [
          _cfgOption(
            id: 'opt_skirt_sil_aline',
            optionKey: 'aline',
            labelEn: 'A-line',
            labelAr: 'قصة A-line',
            layerZ: 1,
            sortOrder: 0,
          ),
          _cfgOption(
            id: 'opt_skirt_sil_pleated',
            optionKey: 'pleated',
            labelEn: 'Pleated',
            labelAr: 'بكسرات',
            layerZ: 1,
            sortOrder: 1,
          ),
          _cfgOption(
            id: 'opt_skirt_sil_pencil',
            optionKey: 'pencil',
            labelEn: 'Pencil',
            labelAr: 'قلم ضيق',
            layerZ: 1,
            sortOrder: 2,
          ),
          _cfgOption(
            id: 'opt_skirt_sil_circle',
            optionKey: 'circle',
            labelEn: 'Full circle',
            labelAr: 'دائري واسع',
            layerZ: 1,
            sortOrder: 3,
          ),
          _cfgOption(
            id: 'opt_skirt_sil_tiered',
            optionKey: 'tiered',
            labelEn: 'Tiered',
            labelAr: 'طبقات',
            layerZ: 1,
            sortOrder: 4,
          ),
        ],
      ),
      _slot(
        id: 'slot_skirt_waistband',
        slotKey: 'waistband',
        titleEn: 'Waistband',
        titleAr: 'الخصر',
        sortOrder: 1,
        options: [
          _cfgOption(
            id: 'opt_skirt_waist_tailored',
            optionKey: 'tailored_high',
            labelEn: 'High tailored',
            labelAr: 'خصر عالٍ مفصّل',
            layerZ: 2,
            sortOrder: 0,
          ),
          _cfgOption(
            id: 'opt_skirt_waist_elastic',
            optionKey: 'elastic_gathered',
            labelEn: 'Elasticated',
            labelAr: 'خصر مطاطي',
            layerZ: 2,
            sortOrder: 1,
          ),
          _cfgOption(
            id: 'opt_skirt_waist_tie',
            optionKey: 'tie_belt',
            labelEn: 'Tie belt',
            labelAr: 'حزام رباط',
            layerZ: 2,
            sortOrder: 2,
            tintRole: ConfiguratorTintRole.accent,
          ),
        ],
      ),
      _slot(
        id: 'slot_skirt_hem',
        slotKey: 'hem_length',
        titleEn: 'Length',
        titleAr: 'الطول',
        sortOrder: 2,
        options: [
          _cfgOption(
            id: 'opt_skirt_hem_midi',
            optionKey: 'midi',
            labelEn: 'Midi length',
            labelAr: 'طول متوسط',
            layerZ: 0,
            sortOrder: 0,
            skipLayerRender: true,
          ),
          _cfgOption(
            id: 'opt_skirt_hem_maxi',
            optionKey: 'maxi',
            labelEn: 'Ankle / Maxi',
            labelAr: 'طويل ماكسي',
            layerZ: 0,
            sortOrder: 1,
            skipLayerRender: true,
          ),
        ],
      ),
      _slot(
        id: 'slot_skirt_detail',
        slotKey: 'detail',
        titleEn: 'Detail',
        titleAr: 'التفاصيل',
        sortOrder: 3,
        options: [
          _cfgOption(
            id: 'opt_skirt_det_none',
            optionKey: 'clean',
            labelEn: 'Clean finish',
            labelAr: 'بدون إضافات',
            layerZ: 3,
            sortOrder: 0,
            tintRole: ConfiguratorTintRole.none,
            skipLayerRender: true,
          ),
          _cfgOption(
            id: 'opt_skirt_det_slit',
            optionKey: 'side_slit',
            labelEn: 'Side slit',
            labelAr: 'فتحة جانبية',
            layerZ: 3,
            sortOrder: 1,
          ),
          _cfgOption(
            id: 'opt_skirt_det_buttons',
            optionKey: 'front_buttons',
            labelEn: 'Button placket',
            labelAr: 'أزرار أمامية',
            layerZ: 3,
            sortOrder: 2,
            tintRole: ConfiguratorTintRole.accent,
          ),
        ],
      ),
    ],
  },
  {
    'id': 'womens_pants_v1',
    'nameEn': "Women's pants",
    'nameAr': 'بنطال نسائي',
    'garmentType': 'pants',
    'regionTag': 'women',
    'sortOrder': 3,
    'layerTintEnabled': true,
    'requiredSlotKeys': ['leg_cut', 'waist_rise', 'hem_cuff'],
    'slots': [
      _slot(
        id: 'slot_wpants_leg',
        slotKey: 'leg_cut',
        titleEn: 'Leg cut',
        titleAr: 'قصة الأرجل',
        sortOrder: 0,
        options: [
          _cfgOption(
            id: 'opt_wpants_leg_wide',
            optionKey: 'wide_pleat',
            labelEn: 'Wide-leg pleated',
            labelAr: 'أرجل واسعة بكسرات',
            layerZ: 1,
            sortOrder: 0,
          ),
          _cfgOption(
            id: 'opt_wpants_leg_straight',
            optionKey: 'straight',
            labelEn: 'Straight tailored',
            labelAr: 'مستقيم مفصّل',
            layerZ: 1,
            sortOrder: 1,
          ),
          _cfgOption(
            id: 'opt_wpants_leg_tapered',
            optionKey: 'tapered',
            labelEn: 'Tapered slim',
            labelAr: 'ضيق متدرج',
            layerZ: 1,
            sortOrder: 2,
          ),
          _cfgOption(
            id: 'opt_wpants_leg_palazzo',
            optionKey: 'palazzo',
            labelEn: 'Palazzo flare',
            labelAr: 'بالازو واسع',
            layerZ: 1,
            sortOrder: 3,
          ),
        ],
      ),
      _slot(
        id: 'slot_wpants_waist',
        slotKey: 'waist_rise',
        titleEn: 'Waistband',
        titleAr: 'الخصر',
        sortOrder: 1,
        options: [
          _cfgOption(
            id: 'opt_wpants_waist_high',
            optionKey: 'high_tailored',
            labelEn: 'High waist',
            labelAr: 'خصر عالٍ',
            layerZ: 2,
            sortOrder: 0,
          ),
          _cfgOption(
            id: 'opt_wpants_waist_tie',
            optionKey: 'belted',
            labelEn: 'Belted waist',
            labelAr: 'خصر بحزام',
            layerZ: 2,
            sortOrder: 1,
            tintRole: ConfiguratorTintRole.accent,
          ),
          _cfgOption(
            id: 'opt_wpants_waist_elastic',
            optionKey: 'drawstring',
            labelEn: 'Elastic drawstring',
            labelAr: 'خصر مطاطي برباط',
            layerZ: 2,
            sortOrder: 2,
            tintRole: ConfiguratorTintRole.accent,
          ),
        ],
      ),
      _slot(
        id: 'slot_wpants_hem',
        slotKey: 'hem_cuff',
        titleEn: 'Hem',
        titleAr: 'الحافة',
        sortOrder: 2,
        options: [
          _cfgOption(
            id: 'opt_wpants_hem_full',
            optionKey: 'full_clean',
            labelEn: 'Full length',
            labelAr: 'طول كامل',
            layerZ: 3,
            sortOrder: 0,
            skipLayerRender: true,
          ),
          _cfgOption(
            id: 'opt_wpants_hem_cuffed',
            optionKey: 'cuffed',
            labelEn: 'Turn-up cuff',
            labelAr: 'حافة مطوية',
            layerZ: 3,
            sortOrder: 1,
          ),
          _cfgOption(
            id: 'opt_wpants_hem_cropped',
            optionKey: 'cropped',
            labelEn: 'Cropped ankle',
            labelAr: 'قصير للكاحل',
            layerZ: 3,
            sortOrder: 2,
            skipLayerRender: true,
          ),
        ],
      ),
    ],
  },
  {
    'id': 'mens_pants_v1',
    'nameEn': "Men's pants",
    'nameAr': 'بنطال رجالي',
    'garmentType': 'pants',
    'regionTag': 'men',
    'sortOrder': 4,
    'layerTintEnabled': true,
    'requiredSlotKeys': ['leg_cut', 'waist_rise', 'hem_cuff'],
    'slots': [
      _slot(
        id: 'slot_mpants_leg',
        slotKey: 'leg_cut',
        titleEn: 'Leg cut',
        titleAr: 'قصة الأرجل',
        sortOrder: 0,
        options: [
          _cfgOption(
            id: 'opt_mpants_leg_straight',
            optionKey: 'straight',
            labelEn: 'Straight tailored',
            labelAr: 'مستقيم مفصّل',
            layerZ: 1,
            sortOrder: 0,
          ),
          _cfgOption(
            id: 'opt_mpants_leg_wide',
            optionKey: 'wide_pleat',
            labelEn: 'Wide-leg pleated',
            labelAr: 'واسع بكسرات',
            layerZ: 1,
            sortOrder: 1,
          ),
          _cfgOption(
            id: 'opt_mpants_leg_tapered',
            optionKey: 'tapered_chino',
            labelEn: 'Tapered chino',
            labelAr: 'شينو ضيق',
            layerZ: 1,
            sortOrder: 2,
          ),
          _cfgOption(
            id: 'opt_mpants_leg_jogger',
            optionKey: 'jogger',
            labelEn: 'Relaxed jogger',
            labelAr: 'جوغر مريح',
            layerZ: 1,
            sortOrder: 3,
          ),
        ],
      ),
      _slot(
        id: 'slot_mpants_waist',
        slotKey: 'waist_rise',
        titleEn: 'Waistband',
        titleAr: 'الخصر',
        sortOrder: 1,
        options: [
          _cfgOption(
            id: 'opt_mpants_waist_belt',
            optionKey: 'belt_loops',
            labelEn: 'Tailored belt-loop',
            labelAr: 'حلقات حزام',
            layerZ: 2,
            sortOrder: 0,
          ),
          _cfgOption(
            id: 'opt_mpants_waist_drawstring',
            optionKey: 'drawstring',
            labelEn: 'Drawstring waist',
            labelAr: 'رباط خصر',
            layerZ: 2,
            sortOrder: 1,
            tintRole: ConfiguratorTintRole.accent,
          ),
        ],
      ),
      _slot(
        id: 'slot_mpants_hem',
        slotKey: 'hem_cuff',
        titleEn: 'Hem',
        titleAr: 'الحافة',
        sortOrder: 2,
        options: [
          _cfgOption(
            id: 'opt_mpants_hem_full',
            optionKey: 'full_clean',
            labelEn: 'Clean hem',
            labelAr: 'حافة مستقيمة',
            layerZ: 3,
            sortOrder: 0,
            skipLayerRender: true,
          ),
          _cfgOption(
            id: 'opt_mpants_hem_cuffed',
            optionKey: 'cuffed',
            labelEn: 'Turn-up cuff',
            labelAr: 'حافة مطوية',
            layerZ: 3,
            sortOrder: 1,
          ),
          _cfgOption(
            id: 'opt_mpants_hem_cropped',
            optionKey: 'cropped',
            labelEn: 'Ankle cropped',
            labelAr: 'قصير للكاحل',
            layerZ: 3,
            sortOrder: 2,
            skipLayerRender: true,
          ),
        ],
      ),
    ],
  },
];
