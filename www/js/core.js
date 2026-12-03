/* ============================================================
   core.js · 工具、数据、派生计算  ·  v2.1
   ============================================================ */

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = (s) =>
  String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const PSTATUS = {
  doing: { label: "进行中" },
  plan: { label: "未启动" },
  done: { label: "已完成" },
  paused: { label: "暂停" }
};

const NSTATUS = {
  plan: { label: "计划中" },
  doing: { label: "进行中" },
  waiting: { label: "等对方" },
  done: { label: "已完成" },
  stuck: { label: "受阻" }
};

const TEMPLATES = {
  none: { label: "空白项目", steps: [] },
  product: { label: "产品开发", steps: ["设计定稿", "安排打样", "首检", "评审", "上市 / 上线"] },
  purchase: { label: "采购招标", steps: ["询价", "发起招标", "开标评标", "定标", "到货", "签收"] },
  manual: { label: "产品手册", steps: ["内容整理", "排版设计", "征求意见", "修订", "定稿", "印刷交付"] },
  compliance: { label: "标识合规", steps: ["收到修改意见", "通知供应商", "供应商完成更改", "评审", "确认"] },
  meeting: { label: "会务活动", steps: ["方案确定", "物料到位", "现场执行", "复盘归档"] }
};

const CATEGORIES = ["产品开发", "包装设计", "采购招标", "标识合规", "产品手册", "会务活动", "请示报告", "日常事务"];

/* ---------------- 日期 ---------------- */

const pad2 = (n) => String(n).padStart(2, "0");

function todayDate() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function parseDate(str) {
  if (!str) return null;
  const m = String(str).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  d.setHours(0, 0, 0, 0);
  return isNaN(d.getTime()) ? null : d;
}

function isoDate(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function daysFromToday(str) {
  const d = parseDate(str);
  if (!d) return null;
  return Math.round((d - todayDate()) / 86400000);
}

const WEEK = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function humanDay(str) {
  const n = daysFromToday(str);
  if (n === null) return "未定日期";
  if (n === 0) return "今天";
  if (n === 1) return "明天";
  if (n === 2) return "后天";
  if (n === -1) return "昨天";
  if (n < -1) return `逾期 ${Math.abs(n)} 天`;
  if (n <= 7) return `${n} 天后`;
  const d = parseDate(str);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function shortDate(str) {
  const d = parseDate(str);
  if (!d) return "—";
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function longDate(str) {
  const d = parseDate(str);
  if (!d) return "未定日期";
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

function fullDateCN(str) {
  const d = parseDate(str);
  if (!d) return "未定日期";
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 · ${WEEK[d.getDay()]}`;
}

/* 记录的日期：按本地时间算，避免 UTC 存的时间跨天 */
function logDay(log) {
  const t = new Date((log && log.at) || "");
  if (isNaN(t.getTime())) return "";
  return isoDate(t);
}

function logTime(log) {
  const t = new Date((log && log.at) || "");
  if (isNaN(t.getTime())) return "";
  return `${pad2(t.getHours())}:${pad2(t.getMinutes())}`;
}

function logDayParts(log) {
  const d10 = logDay(log);
  if (!d10) return { day: "未填", year: "" };
  const y = d10.slice(0, 4);
  return {
    day: `${d10.slice(5, 7)}-${d10.slice(8, 10)}`,
    year: y === String(todayDate().getFullYear()) ? "" : y
  };
}

function timeAgo(iso) {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (isNaN(t)) return "";
  const diff = Date.now() - t;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "刚刚";
  if (min < 60) return `${min} 分钟前`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} 小时前`;
  const d = Math.floor(h / 24);
  if (d === 1) return "昨天";
  if (d < 30) return `${d} 天前`;
  const dt = new Date(t);
  return `${dt.getMonth() + 1} 月 ${dt.getDate()} 日`;
}

/* 自然语言日期：明天 / 下周三 / 11-20 / 11月20日 */
function parseFriendlyDate(input) {
  const s = String(input || "").trim();
  if (!s) return null;
  const base = todayDate();
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) {
    const [y, m, d] = s.split("-").map(Number);
    return isoDate(new Date(y, m - 1, d));
  }
  if (/^\d{1,2}-\d{1,2}$/.test(s)) {
    const [m, d] = s.split("-").map(Number);
    return isoDate(new Date(base.getFullYear(), m - 1, d));
  }
  const cn = s.match(/^(?:(\d{4})年)?(\d{1,2})月(\d{1,2})[日号]?$/);
  if (cn) {
    const y = cn[1] ? Number(cn[1]) : base.getFullYear();
    return isoDate(new Date(y, Number(cn[2]) - 1, Number(cn[3])));
  }
  const map = { 今天: 0, 明天: 1, 后天: 2, 大后天: 3 };
  if (s in map) {
    const d = new Date(base);
    d.setDate(d.getDate() + map[s]);
    return isoDate(d);
  }
  const w = s.match(/^(下?下?)(?:周|星期|礼拜)([一二三四五六日天])$/);
  if (w) {
    const idx = "一二三四五六日天".indexOf(w[2]);
    const target = idx === 7 ? 0 : idx + 1;
    const cur = base.getDay();
    let delta = (target - cur + 7) % 7;
    if (delta === 0) delta = 7;
    if (w[1] === "下") delta += 7;
    if (w[1] === "下下") delta += 14;
    const d = new Date(base);
    d.setDate(d.getDate() + delta);
    return isoDate(d);
  }
  const n = s.match(/^(\d+)\s*(?:天|日)后$/);
  if (n) {
    const d = new Date(base);
    d.setDate(d.getDate() + Number(n[1]));
    return isoDate(d);
  }
  return null;
}

if ("scrollRestoration" in history) history.scrollRestoration = "manual";

/* ---------------- 状态 ---------------- */

let state = { version: 4, projects: [], ui: {} };
const DEFAULT_UI = {
  view: "overview",
  currentId: "",
  filter: "all",
  yrClosed: {},
  recRange: "month",
  recProject: "all",
  recKind: "all",
  recQuery: "",
  projectFilter: "all"
};

let saveTimer = null;
let pendingSave = false;

function normalizeState(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const projects = Array.isArray(s.projects) ? s.projects : [];
  s.projects = projects.map((p) => {
    const nodes = (Array.isArray(p.nodes) ? p.nodes : []).map((n) => {
      const status = NSTATUS[n.status] ? n.status : "plan";
      const reminds = Array.isArray(n.reminds) ? n.reminds : n.remind ? [n.remind] : [];
      return {
        ...n,
        id: n.id || uid(),
        title: n.title || "未命名节点",
        date: n.date || "",
        status,
        note: n.note || "",
        waitFor: n.waitFor || "",
        waitSince: n.waitSince || "",
        doneAt: n.doneAt || (status === "done" ? n.date || "" : ""),
        reminds
      };
    });
    const logs = (Array.isArray(p.logs) ? p.logs : []).map((l) => ({
      ...l,
      id: l.id || uid(),
      at: l.at || new Date().toISOString(),
      text: l.text || "",
      kind: l.kind === "key" ? "key" : "daily"
    }));
    return {
      ...p,
      id: p.id || uid(),
      name: p.name || "未命名项目",
      category: p.category || "产品开发",
      status: PSTATUS[p.status] ? p.status : "doing",
      desc: p.desc || "",
      focus: p.focus || "",
      year: p.year || "",
      startDate: p.startDate || "",
      dueDate: p.dueDate || "",
      goals: (Array.isArray(p.goals) ? p.goals : []).map((g) => ({ ...g, id: g.id || uid(), title: g.title || "", done: !!g.done })),
      nodes,
      logs,
      files: (Array.isArray(p.files) ? p.files : [])
        .filter((f) => f && f.path)
        .map((f) => ({
          ...f,
          id: f.id || uid(),
          path: f.path,
          name: f.name || String(f.path).split(/[\\/]/).pop(),
          ext: f.ext || "",
          size: Number(f.size || 0),
          mtime: f.mtime || "",
          kind: f.kind || "other",
          addedAt: f.addedAt || ""
        })),
      createdAt: p.createdAt || new Date().toISOString(),
      completedAt: p.completedAt || ""
    };
  });
  s.ui = Object.assign({}, DEFAULT_UI, s.ui || {});
  if (!["overview", "projects", "project", "agenda", "records"].includes(s.ui.view)) s.ui.view = "overview";
  s.version = 4;
  return s;
}

async function loadState() {
  const res = await window.desk.load();
  if (!res || !res.ok) {
    state = normalizeState({});
    toast("读取数据失败，已新建空白数据");
    return;
  }
  const oldVersion = res.data && res.data.version;
  state = normalizeState(res.data);
  dataPath = res.path || "";
  if (oldVersion !== 4) {
    /* 2.x → 2.2：只补字段，不动任何原有记录 */
    setTimeout(() => save(true), 60);
  }
}

function persist(immediate) {
  clearTimeout(saveTimer);
  pendingSave = true;
  setSaved("saving");
  const run = async () => {
    const json = JSON.stringify(state);
    const res = await window.desk.save(json);
    pendingSave = false;
    setSaved(res && res.ok ? "saved" : "error");
  };
  if (immediate) run();
  else saveTimer = setTimeout(run, window.__PD_IPAD__ ? 80 : 450);
}

function setSaved(kind) {
  const el = $("#tbSaved");
  if (!el) return;
  if (kind === "saving") {
    el.textContent = "保存中…";
    el.classList.add("is-saving");
  } else if (kind === "error") {
    el.textContent = "保存失败";
    el.classList.remove("is-saving");
  } else {
    el.textContent = "已保存";
    el.classList.remove("is-saving");
  }
}

/* ---------------- 撤销 ---------------- */

const undoStack = [];

function snapshot(label) {
  undoStack.push({ label, data: JSON.stringify(state) });
  if (undoStack.length > 30) undoStack.shift();
}

function undo() {
  const item = undoStack.pop();
  if (!item) {
    toast("没有可以撤销的操作了");
    return;
  }
  state = normalizeState(JSON.parse(item.data));
  save(true);
  renderAll();
  toast(`已撤销：${item.label}`);
}

function save(immediate) {
  persist(immediate);
}

/* ---------------- 派生 ---------------- */

function getProject(id) {
  return state.projects.find((p) => p.id === id) || null;
}

function currentNodeStatus(n) {
  if (n.status === "done" || n.status === "stuck") return n.status;
  const d = daysFromToday(n.date);
  if (d !== null && d < 0) return "late";
  return n.status || "plan";
}

function isNodeOverdue(n) {
  return currentNodeStatus(n) === "late";
}

function projectHasStructure(p) {
  return !!(p && ((p.goals || []).length || (p.nodes || []).length));
}

function projectProgress(p) {
  if (p.status === "done") return 100;
  const goals = p.goals || [];
  const nodes = p.nodes || [];
  const gp = goals.length ? goals.filter((g) => g.done).length / goals.length : null;
  const np = nodes.length ? nodes.filter((n) => n.status === "done").length / nodes.length : null;
  let pct = null;
  if (gp !== null && np !== null) pct = gp * 0.5 + np * 0.5;
  else if (gp !== null) pct = gp;
  else if (np !== null) pct = np;
  if (pct === null) return 0;
  let out = Math.round(pct * 100);
  if (out >= 100) out = 99;
  return out;
}

function sortedNodes(p) {
  return (p.nodes || []).slice().sort((a, b) => {
    const da = parseDate(a.date);
    const db = parseDate(b.date);
    if (da && db) return da - db;
    if (da) return -1;
    if (db) return 1;
    return 0;
  });
}

function nextNode(p) {
  const list = sortedNodes(p).filter((n) => n.status !== "done" && n.status !== "stuck");
  return list[0] || null;
}

function overdueNodes(p) {
  return sortedNodes(p).filter(isNodeOverdue);
}

function waitingNodesOf(p) {
  return (p.nodes || []).filter((n) => n.status === "waiting");
}

function projectIsLate(p) {
  if (p.status === "done") return false;
  return overdueNodes(p).length > 0;
}

function projectYear(p) {
  if (p.year) return String(p.year);
  const dates = (p.nodes || []).map((n) => parseDate(n.date)).filter(Boolean);
  if (dates.length) {
    const min = Math.min(...dates.map((d) => d.getTime()));
    return String(new Date(min).getFullYear());
  }
  const sd = parseDate(p.startDate);
  if (sd) return String(sd.getFullYear());
  const c = new Date(p.createdAt);
  return isNaN(c.getTime()) ? String(new Date().getFullYear()) : String(c.getFullYear());
}

function isAllDone(p) {
  const goals = p.goals || [];
  const nodes = p.nodes || [];
  if (!goals.length && !nodes.length) return false;
  const goalsOk = goals.every((g) => g.done);
  const nodesOk = nodes.filter((n) => n.status !== "stuck").every((n) => n.status === "done");
  const hasBlocked = nodes.some((n) => n.status === "stuck");
  return goalsOk && nodesOk && !hasBlocked;
}

function lastActivityDay(p) {
  const days = (p.logs || []).map(logDay).filter(Boolean);
  if (p.completedAt) days.push(p.completedAt);
  if (days.length) {
    days.sort();
    return days[days.length - 1];
  }
  if (p.createdAt) {
    const d = new Date(p.createdAt);
    if (!isNaN(d.getTime())) return isoDate(d);
  }
  return "";
}

function daysSinceActivity(p) {
  const day = lastActivityDay(p);
  const d = parseDate(day);
  if (!d) return 0;
  return Math.max(0, Math.round((todayDate() - d) / 86400000));
}

function staleProjects(minDays) {
  const min = minDays == null ? 14 : minDays;
  return state.projects
    .filter((p) => p.status !== "done" && daysSinceActivity(p) >= min)
    .sort((a, b) => daysSinceActivity(b) - daysSinceActivity(a));
}

function waitingNodeList() {
  const out = [];
  for (const p of state.projects) {
    if (p.status === "done") continue;
    for (const n of p.nodes || []) {
      if (n.status !== "waiting") continue;
      const since = n.waitSince || n.date || "";
      const sd = parseDate(since);
      const days = sd ? Math.max(0, Math.round((todayDate() - sd) / 86400000)) : 0;
      out.push({ p, n, days });
    }
  }
  return out.sort((a, b) => b.days - a.days);
}

function projectHasOpenNodeIn(p, min, max) {
  return (p.nodes || []).some((n) => {
    if (n.status === "done") return false;
    const d = daysFromToday(n.date);
    return d !== null && d >= min && d <= max;
  });
}

function projectFilterCounts() {
  const all = state.projects;
  return {
    all: all.length,
    doing: all.filter((p) => p.status === "doing").length,
    today: all.filter((p) => p.status !== "done" && projectHasOpenNodeIn(p, 0, 0)).length,
    week: all.filter((p) => p.status !== "done" && projectHasOpenNodeIn(p, 0, 7)).length,
    late: all.filter((p) => p.status !== "done" && projectIsLate(p)).length,
    stale: staleProjects(14).length,
    waiting: all.filter((p) => p.status !== "done" && waitingNodesOf(p).length).length,
    done: all.filter((p) => p.status === "done").length
  };
}

function projectsForFilter(key) {
  const k = key || "all";
  let list = state.projects.slice();
  if (k === "doing") list = list.filter((p) => p.status === "doing");
  else if (k === "today") list = list.filter((p) => p.status !== "done" && projectHasOpenNodeIn(p, 0, 0));
  else if (k === "week") list = list.filter((p) => p.status !== "done" && projectHasOpenNodeIn(p, 0, 7));
  else if (k === "late") list = list.filter((p) => p.status !== "done" && projectIsLate(p));
  else if (k === "stale") list = list.filter((p) => p.status !== "done" && daysSinceActivity(p) >= 14);
  else if (k === "waiting") list = list.filter((p) => p.status !== "done" && waitingNodesOf(p).length);
  else if (k === "done") list = list.filter((p) => p.status === "done");
  if (k === "stale") return list.sort((a, b) => daysSinceActivity(b) - daysSinceActivity(a));
  if (k === "late") return list.sort((a, b) => overdueNodes(b).length - overdueNodes(a).length);
  return list.sort((a, b) => {
    const la = projectIsLate(a) ? 1 : 0;
    const lb = projectIsLate(b) ? 1 : 0;
    if (la !== lb) return lb - la;
    const da = lastActivityDay(a);
    const db = lastActivityDay(b);
    if (da !== db) return db.localeCompare(da);
    return a.name.localeCompare(b.name, "zh");
  });
}

function projectFilterLabel(key) {
  return {
    all: "全部项目",
    doing: "在推进",
    today: "今天到期",
    week: "本周到期",
    late: "已逾期",
    stale: "超过 14 天没更新",
    waiting: "等待中",
    done: "已完成"
  }[key] || "全部项目";
}

function counts() {
  const all = state.projects;
  const late = all.filter((p) => p.status !== "done").reduce((acc, p) => acc + overdueNodes(p).length, 0);
  const doing = all.filter((p) => p.status === "doing").length;
  const done = all.filter((p) => p.status === "done").length;
  const waiting = waitingNodeList().length;
  return { late, doing, done, total: all.length, waiting };
}

function agendaBuckets() {
  const buckets = { late: [], today: [], week: [], later: [] };
  for (const p of state.projects) {
    if (p.status === "done") continue;
    for (const n of p.nodes || []) {
      if (n.status === "done") continue;
      const d = daysFromToday(n.date);
      if (d === null) continue;
      const item = { project: p, node: n, days: d };
      if (d < 0) buckets.late.push(item);
      else if (d === 0) buckets.today.push(item);
      else if (d <= 7) buckets.week.push(item);
      else buckets.later.push(item);
    }
  }
  const byDate = (a, b) => (a.node.date > b.node.date ? 1 : -1);
  buckets.late.sort(byDate);
  buckets.today.sort(byDate);
  buckets.week.sort(byDate);
  buckets.later.sort(byDate);
  return buckets;
}

function searchAll(q) {
  const key = q.trim().toLowerCase();
  if (!key) return [];
  const out = [];
  for (const p of state.projects) {
    if ((p.name + " " + p.desc + " " + (p.focus || "")).toLowerCase().includes(key)) {
      out.push({ kind: "项目", title: p.name, sub: p.category, projectId: p.id });
    }
    for (const n of p.nodes || []) {
      if ((n.title + " " + (n.note || "") + " " + (n.waitFor || "")).toLowerCase().includes(key)) {
        out.push({ kind: "节点", title: n.title, sub: p.name, projectId: p.id, nodeId: n.id });
      }
    }
    for (const l of p.logs || []) {
      if ((l.text || "").toLowerCase().includes(key)) {
        out.push({ kind: "记录", title: l.text, sub: p.name, projectId: p.id });
      }
    }
  }
  return out.slice(0, 50);
}

/* ---------------- 记录与汇总 ---------------- */

function logKind(l) {
  return l && l.kind === "key" ? "key" : "daily";
}

function kindLabel(kind) {
  return kind === "key" ? "重点" : "日常";
}

function recordsAll() {
  const out = [];
  for (const p of state.projects) {
    for (const l of p.logs || []) {
      const day = logDay(l);
      out.push({ p, l, day, time: logTime(l), kind: logKind(l) });
    }
  }
  out.sort((a, b) => {
    if (a.day !== b.day) return a.day < b.day ? 1 : -1;
    return (b.time || "").localeCompare(a.time || "");
  });
  return out;
}

function rangeDef(key) {
  const now = todayDate();
  const y = now.getFullYear();
  const m = now.getMonth();
  let start = null;
  let end = null;
  let label = "";
  let title = "";
  if (key === "lastMonth") {
    start = new Date(y, m - 1, 1);
    end = new Date(y, m, 0);
    label = `${start.getMonth() + 1}月`;
    title = `${start.getFullYear()}年${start.getMonth() + 1}月工作概况`;
  } else if (key === "week") {
    const dow = (now.getDay() + 6) % 7;
    start = new Date(now);
    start.setDate(now.getDate() - dow);
    end = new Date(start);
    end.setDate(start.getDate() + 6);
    label = `${start.getMonth() + 1}月${start.getDate()}日—${end.getMonth() + 1}月${end.getDate()}日`;
    title = `本周工作概况（${label}）`;
  } else if (key === "30") {
    start = new Date(now);
    start.setDate(now.getDate() - 29);
    end = new Date(now);
    label = "近30天";
    title = "近30天工作概况";
  } else if (key === "all") {
    label = "全部";
    title = "工作概况";
  } else {
    start = new Date(y, m, 1);
    end = new Date(y, m + 1, 0);
    label = `${m + 1}月`;
    title = `${y}年${m + 1}月工作概况`;
    key = "month";
  }
  return {
    key,
    start: start ? isoDate(start) : "",
    end: end ? isoDate(end) : "",
    label,
    title
  };
}

function customRange(startStr, endStr) {
  const s = parseDate(startStr);
  const e = parseDate(endStr);
  if (!s || !e || s > e) return null;
  const start = isoDate(s);
  const end = isoDate(e);
  const sameYear = s.getFullYear() === e.getFullYear();
  const sameMonth = sameYear && s.getMonth() === e.getMonth();
  const monthEnd = new Date(s.getFullYear(), s.getMonth() + 1, 0).getDate();
  if (sameMonth && s.getDate() === 1 && e.getDate() === monthEnd) {
    return {
      key: "custom",
      start,
      end,
      label: `${s.getMonth() + 1}月`,
      title: `${s.getFullYear()}年${s.getMonth() + 1}月工作概况`
    };
  }
  const startText = sameYear
    ? `${s.getMonth() + 1}月${s.getDate()}日`
    : `${s.getFullYear()}年${s.getMonth() + 1}月${s.getDate()}日`;
  const endText = sameYear
    ? `${e.getMonth() + 1}月${e.getDate()}日`
    : `${e.getFullYear()}年${e.getMonth() + 1}月${e.getDate()}日`;
  const label = `${startText}—${endText}`;
  return {
    key: "custom",
    start,
    end,
    label,
    title: sameYear ? `${s.getFullYear()}年${label}工作概况` : `${label}工作概况`
  };
}

function normalizeReportRange(input) {
  if (!input) return rangeDef("month");
  if (typeof input === "string") return rangeDef(input);
  if (input.start && input.end) return customRange(input.start, input.end);
  if (input.key) return rangeDef(input.key);
  return null;
}

function inRangeDay(day, range) {
  if (!day) return false;
  if (!range) return true;
  if (range.start && day < range.start) return false;
  if (range.end && day > range.end) return false;
  return true;
}

function filteredRecords(opts) {
  const o = opts || {};
  const range = rangeDef(o.rangeKey || "month");
  const pid = o.projectId || "all";
  const kind = o.kind || "all";
  const q = String(o.q || "").trim().toLowerCase();
  return recordsAll().filter((r) => {
    if (!r.day || !inRangeDay(r.day, range)) return false;
    if (pid !== "all" && r.p.id !== pid) return false;
    if (kind !== "all" && r.kind !== kind) return false;
    if (q && !((r.l.text || "") + " " + r.p.name).toLowerCase().includes(q)) return false;
    return true;
  });
}

function recordStats(records) {
  const days = new Set();
  const projects = new Set();
  let key = 0;
  for (const r of records) {
    days.add(r.day);
    projects.add(r.p.id);
    if (r.kind === "key") key++;
  }
  return { total: records.length, days: days.size, projects: projects.size, key };
}

function doneNodesInRange(range) {
  const out = [];
  for (const p of state.projects) {
    for (const n of p.nodes || []) {
      if (n.status !== "done") continue;
      const day = n.doneAt || n.date || "";
      if (!day || !inRangeDay(day, range)) continue;
      out.push({ p, n, day });
    }
  }
  return out;
}

function datePrefix(day) {
  const d = parseDate(day);
  return d ? `${d.getMonth() + 1}月${d.getDate()}日` : "";
}

const HAS_DATE_RE = /(\d{4}年)?\d{1,2}月\d{1,2}日|\d{1,2}-\d{1,2}/;

function polishPhrase(text) {
  let t = String(text || "").trim();
  t = t.replace(/^于(\d{1,2}月\d{1,2}日)/, "$1");
  t = t.replace(/^(\d{1,2}月\d{1,2}日)(?![，,、])/, "$1，");
  return t
    .replace(/完成完成/g, "完成")
    .replace(/完成该项目/g, "完成")
    .replace(/，；/g, "；")
    .replace(/；，/g, "；")
    .replace(/\s+/g, " ")
    .replace(/[。；;]+$/, "");
}

function compactEntries(list) {
  const byDay = new Map();
  for (const x of list) {
    const t = polishPhrase(x.text);
    if (!t) continue;
    if (!byDay.has(x.day)) byDay.set(x.day, []);
    byDay.get(x.day).push(t);
  }
  const out = [];
  const days = [...byDay.keys()].sort();
  for (const day of days) {
    const texts = byDay.get(day);
    const plain = [];
    const dated = [];
    for (const t of texts) {
      if (HAS_DATE_RE.test(t)) dated.push(t);
      else plain.push(t);
    }
    const parts = [];
    if (plain.length) parts.push(`${datePrefix(day)}，${plain.join("；")}`);
    for (const t of dated) parts.push(t);
    if (parts.length) out.push(parts.join("；"));
  }
  return out;
}

function polishReportText(text) {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/；；+/g, "；")
    .replace(/，。/g, "。")
    .replace(/。；/g, "；")
    .trim();
}

function buildReport(input, opts) {
  const range = normalizeReportRange(input);
  if (!range) return null;
  const includeSummary = !opts || opts.summary !== false;
  const map = new Map();
  const order = new Map();
  state.projects.forEach((p, i) => order.set(p.id, i));
  const rangeLogs = recordsAll().filter((r) => r.day && inRangeDay(r.day, range));
  const doneNodes = doneNodesInRange(range);

  function bucket(p) {
    if (!map.has(p.id)) map.set(p.id, { p, daily: [], key: [] });
    return map.get(p.id);
  }

  for (const r of rangeLogs) {
    const b = bucket(r.p);
    const item = { day: r.day, text: r.l.text };
    if (r.kind === "key") b.key.push(item);
    else b.daily.push(item);
  }

  for (const it of doneNodes) {
    const b = bucket(it.p);
    const title = String(it.n.title || "").trim();
    if (!title) continue;
    if (b.key.some((x) => x.text.includes(title))) continue;
    b.key.push({ day: it.day, text: /^(完成|已)/.test(title) ? title : "完成" + title });
  }

  const dailyItems = [];
  const keyItems = [];
  for (const b of map.values()) {
    const dailyLines = compactEntries(b.daily);
    const keyLines = compactEntries(b.key);
    if (dailyLines.length) {
      dailyItems.push({
        day: b.daily.slice().sort((a, x) => (a.day < x.day ? -1 : 1))[0].day,
        order: order.get(b.p.id) || 0,
        name: b.p.name,
        text: dailyLines.join("；") + "。"
      });
    }
    if (keyLines.length) {
      keyItems.push({
        day: b.key.slice().sort((a, x) => (a.day < x.day ? -1 : 1))[0].day,
        order: order.get(b.p.id) || 0,
        name: b.p.name,
        text: keyLines.join("；") + "。"
      });
    }
  }

  const byDay = (a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.order - b.order);
  dailyItems.sort(byDay);
  keyItems.sort(byDay);

  const projectCount = new Set([...dailyItems, ...keyItems].map((x) => x.name)).size;
  const period = range.key === "month" ? "本月" : range.key === "lastMonth" ? "上月" : "本阶段";
  const summary = `${period}共推进${projectCount}个项目，形成${rangeLogs.length}条工作记录，完成${doneNodes.length}个阶段。`;

  const lines = [range.title, ""];
  if (includeSummary) lines.push(summary, "");
  lines.push("日常工作：");
  if (dailyItems.length) {
    dailyItems.forEach((it, i) => lines.push(`${i + 1}、${it.name}：${it.text}`));
  } else {
    lines.push("1、（请补充日常工作）");
  }
  lines.push("", "重点工作：");
  if (keyItems.length) {
    keyItems.forEach((it, i) => lines.push(`${i + 1}、${it.name}：${it.text}`));
  } else {
    lines.push("1、（请补充重点工作）");
  }

  return {
    title: range.title,
    text: polishReportText(lines.join("\n")),
    range,
    counts: {
      daily: dailyItems.length,
      key: keyItems.length,
      logs: rangeLogs.length,
      done: doneNodes.length
    }
  };
}
