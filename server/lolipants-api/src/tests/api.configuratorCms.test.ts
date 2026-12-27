import { beforeEach, describe, expect, it } from "vitest";
import app from "../index";

type Row = Record<string, unknown>;

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  admin_scopes: string | null;
  banned_at: string | null;
};

class MockPreparedStatement {
  constructor(
    private readonly db: MockDb,
    private readonly sql: string,
    private binds: unknown[] = [],
  ) {}

  bind(...values: unknown[]) {
    this.binds = values;
    return this;
  }

  async all<T = Row>() {
    return { results: this.db.select(this.sql, this.binds) as T[] };
  }

  async first<T>() {
    return this.db.first(this.sql, this.binds) as T | null;
  }

  async run() {
    const meta = this.db.run(this.sql, this.binds) ?? { changes: 0 };
    return { success: true, meta };
  }
}

class MockDb {
  users = new Map<string, UserRow>();
  templates = new Map<string, Row>();
  slots = new Map<string, Row>();
  options = new Map<string, Row>();

  prepare(sql: string) {
    return new MockPreparedStatement(this, sql);
  }

  select(sql: string, binds: unknown[]): Row[] {
    if (sql.includes("FROM configurator_templates") && sql.includes("WHERE is_active = 1")) {
      return [...this.templates.values()].filter((t) => t.is_active === 1);
    }
    if (sql.includes("FROM configurator_templates")) {
      return [...this.templates.values()];
    }
    if (sql.includes("FROM configurator_slots s") && sql.includes("INNER JOIN configurator_templates")) {
      return [...this.slots.values()].filter((s) => {
        const tpl = this.templates.get(String(s.template_id));
        return s.is_active === 1 && tpl?.is_active === 1;
      });
    }
    if (sql.includes("FROM configurator_slots WHERE template_id = ?")) {
      const tplId = String(binds[0] ?? "");
      return [...this.slots.values()].filter((s) => s.template_id === tplId);
    }
    if (sql.includes("FROM configurator_slots")) {
      return [...this.slots.values()];
    }
    if (sql.includes("FROM configurator_options o") && sql.includes("WHERE s.template_id = ?")) {
      const tplId = String(binds[0] ?? "");
      const slotIds = new Set(
        [...this.slots.values()]
          .filter((s) => s.template_id === tplId)
          .map((s) => String(s.id)),
      );
      return [...this.options.values()].filter((o) => slotIds.has(String(o.slot_id)));
    }
    if (sql.includes("FROM configurator_options o") && sql.includes("INNER JOIN configurator_slots")) {
      return [...this.options.values()].filter((o) => {
        const slot = this.slots.get(String(o.slot_id));
        const tpl = slot ? this.templates.get(String(slot.template_id)) : undefined;
        return o.is_active === 1 && slot?.is_active === 1 && tpl?.is_active === 1;
      });
    }
    if (sql.includes("FROM configurator_options WHERE slot_id = ?")) {
      const slotId = String(binds[0] ?? "");
      return [...this.options.values()].filter((o) => o.slot_id === slotId);
    }
    if (sql.includes("FROM configurator_options")) {
      return [...this.options.values()];
    }
    return [];
  }

  first(sql: string, binds: unknown[]): Row | null {
    if (sql.includes("FROM users WHERE id = ?")) {
      const user = this.users.get(String(binds[0] ?? ""));
      if (!user) return null;
      return { ...user };
    }
    if (sql.includes("FROM configurator_templates WHERE id = ?")) {
      return this.templates.get(String(binds[0] ?? "")) ?? null;
    }
    if (sql.includes("FROM configurator_slots WHERE id = ?")) {
      return this.slots.get(String(binds[0] ?? "")) ?? null;
    }
    if (sql.includes("FROM configurator_options WHERE id = ?")) {
      return this.options.get(String(binds[0] ?? "")) ?? null;
    }
    return null;
  }

  run(sql: string, binds: unknown[]): { changes: number } {
    if (sql.startsWith("INSERT INTO configurator_templates")) {
      const row = mapColumns(sql, binds);
      this.templates.set(String(row.id), { is_active: 1, sort_order: 0, ...row });
      return { changes: 1 };
    }
    if (sql.startsWith("INSERT INTO configurator_slots")) {
      const row = mapColumns(sql, binds);
      this.slots.set(String(row.id), { is_active: 1, sort_order: 0, ...row });
      return { changes: 1 };
    }
    if (sql.startsWith("INSERT INTO configurator_options")) {
      const row = mapColumns(sql, binds);
      this.options.set(String(row.id), { is_active: 1, sort_order: 0, ...row });
      return { changes: 1 };
    }
    return { changes: 0 };
  }
}

function mapColumns(sql: string, binds: unknown[]): Row {
  const match = /\(([^)]+)\)\s+VALUES/i.exec(sql);
  const cols = match ? match[1]!.split(",").map((c) => c.trim()) : [];
  const row: Row = {};
  cols.forEach((col, i) => {
    row[col] = binds[i] ?? null;
  });
  return row;
}

const mockDb = new MockDb();

const env = {
  DB: mockDb as unknown as D1Database,
  R2: { put: async () => undefined } as unknown as R2Bucket,
  AUTH_SERVICE: {
    fetch: async (req: Request) => {
      const token = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
      if (token !== "admin-cms-token") return new Response("unauthorized", { status: 401 });
      return new Response(
        JSON.stringify({
          user: { id: "admin-1", role: "admin", name: "CMS", email: "cms@example.com" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
  } as Fetcher,
  BETTER_AUTH_BASE_URL: "https://auth.local",
  INTERNAL_SYNC_SECRET: "test-sync",
  ENVIRONMENT: "test",
} as unknown as Parameters<typeof app.fetch>[1];

async function apiReq(method: string, path: string, body?: unknown) {
  const headers = new Headers({ Authorization: "Bearer admin-cms-token" });
  if (body !== undefined) headers.set("Content-Type", "application/json");
  return app.fetch(
    new Request(`http://local${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
    env,
    {} as ExecutionContext,
  );
}

describe("configurator CMS CRUD and templates feed", () => {
  beforeEach(() => {
    mockDb.users.clear();
    mockDb.templates.clear();
    mockDb.slots.clear();
    mockDb.options.clear();
    mockDb.users.set("admin-1", {
      id: "admin-1",
      name: "CMS",
      email: "cms@example.com",
      role: "admin",
      admin_scopes: JSON.stringify(["cms"]),
      banned_at: null,
    });
  });

  it("rejects invalid custom slug ids and malformed JSON fields", async () => {
    const badId = await apiReq("POST", "/admin/cms/configurator/configurator_templates", {
      id: "Invalid Slug!",
      name_en: "Skirt",
      name_ar: "تنورة",
      garment_type: "skirt",
    });
    expect(badId.status).toBe(400);

    const badReqSlots = await apiReq("POST", "/admin/cms/configurator/configurator_templates", {
      id: "womens_skirt_v1",
      name_en: "Skirt",
      name_ar: "تنورة",
      required_slot_keys: "{not-an-array}",
    });
    expect(badReqSlots.status).toBe(400);
  });

  it("creates skirt template, slots, and options and serves them in /configurator/templates", async () => {
    const tplRes = await apiReq("POST", "/admin/cms/configurator/configurator_templates", {
      id: "womens_skirt_v1",
      name_en: "Women's skirt",
      name_ar: "تنورة نسائية",
      garment_type: "skirt",
      region_tag: "women",
      required_slot_keys: ["silhouette"],
      is_active: 1,
    });
    expect(tplRes.status).toBe(201);
    const tpl = (await tplRes.json()) as Row;
    expect(tpl.id).toBe("womens_skirt_v1");

    const slotRes = await apiReq("POST", "/admin/cms/configurator/configurator_slots", {
      id: "slot_skirt_sil",
      template_id: "womens_skirt_v1",
      slot_key: "silhouette",
      title_en: "Silhouette",
      title_ar: "القصة",
      is_active: 1,
    });
    expect(slotRes.status).toBe(201);

    const optRes = await apiReq("POST", "/admin/cms/configurator/configurator_options", {
      id: "opt_skirt_pleated",
      slot_id: "slot_skirt_sil",
      option_key: "pleated",
      label_en: "Pleated",
      label_ar: "بكسرات",
      metadata_json: { layerZ: 1, tintRole: "primary" },
      is_active: 1,
    });
    expect(optRes.status).toBe(201);

    const filteredOpts = await apiReq(
      "GET",
      "/admin/cms/configurator/configurator_options?templateId=womens_skirt_v1",
    );
    expect(filteredOpts.status).toBe(200);
    const filteredList = (await filteredOpts.json()) as Row[];
    expect(filteredList).toHaveLength(1);

    const publicFeed = await apiReq("GET", "/configurator/templates");
    expect(publicFeed.status).toBe(200);
    const feed = (await publicFeed.json()) as Array<{
      id: string;
      garmentType: string;
      slots: Array<{ slotKey: string; options: Array<{ optionKey: string }> }>;
    }>;
    expect(feed).toHaveLength(1);
    expect(feed[0]?.garmentType).toBe("skirt");
    expect(feed[0]?.slots[0]?.options[0]?.optionKey).toBe("pleated");
  });
});
