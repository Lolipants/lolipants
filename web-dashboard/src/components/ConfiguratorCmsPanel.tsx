"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminApi } from "@/lib/admin-api";
import {
  Badge,
  Button,
  CheckboxField,
  DataTable,
  Input,
  Panel,
  Select,
  StatusBadge,
  Textarea,
} from "@/components/ui";
import { useI18n } from "@/components/I18nProvider";
import { MannequinAssetPreview } from "@/components/MannequinAssetPreview";
import {
  defaultMannequinForGender,
  inferGenderLane,
  type MannequinDef,
} from "@/lib/mannequins";
import {
  buildOptionPayload,
  buildSlotPayload,
  buildTemplatePayload,
  CANONICAL_GARMENT_TYPES,
  CONFIGURATOR_REGION_TAGS,
  extractOptionMetadataFields,
  parseJsonObject,
  parseJsonStringArray,
  patchOptionMetadataJson,
  SUGGESTED_SLOT_KEYS,
  type CmsOptionFormState,
  type CmsSlotFormState,
  type CmsTemplateFormState,
  type TintRole,
} from "@/lib/cms-helpers";

type ConfiguratorSubTab = "templates" | "slots" | "options";

const MAX_ADMIN_IMAGE_BYTES = 8 * 1024 * 1024;

const emptyTemplateForm: CmsTemplateFormState = {
  id: "",
  customId: "",
  nameEn: "",
  nameAr: "",
  garmentType: "skirt",
  regionTag: "women",
  requiredSlotKeysJson: "[]",
  sortOrder: "",
  isActive: true,
};

const emptySlotForm: CmsSlotFormState = {
  id: "",
  customId: "",
  templateId: "",
  slotKey: "",
  titleEn: "",
  titleAr: "",
  sortOrder: "",
  isActive: true,
};

const emptyOptionForm: CmsOptionFormState = {
  id: "",
  customId: "",
  slotId: "",
  optionKey: "",
  labelEn: "",
  labelAr: "",
  assetUrl: "",
  metadataJson: '{"layerZ":1,"tintRole":"primary"}',
  sortOrder: "",
  isActive: true,
};

export function ConfiguratorCmsPanel({
  mannequins,
  onError,
}: {
  mannequins: MannequinDef[];
  onError: (msg: string) => void;
}) {
  const { t, td } = useI18n();
  const [subTab, setSubTab] = useState<ConfiguratorSubTab>("templates");
  const [templates, setTemplates] = useState<Record<string, unknown>[]>([]);
  const [slots, setSlots] = useState<Record<string, unknown>[]>([]);
  const [options, setOptions] = useState<Record<string, unknown>[]>([]);

  const [filterTemplateId, setFilterTemplateId] = useState("");
  const [filterSlotId, setFilterSlotId] = useState("");

  const [templateForm, setTemplateForm] =
    useState<CmsTemplateFormState>(emptyTemplateForm);
  const [customGarmentMode, setCustomGarmentMode] = useState(false);

  const [slotForm, setSlotForm] = useState<CmsSlotFormState>(emptySlotForm);
  const [optionForm, setOptionForm] =
    useState<CmsOptionFormState>(emptyOptionForm);

  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [mannequinId, setMannequinId] = useState(() =>
    defaultMannequinForGender("women", mannequins),
  );

  const loadAll = useCallback(async () => {
    onError("");
    try {
      const [tplRows, slotRows, optRows] = await Promise.all([
        adminApi.listConfigurator("configurator_templates"),
        adminApi.listConfigurator("configurator_slots"),
        adminApi.listConfigurator("configurator_options"),
      ]);
      setTemplates(tplRows);
      setSlots(slotRows);
      setOptions(optRows);
    } catch (e) {
      onError(
        (e as { message?: string }).message ?? t("admin.cms.loadError"),
      );
    }
  }, [onError, t]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const templateMap = useMemo(
    () => new Map(templates.map((row) => [String(row.id ?? ""), row])),
    [templates],
  );
  const slotMap = useMemo(
    () => new Map(slots.map((row) => [String(row.id ?? ""), row])),
    [slots],
  );

  const visibleSlots = useMemo(() => {
    if (!filterTemplateId) return slots;
    return slots.filter((s) => String(s.template_id ?? "") === filterTemplateId);
  }, [slots, filterTemplateId]);

  const visibleOptions = useMemo(() => {
    if (filterSlotId) {
      return options.filter((o) => String(o.slot_id ?? "") === filterSlotId);
    }
    if (filterTemplateId) {
      const allowedSlotIds = new Set(
        slots
          .filter((s) => String(s.template_id ?? "") === filterTemplateId)
          .map((s) => String(s.id ?? "")),
      );
      return options.filter((o) => allowedSlotIds.has(String(o.slot_id ?? "")));
    }
    return options;
  }, [options, slots, filterTemplateId, filterSlotId]);

  const slotsForEditingTemplate = useMemo(() => {
    if (!templateForm.id) return [];
    return slots.filter((s) => String(s.template_id ?? "") === templateForm.id);
  }, [slots, templateForm.id]);

  const requiredKeysParsed = useMemo(
    () => parseJsonStringArray(templateForm.requiredSlotKeysJson) ?? [],
    [templateForm.requiredSlotKeysJson],
  );

  const optionMetaFields = useMemo(
    () => extractOptionMetadataFields(optionForm.metadataJson),
    [optionForm.metadataJson],
  );

  function inferOptionMannequin(slotId: string, filename?: string) {
    const slot = slotMap.get(slotId);
    const tpl = slot ? templateMap.get(String(slot.template_id ?? "")) : undefined;
    const lane = inferGenderLane([
      filename ?? "",
      tpl?.region_tag,
      tpl?.garment_type,
      tpl?.name_en,
      tpl?.id,
    ]);
    setMannequinId(defaultMannequinForGender(lane, mannequins));
  }

  function resetTemplateForm() {
    setTemplateForm(emptyTemplateForm);
    setCustomGarmentMode(false);
  }

  function resetSlotForm(overrideTemplateId?: string) {
    setSlotForm({
      ...emptySlotForm,
      templateId: overrideTemplateId ?? filterTemplateId,
    });
  }

  function resetOptionForm(overrideSlotId?: string) {
    const resolvedSlotId = overrideSlotId ?? filterSlotId;
    setOptionForm({
      ...emptyOptionForm,
      slotId: resolvedSlotId,
    });
    setFile(null);
    inferOptionMannequin(resolvedSlotId);
  }

  function switchSubTab(next: ConfiguratorSubTab) {
    setSubTab(next);
    if (next === "slots" && !slotForm.id && !slotForm.templateId && filterTemplateId) {
      setSlotForm((cur) => ({ ...cur, templateId: filterTemplateId }));
    }
    if (next === "options" && !optionForm.id && !optionForm.slotId && filterSlotId) {
      setOptionForm((cur) => ({ ...cur, slotId: filterSlotId }));
      inferOptionMannequin(filterSlotId);
    }
  }

  function drillToSlots(templateId: string) {
    setFilterTemplateId(templateId);
    setFilterSlotId("");
    setSlotForm({ ...emptySlotForm, templateId });
    setSubTab("slots");
  }

  function drillToOptions(templateId: string, slotId: string) {
    setFilterTemplateId(templateId);
    setFilterSlotId(slotId);
    setOptionForm({ ...emptyOptionForm, slotId });
    setFile(null);
    inferOptionMannequin(slotId);
    setSubTab("options");
  }

  function toggleRequiredSlotKey(slotKey: string, checked: boolean) {
    const current = new Set(requiredKeysParsed);
    if (checked) {
      current.add(slotKey);
    } else {
      current.delete(slotKey);
    }
    setTemplateForm((cur) => ({
      ...cur,
      requiredSlotKeysJson: JSON.stringify([...current]),
    }));
  }

  async function saveTemplate() {
    onError("");
    if (parseJsonStringArray(templateForm.requiredSlotKeysJson) === null) {
      onError(t("admin.cms.invalidJson"));
      return;
    }
    try {
      const body = buildTemplatePayload(templateForm);
      if (templateForm.id) {
        await adminApi.updateConfigurator(
          "configurator_templates",
          templateForm.id,
          body,
        );
      } else {
        await adminApi.createConfigurator("configurator_templates", body);
      }
      resetTemplateForm();
      await loadAll();
    } catch (e) {
      onError(
        (e as { message?: string }).message ?? t("admin.cms.saveFailed"),
      );
    }
  }

  async function removeTemplate() {
    if (
      !templateForm.id ||
      !confirm(t("admin.cms.deleteConfirm").replace("{id}", templateForm.id))
    ) {
      return;
    }
    try {
      await adminApi.deleteConfigurator(
        "configurator_templates",
        templateForm.id,
      );
      if (filterTemplateId === templateForm.id) {
        setFilterTemplateId("");
        setFilterSlotId("");
      }
      resetTemplateForm();
      await loadAll();
    } catch (e) {
      onError(
        (e as { message?: string }).message ?? t("admin.cms.deleteFailed"),
      );
    }
  }

  async function saveSlot() {
    onError("");
    try {
      const body = buildSlotPayload(slotForm);
      if (slotForm.id) {
        await adminApi.updateConfigurator("configurator_slots", slotForm.id, body);
      } else {
        await adminApi.createConfigurator("configurator_slots", body);
      }
      resetSlotForm();
      await loadAll();
    } catch (e) {
      onError(
        (e as { message?: string }).message ?? t("admin.cms.saveFailed"),
      );
    }
  }

  async function removeSlot() {
    if (
      !slotForm.id ||
      !confirm(t("admin.cms.deleteConfirm").replace("{id}", slotForm.id))
    ) {
      return;
    }
    try {
      await adminApi.deleteConfigurator("configurator_slots", slotForm.id);
      if (filterSlotId === slotForm.id) {
        setFilterSlotId("");
      }
      resetSlotForm();
      await loadAll();
    } catch (e) {
      onError(
        (e as { message?: string }).message ?? t("admin.cms.deleteFailed"),
      );
    }
  }

  function onOptionFileChange(next: File) {
    if (!next.type.startsWith("image/")) {
      onError(t("admin.cms.selectImage"));
      return;
    }
    if (next.size > MAX_ADMIN_IMAGE_BYTES) {
      onError(t("admin.cms.imageTooLarge"));
      return;
    }
    onError("");
    setFile(next);
    inferOptionMannequin(optionForm.slotId, next.name);
  }

  async function confirmOptionUpload(): Promise<string> {
    if (!file) return optionForm.assetUrl;
    setUploading(true);
    try {
      const { url } = await adminApi.uploadCatalogAsset(file, "configurator");
      setOptionForm((cur) => ({ ...cur, assetUrl: url }));
      setFile(null);
      return url;
    } catch (e) {
      onError(
        (e as { message?: string }).message ?? t("admin.news.uploadFailed"),
      );
      return "";
    } finally {
      setUploading(false);
    }
  }

  async function saveOption() {
    onError("");
    if (parseJsonObject(optionForm.metadataJson) === null) {
      onError(t("admin.cms.invalidJson"));
      return;
    }
    try {
      let assetUrl = optionForm.assetUrl;
      if (file) {
        assetUrl = await confirmOptionUpload();
        if (!assetUrl) return;
      }
      const body = buildOptionPayload({ ...optionForm, assetUrl });
      if (optionForm.id) {
        await adminApi.updateConfigurator(
          "configurator_options",
          optionForm.id,
          body,
        );
      } else {
        await adminApi.createConfigurator("configurator_options", body);
      }
      resetOptionForm();
      await loadAll();
    } catch (e) {
      onError(
        (e as { message?: string }).message ?? t("admin.cms.saveFailed"),
      );
    }
  }

  async function removeOption() {
    if (
      !optionForm.id ||
      !confirm(t("admin.cms.deleteConfirm").replace("{id}", optionForm.id))
    ) {
      return;
    }
    try {
      await adminApi.deleteConfigurator("configurator_options", optionForm.id);
      resetOptionForm();
      await loadAll();
    } catch (e) {
      onError(
        (e as { message?: string }).message ?? t("admin.cms.deleteFailed"),
      );
    }
  }

  function slotDisplayLabel(slot: Record<string, unknown>, includeTemplate: boolean) {
    const title = String(slot.title_en ?? slot.slot_key ?? slot.id ?? "");
    const key = String(slot.slot_key ?? "");
    const base = key && key !== title ? `${title} (${key})` : title;
    if (!includeTemplate) return base;
    const tpl = templateMap.get(String(slot.template_id ?? ""));
    const tplName = String(tpl?.name_en ?? slot.template_id ?? "");
    return tplName ? `${tplName} · ${base}` : base;
  }

  return (
    <div className="space-y-6">
      <Panel>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-zinc-400">
            {t("admin.cms.configuratorBanner")}
          </p>
          <div className="flex flex-wrap gap-2">
            {(["templates", "slots", "options"] as const).map((tab) => (
              <Button
                key={tab}
                type="button"
                variant={subTab === tab ? "primary" : "secondary"}
                onClick={() => switchSubTab(tab)}
              >
                {t(`admin.cms.configuratorTabs.${tab}`)}
              </Button>
            ))}
          </div>
        </div>
      </Panel>

      {subTab === "templates" && (
        <>
          <Panel className="grid gap-4 md:grid-cols-2">
            {!templateForm.id && (
              <Input
                placeholder={t("admin.cms.slugIdOptional")}
                value={templateForm.customId}
                onChange={(e) =>
                  setTemplateForm((cur) => ({ ...cur, customId: e.target.value }))
                }
                className="md:col-span-2"
              />
            )}
            <Input
              placeholder={t("admin.cms.nameEn")}
              value={templateForm.nameEn}
              onChange={(e) =>
                setTemplateForm((cur) => ({ ...cur, nameEn: e.target.value }))
              }
            />
            <Input
              placeholder={t("admin.cms.nameAr")}
              value={templateForm.nameAr}
              onChange={(e) =>
                setTemplateForm((cur) => ({ ...cur, nameAr: e.target.value }))
              }
            />
            <Select
              value={
                customGarmentMode
                  ? "__custom__"
                  : (CANONICAL_GARMENT_TYPES as readonly string[]).includes(
                        templateForm.garmentType,
                      )
                    ? templateForm.garmentType
                    : "__custom__"
              }
              onChange={(e) => {
                if (e.target.value === "__custom__") {
                  setCustomGarmentMode(true);
                  setTemplateForm((cur) => ({ ...cur, garmentType: "" }));
                } else {
                  setCustomGarmentMode(false);
                  setTemplateForm((cur) => ({
                    ...cur,
                    garmentType: e.target.value,
                  }));
                }
              }}
            >
              {CANONICAL_GARMENT_TYPES.map((g) => (
                <option key={g} value={g}>
                  {td("garments", g)} ({g})
                </option>
              ))}
              <option value="__custom__">{t("admin.cms.customGarmentType")}</option>
            </Select>
            {(customGarmentMode ||
              !(CANONICAL_GARMENT_TYPES as readonly string[]).includes(
                templateForm.garmentType,
              )) && (
              <Input
                placeholder={t("admin.cms.customGarmentType")}
                value={templateForm.garmentType}
                onChange={(e) =>
                  setTemplateForm((cur) => ({
                    ...cur,
                    garmentType: e.target.value,
                  }))
                }
              />
            )}
            <Select
              value={templateForm.regionTag}
              onChange={(e) =>
                setTemplateForm((cur) => ({ ...cur, regionTag: e.target.value }))
              }
            >
              {CONFIGURATOR_REGION_TAGS.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
              {!(CONFIGURATOR_REGION_TAGS as readonly string[]).includes(
                templateForm.regionTag,
              ) &&
                templateForm.regionTag && (
                  <option value={templateForm.regionTag}>
                    {templateForm.regionTag}
                  </option>
                )}
            </Select>
            <Input
              placeholder={t("admin.cms.sortOrder")}
              value={templateForm.sortOrder}
              onChange={(e) =>
                setTemplateForm((cur) => ({ ...cur, sortOrder: e.target.value }))
              }
            />
            <div className="flex items-center">
              <CheckboxField
                label={t("common.active")}
                checked={templateForm.isActive}
                onChange={(checked) =>
                  setTemplateForm((cur) => ({ ...cur, isActive: checked }))
                }
              />
            </div>
            {slotsForEditingTemplate.length > 0 && (
              <div className="space-y-2 md:col-span-2">
                <p className="text-xs font-medium text-zinc-400">
                  {t("admin.cms.requiredSlots")}
                </p>
                <div className="flex flex-wrap gap-4">
                  {slotsForEditingTemplate.map((s) => {
                    const key = String(s.slot_key ?? "");
                    return (
                      <CheckboxField
                        key={String(s.id)}
                        label={`${String(s.title_en ?? key)} (${key})`}
                        checked={requiredKeysParsed.includes(key)}
                        onChange={(checked) => toggleRequiredSlotKey(key, checked)}
                      />
                    );
                  })}
                </div>
              </div>
            )}
            <Input
              placeholder={t("admin.cms.requiredSlotsJson")}
              value={templateForm.requiredSlotKeysJson}
              onChange={(e) =>
                setTemplateForm((cur) => ({
                  ...cur,
                  requiredSlotKeysJson: e.target.value,
                }))
              }
              className="font-mono text-xs md:col-span-2"
            />
            <div className="flex flex-wrap gap-2 md:col-span-2">
              <Button type="button" onClick={() => void saveTemplate()}>
                {templateForm.id
                  ? t("admin.users.saveChanges")
                  : t("admin.cms.createRow")}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={resetTemplateForm}
              >
                {t("admin.cms.reset")}
              </Button>
              {templateForm.id && (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => drillToSlots(templateForm.id)}
                  >
                    {t("admin.cms.manageSlots")} →
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    onClick={() => void removeTemplate()}
                  >
                    {t("admin.cms.deleteSelected")}
                  </Button>
                </>
              )}
            </div>
          </Panel>

          <DataTable
            emptyTitle={t("admin.cms.emptyTitle")}
            emptyDescription={t("admin.cms.emptyDescription")}
            columns={[
              { key: "id", label: t("admin.common.id") },
              { key: "nameEn", label: t("admin.cms.nameEn") },
              {
                key: "garmentType",
                label: t("admin.cms.garmentColumn"),
                render: (row) => (
                  <Badge tone="gold">
                    {td("garments", row.garmentType, String(row.garmentType ?? ""))}
                  </Badge>
                ),
              },
              { key: "regionTag", label: t("admin.cms.regionColumn") },
              { key: "sortOrder", label: t("admin.cms.orderColumn") },
              {
                key: "active",
                label: t("common.active"),
                render: (row) => (
                  <StatusBadge
                    status={row.active === "yes" ? "active" : "inactive"}
                  />
                ),
              },
              {
                key: "actions",
                label: "",
                render: (row) => (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      drillToSlots(String(row.id ?? ""));
                    }}
                  >
                    {t("admin.cms.manageSlots")} →
                  </Button>
                ),
              },
            ]}
            rows={templates.map((r) => ({
              id: r.id,
              nameEn: r.name_en,
              garmentType: r.garment_type,
              regionTag: r.region_tag,
              sortOrder: r.sort_order ?? 0,
              active: r.is_active === 0 ? "no" : "yes",
            }))}
            onRowClick={(row) => {
              const raw = templates.find((r) => r.id === row.id);
              if (!raw) return;
              const garment = String(raw.garment_type ?? "");
              setCustomGarmentMode(
                !(CANONICAL_GARMENT_TYPES as readonly string[]).includes(garment),
              );
              setTemplateForm({
                id: String(raw.id ?? ""),
                customId: "",
                nameEn: String(raw.name_en ?? ""),
                nameAr: String(raw.name_ar ?? ""),
                garmentType: garment,
                regionTag: String(raw.region_tag ?? "women"),
                requiredSlotKeysJson: String(raw.required_slot_keys ?? "[]"),
                sortOrder: String(raw.sort_order ?? ""),
                isActive: raw.is_active === 0 ? false : true,
              });
            }}
          />
        </>
      )}

      {subTab === "slots" && (
        <>
          <Panel className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2">
              <Select
                value={filterTemplateId}
                onChange={(e) => {
                  const next = e.target.value;
                  setFilterTemplateId(next);
                  setFilterSlotId("");
                  if (!slotForm.id) {
                    setSlotForm((cur) => ({ ...cur, templateId: next }));
                  }
                }}
              >
                <option value="">{t("admin.cms.allTemplates")}</option>
                {templates.map((tpl) => (
                  <option key={String(tpl.id)} value={String(tpl.id)}>
                    {String(tpl.name_en ?? tpl.id)} ({String(tpl.garment_type ?? "")})
                  </option>
                ))}
              </Select>
              <Select
                value={slotForm.templateId}
                onChange={(e) =>
                  setSlotForm((cur) => ({ ...cur, templateId: e.target.value }))
                }
              >
                <option value="">{t("admin.cms.selectTemplate")}</option>
                {templates.map((tpl) => (
                  <option key={String(tpl.id)} value={String(tpl.id)}>
                    {String(tpl.name_en ?? tpl.id)} ({String(tpl.garment_type ?? "")})
                  </option>
                ))}
              </Select>
              {!slotForm.id && (
                <Input
                  placeholder={t("admin.cms.slugIdOptional")}
                  value={slotForm.customId}
                  onChange={(e) =>
                    setSlotForm((cur) => ({ ...cur, customId: e.target.value }))
                  }
                />
              )}
              <Input
                list="slot-key-suggestions"
                placeholder={t("admin.cms.slotKey")}
                value={slotForm.slotKey}
                onChange={(e) =>
                  setSlotForm((cur) => ({ ...cur, slotKey: e.target.value }))
                }
              />
              <datalist id="slot-key-suggestions">
                {SUGGESTED_SLOT_KEYS.map((key) => (
                  <option key={key} value={key} />
                ))}
              </datalist>
              <Input
                placeholder={t("admin.cms.titleEn")}
                value={slotForm.titleEn}
                onChange={(e) =>
                  setSlotForm((cur) => ({ ...cur, titleEn: e.target.value }))
                }
              />
              <Input
                placeholder={t("admin.cms.titleAr")}
                value={slotForm.titleAr}
                onChange={(e) =>
                  setSlotForm((cur) => ({ ...cur, titleAr: e.target.value }))
                }
              />
              <Input
                placeholder={t("admin.cms.sortOrder")}
                value={slotForm.sortOrder}
                onChange={(e) =>
                  setSlotForm((cur) => ({ ...cur, sortOrder: e.target.value }))
                }
              />
              <div className="flex items-center">
                <CheckboxField
                  label={t("common.active")}
                  checked={slotForm.isActive}
                  onChange={(checked) =>
                    setSlotForm((cur) => ({ ...cur, isActive: checked }))
                  }
                />
              </div>
              <div className="flex flex-wrap gap-2 md:col-span-2">
                <Button type="button" onClick={() => void saveSlot()}>
                  {slotForm.id
                    ? t("admin.users.saveChanges")
                    : t("admin.cms.createRow")}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => resetSlotForm()}
                >
                  {t("admin.cms.reset")}
                </Button>
                {slotForm.id && (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() =>
                        drillToOptions(slotForm.templateId, slotForm.id)
                      }
                    >
                      {t("admin.cms.manageOptions")} →
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      onClick={() => void removeSlot()}
                    >
                      {t("admin.cms.deleteSelected")}
                    </Button>
                  </>
                )}
              </div>
            </div>
          </Panel>

          <DataTable
            emptyTitle={t("admin.cms.emptyTitle")}
            emptyDescription={t("admin.cms.emptyDescription")}
            columns={[
              { key: "id", label: t("admin.common.id") },
              { key: "template", label: t("admin.cms.templateColumn") },
              { key: "slotKey", label: t("admin.cms.keyColumn") },
              { key: "titleEn", label: t("admin.cms.titleEn") },
              { key: "sortOrder", label: t("admin.cms.orderColumn") },
              {
                key: "active",
                label: t("common.active"),
                render: (row) => (
                  <StatusBadge
                    status={row.active === "yes" ? "active" : "inactive"}
                  />
                ),
              },
              {
                key: "actions",
                label: "",
                render: (row) => (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      drillToOptions(
                        String(row.templateId ?? ""),
                        String(row.id ?? ""),
                      );
                    }}
                  >
                    {t("admin.cms.manageOptions")} →
                  </Button>
                ),
              },
            ]}
            rows={visibleSlots.map((r) => {
              const tpl = templateMap.get(String(r.template_id ?? ""));
              return {
                id: r.id,
                templateId: r.template_id,
                template: tpl?.name_en ?? r.template_id,
                slotKey: r.slot_key,
                titleEn: r.title_en,
                sortOrder: r.sort_order ?? 0,
                active: r.is_active === 0 ? "no" : "yes",
              };
            })}
            onRowClick={(row) => {
              const raw = slots.find((r) => r.id === row.id);
              if (!raw) return;
              setSlotForm({
                id: String(raw.id ?? ""),
                customId: "",
                templateId: String(raw.template_id ?? ""),
                slotKey: String(raw.slot_key ?? ""),
                titleEn: String(raw.title_en ?? ""),
                titleAr: String(raw.title_ar ?? ""),
                sortOrder: String(raw.sort_order ?? ""),
                isActive: raw.is_active === 0 ? false : true,
              });
            }}
          />
        </>
      )}

      {subTab === "options" && (
        <>
          <Panel className="mb-4 grid gap-3 md:grid-cols-2">
            <Select
              value={filterTemplateId}
              onChange={(e) => {
                const next = e.target.value;
                setFilterTemplateId(next);
                setFilterSlotId("");
                if (!optionForm.id) {
                  setOptionForm((cur) => ({ ...cur, slotId: "" }));
                }
              }}
            >
              <option value="">{t("admin.cms.allTemplates")}</option>
              {templates.map((tpl) => (
                <option key={String(tpl.id)} value={String(tpl.id)}>
                  {String(tpl.name_en ?? tpl.id)} ({String(tpl.garment_type ?? "")})
                </option>
              ))}
            </Select>
            <Select
              value={filterSlotId}
              onChange={(e) => {
                const next = e.target.value;
                setFilterSlotId(next);
                if (!optionForm.id) {
                  setOptionForm((cur) => ({ ...cur, slotId: next }));
                  inferOptionMannequin(next);
                }
              }}
            >
              <option value="">{t("admin.cms.allSlots")}</option>
              {visibleSlots.map((slot) => (
                <option key={String(slot.id)} value={String(slot.id)}>
                  {slotDisplayLabel(slot, !filterTemplateId)}
                </option>
              ))}
            </Select>
          </Panel>

          <Panel className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
            <div className="grid gap-3 md:grid-cols-2">
              {!optionForm.id && (
                <Input
                  placeholder={t("admin.cms.slugIdOptional")}
                  value={optionForm.customId}
                  onChange={(e) =>
                    setOptionForm((cur) => ({ ...cur, customId: e.target.value }))
                  }
                  className="md:col-span-2"
                />
              )}
              <Select
                value={optionForm.slotId}
                onChange={(e) => {
                  const next = e.target.value;
                  setOptionForm((cur) => ({ ...cur, slotId: next }));
                  inferOptionMannequin(next, file?.name);
                }}
              >
                <option value="">{t("admin.cms.selectSlot")}</option>
                {(visibleSlots.length > 0 ? visibleSlots : slots).map((slot) => (
                  <option key={String(slot.id)} value={String(slot.id)}>
                    {slotDisplayLabel(slot, !filterTemplateId)}
                  </option>
                ))}
              </Select>
              <Input
                placeholder={t("admin.cms.optionKey")}
                value={optionForm.optionKey}
                onChange={(e) =>
                  setOptionForm((cur) => ({ ...cur, optionKey: e.target.value }))
                }
              />
              <Input
                placeholder={t("admin.cms.labelEn")}
                value={optionForm.labelEn}
                onChange={(e) =>
                  setOptionForm((cur) => ({ ...cur, labelEn: e.target.value }))
                }
              />
              <Input
                placeholder={t("admin.cms.labelAr")}
                value={optionForm.labelAr}
                onChange={(e) =>
                  setOptionForm((cur) => ({ ...cur, labelAr: e.target.value }))
                }
              />
              <Input
                placeholder={t("admin.cms.layerZ")}
                type="number"
                value={String(optionMetaFields.layerZ)}
                onChange={(e) => {
                  const z = Number.parseInt(e.target.value, 10);
                  setOptionForm((cur) => ({
                    ...cur,
                    metadataJson: patchOptionMetadataJson(cur.metadataJson, {
                      layerZ: Number.isFinite(z) ? z : 0,
                    }),
                  }));
                }}
              />
              <Select
                value={optionMetaFields.tintRole}
                onChange={(e) =>
                  setOptionForm((cur) => ({
                    ...cur,
                    metadataJson: patchOptionMetadataJson(cur.metadataJson, {
                      tintRole: e.target.value as TintRole,
                    }),
                  }))
                }
              >
                <option value="primary">{t("admin.cms.tintRoles.primary")}</option>
                <option value="accent">{t("admin.cms.tintRoles.accent")}</option>
                <option value="none">{t("admin.cms.tintRoles.none")}</option>
              </Select>
              <Input
                placeholder={t("admin.cms.sortOrder")}
                value={optionForm.sortOrder}
                onChange={(e) =>
                  setOptionForm((cur) => ({ ...cur, sortOrder: e.target.value }))
                }
              />
              <Input
                placeholder={t("admin.cms.assetPath")}
                value={optionMetaFields.assetPath}
                onChange={(e) =>
                  setOptionForm((cur) => ({
                    ...cur,
                    metadataJson: patchOptionMetadataJson(cur.metadataJson, {
                      assetPath: e.target.value,
                    }),
                  }))
                }
              />
              <div className="flex flex-wrap gap-4 md:col-span-2">
                <CheckboxField
                  label={t("common.active")}
                  checked={optionForm.isActive}
                  onChange={(checked) =>
                    setOptionForm((cur) => ({ ...cur, isActive: checked }))
                  }
                />
                <CheckboxField
                  label={t("admin.cms.skipLayerRender")}
                  checked={optionMetaFields.skipLayerRender}
                  onChange={(checked) =>
                    setOptionForm((cur) => ({
                      ...cur,
                      metadataJson: patchOptionMetadataJson(cur.metadataJson, {
                        skipLayerRender: checked,
                      }),
                    }))
                  }
                />
                <CheckboxField
                  label={t("admin.cms.requiresSleeveless")}
                  checked={optionMetaFields.requiresSleeveless}
                  onChange={(checked) =>
                    setOptionForm((cur) => ({
                      ...cur,
                      metadataJson: patchOptionMetadataJson(cur.metadataJson, {
                        requiresSleeveless: checked,
                      }),
                    }))
                  }
                />
              </div>
              <Textarea
                placeholder={t("admin.cms.metadataJson")}
                value={optionForm.metadataJson}
                onChange={(e) =>
                  setOptionForm((cur) => ({
                    ...cur,
                    metadataJson: e.target.value,
                  }))
                }
                className="min-h-24 font-mono text-xs md:col-span-2"
              />
              <div className="flex flex-wrap gap-2 md:col-span-2">
                <Button
                  type="button"
                  onClick={() => void saveOption()}
                  disabled={uploading}
                >
                  {optionForm.id
                    ? t("admin.users.saveChanges")
                    : t("admin.cms.createRow")}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => resetOptionForm()}
                  disabled={uploading}
                >
                  {t("admin.cms.reset")}
                </Button>
                {optionForm.id && (
                  <Button
                    type="button"
                    variant="danger"
                    onClick={() => void removeOption()}
                    disabled={uploading}
                  >
                    {t("admin.cms.deleteSelected")}
                  </Button>
                )}
              </div>
            </div>
            <MannequinAssetPreview
              file={file}
              existingUrl={optionForm.assetUrl}
              mannequinId={mannequinId}
              mannequins={mannequins}
              onMannequinChange={setMannequinId}
              onFileChange={onOptionFileChange}
              onClear={() => {
                setFile(null);
                setOptionForm((cur) => ({ ...cur, assetUrl: "" }));
              }}
              onConfirm={() => void confirmOptionUpload()}
              uploadConfirmed={!file && optionForm.assetUrl.length > 0}
              uploading={uploading}
              layerPreview
            />
          </Panel>

          <DataTable
            emptyTitle={t("admin.cms.emptyTitle")}
            emptyDescription={t("admin.cms.emptyDescription")}
            columns={[
              { key: "id", label: t("admin.common.id") },
              { key: "slot", label: t("admin.cms.slotColumn") },
              { key: "optionKey", label: t("admin.cms.keyColumn") },
              { key: "label", label: t("admin.cms.label") },
              {
                key: "asset",
                label: t("admin.cms.asset"),
                render: (row) => (
                  <Badge tone={row.asset === "yes" ? "success" : "neutral"}>
                    {row.asset === "yes" ? t("common.yes") : t("common.no")}
                  </Badge>
                ),
              },
              {
                key: "active",
                label: t("common.active"),
                render: (row) => (
                  <StatusBadge
                    status={row.active === "yes" ? "active" : "inactive"}
                  />
                ),
              },
            ]}
            rows={visibleOptions.map((r) => {
              const slot = slotMap.get(String(r.slot_id ?? ""));
              return {
                id: r.id,
                slot: slot ? slotDisplayLabel(slot, true) : r.slot_id,
                optionKey: r.option_key,
                label: r.label_en,
                asset: r.asset_url ? "yes" : "no",
                active: r.is_active === 0 ? "no" : "yes",
              };
            })}
            onRowClick={(row) => {
              const raw = options.find((r) => r.id === row.id);
              if (!raw) return;
              const slotId = String(raw.slot_id ?? "");
              setOptionForm({
                id: String(raw.id ?? ""),
                customId: "",
                slotId,
                optionKey: String(raw.option_key ?? ""),
                labelEn: String(raw.label_en ?? ""),
                labelAr: String(raw.label_ar ?? ""),
                assetUrl: String(raw.asset_url ?? ""),
                metadataJson: String(raw.metadata_json ?? "{}"),
                sortOrder: String(raw.sort_order ?? ""),
                isActive: raw.is_active === 0 ? false : true,
              });
              setFile(null);
              inferOptionMannequin(slotId);
            }}
          />
        </>
      )}
    </div>
  );
}
