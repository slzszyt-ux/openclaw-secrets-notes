// openclaw-plugin-secrets-notes (gateway side)
// Control UI 原生 bundle 版：备注/分组 sidecar 数据服务 + 密钥列表合并由 UI 侧直接调
// secrets.store.list（operator RPC）。密钥本体增删改也由 UI 直调原生方法，本进程不碰 store。
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";

const PLUGIN_ID = "secrets-notes";
// 官方密钥名称规则（gateway-protocol SecretStoreNameSchema），与 UI 侧保持一致
const NAME_RE = /^[A-Z][A-Z0-9_]{0,127}$/;
const GROUP_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

// env 值安全读取（operator.admin RPC）：仅当主人面板主动请求时，由网关进程内 readOnly 直读
// env 条目明文。secret-kind 物理不可读（网关从不返回），任何开关都无法揭示。
// 与原生密钥页编辑 env 时回显原值的行为同级；用途限定为本面板的值列显隐。
let cachedEnvDbPath;
function openStoreDb() {
  if (cachedEnvDbPath) return new DatabaseSync(cachedEnvDbPath, { readOnly: true });
  const home = os.homedir();
  const stateDir = process.env.OPENCLAW_STATE_DIR || path.join(home, ".openclaw");
  const candidates = [
    path.join(stateDir, "state", "openclaw.sqlite"),
    path.join(stateDir, "openclaw.sqlite"),
    path.join(home, ".openclaw", "state", "openclaw.sqlite"),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.statSync(candidate).size === 0) continue;
      const db = new DatabaseSync(candidate, { readOnly: true });
      const has = db
        .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='secret_store_entries'")
        .get();
      if (has) {
        cachedEnvDbPath = candidate;
        return db;
      }
      db.close();
    } catch {}
  }
  throw new Error("secret store database not found");
}

function readEnvValues() {
  const db = openStoreDb();
  try {
    return db
      .prepare(
        `SELECT name, value FROM secret_store_entries
         WHERE scope_kind = 'team' AND kind = 'env' AND deleted_at_ms IS NULL`,
      )
      .all()
      .reduce((map, row) => {
        map[row.name] = row.value;
        return map;
      }, {});
  } finally {
    db.close();
  }
}

/** 隐藏模式下的脱敏预览：首尾各留 4 位，中间用 • 代替；短值只留首 2 位。浏览器在未揭示时只拿到这个。 */
function maskValue(value) {
  const s = String(value ?? "");
  if (s.length <= 8) return s.length <= 2 ? "••••" : s.slice(0, 2) + "•".repeat(Math.max(4, s.length - 2));
  return s.slice(0, 4) + "•".repeat(Math.min(12, Math.max(4, s.length - 8))) + s.slice(-4);
}

function readEnvPreviews() {
  const values = readEnvValues();
  const out = {};
  for (const [name, value] of Object.entries(values)) out[name] = maskValue(value);
  return out;
}
const MAX_NOTE_CHARS = 2000;
const MAX_GROUP_NAME_CHARS = 60;
const MAX_BODY_BYTES = 256 * 1024;

function stateDir() {
  return process.env.OPENCLAW_STATE_DIR || path.join(os.homedir(), ".openclaw");
}

function dataDir() {
  return path.join(stateDir(), "plugins", PLUGIN_ID);
}

function dataFilePath() {
  return path.join(dataDir(), "data.json");
}

function legacyFilePath() {
  return path.join(stateDir(), "secrets-notes.json");
}

function emptyData() {
  return { version: 2, entries: {}, groups: [] };
}

function normalizeData(parsed) {
  const data = emptyData();
  if (!parsed || typeof parsed !== "object") return data;
  if (parsed.entries && typeof parsed.entries === "object") {
    for (const [name, value] of Object.entries(parsed.entries)) {
      if (!NAME_RE.test(name) || !value || typeof value !== "object") continue;
      const entry = {};
      if (typeof value.note === "string" && value.note.length <= MAX_NOTE_CHARS) {
        entry.note = value.note;
      }
      if (typeof value.updated_at === "string") entry.updated_at = value.updated_at;
      if (typeof value.group === "string" && GROUP_ID_RE.test(value.group)) {
        entry.group = value.group;
      }
      if (Object.keys(entry).length) data.entries[name] = entry;
    }
  }
  if (Array.isArray(parsed.groups)) {
    const seen = new Set();
    for (const group of parsed.groups) {
      if (!group || typeof group !== "object") continue;
      const id = typeof group.id === "string" ? group.id : "";
      const name = typeof group.name === "string" ? group.name.slice(0, MAX_GROUP_NAME_CHARS) : "";
      if (!GROUP_ID_RE.test(id) || !name || seen.has(id)) continue;
      seen.add(id);
      data.groups.push({
        id,
        name,
        order: Number.isFinite(group.order) ? group.order : data.groups.length,
        collapsed: group.collapsed === true,
      });
    }
    data.groups.sort((a, b) => a.order - b.order);
  }
  return data;
}

function readData() {
  const file = dataFilePath();
  try {
    return normalizeData(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch {
    /* fall through to legacy migration */
  }
  // 一次性迁移：v1 备注文件（仅 entries.note）→ v2 数据文件；旧文件保留不动。
  try {
    const legacy = JSON.parse(fs.readFileSync(legacyFilePath(), "utf8"));
    const migrated = emptyData();
    for (const [name, value] of Object.entries(legacy || {})) {
      if (!value || typeof value !== "object") continue;
      migrated.entries[name] = {
        ...(typeof value.note === "string" ? { note: value.note } : {}),
        ...(typeof value.updated_at === "string" ? { updated_at: value.updated_at } : {}),
      };
    }
    writeData(migrated);
    return migrated;
  } catch {
    return emptyData();
  }
}

function writeData(data) {
  fs.mkdirSync(dataDir(), { recursive: true });
  const file = dataFilePath();
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n");
  fs.renameSync(tmp, file);
}

function jsonOf(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

export default definePluginEntry({
  id: PLUGIN_ID,
  name: "Secrets Notes",
  description: "Secret store notes, groups and full key management panel for the Control UI",
  register(api) {
    api.registerGatewayMethod(
      "secretsNotes.readEnvPreviews",
      async () => {
        try {
          return { ok: true, previews: readEnvPreviews() };
        } catch (error) {
          return { ok: false, previews: {}, error: error.message };
        }
      },
      { scope: "operator.read" },
    );
    api.registerGatewayMethod(
      "secretsNotes.readEnvValues",
      async () => {
        try {
          return { ok: true, values: readEnvValues() };
        } catch (error) {
          return { ok: false, values: {}, error: error.message };
        }
      },
      { scope: "operator.admin" },
    );
    api.registerGatewayMethod(
      "secretsNotes.data",
      async () => {
        const data = readData();
        return { ok: true, entries: data.entries, groups: data.groups };
      },
      { scope: "operator.read" },
    );

    api.registerGatewayMethod(
      "secretsNotes.write",
      async ({ params, respond }) => {
        const op = params?.op;
        const data = readData();
        const now = new Date().toISOString();
        try {
          if (op === "note") {
            const name = String(params.name ?? "");
            const note = typeof params.note === "string" ? params.note.trim() : "";
            if (!NAME_RE.test(name)) throw new Error("invalid entry name");
            if (note.length > MAX_NOTE_CHARS) throw new Error("note too long");
            if (note.length === 0) delete data.entries[name];
            else {
              data.entries[name] = {
                ...data.entries[name],
                note,
                updated_at: now,
              };
            }
          } else if (op === "entry.group") {
            const name = String(params.name ?? "");
            const group = typeof params.group === "string" ? params.group : "";
            if (!NAME_RE.test(name)) throw new Error("invalid entry name");
            if (group !== "" && !GROUP_ID_RE.test(group)) throw new Error("invalid group id");
            if (!data.entries[name]) data.entries[name] = {};
            if (group === "") delete data.entries[name].group;
            else data.entries[name].group = group;
            if (Object.keys(data.entries[name]).length === 0) delete data.entries[name];
          } else if (op === "group.save") {
            const id = String(params.id ?? "");
            const name = typeof params.name === "string" ? params.name.trim() : "";
            if (!GROUP_ID_RE.test(id)) throw new Error("invalid group id");
            if (!name || name.length > MAX_GROUP_NAME_CHARS) throw new Error("invalid group name");
            const existing = data.groups.find((g) => g.id === id);
            if (existing) existing.name = name;
            else data.groups.push({ id, name, order: data.groups.length, collapsed: false });
          } else if (op === "group.remove") {
            const id = String(params.id ?? "");
            data.groups = data.groups.filter((g) => g.id !== id);
            for (const entry of Object.values(data.entries)) {
              if (entry.group === id) delete entry.group;
            }
          } else if (op === "group.setCollapsed") {
            const id = String(params.id ?? "");
            const collapsed = params.collapsed === true;
            const group = data.groups.find((g) => g.id === id);
            if (group) group.collapsed = collapsed;
          } else {
            throw new Error("unknown op");
          }
          writeData(data);
          respond(true, { ok: true });
        } catch (error) {
          respond(false, { ok: false, error: error.message });
        }
      },
      { scope: "operator.admin" },
    );

    api.logger?.info?.(`[${PLUGIN_ID}] gateway methods registered (native bundle UI, env read enabled)`);
  },
});

// build: eye-toggle value column (force asset rebuild)
