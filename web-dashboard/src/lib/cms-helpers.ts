export const CANONICAL_GARMENT_TYPES = [
  "abaya",
  "dress",
  "skirt",
  "pants",
  "trousers",
  "thobe",
  "shirt",
  "jacket",
  "suit",
  "kaftan",
  "bisht",
  "jubbah",
  "kandura",
  "tshirt",
  "polo",
  "hoodie",
  "longsleeve",
  "jumpsuit",
] as const;

export const CONFIGURATOR_REGION_TAGS = [
  "women",
  "men",
  "unisex",
  "modest",
  "western",
  "casual",
] as const;

export const SUGGESTED_SLOT_KEYS = [
  "silhouette",
  "waistband",
  "hem_length",
  "leg_cut",
  "waist_rise",
  "hem_cuff",
  "bodice",
  "sleeve",
  "sleeve_length",
  "skirt",
  "waistline",
  "collar_style",
  "closure",
  "overlay_panel",
  "detail",
  "pocket",
] as const;

export const FABRIC_QUALITIES = ["standard", "premium", "suit_grade"] as const;
export const PRESET_TYPES = ["style", "casual", "pattern", "fabric"] as const;
export const PRESET_REGIONS = ["gulf", "levant", "maghreb", "modern", "casual"] as const;
export const WEDDING_CATEGORIES = ["wedding_dress", "bridesmaid"] as const;
export const ACCESSORY_CATEGORIES = ["scarf", "bag", "jewellery", "other"] as const;

export type TintRole = "primary" | "accent" | "none";

export type OptionMetadataFields = {
  layerZ: number;
  tintRole: TintRole;
  skipLayerRender: boolean;
  requiresSleeveless: boolean;
  assetPath: string;
};

export function parseJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  if (!trimmed) return {};
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export function parseJsonStringArray(raw: string): string[] | null {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed.map((item) => String(item).trim()).filter((item) => item.length > 0);
  } catch {
    return null;
  }
}

export function extractOptionMetadataFields(raw: string): OptionMetadataFields {
  const obj = parseJsonObject(raw) ?? {};
  const layerZRaw = Number(obj.layerZ);
  const tintRaw = String(obj.tintRole ?? "primary").toLowerCase();
  const tintRole: TintRole =
    tintRaw === "accent" || tintRaw === "none" ? tintRaw : "primary";
  return {
    layerZ: Number.isFinite(layerZRaw) ? Math.trunc(layerZRaw) : 1,
    tintRole,
    skipLayerRender: obj.skipLayerRender === true,
    requiresSleeveless: obj.requiresSleeveless === true,
    assetPath: typeof obj.assetPath === "string" ? obj.assetPath : "",
  };
}

export function patchOptionMetadataJson(
  raw: string,
  patch: Partial<OptionMetadataFields>,
): string {
  const base = parseJsonObject(raw) ?? {};
  const next: Record<string, unknown> = { ...base };
  if (patch.layerZ !== undefined) {
    next.layerZ = patch.layerZ;
  }
  if (patch.tintRole !== undefined) {
    next.tintRole = patch.tintRole;
  }
  if (patch.skipLayerRender !== undefined) {
    if (patch.skipLayerRender) {
      next.skipLayerRender = true;
    } else {
      delete next.skipLayerRender;
    }
  }
  if (patch.requiresSleeveless !== undefined) {
    if (patch.requiresSleeveless) {
      next.requiresSleeveless = true;
    } else {
      delete next.requiresSleeveless;
    }
  }
  if (patch.assetPath !== undefined) {
    const trimmed = patch.assetPath.trim();
    if (trimmed) {
      next.assetPath = trimmed;
    } else {
      delete next.assetPath;
    }
  }
  return JSON.stringify(next);
}

export type CmsTemplateFormState = {
  id: string;
  customId: string;
  nameEn: string;
  nameAr: string;
  garmentType: string;
  regionTag: string;
  requiredSlotKeysJson: string;
  sortOrder: string;
  isActive: boolean;
};

export type CmsSlotFormState = {
  id: string;
  customId: string;
  templateId: string;
  slotKey: string;
  titleEn: string;
  titleAr: string;
  sortOrder: string;
  isActive: boolean;
};

export type CmsOptionFormState = {
  id: string;
  customId: string;
  slotId: string;
  optionKey: string;
  labelEn: string;
  labelAr: string;
  assetUrl: string;
  metadataJson: string;
  sortOrder: string;
  isActive: boolean;
};

export function buildTemplatePayload(form: CmsTemplateFormState): Record<string, unknown> {
  const sortOrder = Number.parseInt(form.sortOrder, 10);
  return {
    ...(!form.id && form.customId.trim() ? { id: form.customId.trim() } : {}),
    name_en: form.nameEn.trim(),
    name_ar: form.nameAr.trim(),
    garment_type: form.garmentType.trim() || "abaya",
    region_tag: form.regionTag.trim() || "modest",
    required_slot_keys: form.requiredSlotKeysJson.trim() || "[]",
    is_active: form.isActive ? 1 : 0,
    ...(Number.isFinite(sortOrder) ? { sort_order: sortOrder } : {}),
  };
}

export function buildSlotPayload(form: CmsSlotFormState): Record<string, unknown> {
  const sortOrder = Number.parseInt(form.sortOrder, 10);
  return {
    ...(!form.id && form.customId.trim() ? { id: form.customId.trim() } : {}),
    template_id: form.templateId.trim(),
    slot_key: form.slotKey.trim(),
    title_en: form.titleEn.trim(),
    title_ar: form.titleAr.trim(),
    is_active: form.isActive ? 1 : 0,
    ...(Number.isFinite(sortOrder) ? { sort_order: sortOrder } : {}),
  };
}

export function buildOptionPayload(form: CmsOptionFormState): Record<string, unknown> {
  const sortOrder = Number.parseInt(form.sortOrder, 10);
  return {
    ...(!form.id && form.customId.trim() ? { id: form.customId.trim() } : {}),
    slot_id: form.slotId.trim(),
    option_key: form.optionKey.trim(),
    label_en: form.labelEn.trim(),
    label_ar: form.labelAr.trim(),
    asset_url: form.assetUrl.trim() || null,
    metadata_json: form.metadataJson.trim() || "{}",
    is_active: form.isActive ? 1 : 0,
    ...(Number.isFinite(sortOrder) ? { sort_order: sortOrder } : {}),
  };
}
