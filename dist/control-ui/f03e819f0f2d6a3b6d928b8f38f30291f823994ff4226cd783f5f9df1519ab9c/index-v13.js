// secrets-notes Control UI native bundle — self-contained ESM, no external imports.
// Entry contract: export default defineControlUiPlugin({ id, activate(host) }).
// defineControlUiPlugin is an identity marker in the host SDK; inlined here because
// the host requires every bundle import to resolve inside the plugin asset prefix.

const plugin = { id: "secrets-notes", activate: undefined };
function defineControlUiPlugin(p) {
  return p;
}

// 官方密钥名称规则（gateway-protocol SecretStoreNameSchema）：大写字母开头，仅大写字母/数字/下划线。
const NAME_RE = /^[A-Z][A-Z0-9_]{0,127}$/;

/** 输入即规范化：小写转大写，中横线转下划线（与官方规则对齐）。 */
function normalizeName(raw) {
  return String(raw ?? "")
    .toUpperCase()
    .replace(/-/g, "_");
}

const I18N = {
  zh: {
    title: "密钥备注看板",
    search: "搜索名称/备注…",
    missOnly: "只看缺备注",
    reload: "刷新",
    count: (total, missing) => `共 ${total} 条，缺备注 ${missing} 条`,
    notePlaceholder: "补个备注：用途 / 消费者 / 出处…",
    save: "保存",
    saveNotes: (n) => `保存备注（${n}）`,
    savedAll: (n) => `已保存 ${n} 条备注`,
    noDrafts: "没有待保存的备注",
    saved: "已保存",
    saveFailed: "保存失败",
    loadFailed: "加载失败",
    loading: "加载中…",
    empty: "没有匹配的条目",
    add: "添加密钥",
    bulk: "批量添加",
    groups: "分组管理",
    name: "名称",
    value: "值",
    kind: "访问模式",
    kindSecret: "受保护密钥（智能体不可读明文）",
    kindEnv: "环境变量（智能体可读）",
    allowedHosts: "允许的主机（每行一个）",
    group: "分组",
    noGroup: "未分组",
    note: "备注",
    cancel: "取消",
    confirmDelete: (n) => `删除 ${n}？存储的值无法恢复。`,
    delete: "删除",
    editValue: "改值",
    editNote: "编辑",
    newGroup: "新建分组",
    groupName: "分组名称",
    removeGroup: "删除分组",
    removeGroupHint: "删除分组不会删除其中的条目",
    moveTo: "移动到分组",
    required: "名称和值为必填",
    badName: "名称须以大写字母开头，只能用大写字母、数字和下划线（最长 128 字符）",
    bulkHint: "每行一条：NAME=VALUE",
    bulkMove: "批量移入",
    bulkMoveHint: "每行一个密钥名称，全部移入该分组",
    bulkMoved: (n) => `已移入 ${n} 条`,
    showValues: "👁 全部显示",
    hideValues: "🙈 全部隐藏",
    revealOne: "显示此值",
    hideOne: "隐藏此值",
    writeOnly: "write-only 不可读",
    selectedCount: (n) => `已选 ${n} 条，移到分组：`,
    bulkApply: "应用",
    clearSelection: "取消选择",
    selectAll: "全选本视图",
    bulkCount: (n) => `已导入 ${n} 条`,
    orphan: "store 已无此条目",
    unsavedHint: (n) => `还有 ${n} 条备注未保存，确定离开吗？`,
    hintCtrlEnter: "Ctrl+Enter 保存全部",
  },
  en: {
    title: "Secret Notes",
    search: "Search name / note…",
    missOnly: "Missing notes only",
    reload: "Reload",
    count: (total, missing) => `${total} entries, ${missing} without notes`,
    notePlaceholder: "Note: purpose / consumer / source…",
    save: "Save",
    saveNotes: (n) => `Save notes (${n})`,
    savedAll: (n) => `Saved ${n} notes`,
    noDrafts: "No notes to save",
    saved: "Saved",
    saveFailed: "Save failed",
    loadFailed: "Load failed",
    loading: "Loading…",
    empty: "No matching entries",
    add: "Add secret",
    bulk: "Bulk import",
    groups: "Manage groups",
    name: "Name",
    value: "Value",
    kind: "Access mode",
    kindSecret: "Protected secret (agents never read the value)",
    kindEnv: "Env var (agents can read)",
    allowedHosts: "Allowed hosts (one per line)",
    group: "Group",
    noGroup: "Ungrouped",
    note: "Note",
    cancel: "Cancel",
    confirmDelete: (n) => `Delete ${n}? The stored value cannot be recovered.`,
    delete: "Delete",
    editValue: "Set value",
    editNote: "Edit",
    newGroup: "New group",
    groupName: "Group name",
    removeGroup: "Delete group",
    removeGroupHint: "Deleting a group keeps its entries",
    moveTo: "Move to group",
    required: "Name and value are required",
    badName: "Name must start with an uppercase letter and use only A-Z, 0-9 and underscore (max 128 chars)",
    bulkHint: "One per line: NAME=VALUE",
    bulkMove: "Bulk move",
    bulkMoveHint: "One secret name per line; all will join this group",
    bulkMoved: (n) => `Moved ${n} entries`,
    showValues: "👁 Show all",
    hideValues: "🙈 Hide all",
    revealOne: "Reveal this value",
    hideOne: "Hide this value",
    writeOnly: "write-only, never readable",
    selectedCount: (n) => `${n} selected, move to group:`,
    bulkApply: "Apply",
    clearSelection: "Clear",
    selectAll: "Select all shown",
    bulkCount: (n) => `Imported ${n} entries`,
    orphan: "no longer in store",
    unsavedHint: (n) => `${n} unsaved notes. Leave anyway?`,
    hintCtrlEnter: "Ctrl+Enter saves all",
  },
};

const CSS = `
.sn-root{color:var(--text,#e6e8ee);font:14px/1.5 var(--font-body,ui-sans-serif,system-ui,"PingFang SC","Microsoft YaHei",sans-serif);padding:0 0 40px}
.sn-root .sn-sticky{position:sticky;top:0;z-index:20;background:var(--bg,#0f1117);padding:8px 0 10px;margin:0 0 10px;border-bottom:1px solid var(--border,#2c3140)}
.sn-root .sn-sticky .sn-bulkbar{margin-top:10px}
.sn-root .sn-sticky > label.sn-chk{margin-top:10px}
.sn-root .sn-title{font-size:18px;font-weight:600;color:var(--text-strong,#fff);margin:0 0 8px}
.sn-root .sn-bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.sn-root input[type=search],.sn-root input[type=text],.sn-root textarea,.sn-root select{background:var(--bg-elevated,#171a23);color:var(--text,#e6e8ee);border:1px solid var(--border,#2c3140);border-radius:var(--radius,8px);padding:6px 10px;font:inherit}
.sn-root input[type=search]{flex:1;min-width:160px;max-width:320px}
.sn-root button{padding:5px 12px;border-radius:var(--radius,8px);border:1px solid var(--border,#2c3140);background:var(--bg-elevated,#1b2030);color:var(--text,#dfe3ec);cursor:pointer;font:inherit}
.sn-root button:hover{filter:brightness(1.15)}
.sn-root button.sn-primary{background:var(--primary,#1d4ed8);border-color:var(--primary,#1d4ed8);color:var(--primary-foreground,#fff)}
.sn-root button.sn-danger{background:var(--danger,#b42318);border-color:var(--danger,#b42318);color:#fff}
.sn-root button:disabled{opacity:.45;cursor:not-allowed;filter:none}
.sn-root .sn-savenotes{background:var(--ok,#15803d);border-color:var(--ok,#15803d);color:#fff;font-weight:600}
.sn-root label.sn-chk{color:var(--muted,#9aa3b5);user-select:none;display:flex;gap:4px;align-items:center}
.sn-root .sn-count{color:var(--muted,#8b93a7);font-size:12px}
.sn-root .sn-hint{color:var(--muted,#8b93a7);font-size:11px;margin-left:auto}
.sn-root .sn-row{display:grid;grid-template-columns:18px 10px 240px 54px minmax(140px,1.1fr) minmax(180px,1fr) max-content 132px;gap:10px;align-items:center;padding:8px 12px;border-radius:var(--radius,10px);background:var(--card,#141822);border:1px solid var(--border,#202636);margin-bottom:6px}
.sn-root .sn-valuewrap{display:flex;align-items:center;gap:6px;min-width:0}
.sn-root .sn-value{font-size:12px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
.sn-root .sn-eye{padding:1px 6px;font-size:12px;line-height:1.4;border-color:transparent;background:transparent}
.sn-root .sn-row.sn-selected{border-color:var(--primary,#1d4ed8);background:color-mix(in srgb,var(--primary,#1d4ed8) 8%,var(--card,#141822))}
.sn-root .sn-bulkbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 12px;border-radius:var(--radius,10px);background:var(--bg-elevated,#171a23);border:1px solid var(--primary,#1d4ed8);margin-bottom:10px}
.sn-root .sn-bulkbar select{max-width:200px}
.sn-root .sn-row.sn-hasnote{border-color:var(--ok,#274156)}
.sn-root .sn-dot{width:8px;height:8px;border-radius:50%;background:var(--muted,#4a5468)}
.sn-root .sn-row.sn-hasnote .sn-dot{background:var(--ok,#3fb27f)}
.sn-root .sn-row.sn-dirty .sn-dot{background:var(--warn,#f59e0b)}
.sn-root .sn-mono{font-family:var(--mono,ui-monospace,Menlo,Consolas,monospace);font-size:13px;word-break:break-all}
.sn-root .sn-kind{font-size:11px;padding:2px 6px;border-radius:6px;text-align:center}
.sn-root .sn-kind.env{background:color-mix(in srgb,var(--info,#1d2a45) 30%,transparent);color:var(--info,#7fb2ff)}
.sn-root .sn-kind.secret{background:color-mix(in srgb,var(--warn,#3a2440) 30%,transparent);color:var(--warn,#e08bff)}
.sn-root .sn-note{width:100%;min-height:34px;resize:none;overflow:hidden}
.sn-root .sn-row.sn-dirty .sn-note{border-color:var(--warn,#f59e0b)}
.sn-root .sn-meta{color:var(--muted,#7d8598);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sn-root .sn-rowactions{display:flex;gap:4px;flex-wrap:nowrap;justify-content:flex-end}
.sn-root .sn-rowactions button{padding:3px 7px;font-size:12px;line-height:1.4}
.sn-root .sn-group{margin:14px 0 6px;display:flex;gap:8px;align-items:center;cursor:pointer;user-select:none}
.sn-root .sn-group .sn-gname{font-weight:600;color:var(--text-strong,#fff)}
.sn-root .sn-group .sn-gcount{color:var(--muted,#8b93a7);font-size:12px}
.sn-root .sn-group .sn-caret{color:var(--muted,#8b93a7)}
.sn-root .sn-dialog-back{position:fixed;inset:0;background:#0009;display:flex;align-items:flex-start;justify-content:center;z-index:50;padding-top:8vh}
.sn-root .sn-dialog{background:var(--bg-elevated,#171a23);border:1px solid var(--border,#2c3140);border-radius:var(--radius,12px);padding:18px;min-width:min(520px,92vw);max-width:92vw;max-height:80vh;overflow:auto}
.sn-root .sn-dialog h3{margin:0 0 12px;color:var(--text-strong,#fff);font-size:16px}
.sn-root .sn-field{display:flex;flex-direction:column;gap:4px;margin-bottom:10px}
.sn-root .sn-field > span{color:var(--muted,#9aa3b5);font-size:12px}
.sn-root .sn-field textarea{min-height:60px;resize:vertical}
.sn-root .sn-formerror{color:var(--danger,#ff6b6b);font-size:12px;min-height:14px}
.sn-root .sn-dialog-actions{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}
.sn-root .sn-toast{position:fixed;right:18px;bottom:18px;padding:8px 14px;border-radius:10px;background:var(--primary,#1d4ed8);color:#fff;font-size:13px;box-shadow:0 4px 16px #0008;z-index:60}
.sn-root .sn-toast.sn-err{background:var(--danger,#b42318)}
.sn-root .sn-empty{color:var(--muted,#8b93a7);padding:30px;text-align:center}
.sn-root .sn-gmanage{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:8px}
.sn-root .sn-gmanage input{width:160px}
`;

let uiState = null;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function fmtDate(ms) {
  return Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString().slice(0, 10) : "";
}

/** 备注框高度自适应：先归零再按内容量，可增可减，上限 160px。 */
function autosize(textarea) {
  textarea.style.height = "auto";
  textarea.style.height = Math.min(textarea.scrollHeight, 160) + "px";
}

function renderDialog(root, build) {
  const back = el("div", "sn-dialog-back");
  const box = el("div", "sn-dialog");
  back.append(box);
  build(box, () => back.remove());
  back.addEventListener("click", (ev) => {
    if (ev.target === back) back.remove();
  });
  root.append(back);
  const first = box.querySelector("input:not([disabled]),textarea,select");
  if (first) first.focus();
}

function mkKindPicker(host, t, current) {
  let saved = "env";
  try {
    saved = host.recoveryStorage?.getItem("accessKind") || current || "env";
  } catch {}
  if (saved !== "secret" && saved !== "env") saved = "env";
  const wrap = el("div");
  wrap.style.cssText = "display:flex;gap:16px;flex-wrap:wrap";
  let value = saved;
  for (const [kindValue, label] of [
    ["env", t.kindEnv],
    ["secret", t.kindSecret],
  ]) {
    const labelEl = el("label", "sn-chk");
    const radio = el("input");
    radio.type = "radio";
    radio.name = "sn-kind";
    radio.value = kindValue;
    radio.checked = value === kindValue;
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      value = kindValue;
      try {
        host.recoveryStorage?.setItem("accessKind", kindValue);
      } catch {}
    });
    labelEl.append(radio, el("span", undefined, label));
    wrap.append(labelEl);
  }
  return { container: wrap, getValue: () => value };
}

function entryDialog(host, t, existing, groups, onClose) {
  renderDialog(uiState.root, (box, close) => {
    box.append(el("h3", undefined, existing ? `${t.editValue} — ${existing.name}` : t.add));
    const formError = el("div", "sn-formerror");
    box.append(formError);
    const mkField = (labelText, input, hint) => {
      const f = el("label", "sn-field");
      f.append(el("span", undefined, hintText(labelText, hint)), input);
      box.append(f);
      return input;
    };
    const hintText = (label, hint) => (hint ? `${label}（${hint}）` : label);
    const nameInput = el("input");
    nameInput.type = "text";
    nameInput.placeholder = "MY_SECRET_NAME";
    nameInput.style.textTransform = "uppercase";
    nameInput.addEventListener("input", () => {
      const pos = nameInput.selectionStart;
      const before = nameInput.value;
      const after = normalizeName(before);
      if (after !== before) {
        nameInput.value = after;
        nameInput.setSelectionRange(pos, pos);
      }
    });
    if (existing) {
      nameInput.value = existing.name;
      nameInput.disabled = true;
    }
    mkField(t.name, nameInput);
    const valueInput = el("textarea");
    valueInput.rows = 3;
    if (existing && existing.kind === "env" && existing.value) {
      valueInput.placeholder = existing.value;
    }
    mkField(t.value, valueInput);
    const kindPicker = mkKindPicker(host, t, existing ? existing.kind : "env");
    if (existing) {
      kindPicker.container.querySelectorAll("input").forEach((i) => {
        i.checked = i.value === existing.kind;
        i.disabled = true;
      });
    }
    mkField(t.kind, kindPicker.container);
    const hostsInput = el("textarea");
    hostsInput.rows = 2;
    hostsInput.placeholder = "api.example.com";
    mkField(t.allowedHosts, hostsInput);
    const groupSelect = el("select");
    const none = el("option", undefined, t.noGroup);
    none.value = "";
    groupSelect.append(none);
    for (const g of groups) {
      const opt = el("option", undefined, g.name);
      opt.value = g.id;
      groupSelect.append(opt);
    }
    groupSelect.value = existing?.group || "";
    mkField(t.group, groupSelect);
    const noteInput = el("textarea");
    noteInput.rows = 3;
    noteInput.placeholder = t.notePlaceholder;
    noteInput.value = existing?.note || "";
    noteInput.addEventListener("input", () => autosize(noteInput));
    mkField(t.note, noteInput);
    autosize(noteInput);
    const actions = el("div", "sn-dialog-actions");
    const cancel = el("button", undefined, t.cancel);
    cancel.addEventListener("click", () => {
      close();
      onClose?.();
    });
    const save = el("button", "sn-primary", t.save);
    save.addEventListener("click", async () => {
      const name = nameInput.value.trim();
      const value = valueInput.value;
      const kind = existing ? existing.kind : kindPicker.getValue();
      if (!existing) {
        if (!name || !value) {
          formError.textContent = t.required;
          return;
        }
        if (!NAME_RE.test(name)) {
          formError.textContent = t.badName;
          return;
        }
      }
      const params = { name: existing ? existing.name : name, kind };
      // 编辑已有条目且未重新输入值时跳过 set（value 是官方必填参数，secret 明文不可回读）
      if (!existing || value) params.value = value;
      const hosts = hostsInput.value
        .split(/[\n,]/)
        .map((h) => h.trim())
        .filter(Boolean);
      if (hosts.length) params.allowedHosts = hosts;
      try {
        if (!existing || value) await host.request("secrets.store.set", params);
        await host.request("secretsNotes.write", {
          op: "entry.group",
          name: existing ? existing.name : name,
          group: groupSelect.value,
        });
        await host.request("secretsNotes.write", {
          op: "note",
          name: existing ? existing.name : name,
          note: noteInput.value.trim(),
        });
        uiState.drafts.delete(existing ? existing.name : name);
        close();
        onClose?.();
      } catch (e) {
        formError.textContent = host.redact ? host.redact(String(e.message || e)) : String(e.message || e);
      }
    });
    actions.append(cancel, save);
    box.append(actions);
  });
}

function bulkDialog(host, t, groups, onClose) {
  renderDialog(uiState.root, (box, close) => {
    box.append(el("h3", undefined, t.bulk));
    const field = el("label", "sn-field");
    field.append(el("span", undefined, t.bulkHint));
    const ta = el("textarea");
    ta.rows = 8;
    ta.style.fontFamily = "var(--mono,monospace)";
    field.append(ta);
    box.append(field);
    const kindPicker = mkKindPicker(host, t, "env");
    const kf = el("label", "sn-field");
    kf.append(el("span", undefined, t.kind), kindPicker.container);
    box.append(kf);
    const groupSelect = el("select");
    const none = el("option", undefined, t.noGroup);
    none.value = "";
    groupSelect.append(none);
    for (const g of groups) {
      const opt = el("option", undefined, g.name);
      opt.value = g.id;
      groupSelect.append(opt);
    }
    const gf = el("label", "sn-field");
    gf.append(el("span", undefined, t.group), groupSelect);
    box.append(gf);
    const formError = el("div", "sn-formerror");
    box.append(formError);
    const actions = el("div", "sn-dialog-actions");
    const cancel = el("button", undefined, t.cancel);
    cancel.addEventListener("click", () => {
      close();
      onClose?.();
    });
    const save = el("button", "sn-primary", t.save);
    save.addEventListener("click", async () => {
      const parsed = [];
      for (const line of ta.value.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eq = trimmed.indexOf("=");
        if (eq <= 0) continue;
        const name = normalizeName(trimmed.slice(0, eq).trim());
        const value = trimmed.slice(eq + 1).trim();
        if (!NAME_RE.test(name) || !value) continue;
        parsed.push({ name, value });
      }
      if (!parsed.length) {
        formError.textContent = t.bulkHint;
        return;
      }
      let imported = 0;
      for (const item of parsed) {
        try {
          await host.request("secrets.store.set", { name: item.name, value: item.value, kind: kindPicker.getValue() });
          if (groupSelect.value) {
            await host.request("secretsNotes.write", { op: "entry.group", name: item.name, group: groupSelect.value });
          }
          imported += 1;
        } catch {
          /* keep going; report the count */
        }
      }
      close();
      onClose?.(imported);
    });
    actions.append(cancel, save);
    box.append(actions);
  });
}

function bulkMoveDialog(host, t, group, onClose) {
  renderDialog(uiState.root, (box, close) => {
    box.append(el("h3", undefined, `${t.bulkMove} — ${group.name}`));
    const field = el("label", "sn-field");
    field.append(el("span", undefined, t.bulkMoveHint));
    const ta = el("textarea");
    ta.rows = 8;
    ta.style.fontFamily = "var(--mono,monospace)";
    field.append(ta);
    box.append(field);
    const formError = el("div", "sn-formerror");
    box.append(formError);
    const actions = el("div", "sn-dialog-actions");
    const cancel = el("button", undefined, t.cancel);
    cancel.addEventListener("click", () => {
      close();
      onClose?.();
    });
    const save = el("button", "sn-primary", t.save);
    save.addEventListener("click", async () => {
      let moved = 0;
      for (const line of ta.value.split("\n")) {
        const name = normalizeName(line.trim());
        if (!NAME_RE.test(name)) continue;
        await host.request("secretsNotes.write", { op: "entry.group", name, group: group.id });
        moved += 1;
      }
      if (!moved) {
        formError.textContent = t.bulkMoveHint;
        return;
      }
      close();
      onClose?.(moved);
    });
    actions.append(cancel, save);
    box.append(actions);
  });
}

function moveMenu(host, t, row, groups, onClose) {
  renderDialog(uiState.root, (box, close) => {
    box.append(el("h3", undefined, `${t.moveTo} — ${row.name}`));
    const mk = (label, group) => {
      const b = el("button", undefined, label);
      b.style.display = "block";
      b.style.width = "100%";
      b.style.marginBottom = "6px";
      b.addEventListener("click", async () => {
        await host.request("secretsNotes.write", { op: "entry.group", name: row.name, group });
        close();
        onClose?.();
      });
      box.append(b);
    };
    mk(t.noGroup, "");
    for (const g of groups) mk(g.name, g.id);
    const actions = el("div", "sn-dialog-actions");
    const cancel = el("button", undefined, t.cancel);
    cancel.addEventListener("click", () => close());
    actions.append(cancel);
    box.append(actions);
  });
}

function groupsDialog(host, t, onClose) {
  renderDialog(uiState.root, (box, close) => {
    box.append(el("h3", undefined, t.groups));
    const list = el("div");
    box.append(list);
    const bar = el("div", "sn-gmanage");
    const nameInput = el("input");
    nameInput.placeholder = t.groupName;
    bar.append(nameInput);
    const add = el("button", "sn-primary", t.newGroup);
    bar.append(add);
    const reload = async () => {
      const d = await host.request("secretsNotes.data").catch(() => ({ groups: [] }));
      uiState.groups = (d.groups ?? []).slice().sort((a, b) => a.order - b.order);
      renderList(uiState.groups);
      renderBoard(uiState.root, host, t);
    };
    const renderList = (groups) => {
      list.textContent = "";
      for (const g of groups) {
        const row = el("div", "sn-gmanage");
        const name = el("input");
        name.value = g.name;
        row.append(name);
        const save = el("button", undefined, t.save);
        save.addEventListener("click", async () => {
          await host.request("secretsNotes.write", { op: "group.save", id: g.id, name: name.value.trim() });
          await reload();
        });
        const del = el("button", "sn-danger", t.removeGroup);
        del.title = t.removeGroupHint;
        del.addEventListener("click", async () => {
          await host.request("secretsNotes.write", { op: "group.remove", id: g.id });
          await reload();
        });
        const bulk = el("button", undefined, t.bulkMove);
        bulk.addEventListener("click", () =>
          bulkMoveDialog(host, t, g, (moved) => {
            if (typeof moved === "number") showToast(uiState.root, t, t.bulkMoved(moved));
            reload();
            uiState.refresh?.();
          }),
        );
        row.append(save, bulk, del);
        list.append(row);
      }
      if (!groups.length) list.append(el("div", "sn-empty", "—"));
    };
    box.append(bar);
    const addHandler = async () => {
      const name = nameInput.value.trim();
      if (!name) return;
      const id = "g" + Math.random().toString(36).slice(2, 8);
      await host.request("secretsNotes.write", { op: "group.save", id, name });
      nameInput.value = "";
      await reload();
    };
    add.addEventListener("click", addHandler);
    nameInput.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") addHandler();
    });
    const actions = el("div", "sn-dialog-actions");
    const cancel = el("button", undefined, t.cancel);
    cancel.addEventListener("click", () => {
      close();
      onClose?.();
    });
    actions.append(cancel);
    box.append(actions);
    reload();
  });
}

async function loadAll(host) {
  const [store, notes] = await Promise.all([
    host.request("secrets.store.list"),
    host.request("secretsNotes.data").catch(() => ({ entries: {}, groups: [] })),
  ]);
  // env 条目的值由官方 list 响应直接携带（协议字段 value，官方注释：intentionally visible）
  const storeRows = (store.entries ?? []).map((e) => ({
    name: e.name,
    kind: e.kind,
    updatedBy: e.updatedBy || "",
    createdAt: fmtDate(e.createdAtMs),
    updatedAt: fmtDate(e.updatedAtMs),
    value: typeof e.value === "string" ? e.value : "",
  }));
  const byName = new Map(storeRows.map((r) => [r.name, r]));
  const rows = storeRows.map((r) => {
    const meta = notes.entries[r.name] || {};
    return { ...r, note: meta.note || "", group: meta.group || "", noteUpdatedAt: meta.updated_at || "" };
  });
  for (const [name, meta] of Object.entries(notes.entries)) {
    if (!byName.has(name)) {
      rows.push({
        name,
        kind: "?",
        updatedBy: "",
        createdAt: "",
        updatedAt: "",
        value: "",
        note: meta.note || "",
        group: meta.group || "",
        noteUpdatedAt: meta.updated_at || "",
        dangling: true,
      });
    }
  }
  uiState.secrets = rows;
  uiState.notesMeta = notes.entries;
  uiState.groups = (notes.groups ?? []).slice().sort((a, b) => a.order - b.order);
  // 清掉已不存在的条目的草稿与揭示状态
  const names = new Set(rows.map((r) => r.name));
  for (const name of [...uiState.drafts.keys()]) if (!names.has(name)) uiState.drafts.delete(name);
  for (const name of [...uiState.revealed]) if (!names.has(name)) uiState.revealed.delete(name);
}

/** 隐藏模式下的脱敏显示：首尾各留 4 位，中间用 • 代替；短值只留首 2 位。 */
function maskValue(value) {
  const s = String(value ?? "");
  if (s.length <= 8) return s.length <= 2 ? "••••" : s.slice(0, 2) + "•".repeat(Math.max(4, s.length - 2));
  return s.slice(0, 4) + "•".repeat(Math.min(12, s.length - 8)) + s.slice(-4);
}

/** 当前行是否揭示：以 revealed 集合为准（逐条眼睛与全局开关共用同一状态）。 */
function isRevealed(r) {
  return r.kind === "env" && uiState.revealed.has(r.name);
}

/** 分组折叠/展开：只切换行的 display，不重新拉数据、不重绘整页（避免闪烁）
 * 注意：宿主环境 CSS.escape 不可用，改为遍历行按 dataset 匹配，避免属性选择器转义问题。 */
function toggleGroupRows(groupId, wasCollapsed) {
  const board = document.querySelector(".sn-board");
  if (!board) return;
  const show = wasCollapsed;
  const id = groupId || "";
  for (const row of board.querySelectorAll(".sn-row")) {
    if ((row.dataset.snGroup || "") === id) row.style.display = show ? "" : "none";
  }
}

function renderBoard(root, host, t) {
  const board = root.querySelector(".sn-board");
  board.textContent = "";
  // 批量条/全选挂在吸顶区，重绘前先清掉旧的，避免叠加
  root.querySelector(".sn-sticky")?.querySelectorAll(".sn-bulkbar, label.sn-chk").forEach((n) => n.remove());
  const needle = uiState.query.trim().toLowerCase();
  const rows = uiState.secrets.filter((r) => {
    if (uiState.missOnly && r.note) return false;
    if (!needle) return true;
    return (r.name + " " + r.note).toLowerCase().includes(needle);
  });
  // 批量选择条：仅保留仍在当前视图里的选中项，避免幽灵选中
  for (const name of [...uiState.selected]) {
    if (!rows.some((r) => r.name === name)) uiState.selected.delete(name);
  }
  const bulkbar = el("div", "sn-bulkbar");
  if (uiState.selected.size) {
    bulkbar.append(el("span", undefined, t.selectedCount(uiState.selected.size)));
    const gs = el("select");
    const none = el("option", undefined, t.noGroup);
    none.value = "";
    gs.append(none);
    for (const g of uiState.groups) {
      const opt = el("option", undefined, g.name);
      opt.value = g.id;
      gs.append(opt);
    }
    bulkbar.append(gs);
    const apply = el("button", "sn-primary", t.bulkApply);
    apply.addEventListener("click", async () => {
      let done = 0;
      for (const name of uiState.selected) {
        await host.request("secretsNotes.write", { op: "entry.group", name, group: gs.value });
        done += 1;
      }
      uiState.selected.clear();
      showToast(root, t, t.bulkMoved(done));
      uiState.refresh?.();
    });
    bulkbar.append(apply);
    const clearSel = el("button", undefined, t.clearSelection);
    clearSel.addEventListener("click", () => {
      uiState.selected.clear();
      renderBoard(root, host, t);
    });
    bulkbar.append(clearSel);
    // 批量条挂在 sticky 吸顶区，选中后往下滚动也能操作
    const sticky = root.querySelector(".sn-sticky");
    (sticky || board).append(bulkbar);
  } else if (rows.length) {
    const selAll = el("label", "sn-chk");
    const all = el("input");
    all.type = "checkbox";
    all.addEventListener("change", () => {
      if (all.checked) for (const r of rows) uiState.selected.add(r.name);
      else uiState.selected.clear();
      renderBoard(root, host, t);
    });
    selAll.append(all, el("span", undefined, t.selectAll));
    // 全选也放吸顶区
    (root.querySelector(".sn-sticky") || board).append(selAll);
  }
  const groupsOf = (r) => r.group || "";
  const orderedGroups = [
    ...uiState.groups.map((g) => ({ id: g.id, name: g.name, collapsed: g.collapsed === true })),
    { id: "", name: t.noGroup, collapsed: uiState.noGroupCollapsed === true },
  ];
  const buckets = new Map(orderedGroups.map((g) => [g.id, []]));
  for (const r of rows) buckets.get(groupsOf(r))?.push(r);
  let shown = 0;
  for (const g of orderedGroups) {
    const bucket = buckets.get(g.id) ?? [];
    // 分组无论是否有条目都渲染：新建的空分组必须可见，主人才能把条目移进去
    shown += bucket.length;
    const head = el("div", "sn-group");
    head.append(
      el("span", "sn-caret", g.collapsed ? "▸" : "▾"),
      el("span", "sn-gname", g.name),
      el("span", "sn-gcount", String(bucket.length)),
    );
    // 折叠/展开只做本地显隐，不重新拉数据、不重绘整页（避免闪烁）
    head.addEventListener("click", () => {
      if (g.id === "") {
        // 未分组：只存内存，不持久化
        uiState.noGroupCollapsed = !uiState.noGroupCollapsed;
        toggleGroupRows(g.id, g.collapsed);
      } else {
        toggleGroupRows(g.id, g.collapsed);
        // 折叠状态后台落盘，不阻塞 UI
        host.request("secretsNotes.write", { op: "group.setCollapsed", id: g.id, collapsed: !g.collapsed }).catch(() => {});
      }
      g.collapsed = !g.collapsed;
      head.querySelector(".sn-caret").textContent = g.collapsed ? "▸" : "▾";
    });
    board.append(head);
    for (const r of bucket) {
      const row = renderRow(root, host, t, r);
      row.dataset.snGroup = g.id;
      row.dataset.snName = r.name;
      if (g.collapsed) row.style.display = "none";
      board.append(row);
    }
  }
  // 有分组时分组标题本身就是内容，不再额外显示空提示
  const renderedHeads = orderedGroups.filter((g) => g.id !== "" || buckets.get("")?.length).length;
  if (!shown && !renderedHeads) {
    board.append(el("div", "sn-empty", rows.length ? t.empty : t.loading));
  }
  root.querySelector(".sn-count").textContent = t.count(
    uiState.secrets.length,
    uiState.secrets.filter((r) => !r.note).length,
  );
  updateSaveButton(root, t);
}

function updateSaveButton(root, t) {
  const btn = root.querySelector(".sn-savenotes");
  if (!btn) return;
  const n = uiState.drafts.size;
  btn.textContent = t.saveNotes(n);
  btn.disabled = n === 0;
}

function renderRow(root, host, t, r) {
  const draft = uiState.drafts.get(r.name);
  const dirty = draft !== undefined;
  const row = el(
    "div",
    "sn-row" + (r.note ? " sn-hasnote" : "") + (r.dangling ? " sn-dangling" : "") + (dirty ? " sn-dirty" : ""),
  );
  const chk = el("input");
  chk.type = "checkbox";
  chk.checked = uiState.selected.has(r.name);
  chk.addEventListener("change", () => {
    if (chk.checked) uiState.selected.add(r.name);
    else uiState.selected.delete(r.name);
    renderBoard(root, host, t);
  });
  row.append(chk);
  row.append(el("span", "sn-dot"));
  const name = el("div", "sn-mono", r.name);
  name.title = r.name;
  if (r.dangling) name.append(el("span", undefined, ` (${t.orphan})`));
  row.append(name);  row.append(el("span", "sn-kind " + (r.kind === "env" || r.kind === "secret" ? r.kind : ""), r.kind));

  // 值列 + 行内眼睛
  const valueWrap = el("div", "sn-valuewrap");
  const value = el("div", "sn-value");
  const revealed = isRevealed(r);
  if (r.kind === "env") {
    const text = revealed ? r.value || "…" : maskValue(r.value);
    value.textContent = text;
    value.title = revealed ? text : "";
    value.style.color = revealed ? "" : "var(--muted,#7d8598)";
    if (revealed) value.classList.add("sn-mono");
  } else {
    value.textContent = revealed || uiState.allRevealed ? t.writeOnly : "••••••••";
    value.title = t.writeOnly;
    value.style.color = "var(--muted,#7d8598)";
  }
  valueWrap.append(value);
  const eye = el("button", "sn-eye", revealed ? "🙈" : "👁");
  eye.title = revealed ? t.hideOne : t.revealOne;
  if (r.kind !== "env") {
    eye.disabled = true;
    eye.title = t.writeOnly;
  }
  eye.addEventListener("click", async (ev) => {
    ev.stopPropagation();
    if (revealed) {
      uiState.revealed.delete(r.name);
    } else {
      uiState.revealed.add(r.name);
    }
    uiState.allRevealed = envCount() > 0 && uiState.revealed.size === envCount();
    syncGlobalEye(root, t);
    renderBoard(root, host, t);
  });
  valueWrap.append(eye);
  row.append(valueWrap);

  // 备注列：草稿优先，输入即入草稿
  const note = el("textarea", "sn-note");
  note.value = dirty ? draft : r.note || "";
  note.placeholder = t.notePlaceholder;
  note.rows = 1;
  note.title = t.hintCtrlEnter;
  note.addEventListener("input", () => {
    const text = note.value;
    if (text === (r.note || "")) {
      uiState.drafts.delete(r.name);
      row.classList.remove("sn-dirty");
    } else {
      uiState.drafts.set(r.name, text);
      row.classList.add("sn-dirty");
    }
    autosize(note);
    updateSaveButton(root, t);
  });
  note.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) {
      ev.preventDefault();
      saveAllDrafts(root, host, t);
    }
  });
  row.append(note);
  requestAnimationFrame(() => autosize(note));

  // 行操作：图标按钮（省横向空间），title 保留文字说明
  const actions = el("div", "sn-rowactions");
  const mkIcon = (glyph, label, cls, onClick) => {
    const b = el("button", cls, glyph);
    b.title = label;
    b.setAttribute("aria-label", label);
    b.addEventListener("click", onClick);
    return b;
  };
  actions.append(
    mkIcon("📁", t.moveTo, undefined, () => moveMenu(host, t, r, uiState.groups, () => uiState.refresh?.())),
  );
  if (!r.dangling) {
    actions.append(
      mkIcon("✎", t.editValue, undefined, () =>
        entryDialog(host, t, { ...r, note: note.value, group: r.group }, uiState.groups, () => uiState.refresh?.()),
      ),
    );
    actions.append(
      mkIcon("🗑", t.delete, "sn-danger", async () => {
        if (!window.confirm(t.confirmDelete(r.name))) return;
        try {
          await host.request("secrets.store.delete", { name: r.name });
          await host.request("secretsNotes.write", { op: "note", name: r.name, note: "" });
          uiState.drafts.delete(r.name);
          uiState.refresh?.();
        } catch (e) {
          showToast(root, t, `${t.saveFailed}: ${e.message || e}`, true);
        }
      }),
    );
  }
  row.append(actions);

  const meta = el(
    "div",
    "sn-meta",
    [r.createdAt, r.updatedBy && "· " + r.updatedBy, r.noteUpdatedAt && "· " + r.noteUpdatedAt.slice(0, 10)]
      .filter(Boolean)
      .join(" "),
  );
  meta.title = meta.textContent;
  row.append(meta);
  return row;
}

function envCount() {
  return uiState.secrets.filter((r) => r.kind === "env").length;
}

function syncGlobalEye(root, t) {
  const btn = root.querySelector(".sn-globaleye");
  if (!btn) return;
  const all = envCount() > 0 && uiState.revealed.size >= envCount();
  uiState.allRevealed = all;
  btn.textContent = all ? t.hideValues : t.showValues;
}

async function saveAllDrafts(root, host, t) {
  const entries = [...uiState.drafts.entries()];
  if (!entries.length) {
    showToast(root, t, t.noDrafts);
    return;
  }
  let ok = 0;
  let failed = 0;
  for (const [name, text] of entries) {
    try {
      await host.request("secretsNotes.write", { op: "note", name, note: text.trim() });
      uiState.drafts.delete(name);
      ok += 1;
    } catch {
      failed += 1;
    }
  }
  showToast(root, t, failed ? `${t.saveFailed} ${failed} / ${ok + failed}` : t.savedAll(ok), failed > 0);
  if (ok) await uiState.refresh?.();
  else renderBoard(root, host, t);
}

function showToast(root, t, msg, isErr) {
  const old = root.querySelector(".sn-toast");
  if (old) old.remove();
  const toast = el("div", "sn-toast" + (isErr ? " sn-err" : ""), msg);
  root.append(toast);
  setTimeout(() => toast.remove(), 2400);
}

const page = {
  id: "secrets-notes",
  label: "密钥备注",
  mount(container, context) {
    const host = context.host;
    const t = I18N[host.locale?.startsWith("zh") ? "zh" : "en"] ?? I18N.en;
    // mount 时先初始化全局状态：后续构建 UI 依赖它（今天踩过 null 与 TDZ 两个坑）
    uiState = {
      root: container,
      secrets: [],
      notesMeta: {},
      groups: [],
      query: "",
      missOnly: false,
      selected: new Set(),
      revealed: new Set(),
      allRevealed: false,
      noGroupCollapsed: false,
      drafts: new Map(),
      refresh: null,
    };
    container.classList.add("sn-root");
    container.style.padding = "0 0 40px";

    // 吸顶区：标题 + 操作行
    const sticky = el("div", "sn-sticky");
    const title = el("h2", "sn-title", `🔑 ${t.title}`);
    const bar = el("div", "sn-bar");
    const search = el("input");
    search.type = "search";
    search.placeholder = t.search;
    const missLabel = el("label", "sn-chk");
    const miss = el("input");
    miss.type = "checkbox";
    missLabel.append(miss, el("span", undefined, t.missOnly));
    const count = el("span", "sn-count");
    const globalEye = el("button", "sn-globaleye", t.showValues);
    globalEye.title = t.showValues;
    globalEye.addEventListener("click", async () => {
      if (uiState.allRevealed) {
        uiState.revealed.clear();
      } else {
        for (const r of uiState.secrets) if (r.kind === "env") uiState.revealed.add(r.name);
      }
      syncGlobalEye(container, t);
      renderBoard(container, host, t);
    });
    const saveBtn = el("button", "sn-savenotes", t.saveNotes(0));
    saveBtn.disabled = true;
    saveBtn.title = t.hintCtrlEnter;
    saveBtn.addEventListener("click", () => saveAllDrafts(container, host, t));
    const addBtn = el("button", "sn-primary", `+ ${t.add}`);
    const bulkBtn = el("button", undefined, t.bulk);
    const groupsBtn = el("button", undefined, t.groups);
    const reload = el("button", undefined, t.reload);
    const hint = el("span", "sn-hint", t.hintCtrlEnter);
    bar.append(search, missLabel, count, globalEye, saveBtn, addBtn, bulkBtn, groupsBtn, reload, hint);
    sticky.append(title, bar);
    const board = el("div", "sn-board");
    container.append(sticky, board);

    const refresh = async () => {
      board.textContent = "";
      board.append(el("div", "sn-empty", t.loading));
      try {
        await loadAll(host);
        renderBoard(container, host, t);
        syncGlobalEye(container, t);
      } catch (e) {
        board.textContent = "";
        board.append(el("div", "sn-empty", `${t.loadFailed}: ${e.message || e}`));
      }
    };
    uiState.refresh = refresh;

    search.addEventListener("input", () => {
      uiState.query = search.value;
      renderBoard(container, host, t);
    });
    miss.addEventListener("change", () => {
      uiState.missOnly = missOnlyChecked(miss);
      renderBoard(container, host, t);
    });
    reload.addEventListener("click", () => {
      if (uiState.drafts.size && !window.confirm(t.unsavedHint(uiState.drafts.size))) return;
      refresh();
    });
    addBtn.addEventListener("click", () => entryDialog(host, t, null, uiState.groups, () => refresh()));
    bulkBtn.addEventListener("click", () =>
      bulkDialog(host, t, uiState.groups, (imported) => {
        if (typeof imported === "number") showToast(container, t, t.bulkCount(imported));
        refresh();
      }),
    );
    groupsBtn.addEventListener("click", () => groupsDialog(host, t, () => refresh()));

    const style = document.createElement("style");
    style.textContent = CSS;
    container.append(style);

    // 离开页面（宿主内导航）时若有未保存草稿，提示一次
    const beforeUnload = (ev) => {
      if (!uiState?.drafts?.size) return;
      ev.preventDefault();
      ev.returnValue = "";
    };
    window.addEventListener("beforeunload", beforeUnload);
    // 宿主是单页应用，页面内切换不会触发 beforeunload；在 dispose 前无法阻断，所以用 beforeunload + 刷新按钮确认双保险。

    refresh();

    return {
      dispose() {
        window.removeEventListener("beforeunload", beforeUnload);
        uiState = null;
        container.textContent = "";
      },
    };
  },
};

function missOnlyChecked(miss) {
  return miss.checked;
}

export default defineControlUiPlugin({
  id: "secrets-notes",
  activate(host) {
    const disposers = [];
    disposers.push(host.ui.registerPage(page));
    disposers.push(
      host.ui.registerNavigation({
        id: "secrets-notes",
        label: "密钥备注",
        page: { id: "secrets-notes" },
        icon: "key",
        order: 60,
      }),
    );
    return () => {
      for (const dispose of disposers) dispose();
    };
  },
});
