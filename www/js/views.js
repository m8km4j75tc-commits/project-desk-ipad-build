/* ============================================================
   views.js · 所有界面渲染  ·  v2.1
   ============================================================ */

const ICON = {
  arrow: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="12" height="12"><path d="m5 12.5 4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  edit: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M4 20h4l10-10-4-4L4 16v4Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="m13.5 6.5 4 4" stroke="currentColor" stroke-width="1.7"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="14" height="14"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  wait: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M7 3h10M7 21h10M8 3v4l4 4-4 4v4M16 3v4l-4 4 4 4v4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  report: '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M6 3h9l4 4v14H6V3Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 12h7M9 16h5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'
};

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "夜深了";
  if (h < 9) return "早上好";
  if (h < 12) return "上午好";
  if (h < 14) return "中午好";
  if (h < 18) return "下午好";
  return "晚上好";
}

/* ---------------- 顶栏 ---------------- */

function renderTitlebar() {
  const now = new Date();
  const c = counts();
  const b = agendaBuckets();
  const stale = staleProjects(14);
  $("#tbDate").textContent = `${now.getMonth() + 1} 月 ${now.getDate()} 日 · ${WEEK[now.getDay()]}`;
  const bits = [];
  if (c.late) bits.push(`${c.late} 个节点逾期`);
  if (b.today.length) bits.push(`今天 ${b.today.length} 件到期`);
  else if (b.week.length) bits.push(`本周 ${b.week.length} 件排队`);
  if (stale.length) bits.push(`${stale.length} 个项目超过 14 天没更新`);
  if (!bits.length) bits.push("所有项目都有更新");
  $("#tbSummary").innerHTML = bits.join(" · ");
}

/* ---------------- 左栏 ---------------- */

function renderRail() {
  const c = counts();
  $("#statDoing").textContent = c.doing;
  $("#statLate").textContent = c.late;
  $$(".rail-stat")[1].classList.toggle("is-zero", c.late === 0);

  const filters = [
    { k: "all", label: "全部", n: c.total },
    { k: "doing", label: "进行中", n: c.doing },
    { k: "done", label: "已完成", n: c.done }
  ];
  $("#railFilter").innerHTML = filters
    .filter((f) => f.n > 0 || f.k === "all")
    .map((f) => `<button class="chip ${state.ui.filter === f.k ? "on" : ""}" data-action="filter" data-k="${f.k}">${f.label}<i>${f.n}</i></button>`)
    .join("");

  let list = state.projects.slice();
  if (state.ui.filter === "doing") list = list.filter((p) => p.status === "doing");
  else if (state.ui.filter === "done") list = list.filter((p) => p.status === "done");

  const groups = {};
  for (const p of list) {
    const y = projectYear(p);
    (groups[y] = groups[y] || []).push(p);
  }
  const years = Object.keys(groups).sort().reverse();

  const showYear = years.length > 1;
  const html = years
    .map((y) => {
      const closed = !!state.ui.yrClosed[y];
      const items = groups[y]
        .sort((a, b) => (projectIsLate(b) - projectIsLate(a)) || a.name.localeCompare(b.name, "zh"))
        .map(railItem)
        .join("");
      if (!showYear) return items;
      return `
      <div class="rail-year ${closed ? "closed" : ""}" data-action="toggle-year" data-y="${esc(y)}">
        <span class="ry-line"></span><span>${esc(y)} 年</span><span class="count">${groups[y].length}</span>
      </div>
      ${closed ? "" : items}`;
    })
    .join("");

  $("#railList").innerHTML = html || `<div class="empty" style="padding:40px 12px">还没有项目<br><button class="btn btn-sm" data-action="new-project" style="margin-top:10px">新建第一个</button></div>`;
}

function railItem(p) {
  const pct = projectProgress(p);
  const late = projectIsLate(p);
  const dotCls = p.status === "done" ? "done" : late ? "late" : p.status;
  const n = nextNode(p);
  const waiting = waitingNodesOf(p).length;
  const stale = p.status !== "done" ? daysSinceActivity(p) : 0;
  const flags = [];
  if (waiting) flags.push(`<span class="ri-flag wait">等 ${waiting}</span>`);
  if (p.status !== "done" && stale >= 14) flags.push(`<span class="ri-flag stale">停滞 ${stale} 天</span>`);
  let meta;
  if (p.status === "done") meta = `<span class="ri-ok">已完成</span>`;
  else if (late) meta = `<span class="ri-late">逾期 ${overdueNodes(p).length}</span>`;
  else meta = `<span>${esc(p.category)}</span>`;
  const next = n && p.status !== "done" ? `<span class="ri-next">· ${esc(n.title)}</span>` : "";
  return `
  <div class="rail-item ${state.ui.currentId === p.id ? "on" : ""}" data-action="open-project" data-id="${p.id}">
    <span class="ri-dot ${dotCls}"></span>
    <div class="ri-body">
      <div class="ri-name">${esc(p.name)}</div>
      <div class="ri-meta">${meta}${next}${flags.join("")}</div>
      <div class="ri-bar"><i class="${p.status === "done" ? "done" : ""}" style="width:${pct}%"></i></div>
    </div>
  </div>`;
}

/* ---------------- 总览 ---------------- */

function renderOverview() {
  const c = counts();
  const b = agendaBuckets();
  const stale = staleProjects(14);
  const waiting = waitingNodeList();
  const recent = recordsAll().slice(0, 6);

  let line;
  if (c.late > 0) {
    line = `有 <b>${c.late}</b> 个节点已经逾期${b.today.length ? `，今天还有 ${b.today.length} 件到期` : ""}。先处理最上面几条。`;
  } else if (b.today.length) {
    line = `今天有 <b>${b.today.length}</b> 件到期，按顺序处理就行。`;
  } else if (b.week.length) {
    line = `今天没有到期节点，本周还有 <b>${b.week.length}</b> 件在排队。`;
  } else {
    line = `本周没有到期节点，可以补一补记录，或者给没排期的阶段定个日期。`;
  }
  if (stale.length) line += ` 另外有 <b>${stale.length}</b> 个项目超过 14 天没更新。`;

  const att = [];
  if (b.late.length) att.push(group("已逾期", "danger", b.late));
  if (b.today.length) att.push(group("今天到期", "warn", b.today));
  if (b.week.length) att.push(group("本周", "info", b.week));

  const progress = state.projects
    .filter((p) => p.status !== "done")
    .sort((a, bb) => projectIsLate(bb) - projectIsLate(a) || projectProgress(bb) - projectProgress(a));

  const stats = [
    { tone: "danger", n: c.late, label: "已逾期", sub: "个节点", k: "late" },
    { tone: "warn", n: b.today.length, label: "今天到期", sub: "个节点", k: "today" },
    { tone: "info", n: b.week.length, label: "本周", sub: "个节点", k: "week" },
    { tone: "stale", n: stale.length, label: "停滞项目", sub: "超 14 天没更新", k: "stale" }
  ];

  $("#view").innerHTML = `
  <div class="view-inner">
    <div class="hero">
      <div>
        <div class="hero-greet">总览 · ${WEEK[new Date().getDay()]}</div>
        <div class="hero-title">${greeting()}</div>
        <div class="hero-line">${line}</div>
      </div>
      <button class="btn btn-gold hero-log" data-action="quick-log">＋ 随手记一笔</button>
    </div>

    <div class="stats">
      ${stats
        .map(
          (s) => `<div class="stat stat-link ${s.tone} ${s.n === 0 ? "zero" : ""}" data-action="projects-filter" data-k="${s.k}" role="button" tabindex="0" title="查看${s.label}的项目">
        <b>${s.n}</b><span>${s.label}</span><em>${s.sub}</em>
      </div>`
        )
        .join("")}
    </div>

    <div class="cols">
      <div class="stack">
        <div class="card">
          <div class="card-head">
            <div class="card-title">需要处理</div>
            <div class="card-sub">${b.late.length + b.today.length + b.week.length} 件</div>
            <div class="spacer"></div>
            <button class="btn btn-sm btn-ghost" data-action="view-agenda">按日程看 →</button>
          </div>
          <div class="card-body" style="padding:6px 0 10px">
            ${
              att.length
                ? att.join("")
                : `<div class="empty"><b>本周没有到期节点</b>所有带日期的节点都在下周以后。可以去日程页，把没排期的阶段补上日期。</div>`
            }
          </div>
        </div>

        ${
          stale.length
            ? `<div class="card">
          <div class="card-head">
            <div class="card-title">超过 14 天没更新</div>
            <div class="card-sub">${stale.length} 个项目</div>
            <div class="spacer"></div>
            <button class="btn btn-sm btn-ghost" data-action="projects-filter" data-k="stale">查看全部 →</button>
          </div>
          <div class="card-body" style="padding:6px 0 10px">
            ${stale
              .map(
                (p) => `<div class="row" data-action="open-project" data-id="${p.id}">
              <div class="row-date stale">${daysSinceActivity(p)} 天</div>
              <div class="row-main">
                <div class="row-title">${esc(p.name)}</div>
                <div class="row-sub">最后更新 ${shortDate(lastActivityDay(p))} · ${esc(p.category)}</div>
              </div>
              <div class="row-due">补一条 →</div>
            </div>`
              )
              .join("")}
          </div>
        </div>`
            : ""
        }

        <div class="card">
          <div class="card-head">
            <div class="card-title">最近的记录</div>
            <div class="card-sub">你在各个项目里写下的进展</div>
            <div class="spacer"></div>
            <button class="btn btn-sm btn-ghost" data-action="view-records">全部记录 →</button>
          </div>
          <div class="card-body" style="padding:6px 0 10px">
            ${recent.length ? recent.map(logRow).join("") : `<div class="empty"><b>还没有记录</b>点右上角「记一笔」，先写一句今天做了什么。</div>`}
          </div>
        </div>
      </div>

      <div class="stack">
        <div class="card">
          <div class="card-head">
            <div class="card-title">项目进度</div>
            <div class="card-sub">${progress.length} 个在推进</div>
            <div class="spacer"></div>
            <button class="btn btn-sm btn-ghost" data-action="go-projects">全部项目 →</button>
          </div>
          <div class="prog-list">
            ${progress.length ? progress.map(progressRow).join("") : `<div class="empty">还没有在推进的项目</div>`}
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div class="card-title">等待中</div>
            <div class="card-sub">${waiting.length} 项</div>
            <div class="spacer"></div>
            <span class="card-sub">等别人 / 等审批</span>
            <button class="btn btn-sm btn-ghost" data-action="projects-filter" data-k="waiting">查看全部 →</button>
          </div>
          <div class="card-body" style="padding:6px 0 10px">
            ${
              waiting.length
                ? waiting
                    .map(
                      (it) => `<div class="row" data-action="goto-node" data-pid="${it.p.id}" data-nid="${it.n.id}">
              <div class="row-date wait">${it.days ? it.days + " 天" : "等"}</div>
              <div class="row-main">
                <div class="row-title">${esc(it.n.title)}</div>
                <div class="row-sub">${esc(it.p.name)}${it.n.waitFor ? " · 等 " + esc(it.n.waitFor) : ""}</div>
              </div>
              <div class="row-due">看看 →</div>
            </div>`
                    )
                    .join("")
                : `<div class="empty"><b>没有等待中的节点</b>节点状态选「等对方」，这里就会自动列出来。</div>`
            }
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

/* ---------------- 项目列表 ---------------- */

function renderProjects() {
  const filter = state.ui.projectFilter || "all";
  const counts = projectFilterCounts();
  const list = projectsForFilter(filter);
  const defs = [
    ["all", "全部"],
    ["doing", "在推进"],
    ["today", "今天"],
    ["week", "本周"],
    ["late", "逾期"],
    ["stale", "停滞"],
    ["waiting", "等待"],
    ["done", "已完成"]
  ];
  const chips = defs;

  $("#view").innerHTML = `
  <div class="view-inner">
    <div class="hero">
      <div>
        <div class="hero-greet">项目</div>
        <div class="hero-title">${projectFilterLabel(filter)}</div>
        <div class="hero-line">共 <span class="hero-count">${list.length}</span> 个项目；点一行进入项目，右上角可以新建。</div>
      </div>
      <button class="btn btn-primary" data-action="new-project">＋ 新建项目</button>
    </div>

    <div class="card filter-card">
      <div class="rec-bar">
        <div class="rec-group">
          ${chips
            .map(
              ([k, label]) =>
                `<button class="chip ${filter === k ? "on" : ""}" data-action="projects-filter" data-k="${k}">${label}<i>${counts[k] || 0}</i></button>`
            )
            .join("")}
        </div>
        <div class="spacer"></div>
        <span class="card-sub">按逾期、停滞、等待快速筛</span>
      </div>
    </div>

    <div class="project-list">
      ${
        list.length
          ? list.map(projectListRow).join("")
          : `<div class="card"><div class="empty" style="padding:56px 20px"><b>${
              filter === "all"
                ? "还没有项目"
                : "没有" +
                  ({
                    doing: "在推进",
                    today: "今天到期",
                    week: "本周到期",
                    late: "逾期",
                    stale: "停滞",
                    waiting: "等待中",
                    done: "已完成"
                  }[filter] || "") +
                  "的项目"
            }</b>换个筛选条件，或者点「全部」。</div></div>`
      }
    </div>
  </div>`;
}

function projectListRow(p) {
  const pct = projectProgress(p);
  const late = projectIsLate(p);
  const waiting = waitingNodesOf(p).length;
  const stale = p.status !== "done" ? daysSinceActivity(p) : 0;
  const n = nextNode(p);
  const files = (p.files || []).length;
  const dot = p.status === "done" ? "done" : late ? "late" : p.status;
  const badges = [];
  if (late) badges.push(`<span class="mini-tag danger">逾期 ${overdueNodes(p).length}</span>`);
  if (waiting) badges.push(`<span class="mini-tag wait">等 ${waiting}</span>`);
  if (p.status !== "done" && stale >= 14) badges.push(`<span class="mini-tag stale">停滞 ${stale} 天</span>`);
  return `
  <div class="project-row" data-action="open-project" data-id="${p.id}">
    <span class="pr-dot ${dot}"></span>
    <div class="pr-main">
      <div class="pr-top">
        <span class="pr-name">${esc(p.name)}</span>
        <span class="pill ${p.status}" style="height:21px;font-size:10.5px;padding:0 7px">${PSTATUS[p.status].label}</span>
        ${badges.join("")}
      </div>
      <div class="pr-meta">${esc(p.category)} · ${(p.goals || []).length} 个目标 · ${(p.nodes || []).length} 个阶段 · ${(p.logs || []).length} 条记录 · ${files} 个文件</div>
      <div class="pr-next">${esc(n ? "下一步：" + n.title : isAllDone(p) ? "可以收尾" : "还没有待办阶段")}</div>
    </div>
    <div class="pr-side">
      <div class="pr-pct">${projectHasStructure(p) ? pct + "%" : "—"}</div>
      <div class="pr-bar"><i class="${p.status === "done" ? "done" : ""}" style="width:${pct}%"></i></div>
      <div class="pr-updated">${p.status === "done" ? "已完成" : "更新于 " + shortDate(lastActivityDay(p))}</div>
    </div>
    <span class="pr-arrow">→</span>
  </div>`;
}

function group(label, tone, items) {
  return `
  <div class="att-group">
    <div class="att-head"><span class="tag ${tone}">${label}</span><span>${items.length}</span></div>
    ${items.map(attentionRow).join("")}
  </div>`;
}

function attentionRow(it) {
  const n = it.node;
  const late = it.days < 0;
  const st = currentNodeStatus(n);
  return `
  <div class="row" data-action="goto-node" data-pid="${it.project.id}" data-nid="${n.id}">
    <div class="row-date ${late ? "late" : ""}">${shortDate(n.date)}</div>
    <div class="row-main">
      <div class="row-title">${esc(n.title)}${st === "waiting" ? ' <span class="mini-tag wait">等对方</span>' : ""}</div>
      <div class="row-sub">${esc(it.project.name)}${n.note ? " · " + esc(n.note) : ""}</div>
    </div>
    <div class="row-due ${late ? "late" : ""}">${humanDay(n.date)}</div>
    <span class="row-arrow">${ICON.arrow}</span>
  </div>`;
}

function progressRow(p) {
  const pct = projectProgress(p);
  const n = nextNode(p);
  const late = projectIsLate(p);
  const meta = [];
  meta.push(p.category);
  if (late) meta.push(`逾期 ${overdueNodes(p).length}`);
  const waiting = waitingNodesOf(p).length;
  if (waiting) meta.push(`等 ${waiting}`);
  if (!projectHasStructure(p)) meta.push("未拆解");
  else if (n) meta.push(`下一步：${n.title}`);
  else meta.push(isAllDone(p) ? "可以收尾" : "没有待办节点");
  return `
  <div class="prog-item" data-action="open-project" data-id="${p.id}">
    <div class="prog-main">
      <div class="prog-name">${esc(p.name)}</div>
      <div class="prog-meta" style="${late ? "color:var(--danger)" : ""}">${meta.map(esc).join(" · ")}</div>
      <div class="prog-bar"><i class="${p.status === "done" ? "done" : ""}" style="width:${pct}%"></i></div>
    </div>
    <div class="prog-pct">${projectHasStructure(p) ? pct + "%" : "—"}</div>
  </div>`;
}

function logRow(entry) {
  const { p, l } = entry;
  const d = logDayParts(l);
  const kind = logKind(l);
  return `
  <div class="row log-row" style="align-items:flex-start" data-action="open-project" data-id="${p.id}">
    <div class="row-date">${d.day}${d.year ? `<span class="date-year">${d.year}</span>` : ""}</div>
    <div class="row-main">
      <div class="row-title log-row-text">${kind === "key" ? '<span class="kind-tag key">重点</span>' : ""}${esc(l.text)}</div>
      <div class="row-sub">${esc(p.name)}</div>
    </div>
  </div>`;
}

/* ---------------- 项目页 ---------------- */

function dueChip(p, clickable) {
  const d = daysFromToday(p.dueDate);
  if (d === null) return "";
  const attrs = clickable ? ` data-action="edit-project" data-id="${p.id}" title="点这里改计划完成日期"` : "";
  if (p.status === "done") return `<span class="dchip ${clickable ? "clickable" : ""}"${attrs}>截止 ${shortDate(p.dueDate)}</span>`;
  const tone = d < 0 ? "over" : d <= 7 ? "soon" : "";
  const txt = d < 0 ? ` · 超期 ${Math.abs(d)} 天` : d === 0 ? " · 今天到期" : ` · 还有 ${d} 天`;
  return `<span class="dchip ${tone} ${clickable ? "clickable" : ""}"${attrs}>截止 ${shortDate(p.dueDate)}${txt}</span>`;
}

function progressRing(p, pct, hasStruct) {
  if (!hasStruct) {
    return `<div class="ring-empty"><b>—</b><span>未拆解</span></div>`;
  }
  const ringR = 38;
  const circ = 2 * Math.PI * ringR;
  const dash = (pct / 100) * circ;
  const color = p.status === "done" ? "#2f6e45" : pct >= 99 ? "#b07a2e" : "#157a68";
  return `
  <div class="ring">
    <svg width="92" height="92">
      <circle cx="46" cy="46" r="${ringR}" fill="none" stroke="#eee7db" stroke-width="8"/>
      <circle cx="46" cy="46" r="${ringR}" fill="none" stroke="${color}" stroke-width="8"
        stroke-linecap="round" stroke-dasharray="${dash} ${circ}" style="transition:stroke-dasharray .4s var(--ease)"/>
    </svg>
    <div class="ring-num">${pct}<small>%</small></div>
  </div>
  <div class="ring-cap">${p.status === "done" ? "已完成" : pct >= 99 ? "待收尾" : "进度"}</div>`;
}

function renderProject() {
  const p = getProject(state.ui.currentId);
  if (!p) {
    $("#view").innerHTML = `
      <div class="view-inner">
        <div class="card" style="margin-top:40px">
          <div class="empty" style="padding:70px 20px">
            <b>从左边选一个项目</b>
            或者 <button class="btn btn-sm btn-primary" data-action="new-project" style="margin-top:12px">新建项目</button>
          </div>
        </div>
      </div>`;
    return;
  }

  const pct = projectProgress(p);
  const hasStruct = projectHasStructure(p);
  const n = nextNode(p);
  const lateList = overdueNodes(p);
  const nodes = sortedNodes(p);
  const goals = p.goals || [];
  const logs = (p.logs || []).slice().sort((a, b) => (b.at || "").localeCompare(a.at || ""));
  const waiting = waitingNodesOf(p);
  const doneGoals = goals.filter((g) => g.done).length;
  const files = p.files || [];

  $("#view").innerHTML = `
  <div class="view-inner">
    <div class="crumb"><button class="back-link" data-action="go-projects">← 项目列表</button><span class="crumb-sep">/</span><span>${esc(p.name)}</span></div>
    <div class="card p-card ${p.status === "done" ? "is-done" : ""}">
      <div class="p-head">
        <div class="p-main">
          <div class="p-eyebrow">
            <span class="p-cat">${esc(p.category)}</span>
            <span>·</span><span>${projectYear(p)} 年</span>
            <span>·</span><span>创建于 ${timeAgo(p.createdAt)}</span>
          </div>
          <h1 class="p-title ${p.status === "done" ? "done" : ""}">${esc(p.name)}</h1>
          <div class="p-meta-row">
            <span class="pill ${p.status}" data-action="status-menu" data-id="${p.id}">
              ${PSTATUS[p.status].label}<span class="caret">▾</span>
            </span>
            ${lateList.length ? `<span class="pill late" data-action="go-projects-late" title="查看逾期项目">逾期 ${lateList.length}</span>` : ""}
            ${waiting.length ? `<span class="pill waiting" data-action="scroll-waiting" title="定位到等待中的阶段">等 ${waiting.length} 项</span>` : ""}
            ${p.startDate ? `<span class="dchip clickable" data-action="edit-project" data-id="${p.id}">开始 ${shortDate(p.startDate)}</span>` : ""}
            ${p.dueDate ? dueChip(p, true) : ""}
            <span class="card-sub">${goals.length} 个目标 · ${nodes.length} 个阶段 · ${logs.length} 条记录 · ${files.length} 个文件</span>
          </div>
          ${p.desc ? `<div class="p-desc">${esc(p.desc)}</div>` : ""}
          ${
            p.focus
              ? `<div class="focusbar"><span class="fb-label">当前卡点</span><span class="fb-text">${esc(p.focus)}</span><button class="fb-edit" data-action="edit-project" data-id="${p.id}">改</button></div>`
              : `<button class="focus-add" data-action="edit-project" data-id="${p.id}">＋ 写一句当前卡点 / 下一步</button>`
          }
          <div class="p-actions">
            <button class="btn btn-sm" data-action="edit-project" data-id="${p.id}">${ICON.edit} 编辑项目</button>
            <button class="btn btn-sm" data-action="add-node" data-pid="${p.id}">${ICON.plus} 加阶段</button>
            <button class="btn btn-sm btn-ghost" data-action="quick-log" data-pid="${p.id}">＋ 记一笔</button>
            <button class="btn btn-sm btn-ghost" data-action="scroll-files">资料 ${files.length}</button>
            <button class="btn btn-sm btn-ghost" data-action="delete-project" data-id="${p.id}" style="color:var(--faint)">${ICON.trash} 删除</button>
          </div>
        </div>
        <div class="ring-wrap">
          ${progressRing(p, pct, hasStruct)}
        </div>
      </div>
    </div>

    ${nextBar(p, n, lateList, goals)}

    <div class="card timeline-card" style="margin-top:14px">
      <div class="card-head" style="padding-bottom:8px">
        <div class="card-title">阶段时间轴</div>
        <div class="card-sub">按日期排 · 点卡片改状态，点圆圈直接完成</div>
        <div class="spacer"></div>
        <button class="btn btn-sm btn-ghost" data-action="add-node" data-pid="${p.id}">＋ 加阶段</button>
      </div>
      <div class="timeline-v">
        ${
          nodes.length
            ? nodes.map((x) => timelineItem(p, x)).join("")
            : `<div class="empty" style="padding:18px 4px 10px"><b>还没有阶段</b>把这件事拆成几步，每步给个日期，时间轴就会长出来。</div>`
        }
        <div class="tl-add-row"><button class="tl-add" data-action="add-node" data-pid="${p.id}">＋ 加一个阶段</button></div>
      </div>
    </div>

    <div class="two">
      <div class="card" id="goalsCard">
        <div class="card-head">
          <div class="card-title">目标</div>
          <div class="card-sub">${doneGoals} / ${goals.length}</div>
          <div class="spacer"></div>
          <span class="card-sub">结果性目标，不必和阶段一一对应</span>
        </div>
        <div class="card-body" style="padding-top:6px">
          ${goals.length ? goals.map((g) => goalRow(p, g)).join("") : `<div class="empty" style="padding:16px 0">还没有目标。目标写小一点，更容易推进。</div>`}
          <form class="addline" data-form="add-goal" data-pid="${p.id}">
            <input name="title" placeholder="加一个目标，回车确认" autocomplete="off" />
            <button class="btn btn-primary btn-sm" type="submit">添加</button>
          </form>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div class="card-title">工作记录</div>
          <div class="card-sub">${logs.length} 条</div>
          <div class="spacer"></div>
          <button class="btn btn-sm btn-ghost" data-action="open-records" data-pid="${p.id}">全部记录 →</button>
        </div>
        <div class="card-body" style="padding-top:6px">
          <div class="logs">
            ${logs.length ? logs.map((l) => logEntry(p, l)).join("") : `<div class="empty" style="padding:16px 0">还没有记录。写一句今天推进到哪儿了。</div>`}
          </div>
          <form class="composer" data-form="add-log" data-pid="${p.id}">
            <div class="composer-kind">
              <span class="lbl">类型</span>
              <button type="button" class="kind-btn on" data-action="composer-kind" data-kind="daily">日常</button>
              <button type="button" class="kind-btn" data-action="composer-kind" data-kind="key">重点</button>
              <input type="hidden" name="kind" value="daily" />
              <span class="hint">重点会进月报的「重点工作」</span>
            </div>
            <textarea name="text" placeholder="今天做了什么？比如：完成首检，已通知供应商补样。"></textarea>
            <div class="composer-when">
              <span class="lbl">记录日期</span>
              <input type="date" name="date" value="${isoDate(todayDate())}" title="点这里改日期，默认今天" />
              <button type="button" class="chip" data-action="log-date" data-days="0">今天</button>
              <button type="button" class="chip" data-action="log-date" data-days="1">昨天</button>
              <button type="button" class="chip" data-action="log-date" data-days="2">前天</button>
              <span class="hint">不改就按今天记</span>
            </div>
            <div class="composer-foot">
              <span class="hint">Ctrl + Enter 提交 · 日期记完还能改</span>
              <div class="spacer" style="flex:1"></div>
              <button class="btn btn-primary btn-sm" type="submit">记一笔</button>
            </div>
          </form>
        </div>
      </div>
    </div>

    ${filesCard(p, files)}
  </div>`;
}

function filesCard(p, files) {
  return `
  <div class="card files-card" id="filesCard" style="margin-top:16px">
    <div class="card-head">
      <div class="card-title">项目资料</div>
      <div class="card-sub">${files.length} 个文件</div>
      <div class="spacer"></div>
      <span class="card-sub">${window.__PD_IPAD__ ? "文件复制到 App 内，原文件不受影响" : "只记录原文件位置，不复制、不占用软件空间"}</span>
      <button class="btn btn-sm btn-primary" data-action="add-files" data-pid="${p.id}">＋ 添加文件</button>
    </div>
    <div class="card-body" style="padding-top:8px">
      ${
        files.length
          ? `<div class="file-list">${files.map((f) => fileRow(p, f)).join("")}</div>`
          : `<div class="empty" style="padding:26px 16px"><b>还没有项目资料</b>可以添加 PDF、Word、图片、表格等任意文件；点击文件名可预览文字/图片。</div>`
      }
    </div>
  </div>`;
}

function fileRow(p, f) {
  const size = formatSize(f.size);
  const kind = f.kind || "other";
  const label = kind === "image" ? "图片" : kind === "text" ? "文字" : (f.ext || "文件").toUpperCase();
  return `
  <div class="file-row" data-action="preview-file" data-pid="${p.id}" data-fid="${f.id}" title="点击预览或打开">
    <span class="file-ico ${kind}">${label.slice(0, 3)}</span>
    <div class="file-main">
      <div class="file-name">${esc(f.name || f.path)}</div>
      <div class="file-path">${esc(f.path)}</div>
    </div>
    <div class="file-meta"><span>${esc(size)}</span><span>${esc((f.ext || "").toUpperCase() || "—")}</span></div>
    <div class="file-ops">
      <button class="icon-btn" data-action="preview-file" data-pid="${p.id}" data-fid="${f.id}" title="预览">预览</button>
      <button class="icon-btn" data-action="open-file" data-pid="${p.id}" data-fid="${f.id}" title="用默认程序打开">打开</button>
      <button class="icon-btn" data-action="reveal-file" data-pid="${p.id}" data-fid="${f.id}" title="在文件夹中显示">定位</button>
      <button class="icon-btn" data-action="remove-file" data-pid="${p.id}" data-fid="${f.id}" title="从项目移除（不删原文件）">×</button>
    </div>
  </div>`;
}

function formatSize(n) {
  const v = Number(n || 0);
  if (v < 1024) return v + " B";
  if (v < 1024 * 1024) return (v / 1024).toFixed(1) + " KB";
  if (v < 1024 * 1024 * 1024) return (v / 1024 / 1024).toFixed(1) + " MB";
  return (v / 1024 / 1024 / 1024).toFixed(2) + " GB";
}

function nextBar(p, n, lateList, goals) {
  if (p.status === "done") {
    return `<div class="nextbar is-done">
      <span class="nb-label">已收尾</span>
      <span class="nb-title">这个项目已经完成</span>
      <span class="nb-meta">${p.completedAt ? shortDate(p.completedAt) + " 完成" : "全部阶段已完成"}</span>
    </div>`;
  }
  if (!n) {
    if (isAllDone(p)) {
      return `<div class="nextbar is-done" data-action="complete-project" data-id="${p.id}" style="cursor:pointer">
        <span class="nb-label">可以收尾</span>
        <span class="nb-title">所有目标和阶段都完成了</span>
        <span class="nb-meta">点这里标记项目为已完成 ${ICON.arrow}</span>
      </div>`;
    }
    const left = (goals || []).filter((g) => !g.done).length;
    if (left) {
      return `<div class="nextbar is-goal" data-action="scroll-goals" style="cursor:pointer">
        <span class="nb-label">还差目标</span>
        <span class="nb-title">还有 ${left} 个目标没有完成</span>
        <span class="nb-meta">在下面勾选 →</span>
      </div>`;
    }
    return `<div class="nextbar"><span class="nb-label">下一步</span><span class="nb-title">还没有阶段</span><span class="nb-meta" data-action="add-node" data-pid="${p.id}" style="cursor:pointer">加一个 →</span></div>`;
  }
  const st = currentNodeStatus(n);
  const late = st === "late";
  const waiting = st === "waiting";
  const cls = late ? "is-late" : waiting ? "is-wait" : "";
  const meta = late ? `逾期 ${Math.abs(daysFromToday(n.date))} 天` : waiting ? (n.waitFor ? `等 ${esc(n.waitFor)}` : "等对方") : daysFromToday(n.date) === null ? "未定日期" : humanDay(n.date);
  return `<div class="nextbar ${cls}" data-action="edit-node" data-pid="${p.id}" data-nid="${n.id}">
    <span class="nb-label">${late ? "已经逾期" : waiting ? "等待中" : "下一个阶段"}</span>
    <span class="nb-title">${esc(n.title)}</span>
    <span class="nb-meta">${meta} ${ICON.arrow}</span>
  </div>`;
}

function timelineItem(p, n) {
  const st = currentNodeStatus(n);
  const cls = st === "late" ? "is-late" : st === "done" ? "is-done" : st === "doing" ? "is-doing" : st === "waiting" ? "is-wait" : "";
  const label = st === "late" ? "已延期" : NSTATUS[st] ? NSTATUS[st].label : "计划中";
  const d = n.date ? parseDate(n.date) : null;
  const dateMain = n.date ? shortDate(n.date) : "待排期";
  const dateWeek = d ? WEEK[d.getDay()] : "";
  const rel = n.status === "done" ? "已完成" : n.date ? humanDay(n.date) : "未定日期";
  const doneAt = n.status === "done" && n.doneAt ? `实际完成 ${shortDate(n.doneAt)}` : "";
  const remind = (n.reminds || []).length ? `<span class="tv-meta">🔔 提醒</span>` : "";
  return `
  <div class="tv-item ${cls}" data-action="edit-node" data-pid="${p.id}" data-nid="${n.id}" id="node-${n.id}">
    <div class="tv-date"><b>${dateMain}</b><span>${dateWeek}</span><em>${rel}</em></div>
    <div class="tv-rail"><span class="tv-dot"></span></div>
    <div class="tv-card">
      <div class="tv-top">
        <div class="tv-title">${esc(n.title)}</div>
        <span class="pill ${st}" style="height:22px;font-size:11px;padding:0 8px">${label}</span>
      </div>
      ${n.note ? `<div class="tv-note">${esc(n.note)}</div>` : ""}
      ${n.status === "waiting" && n.waitFor ? `<div class="tv-wait">${ICON.wait} 等：${esc(n.waitFor)}</div>` : ""}
      <div class="tv-foot">
        ${doneAt ? `<span class="tv-meta">${doneAt}</span>` : ""}
        ${remind}
        <span class="tv-spacer"></span>
        <button class="tv-check ${n.status === "done" ? "on" : ""}" type="button" data-action="quick-node-done" data-pid="${p.id}" data-nid="${n.id}" title="${n.status === "done" ? "标记未完成" : "标记完成"}">✓</button>
      </div>
    </div>
  </div>`;
}

function goalRow(p, g) {
  return `
  <div class="goal">
    <button class="check ${g.done ? "on" : ""}" data-action="toggle-goal" data-pid="${p.id}" data-gid="${g.id}" aria-label="切换完成">${ICON.check}</button>
    <div class="goal-text ${g.done ? "done" : ""}">${esc(g.title)}</div>
    <button class="goal-x" data-action="delete-goal" data-pid="${p.id}" data-gid="${g.id}" title="删除">×</button>
  </div>`;
}

function logEntry(p, l) {
  const d = logDayParts(l);
  const kind = logKind(l);
  return `
  <div class="log-entry ${kind === "key" ? "is-key" : ""}">
    <div class="log-when">
      <span class="log-date" title="${esc(logDay(l) || "日期未填")}">${d.day}</span>${d.year ? `<span class="log-year">${d.year}</span>` : ""}
      <button class="kind-tag ${kind}" data-action="toggle-log-kind" data-pid="${p.id}" data-lid="${l.id}" title="切换日常 / 重点">${kindLabel(kind)}</button>
      <div class="log-ops">
        <button class="icon-btn" data-action="edit-log" data-pid="${p.id}" data-lid="${l.id}" title="编辑（可改日期）">${ICON.edit}</button>
        <button class="icon-btn" data-action="delete-log" data-pid="${p.id}" data-lid="${l.id}" title="删除">${ICON.trash}</button>
      </div>
    </div>
    <div class="log-txt">${esc(l.text)}</div>
  </div>`;
}

/* ---------------- 日程 ---------------- */

function renderAgenda() {
  const b = agendaBuckets();
  const days = {};
  for (const k of ["late", "today", "week", "later"]) {
    for (const it of b[k]) {
      const key = it.node.date;
      (days[key] = days[key] || []).push(it);
    }
  }
  const keys = Object.keys(days).sort();
  const total = keys.reduce((n, k) => n + days[k].length, 0);

  const undated = [];
  for (const p of state.projects) {
    if (p.status === "done") continue;
    for (const n of p.nodes || []) {
      if (!n.date && n.status !== "done") undated.push({ project: p, node: n });
    }
  }

  $("#view").innerHTML = `
  <div class="view-inner">
    <div class="hero">
      <div>
        <div class="hero-greet">日程</div>
        <div class="hero-title">接下来要发生的事</div>
        <div class="hero-line">${total ? `共 ${total} 个待办阶段，按日期排好了。逾期的排在最前面。` : `没有排期中的阶段。去项目里加一个吧。`}${
          undated.length ? ` 还有 <span class="hero-count">${undated.length}</span> 个阶段没定日期。` : ""
        }</div>
      </div>
      <button class="btn btn-gold" data-action="quick-log">＋ 记一笔</button>
    </div>
    <div class="card">
      <div class="card-body" style="padding:6px 18px 18px">
        ${
          keys.length
            ? keys
                .map((k) => {
                  const d = parseDate(k);
                  const late = daysFromToday(k) < 0;
                  const isToday = daysFromToday(k) === 0;
                  return `
          <div class="agenda-day">
            <div class="ag-day">
              <div class="ag-num" style="${late ? "color:var(--danger)" : isToday ? "color:var(--accent)" : ""}">${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}</div>
              <div class="ag-wd">${late ? "逾期" : isToday ? "今天" : WEEK[d.getDay()]}</div>
            </div>
            <div class="ag-items">
              ${days[k]
                .map(
                  (it) => `
                <div class="ag-item ${late ? "is-late" : ""}" data-action="goto-node" data-pid="${it.project.id}" data-nid="${it.node.id}">
                  <span class="dot ${currentNodeStatus(it.node)}"></span>
                  <div>
                    <div class="ag-title">${esc(it.node.title)}${it.node.status === "waiting" ? ' <span class="mini-tag wait">等对方</span>' : ""}</div>
                    <div class="ag-proj">${esc(it.project.name)}</div>
                  </div>
                  <div class="right">
                    <span class="card-sub">${humanDay(it.node.date)}</span>
                    ${ICON.arrow}
                  </div>
                </div>`
                )
                .join("")}
            </div>
          </div>`;
                })
                .join("")
            : `<div class="empty" style="padding:60px 20px"><b>日程是空的</b>给项目加上日期，这里就会自动排出来。</div>`
        }
      </div>
    </div>

    ${
      undated.length
        ? `<div class="card" style="margin-top:16px">
      <div class="card-head">
        <div class="card-title">还没排期的阶段</div>
        <div class="card-sub">${undated.length} 个</div>
        <div class="spacer"></div>
        <span class="card-sub">给它们一个日期，就能进到上面的日程里</span>
      </div>
      <div class="card-body" style="padding:8px 0 12px">
        ${undated
          .map(
            (it) => `
          <div class="row" data-action="edit-node" data-pid="${it.project.id}" data-nid="${it.node.id}">
            <div class="row-main">
              <div class="row-title">${esc(it.node.title)}${it.node.status === "waiting" ? ' <span class="mini-tag wait">等对方</span>' : ""}</div>
              <div class="row-sub">${esc(it.project.name)}</div>
            </div>
            <div class="row-due">填日期</div>
            <span class="row-arrow">${ICON.arrow}</span>
          </div>`
          )
          .join("")}
      </div>
    </div>`
        : ""
    }
  </div>`;
}

/* ---------------- 记录 ---------------- */

function renderRecords() {
  const rangeKey = state.ui.recRange || "month";
  const range = rangeDef(rangeKey);
  const projectId = state.ui.recProject || "all";
  const kind = state.ui.recKind || "all";
  const query = state.ui.recQuery || "";
  const records = filteredRecords({ rangeKey, projectId, kind, q: query });
  const stats = recordStats(records);

  const groups = new Map();
  for (const r of records) {
    if (!groups.has(r.day)) groups.set(r.day, []);
    groups.get(r.day).push(r);
  }
  const dayKeys = [...groups.keys()].sort().reverse();

  const projectOptions = state.projects
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, "zh"))
    .map((p) => `<option value="${p.id}" ${projectId === p.id ? "selected" : ""}>${esc(p.name)}</option>`)
    .join("");

  $("#view").innerHTML = `
  <div class="view-inner">
    <div class="hero rec-hero">
      <div>
        <div class="hero-greet">记录 · ${esc(range.label)}</div>
        <div class="hero-title">工作记录</div>
        <div class="hero-line">共 <b>${stats.total}</b> 条 · 覆盖 ${stats.projects} 个项目 · ${stats.days} 天有记录 · 其中重点 ${stats.key} 条</div>
      </div>
      <button class="btn btn-primary btn-report" data-action="open-report">${ICON.report} 生成工作概况</button>
    </div>

    <div class="card filter-card">
      <div class="rec-bar">
        <div class="rec-group">
          ${[
            ["month", "本月"],
            ["lastMonth", "上月"],
            ["week", "本周"],
            ["30", "近30天"],
            ["all", "全部时间"]
          ]
            .map(([k, label]) => `<button class="chip ${rangeKey === k ? "on" : ""}" data-action="rec-range" data-k="${k}">${label}</button>`)
            .join("")}
        </div>
        <div class="rec-sep"></div>
        <div class="rec-group">
          <button class="chip ${kind === "all" ? "on" : ""}" data-action="rec-kind" data-k="all">全部</button>
          <button class="chip ${kind === "daily" ? "on" : ""}" data-action="rec-kind" data-k="daily">日常</button>
          <button class="chip ${kind === "key" ? "on" : ""}" data-action="rec-kind" data-k="key">重点</button>
        </div>
        <div class="spacer"></div>
        <select id="recProject" class="rec-select" title="按项目筛选">
          <option value="all">全部项目</option>
          ${projectOptions}
        </select>
        <div class="rec-search">
          <input id="recSearch" type="text" placeholder="搜记录…" value="${esc(query)}" />
          ${query ? `<button class="rec-clear" data-action="rec-clear" title="清空">×</button>` : ""}
        </div>
      </div>
    </div>

    <div class="mini-stats">
      <div class="mini-stat"><b>${stats.total}</b><span>条记录</span></div>
      <div class="mini-stat"><b>${stats.projects}</b><span>个项目</span></div>
      <div class="mini-stat"><b>${stats.days}</b><span>天有记录</span></div>
      <div class="mini-stat gold"><b>${stats.key}</b><span>条重点</span></div>
    </div>

    <div class="rec-hint">点每条记录上的「日常 / 重点」可以切换类型；生成月报时，重点会进「重点工作」，已完成的阶段会自动补进重点工作。</div>

    <div class="card rec-list-card">
      ${
        dayKeys.length
          ? dayKeys
              .map((day) => {
                const d = parseDate(day);
                const items = groups.get(day);
                return `<div class="rec-day">
          <div class="rec-day-head">
            <span class="rec-day-date">${d.getMonth() + 1} 月 ${d.getDate()} 日</span>
            <span class="rec-day-week">${WEEK[d.getDay()]}</span>
            <span class="rec-day-count">${items.length} 条</span>
          </div>
          <div class="rec-rows">
            ${items.map(recRow).join("")}
          </div>
        </div>`;
              })
              .join("")
          : `<div class="empty" style="padding:56px 20px"><b>这个范围内没有记录</b>换一个时间范围，或点右上角「记一笔」写一条。</div>`
      }
    </div>
  </div>`;
}

function recRow(r) {
  return `
  <div class="rec-row" data-action="open-project" data-id="${r.p.id}">
    <div class="rec-time">${r.time || "—"}</div>
    <div class="rec-main">
      <div class="rec-meta">
        <span class="rec-proj">${esc(r.p.name)}</span>
        <span class="kind-tag ${r.kind}">${kindLabel(r.kind)}</span>
      </div>
      <div class="rec-text">${esc(r.l.text)}</div>
    </div>
    <div class="rec-ops">
      <button class="icon-btn" data-action="edit-log" data-pid="${r.p.id}" data-lid="${r.l.id}" title="编辑">${ICON.edit}</button>
      <button class="icon-btn" data-action="delete-log" data-pid="${r.p.id}" data-lid="${r.l.id}" title="删除">${ICON.trash}</button>
    </div>
  </div>`;
}

/* ---------------- 总渲染 ---------------- */

function renderView() {
  $$("#segNav button").forEach((b) => {
    const v = b.dataset.view;
    b.classList.toggle("on", v === state.ui.view || (v === "projects" && state.ui.view === "project"));
  });
  try {
    if (state.ui.view === "overview") renderOverview();
    else if (state.ui.view === "projects") renderProjects();
    else if (state.ui.view === "project") renderProject();
    else if (state.ui.view === "agenda") renderAgenda();
    else if (state.ui.view === "records") renderRecords();
    else renderOverview();
  } catch (e) {
    window.__err = (e && e.stack) || String(e);
    $("#view").innerHTML = `<div class="view-inner"><div class="card" style="margin-top:30px"><div class="empty"><b>这一页没画出来</b>${esc(
      String((e && e.message) || e)
    )}</div></div></div>`;
  }
}

function renderAll() {
  const prevView = renderAll._lastView;
  renderTitlebar();
  renderRail();
  renderView();
  const active = $("#railList .rail-item.on");
  if (active) active.scrollIntoView({ block: "nearest", inline: "nearest" });
  if (prevView !== state.ui.view) {
    renderAll._lastView = state.ui.view;
    setTimeout(scrollViewTop, 0);
    setTimeout(scrollViewTop, 180);
  }
}
