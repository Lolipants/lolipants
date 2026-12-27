"use client";

import { useCallback, useEffect, useState } from "react";
import { adminApi } from "@/lib/admin-api";
import { AdminScopes } from "@/lib/types";
import {
  Badge,
  Button,
  CheckboxField,
  DataTable,
  EmptyState,
  ErrorBanner,
  Input,
  PageHeader,
  Panel,
  Select,
  StatusBadge,
} from "@/components/ui";
import { RequireRole } from "@/components/RequireRole";
import { useI18n } from "@/components/I18nProvider";
import { MannequinAssetPreview } from "@/components/MannequinAssetPreview";
import { ConfiguratorCmsPanel } from "@/components/ConfiguratorCmsPanel";
import {
  cmsRowsToMannequins,
  defaultMannequinForGender,
  fallbackMannequins,
  inferGenderLane,
  type MannequinDef,
} from "@/lib/mannequins";
import {
  ACCESSORY_CATEGORIES,
  CANONICAL_GARMENT_TYPES,
  FABRIC_QUALITIES,
  PRESET_REGIONS,
  PRESET_TYPES,
  WEDDING_CATEGORIES,
} from "@/lib/cms-helpers";

const RESOURCES = [
  "fabrics",
  "presets",
  "patterns",
  "design-catalog",
  "wedding-dresses",
  "accessories",
  "configurator",
] as const;

type CmsResource = (typeof RESOURCES)[number];

const UPLOAD_PREVIEW_RESOURCES = new Set<CmsResource>([
  "fabrics",
  "presets",
  "patterns",
  "design-catalog",
  "wedding-dresses",
  "accessories",
]);

const REQUIRED_IMAGE_RESOURCES = new Set<CmsResource>([
  "design-catalog",
  "wedding-dresses",
  "accessories",
]);

const MAX_ADMIN_IMAGE_BYTES = 8 * 1024 * 1024;

type CmsFormState = {
  id: string;
  labelEn: string;
  labelAr: string;
  name: string;
  nameAr: string;
  category: string;
  garmentType: string;
  quality: string;
  presetType: string;
  region: string;
  genderLane: string;
  rentPricePerDay: string;
  salePrice: string;
  insuranceDeposit: string;
  descriptionEn: string;
  descriptionAr: string;
  allowAddon: boolean;
  sortOrder: string;
  imageUrl: string;
  isActive: boolean;
};

const emptyForm: CmsFormState = {
  id: "",
  labelEn: "",
  labelAr: "",
  name: "",
  nameAr: "",
  category: "",
  garmentType: "",
  quality: "standard",
  presetType: "style",
  region: "gulf",
  genderLane: "women",
  rentPricePerDay: "",
  salePrice: "",
  insuranceDeposit: "",
  descriptionEn: "",
  descriptionAr: "",
  allowAddon: false,
  sortOrder: "",
  imageUrl: "",
  isActive: true,
};

export default function AdminCmsPage() {
  const { t, td } = useI18n();
  const [resource, setResource] = useState<CmsResource>(RESOURCES[0]);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [mannequins, setMannequins] =
    useState<MannequinDef[]>(fallbackMannequins);
  const [error, setError] = useState("");
  const [form, setForm] = useState<CmsFormState>(emptyForm);
  const [file, setFile] = useState<File | null>(null);
  const [mannequinId, setMannequinId] = useState("standard_female");
  const [uploading, setUploading] = useState(false);

  const load = useCallback(() => {
    if (resource === "configurator") return;
    setError("");
    adminApi
      .listCms(resource)
      .then(setRows)
      .catch((e: { message?: string }) =>
        setError(e.message ?? t("admin.cms.loadError")),
      );
  }, [resource, t]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    adminApi
      .listCms("mannequins")
      .then((rows) => {
        const parsed = cmsRowsToMannequins(rows);
        setMannequins(parsed.length > 0 ? parsed : fallbackMannequins);
      })
      .catch((e: { message?: string }) =>
        setError(e.message ?? t("admin.cms.mannequinLoadError")),
      );
  }, [t]);

  function resetForm(nextResource: CmsResource = resource) {
    setForm({
      ...emptyForm,
      presetType: nextResource === "patterns" ? "pattern" : "style",
      category:
        nextResource === "wedding-dresses"
          ? "wedding_dress"
          : nextResource === "accessories"
            ? "scarf"
            : "",
    });
    setFile(null);
    setMannequinId(defaultMannequinForGender("women", mannequins));
  }

  function selectResource(next: CmsResource) {
    setResource(next);
    setError("");
    resetForm(next);
  }

  function updateForm(patch: Partial<CmsFormState>) {
    setForm((current) => {
      const next = { ...current, ...patch };
      if (patch.genderLane) {
        setMannequinId(defaultMannequinForGender(patch.genderLane, mannequins));
      }
      return next;
    });
  }

  function onFileChange(next: File) {
    if (!next.type.startsWith("image/")) {
      setError(t("admin.cms.selectImage"));
      return;
    }
    if (next.size > MAX_ADMIN_IMAGE_BYTES) {
      setError(t("admin.cms.imageTooLarge"));
      return;
    }
    setError("");
    setFile(next);
    const lane = inferGenderLane([
      next.name,
      form.genderLane,
      form.category,
      form.garmentType,
      form.labelEn,
      form.name,
    ]);
    updateForm({ genderLane: lane });
  }

  async function confirmUpload(): Promise<string> {
    if (!file) return form.imageUrl;
    setUploading(true);
    try {
      const { url } = await adminApi.uploadCatalogAsset(file, "designs");
      setForm((current) => ({ ...current, imageUrl: url }));
      setFile(null);
      return url;
    } catch (e) {
      setError((e as { message?: string }).message ?? t("admin.news.uploadFailed"));
      return "";
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    try {
      let imageUrl = form.imageUrl;
      if (file) {
        imageUrl = await confirmUpload();
        if (!imageUrl) return;
      }
      if (REQUIRED_IMAGE_RESOURCES.has(resource) && !imageUrl) {
        setError(t("admin.cms.confirmImageBeforeSave"));
        return;
      }
      const body = cmsBody(resource, { ...form, imageUrl });
      if (form.id) {
        await adminApi.updateCms(resource, form.id, body);
      } else {
        await adminApi.createCms(resource, body);
      }
      resetForm();
      load();
    } catch (e) {
      setError((e as { message?: string }).message ?? t("admin.cms.saveFailed"));
    }
  }

  async function removeSelected() {
    if (!form.id || !confirm(t("admin.cms.deleteConfirm").replace("{id}", form.id))) return;
    try {
      await adminApi.deleteCms(resource, form.id);
      resetForm();
      load();
    } catch (e) {
      setError((e as { message?: string }).message ?? t("admin.cms.deleteFailed"));
    }
  }

  function editRow(row: Record<string, unknown>) {
    const lane = inferGenderLane([
      row.gender_lane,
      row.category,
      row.garment_type,
      row.label_en,
      row.name,
    ]);
    const activeVal =
      resource === "fabrics"
        ? row.is_available
        : (row.is_active ?? row.isActive);
    setForm({
      id: String(row.id ?? ""),
      labelEn: String(row.label_en ?? row.name ?? row.labelEn ?? ""),
      labelAr: String(row.label_ar ?? row.name_ar ?? row.labelAr ?? ""),
      name: String(row.name ?? row.name_en ?? ""),
      nameAr: String(row.name_ar ?? ""),
      category: String(row.category ?? row.section_title ?? ""),
      garmentType: String(row.garment_type ?? ""),
      quality: String(row.quality ?? "standard"),
      presetType: String(row.type ?? (resource === "patterns" ? "pattern" : "style")),
      region: String(row.region ?? "gulf"),
      genderLane: String(row.gender_lane ?? lane),
      rentPricePerDay: row.rent_price_per_day != null ? String(row.rent_price_per_day) : "",
      salePrice: row.sale_price != null ? String(row.sale_price) : "",
      insuranceDeposit: row.insurance_deposit != null ? String(row.insurance_deposit) : "",
      descriptionEn: String(row.description_en ?? ""),
      descriptionAr: String(row.description_ar ?? ""),
      allowAddon: row.allow_addon === 1 || row.allow_addon === true,
      sortOrder: row.sort_order != null ? String(row.sort_order) : "",
      imageUrl: String(row.image_url ?? row.swatch_url ?? row.asset_url ?? ""),
      isActive: activeVal === 0 || activeVal === false ? false : true,
    });
    setFile(null);
    setMannequinId(defaultMannequinForGender(lane, mannequins));
  }

  const uploadable = UPLOAD_PREVIEW_RESOURCES.has(resource);

  return (
    <RequireRole role="admin" scope={AdminScopes.cms}>
      <PageHeader title={t("admin.cms.title")} subtitle={t("admin.cms.subtitle")} />
      {error && <ErrorBanner message={error} />}
      <Panel className="mb-5">
        <div className="mb-3">
          <p className="text-sm font-medium text-zinc-200">{t("admin.cms.resourceLibrary")}</p>
          <p className="text-sm text-zinc-500">{t("admin.cms.resourceLibraryDescription")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {RESOURCES.map((r) => (
            <Button
              key={r}
              type="button"
              onClick={() => selectResource(r)}
              variant={resource === r ? "primary" : "secondary"}
            >
              {t(`admin.cms.resources.${r}`, r)}
            </Button>
          ))}
        </div>
      </Panel>

      {resource === "configurator" ? (
        <ConfiguratorCmsPanel mannequins={mannequins} onError={setError} />
      ) : (
        <>
          <Panel className="mb-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
            <div className="grid gap-3 md:grid-cols-2">
              {resource === "fabrics" && (
                <>
                  <Input
                    placeholder={t("admin.cms.nameEn")}
                    value={form.name}
                    onChange={(e) => updateForm({ name: e.target.value, labelEn: e.target.value })}
                  />
                  <Input
                    placeholder={t("admin.cms.nameAr")}
                    value={form.nameAr}
                    onChange={(e) => updateForm({ nameAr: e.target.value, labelAr: e.target.value })}
                  />
                  <Select
                    value={form.quality}
                    onChange={(e) => updateForm({ quality: e.target.value })}
                  >
                    {FABRIC_QUALITIES.map((q) => (
                      <option key={q} value={q}>
                        {td("fabrics", q)}
                      </option>
                    ))}
                  </Select>
                  <Input
                    list="cms-garment-types"
                    placeholder={t("admin.cms.garmentType")}
                    value={form.garmentType}
                    onChange={(e) => updateForm({ garmentType: e.target.value })}
                  />
                </>
              )}

              {(resource === "presets" || resource === "patterns") && (
                <>
                  <Input
                    placeholder={t("admin.cms.nameEn")}
                    value={form.name}
                    onChange={(e) => updateForm({ name: e.target.value, labelEn: e.target.value })}
                  />
                  <Input
                    placeholder={t("admin.cms.nameAr")}
                    value={form.nameAr}
                    onChange={(e) => updateForm({ nameAr: e.target.value, labelAr: e.target.value })}
                  />
                  {resource === "presets" && (
                    <Select
                      value={form.presetType}
                      onChange={(e) => updateForm({ presetType: e.target.value })}
                    >
                      {PRESET_TYPES.map((pt) => (
                        <option key={pt} value={pt}>
                          {pt}
                        </option>
                      ))}
                    </Select>
                  )}
                  <Select
                    value={form.region}
                    onChange={(e) => updateForm({ region: e.target.value })}
                  >
                    {PRESET_REGIONS.map((reg) => (
                      <option key={reg} value={reg}>
                        {reg}
                      </option>
                    ))}
                  </Select>
                  <Input
                    list="cms-garment-types"
                    placeholder={t("admin.cms.garmentType")}
                    value={form.garmentType}
                    onChange={(e) => updateForm({ garmentType: e.target.value })}
                  />
                </>
              )}

              {resource === "design-catalog" && (
                <>
                  <Input
                    placeholder={t("admin.cms.labelEn")}
                    value={form.labelEn}
                    onChange={(e) => updateForm({ labelEn: e.target.value })}
                  />
                  <Input
                    placeholder={t("admin.cms.labelAr")}
                    value={form.labelAr}
                    onChange={(e) => updateForm({ labelAr: e.target.value })}
                  />
                  <Input
                    placeholder={t("admin.cms.category")}
                    value={form.category}
                    onChange={(e) => updateForm({ category: e.target.value })}
                  />
                  <Input
                    list="cms-garment-types"
                    placeholder={t("admin.cms.garmentType")}
                    value={form.garmentType}
                    onChange={(e) => updateForm({ garmentType: e.target.value })}
                  />
                  <Select
                    value={form.genderLane}
                    onChange={(e) => updateForm({ genderLane: e.target.value })}
                  >
                    <option value="women">{t("admin.cms.women")}</option>
                    <option value="men">{t("admin.cms.men")}</option>
                    <option value="kids">{t("admin.cms.kids")}</option>
                    <option value="">{t("admin.cms.allLanes")}</option>
                  </Select>
                  <Input
                    placeholder={t("admin.cms.sortOrder")}
                    value={form.sortOrder}
                    onChange={(e) => updateForm({ sortOrder: e.target.value })}
                  />
                </>
              )}

              {resource === "wedding-dresses" && (
                <>
                  <Input
                    placeholder={t("admin.cms.labelEn")}
                    value={form.labelEn}
                    onChange={(e) => updateForm({ labelEn: e.target.value })}
                  />
                  <Input
                    placeholder={t("admin.cms.labelAr")}
                    value={form.labelAr}
                    onChange={(e) => updateForm({ labelAr: e.target.value })}
                  />
                  <Select
                    value={form.category || "wedding_dress"}
                    onChange={(e) => updateForm({ category: e.target.value })}
                  >
                    {WEDDING_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </Select>
                  <Input
                    placeholder={t("admin.cms.rentPricePerDay")}
                    type="number"
                    value={form.rentPricePerDay}
                    onChange={(e) => updateForm({ rentPricePerDay: e.target.value })}
                  />
                  <Input
                    placeholder={t("admin.cms.salePrice")}
                    type="number"
                    value={form.salePrice}
                    onChange={(e) => updateForm({ salePrice: e.target.value })}
                  />
                  <Input
                    placeholder={t("admin.cms.insuranceDeposit")}
                    type="number"
                    value={form.insuranceDeposit}
                    onChange={(e) => updateForm({ insuranceDeposit: e.target.value })}
                  />
                  <Input
                    placeholder={t("admin.cms.sortOrder")}
                    value={form.sortOrder}
                    onChange={(e) => updateForm({ sortOrder: e.target.value })}
                  />
                </>
              )}

              {resource === "accessories" && (
                <>
                  <Input
                    placeholder={t("admin.cms.labelEn")}
                    value={form.labelEn}
                    onChange={(e) => updateForm({ labelEn: e.target.value })}
                  />
                  <Input
                    placeholder={t("admin.cms.labelAr")}
                    value={form.labelAr}
                    onChange={(e) => updateForm({ labelAr: e.target.value })}
                  />
                  <Select
                    value={form.category || "scarf"}
                    onChange={(e) => updateForm({ category: e.target.value })}
                  >
                    {ACCESSORY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </Select>
                  <Input
                    placeholder={t("admin.cms.salePrice")}
                    type="number"
                    value={form.salePrice}
                    onChange={(e) => updateForm({ salePrice: e.target.value })}
                  />
                  <Input
                    placeholder={t("admin.cms.descriptionEn")}
                    value={form.descriptionEn}
                    onChange={(e) => updateForm({ descriptionEn: e.target.value })}
                  />
                  <Input
                    placeholder={t("admin.cms.descriptionAr")}
                    value={form.descriptionAr}
                    onChange={(e) => updateForm({ descriptionAr: e.target.value })}
                  />
                  <Input
                    placeholder={t("admin.cms.sortOrder")}
                    value={form.sortOrder}
                    onChange={(e) => updateForm({ sortOrder: e.target.value })}
                  />
                  <div className="flex items-center">
                    <CheckboxField
                      label={t("admin.cms.allowAddon")}
                      checked={form.allowAddon}
                      onChange={(checked) => updateForm({ allowAddon: checked })}
                    />
                  </div>
                </>
              )}

              <datalist id="cms-garment-types">
                <option value="all" />
                {CANONICAL_GARMENT_TYPES.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>

              <div className="flex items-center md:col-span-2">
                <CheckboxField
                  label={
                    resource === "fabrics"
                      ? t("admin.cms.available")
                      : t("common.active")
                  }
                  checked={form.isActive}
                  onChange={(checked) => updateForm({ isActive: checked })}
                />
              </div>

              <div className="flex flex-wrap gap-2 md:col-span-2">
                <Button type="button" onClick={() => void save()} disabled={uploading}>
                  {form.id ? t("admin.users.saveChanges") : t("admin.cms.createRow")}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => resetForm()}
                  disabled={uploading}
                >
                  {t("admin.cms.reset")}
                </Button>
                {form.id && (
                  <Button
                    type="button"
                    variant="danger"
                    onClick={() => void removeSelected()}
                    disabled={uploading}
                  >
                    {t("admin.cms.deleteSelected")}
                  </Button>
                )}
              </div>
            </div>
            {uploadable ? (
              <MannequinAssetPreview
                file={file}
                existingUrl={form.imageUrl}
                mannequinId={mannequinId}
                mannequins={mannequins}
                onMannequinChange={setMannequinId}
                onFileChange={onFileChange}
                onClear={() => {
                  setFile(null);
                  updateForm({ imageUrl: "" });
                }}
                onConfirm={() => void confirmUpload()}
                uploadConfirmed={!file && form.imageUrl.length > 0}
                uploading={uploading}
                layerPreview={false}
              />
            ) : (
              <EmptyState
                title={t("admin.cms.noPreview")}
                description={t("admin.cms.noPreviewDescription")}
              />
            )}
          </Panel>

          <DataTable
            emptyTitle={t("admin.cms.emptyTitle")}
            emptyDescription={t("admin.cms.emptyDescription")}
            columns={[
              { key: "id", label: t("admin.common.id") },
              { key: "label", label: t("admin.cms.label") },
              { key: "detail", label: t("admin.cms.garmentColumn") },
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
            rows={rows.map((r) => {
              const activeVal =
                resource === "fabrics"
                  ? r.is_available
                  : (r.is_active ?? r.isActive);
              return {
                id: r.id,
                label: r.label_en ?? r.name ?? r.name_en ?? r.labelEn,
                detail: r.garment_type ?? r.category ?? r.section_title ?? "—",
                asset: r.image_url ?? r.swatch_url ?? r.asset_url ? "yes" : "no",
                active: activeVal === 0 || activeVal === false ? "no" : "yes",
              };
            })}
            onRowClick={(row) => editRow(rows.find((r) => r.id === row.id) ?? row)}
          />
        </>
      )}
    </RequireRole>
  );
}

function optionalNumber(raw: string): number | undefined {
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) ? n : undefined;
}

function cmsBody(resource: CmsResource, form: CmsFormState): Record<string, unknown> {
  const sortOrder = Number.parseInt(form.sortOrder, 10);
  const activeFlag = form.isActive ? 1 : 0;

  switch (resource) {
    case "fabrics":
      return {
        name: form.name.trim(),
        name_ar: form.nameAr.trim(),
        quality: form.quality.trim() || "standard",
        garment_type: form.garmentType.trim() || "all",
        is_available: activeFlag,
        ...(form.imageUrl ? { swatch_url: form.imageUrl } : {}),
      };
    case "presets":
      return {
        type: form.presetType.trim() || "style",
        name: form.name.trim(),
        name_ar: form.nameAr.trim(),
        garment_type: form.garmentType.trim() || null,
        region: form.region.trim() || null,
        ...(form.imageUrl ? { image_url: form.imageUrl } : {}),
        is_active: activeFlag,
      };
    case "patterns":
      return {
        type: "pattern",
        name: form.name.trim(),
        name_ar: form.nameAr.trim(),
        garment_type: form.garmentType.trim() || null,
        region: form.region.trim() || null,
        ...(form.imageUrl ? { image_url: form.imageUrl } : {}),
        is_active: activeFlag,
      };
    case "design-catalog":
      return {
        section_title: form.category.trim() || "Admin uploads",
        label_en: form.labelEn.trim(),
        label_ar: form.labelAr.trim(),
        garment_type: form.garmentType.trim() || null,
        gender_lane: form.genderLane.trim() || null,
        image_url: form.imageUrl,
        is_active: activeFlag,
        ...(Number.isFinite(sortOrder) ? { sort_order: sortOrder } : {}),
      };
    case "wedding-dresses": {
      const rent = optionalNumber(form.rentPricePerDay);
      const sale = optionalNumber(form.salePrice);
      const deposit = optionalNumber(form.insuranceDeposit);
      return {
        label_en: form.labelEn.trim(),
        label_ar: form.labelAr.trim(),
        category: form.category.trim() || "wedding_dress",
        image_url: form.imageUrl,
        ...(rent !== undefined ? { rent_price_per_day: rent } : {}),
        ...(sale !== undefined ? { sale_price: sale } : {}),
        ...(deposit !== undefined ? { insurance_deposit: deposit } : {}),
        is_active: activeFlag,
        ...(Number.isFinite(sortOrder) ? { sort_order: sortOrder } : {}),
      };
    }
    case "accessories": {
      const sale = optionalNumber(form.salePrice);
      return {
        label_en: form.labelEn.trim(),
        label_ar: form.labelAr.trim(),
        category: form.category.trim() || "scarf",
        image_url: form.imageUrl,
        ...(sale !== undefined ? { sale_price: sale } : {}),
        ...(form.descriptionEn.trim() ? { description_en: form.descriptionEn.trim() } : {}),
        ...(form.descriptionAr.trim() ? { description_ar: form.descriptionAr.trim() } : {}),
        allow_addon: form.allowAddon ? 1 : 0,
        is_active: activeFlag,
        ...(Number.isFinite(sortOrder) ? { sort_order: sortOrder } : {}),
      };
    }
    default:
      return {};
  }
}
