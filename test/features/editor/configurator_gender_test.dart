import 'package:flutter_test/flutter_test.dart';
import 'package:lolipants/core/preferences/user_gender_provider.dart';
import 'package:lolipants/features/browse/models/mannequin_option.dart';
import 'package:lolipants/features/editor/data/configurator_bundled_catalog.dart';
import 'package:lolipants/features/editor/logic/configurator_gender.dart';
import 'package:lolipants/features/editor/logic/mannequin_gender.dart';
import 'package:lolipants/features/editor/models/configurator_catalog.dart';

void main() {
  test('sortMannequinsForGender puts male first for men', () {
    const options = [
      MannequinOption(
        id: 'petite_female',
        labelEn: 'Petite (Female)',
        labelAr: 'f',
      ),
      MannequinOption(
        id: 'standard_male',
        labelEn: 'Standard (Male)',
        labelAr: 'm',
      ),
    ];
    final sorted = sortMannequinsForGender(options, UserGenderPreference.men);
    expect(sorted.first.id, 'standard_male');
  });

  test('sortConfiguratorTemplatesForGender puts abaya first for women', () {
    const templates = [
      ConfiguratorTemplate(
        id: 'western_dress_v1',
        nameEn: 'Western dress',
        nameAr: 'Western',
        garmentType: 'dress',
        regionTag: 'western',
        sortOrder: 1,
        requiredSlotKeys: [],
        slots: [],
      ),
      ConfiguratorTemplate(
        id: 'modest_abaya_v1',
        nameEn: 'Modest abaya',
        nameAr: 'Abaya',
        garmentType: 'abaya',
        regionTag: 'modest',
        sortOrder: 0,
        requiredSlotKeys: [],
        slots: [],
      ),
    ];
    final sorted = sortConfiguratorTemplatesForGender(
      templates,
      UserGenderPreference.women,
    );
    expect(sorted.first.id, 'modest_abaya_v1');
  });

  test('configuratorTemplatesForMannequin excludes women templates for male mannequin',
      () {
    const templates = [
      ConfiguratorTemplate(
        id: 'western_dress_v1',
        nameEn: 'Western dress',
        nameAr: 'Western',
        garmentType: 'dress',
        regionTag: 'western',
        sortOrder: 1,
        requiredSlotKeys: [],
        slots: [],
      ),
      ConfiguratorTemplate(
        id: 'modest_abaya_v1',
        nameEn: 'Modest abaya',
        nameAr: 'Abaya',
        garmentType: 'abaya',
        regionTag: 'modest',
        sortOrder: 0,
        requiredSlotKeys: [],
        slots: [],
      ),
    ];
    final male = configuratorTemplatesForMannequin(
      templates,
      'standard_male',
    );
    expect(male, isEmpty);
    expect(
      mannequinGenderLane('standard_male'),
      UserGenderPreference.men,
    );
    final female = configuratorTemplatesForMannequin(
      templates,
      'petite_female',
    );
    expect(female.length, 2);
  });

  test('routes skirt and gendered/unisex pants templates to proper mannequins', () {
    final bundled = bundledConfiguratorCatalog().templates;
    const unisexPants = ConfiguratorTemplate(
      id: 'casual_pants_v1',
      nameEn: 'Casual pants',
      nameAr: 'بنطال',
      garmentType: 'pants',
      regionTag: 'unisex',
      sortOrder: 10,
      requiredSlotKeys: [],
      slots: [],
    );
    final all = [...bundled, unisexPants];

    final womenIds = configuratorTemplatesForMannequin(all, 'standard_female')
        .map((t) => t.id)
        .toList();
    expect(
      womenIds,
      containsAll(['modest_abaya_v1', 'western_dress_v1', 'womens_skirt_v1', 'womens_pants_v1', 'casual_pants_v1']),
    );
    expect(womenIds, isNot(contains('mens_pants_v1')));

    final menIds = configuratorTemplatesForMannequin(all, 'standard_male')
        .map((t) => t.id)
        .toList();
    expect(menIds, containsAll(['mens_pants_v1', 'casual_pants_v1']));
    expect(menIds, isNot(contains('womens_skirt_v1')));
    expect(menIds, isNot(contains('womens_pants_v1')));
  });

  test('mergeConfiguratorCatalog keeps small API templates alongside bundled fallbacks', () {
    const apiCatalog = ConfiguratorCatalog(
      templates: [
        ConfiguratorTemplate(
          id: 'modest_abaya_v1',
          nameEn: 'Modest abaya',
          nameAr: 'عباءة',
          garmentType: 'abaya',
          regionTag: 'modest',
          sortOrder: 0,
          requiredSlotKeys: ['sleeve_length'],
          slots: [
            ConfiguratorSlot(
              id: 'slot_modest_sleeve',
              slotKey: 'sleeve_length',
              titleEn: 'Sleeves',
              titleAr: 'الأكمام',
              sortOrder: 0,
              options: [
                ConfiguratorOption(
                  id: 'opt_custom_sleeve',
                  optionKey: 'custom_bell',
                  labelEn: 'Custom bell',
                  labelAr: 'مخصص',
                  assetUrl: 'https://cdn.example.com/bell.png',
                  metadata: {'layerZ': 2},
                  sortOrder: 9,
                ),
              ],
            ),
          ],
        ),
        ConfiguratorTemplate(
          id: 'custom_skirt_cms',
          nameEn: 'CMS Skirt',
          nameAr: 'تنورة',
          garmentType: 'skirt',
          regionTag: 'women',
          sortOrder: 5,
          requiredSlotKeys: ['silhouette'],
          slots: [
            ConfiguratorSlot(
              id: 'slot_cms_sil',
              slotKey: 'silhouette',
              titleEn: 'Silhouette',
              titleAr: 'القصة',
              sortOrder: 0,
              options: [
                ConfiguratorOption(
                  id: 'opt_cms_aline',
                  optionKey: 'aline',
                  labelEn: 'A-line',
                  labelAr: 'A-line',
                  assetUrl: null,
                  metadata: {'layerZ': 1},
                  sortOrder: 0,
                ),
              ],
            ),
          ],
        ),
      ],
    );

    final merged = mergeConfiguratorCatalog(apiCatalog);
    final ids = merged.templates.map((t) => t.id).toList();
    expect(ids, containsAll(['modest_abaya_v1', 'western_dress_v1', 'womens_skirt_v1', 'womens_pants_v1', 'mens_pants_v1', 'custom_skirt_cms']));

    final abaya = merged.templates.firstWhere((t) => t.id == 'modest_abaya_v1');
    final sleeveOptions = abaya.slots
        .firstWhere((s) => s.slotKey == 'sleeve_length')
        .options
        .map((o) => o.optionKey)
        .toList();
    expect(sleeveOptions, containsAll(['wide_bell', 'custom_bell']));
  });
}
