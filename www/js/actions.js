/* ============================================================
   actions.js · 交互、弹窗、提醒、快捷键  ·  v2.1
   ============================================================ */

let dataPath = "";
let remindRoot = null;

/* ---------------- 提示条 ---------------- */

function toast(msg, opts) {
  const o = opts || {};
  const root = $("#toastRoot");
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<span>${msg}</span>`;
  if (o.actionLabel) {
    const b = document.createElement("button");
    b.textContent = o.actionLabel;
    b.onclick = () => {
      el.remove();
      o.onAction && o.onAction();
    };
    el.appendChild(b);
  }
  root.appendChild(el);
  setTimeout(() => {
    el.style.transition = "opacity .2s, transform .2s";
    el.style.opacity = "0";
    el.style.transform = "translateY(6px)";
    setTimeout(() => el.remove(), 220);
  }, o.duration || 3200);
}

/* ---------------- 弹窗 ---------------- */

let modalCleanup = null;

function openModal(cfg) {
  const root = $("#modalRoot");
  root.innerHTML = `
    <div class="backdrop" data-close="1"></div>
    <div class="sheet" style="width:min(${cfg.width || 580}px, calc(100vw - 48px))">
      <div class="sheet-head">
        <div>
          <div class="sheet-title">${cfg.title}</div>
          ${cfg.desc ? `<div class="sheet-desc">${cfg.desc}</div>` : ""}
        </div>
        <button class="sheet-x" data-close="1" aria-label="关闭">✕</button>
      </div>
      <div class="sheet-body">${cfg.body || ""}</div>
      ${cfg.foot ? `<div class="sheet-foot">${cfg.foot}</div>` : ""}
    </div>`;
  root.classList.add("on");
  const sheet = $(".sheet", root);
  root.querySelector(".backdrop").onclick = closeModal;
  root.querySelector(".sheet-x").onclick = closeModal;
  if (cfg.onMount) modalCleanup = cfg.onMount(sheet) || null;
  setTimeout(() => {
    const f = sheet.querySelector("input,textarea,select");
    if (f && cfg.autofocus !== false) f.focus();
  }, 60);
}

function closeModal() {
  const root = $("#modalRoot");
  if (typeof modalCleanup === "function") modalCleanup();
  modalCleanup = null;
  root.classList.remove("on");
  root.innerHTML = "";
}

/* ---------------- 项目弹窗 ---------------- */

function openProjectModal(id) {
  const p = id ? getProject(id) : null;
  const isNew = !p;
  const cats = Array.from(new Set([...CATEGORIES, ...state.projects.map((x) => x.category)])).filter(Boolean);

  openModal({
    title: isNew ? "新建项目" : "编辑项目",
    desc: isNew ? "先写清楚要做什么，阶段可以稍后再补。" : "",
    width: 640,
    body: `
      <form id="pjForm">
        <div class="field">
          <label>项目名称</label>
          <input name="name" type="text" placeholder="例如：四季酒套装礼盒" value="${esc(p ? p.name : "")}" />
        </div>
        <div class="field-row">
          <div class="field">
            <label>分类</label>
            <input name="category" type="text" list="catList" value="${esc(p ? p.category : "产品开发")}" />
            <datalist id="catList">${cats.map((c) => `<option value="${esc(c)}">`).join("")}</datalist>
          </div>
          <div class="field">
            <label>归属年度</label>
            <input name="year" type="text" placeholder="留空则自动判断" value="${esc(p ? p.year : "")}" />
          </div>
        </div>
        <div class="field">
          <label>状态</label>
          <select name="status">
            ${Object.entries(PSTATUS).map(([k, v]) => `<option value="${k}" ${p && p.status === k ? "selected" : ""}>${v.label}</option>`).join("")}
          </select>
        </div>
        <div class="field-row">
          <div class="field">
            <label>开始日期</label>
            <input name="startDate" type="date" value="${esc(p ? p.startDate : isoDate(new Date()))}" />
          </div>
          <div class="field">
            <label>计划完成（可不填）</label>
            <input name="dueDate" type="date" value="${esc(p ? p.dueDate : "")}" />
          </div>
        </div>
        <div class="field">
          <label>一句话说明（可不填）</label>
          <textarea name="desc" placeholder="这个项目要做到什么程度？">${esc(p ? p.desc : "")}</textarea>
        </div>
        <div class="field">
          <label>当前卡点 / 下一步（可不填）</label>
          <input name="focus" type="text" placeholder="例如：等申仁霍伟回合同、等评审会排期" value="${esc(p ? p.focus : "")}" />
          <div class="hintline">会显示在项目标题下面，比自动算的“下一个阶段”更准。</div>
        </div>
        ${
          isNew
            ? `<div class="field">
          <label>用模板起个头（可选）</label>
          <select name="template">
            ${Object.entries(TEMPLATES).map(([k, v]) => `<option value="${k}">${v.label}${v.steps.length ? " · " + v.steps.join(" → ") : ""}</option>`).join("")}
          </select>
          <div class="hintline">阶段会先生成，日期留空，之后再补。</div>
        </div>`
            : ""
        }
      </form>`,
    foot: `
      ${!isNew ? `<button class="btn btn-sm btn-danger" id="pjDelete">删除项目</button>` : ""}
      <div class="spacer" style="flex:1"></div>
      <button class="btn btn-sm" data-close-btn="1">取消</button>
      <button class="btn btn-sm btn-primary" id="pjSave">${isNew ? "创建" : "保存"}</button>`,
    onMount(sheet) {
      const saveBtn = $("#pjSave", sheet);
      const submit = () => {
        const f = $("#pjForm", sheet);
        const name = f.name.value.trim();
        if (!name) {
          f.name.focus();
          toast("先给项目起个名字");
          return;
        }
        const startDate = f.startDate.value || "";
        const dueDate = f.dueDate.value || "";
        if (startDate && dueDate && dueDate < startDate) {
          toast("计划完成不能早于开始日期");
          f.dueDate.focus();
          return;
        }
        snapshot(isNew ? "新建项目" : "编辑项目");
        if (isNew) {
          const tpl = TEMPLATES[f.template.value] || TEMPLATES.none;
          const proj = {
            id: uid(),
            name,
            category: f.category.value.trim() || "产品开发",
            status: f.status.value,
            desc: f.desc.value.trim(),
            focus: f.focus.value.trim(),
            year: f.year.value.trim(),
            startDate,
            dueDate,
            goals: [],
            nodes: tpl.steps.map((s) => ({ id: uid(), title: s, date: "", status: "plan", note: "", waitFor: "", waitSince: "", doneAt: "", reminds: [] })),
            logs: [],
            createdAt: new Date().toISOString(),
            completedAt: ""
          };
          state.projects.unshift(proj);
          state.ui.currentId = proj.id;
          state.ui.view = "project";
        } else {
          p.name = name;
          p.category = f.category.value.trim() || p.category;
          p.year = f.year.value.trim();
          p.status = f.status.value;
          p.desc = f.desc.value.trim();
          p.focus = f.focus.value.trim();
          p.startDate = startDate;
          p.dueDate = dueDate;
          if (p.status === "done" && !p.completedAt) p.completedAt = isoDate(new Date());
          if (p.status !== "done") p.completedAt = "";
        }
        save(true);
        closeModal();
        renderAll();
        scrollViewTop();
        toast(isNew ? "项目已创建" : "已保存");
      };
      saveBtn.onclick = submit;
      $("#pjForm", sheet).addEventListener("submit", (e) => {
        e.preventDefault();
        submit();
      });
      const del = $("#pjDelete", sheet);
      if (del) del.onclick = () => confirmDeleteProject(p);
    }
  });
}

function confirmDeleteProject(p) {
  openModal({
    title: "删除这个项目？",
    width: 460,
    body: `<div style="font-size:13.4px;color:var(--muted);line-height:1.7">「${esc(p.name)}」和它的 ${(p.nodes || []).length} 个阶段、${(p.goals || []).length} 个目标、${(p.logs || []).length} 条记录都会被删除。<br>删完会给你 10 秒撤销的机会。</div>`,
    foot: `<div class="spacer" style="flex:1"></div><button class="btn btn-sm" data-close-btn="1">再想想</button><button class="btn btn-sm btn-danger" id="okDel">删除</button>`,
    onMount(sheet) {
      $("#okDel", sheet).onclick = () => {
        snapshot("删除项目：" + p.name);
        state.projects = state.projects.filter((x) => x.id !== p.id);
        if (state.ui.currentId === p.id) {
          state.ui.currentId = state.projects[0] ? state.projects[0].id : "";
          state.ui.view = "overview";
        }
        save(true);
        closeModal();
        renderAll();
        toast("项目已删除", { actionLabel: "撤销", onAction: undo, duration: 10000 });
      };
    }
  });
}

/* ---------------- 状态菜单 ---------------- */

function openStatusMenu(p, anchor) {
  document.querySelectorAll(".popmenu").forEach((n) => n.remove());
  const menu = document.createElement("div");
  menu.className = "popmenu";
  menu.innerHTML = Object.entries(PSTATUS)
    .map(([k, v]) => `<button data-st="${k}"><span class="dot ${k}"></span>${v.label}</button>`)
    .join("");
  document.body.appendChild(menu);
  const r = anchor.getBoundingClientRect();
  menu.style.left = Math.min(r.left, window.innerWidth - 190) + "px";
  menu.style.top = Math.min(r.bottom + 6, window.innerHeight - 180) + "px";
  menu.addEventListener("click", (e) => {
    const b = e.target.closest("[data-st]");
    if (!b) return;
    const next = b.dataset.st;
    if (next !== p.status) {
      snapshot("改状态：" + p.name);
      p.status = next;
      p.completedAt = next === "done" ? isoDate(new Date()) : "";
      save(true);
      renderAll();
    }
    menu.remove();
  });
  setTimeout(() => {
    const off = (ev) => {
      if (!menu.contains(ev.target)) {
        menu.remove();
        document.removeEventListener("mousedown", off);
      }
    };
    document.addEventListener("mousedown", off);
  }, 10);
}

/* ---------------- 节点弹窗 ---------------- */

function openNodeModal(projectId, nodeId) {
  const p = getProject(projectId);
  if (!p) return;
  const n = nodeId ? (p.nodes || []).find((x) => x.id === nodeId) : null;
  const isNew = !n;
  const r = (n && (n.reminds || [])[0]) || (n && n.remind) || null;

  openModal({
    title: isNew ? "加一个阶段" : "阶段详情",
    desc: isNew ? "一件事、一个日期。日期可以点开日历选，也能用下面的快捷按钮。" : "",
    width: 580,
    body: `
      <form id="ndForm">
        <div class="field">
          <label>要做什么</label>
          <input name="title" type="text" placeholder="例如：完成首检" value="${esc(n ? n.title : "")}" />
        </div>
        <div class="field">
          <label>日期</label>
          <input name="date" type="date" value="${esc(n ? n.date : "")}" />
          <div class="quick-dates">
            <button type="button" class="chip" data-quick="0">今天</button>
            <button type="button" class="chip" data-quick="1">明天</button>
            <button type="button" class="chip" data-quick="7">一周后</button>
            <button type="button" class="chip" data-quick="14">两周后</button>
            <button type="button" class="chip" data-quick="clear">清空（待定）</button>
          </div>
          <div class="hintline">留空就是「未定日期」，不算逾期。</div>
        </div>
        <div class="field-row">
          <div class="field">
            <label>状态</label>
            <select name="status">
              ${Object.entries(NSTATUS).map(([k, v]) => `<option value="${k}" ${n && n.status === k ? "selected" : ""}>${v.label}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>实际完成（完成时自动填）</label>
            <input name="doneAt" type="date" value="${esc(n ? n.doneAt : "")}" />
          </div>
        </div>
        <div class="field">
          <label>在等谁 / 等什么（状态选「等对方」时填）</label>
          <input name="waitFor" type="text" placeholder="例如：申仁霍伟回合同、供应商回样" value="${esc(n ? n.waitFor : "")}" />
        </div>
        <div class="field">
          <label>备注（可不填）</label>
          <textarea name="note" placeholder="要提醒自己的细节">${esc(n ? n.note : "")}</textarea>
        </div>
        <div class="field">
          <label>到点提醒我</label>
          <div style="display:flex;align-items:center;gap:10px">
            <label class="switch"><input type="checkbox" name="remindOn" ${r ? "checked" : ""}/><i></i></label>
            <select name="remindOffset" style="width:130px;height:36px;border:1px solid var(--line);border-radius:10px;padding:0 8px;background:#fdfcfa">
              ${[0, 1, 2, 3, 7].map((d) => `<option value="${d}" ${r && Number(r.offset != null ? r.offset : r.days) === d ? "selected" : ""}>${d === 0 ? "当天" : "提前 " + d + " 天"}</option>`).join("")}
            </select>
            <input name="remindTime" type="time" value="${r ? r.time : "09:00"}" style="width:110px;height:36px;border:1px solid var(--line);border-radius:10px;padding:0 8px;background:#fdfcfa" />
          </div>
          <div class="hintline">需要工作台开着（最小化也行）。关着的时候错过的，24 小时内会补提醒。</div>
        </div>
      </form>`,
    foot: `
      ${!isNew ? `<button class="btn btn-sm btn-danger" id="ndDel">删除</button>` : ""}
      ${!isNew ? `<button class="btn btn-sm" id="ndDone">${n.status === "done" ? "标记未完成" : "标记完成"}</button>` : ""}
      <div class="spacer" style="flex:1"></div>
      <button class="btn btn-sm" id="ndCancel">取消</button>
      <button class="btn btn-sm btn-primary" id="ndSave">保存</button>`,
    onMount(sheet) {
      const f = $("#ndForm", sheet);
      f.querySelectorAll("[data-quick]").forEach((b) => {
        b.onclick = () => {
          if (b.dataset.quick === "clear") {
            f.date.value = "";
            return;
          }
          const d = new Date();
          d.setDate(d.getDate() + Number(b.dataset.quick));
          f.date.value = isoDate(d);
        };
      });
      f.status.onchange = () => {
        if (f.status.value === "done" && !f.doneAt.value) f.doneAt.value = isoDate(new Date());
      };

      const submit = () => {
        const title = f.title.value.trim();
        if (!title) {
          f.title.focus();
          toast("写一句要做什么");
          return;
        }
        const date = /^\d{4}-\d{2}-\d{2}$/.test(f.date.value) ? f.date.value : "";
        const status = f.status.value;
        const remindOn = f.remindOn.checked && date && status !== "done";
        const old = (n && (n.reminds || [])[0]) || null;
        const reminds = remindOn
          ? [
              {
                id: (old && old.id) || uid(),
                days: Number(f.remindOffset.value),
                time: f.remindTime.value || "09:00",
                last: (old && old.last) || ""
              }
            ]
          : [];
        const doneAt = status === "done" ? f.doneAt.value || isoDate(new Date()) : "";
        const waitSince = status === "waiting" ? (n && n.waitSince) || isoDate(new Date()) : "";

        snapshot(isNew ? "新建阶段" : "修改阶段");
        if (isNew) {
          p.nodes.push({
            id: uid(),
            title,
            date,
            status,
            note: f.note.value.trim(),
            waitFor: f.waitFor.value.trim(),
            waitSince,
            doneAt,
            reminds
          });
        } else {
          n.title = title;
          n.date = date;
          n.status = status;
          n.note = f.note.value.trim();
          n.waitFor = f.waitFor.value.trim();
          n.waitSince = waitSince;
          n.doneAt = doneAt;
          n.reminds = reminds;
        }
        save(true);
        closeModal();
        renderAll();
        toast(isNew ? "阶段已加上" : "已保存");
      };

      $("#ndSave", sheet).onclick = submit;
      f.addEventListener("submit", (e) => {
        e.preventDefault();
        submit();
      });
      $("#ndCancel", sheet).onclick = closeModal;

      const del = $("#ndDel", sheet);
      if (del)
        del.onclick = () => {
          snapshot("删除阶段");
          p.nodes = p.nodes.filter((x) => x.id !== n.id);
          save(true);
          closeModal();
          renderAll();
          toast("阶段已删除", { actionLabel: "撤销", onAction: undo });
        };

      const done = $("#ndDone", sheet);
      if (done)
        done.onclick = () => {
          snapshot("切换阶段状态");
          if (n.status === "done") {
            n.status = "doing";
            n.doneAt = "";
          } else {
            n.status = "done";
            n.doneAt = isoDate(new Date());
            n.waitSince = "";
            n.reminds = [];
          }
          save(true);
          closeModal();
          renderAll();
          toast(n.status === "done" ? "完成了一个阶段" : "已改回进行中");
        };
    }
  });
}

function toggleNodeDone(projectId, nodeId) {
  const p = getProject(projectId);
  if (!p) return;
  const n = (p.nodes || []).find((x) => x.id === nodeId);
  if (!n) return;
  snapshot(n.status === "done" ? "改回进行中" : "完成阶段");
  if (n.status === "done") {
    n.status = "doing";
    n.doneAt = "";
  } else {
    n.status = "done";
    n.doneAt = isoDate(new Date());
    n.waitSince = "";
    n.reminds = [];
  }
  save(true);
  renderAll();
  toast(n.status === "done" ? "完成了一个阶段" : "已改回进行中");
}

/* ---------------- 工作记录 ---------------- */

function openLogModal(p, log) {
  let kind = logKind(log);
  openModal({
    title: "修改记录",
    width: 540,
    body: `
      <div class="field"><label>内容</label><textarea id="lgText" style="min-height:120px">${esc(log.text)}</textarea></div>
      <div class="field">
        <label>类型</label>
        <div class="kind-pick" id="lgKindPick">
          <button type="button" class="kind-btn ${kind === "daily" ? "on" : ""}" data-lgkind="daily">日常</button>
          <button type="button" class="kind-btn ${kind === "key" ? "on" : ""}" data-lgkind="key">重点</button>
          <span class="hint">重点会进月报的「重点工作」</span>
        </div>
      </div>
      <div class="field">
        <label>记录日期</label>
        <input id="lgDate" type="date" value="${logDay(log) || isoDate(new Date())}" />
        <div class="quick-dates">
          <button type="button" class="chip" data-lgdays="0">今天</button>
          <button type="button" class="chip" data-lgdays="1">昨天</button>
          <button type="button" class="chip" data-lgdays="2">前天</button>
          <button type="button" class="chip" data-lgdays="7">一周前</button>
        </div>
      </div>`,
    foot: `<button class="btn btn-sm btn-danger" id="lgDel">删除</button><div class="spacer" style="flex:1"></div><button class="btn btn-sm" data-close-btn="1">取消</button><button class="btn btn-sm btn-primary" id="lgSave">保存</button>`,
    onMount(sheet) {
      const ta = $("#lgText", sheet);
      const dateInput = $("#lgDate", sheet);
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
      sheet.querySelectorAll("[data-lgkind]").forEach((b) => {
        b.onclick = () => {
          kind = b.dataset.lgkind;
          sheet.querySelectorAll("[data-lgkind]").forEach((x) => x.classList.toggle("on", x === b));
        };
      });
      sheet.querySelectorAll("[data-lgdays]").forEach((b) => {
        b.onclick = () => {
          const d = new Date();
          d.setDate(d.getDate() + Number(b.dataset.lgdays));
          dateInput.value = isoDate(d);
        };
      });
      $("#lgSave", sheet).onclick = () => {
        const text = ta.value.trim();
        if (!text) return toast("内容不能为空");
        snapshot("修改记录");
        const day = dateInput.value || isoDate(new Date());
        const old = new Date(log.at);
        const ok = !isNaN(old.getTime());
        log.at = `${day}T${ok ? pad2(old.getHours()) : "09"}:${ok ? pad2(old.getMinutes()) : "00"}:00`;
        log.text = text;
        log.kind = kind;
        save(true);
        closeModal();
        renderAll();
        toast("已保存");
      };
      $("#lgDel", sheet).onclick = () => {
        snapshot("删除记录");
        p.logs = p.logs.filter((x) => x.id !== log.id);
        save(true);
        closeModal();
        renderAll();
        toast("记录已删除", { actionLabel: "撤销", onAction: undo });
      };
    }
  });
}

function openQuickLog(projectId) {
  const projects = state.projects.filter((p) => p.status !== "done");
  if (!projects.length) {
    toast("先建一个项目，再记工作记录");
    return;
  }
  let pid = projects[0].id;
  if (projectId && getProject(projectId)) pid = projectId;
  else if (state.ui.currentId && getProject(state.ui.currentId) && getProject(state.ui.currentId).status !== "done") pid = state.ui.currentId;
  let kind = "daily";
  const options = state.projects.map((p) => `<option value="${p.id}" ${p.id === pid ? "selected" : ""}>${esc(p.name)}${p.status === "done" ? "（已完成）" : ""}</option>`).join("");

  openModal({
    title: "记一笔",
    desc: "随手记下今天做了什么；日期可以改，记录会进项目的时间线。",
    width: 580,
    autofocus: false,
    body: `
      <form id="qlForm">
        <div class="field">
          <label>记到哪个项目</label>
          <select name="project" id="qlProject">${options}</select>
        </div>
        <div class="field">
          <label>内容</label>
          <textarea name="text" id="qlText" placeholder="例如：11月30日，完成渠道商大会奖杯设计。" style="min-height:130px"></textarea>
        </div>
        <div class="field-row">
          <div class="field">
            <label>记录日期</label>
            <input name="date" type="date" value="${isoDate(todayDate())}" />
          </div>
          <div class="field">
            <label>类型</label>
            <div class="kind-pick" id="qlKindPick">
              <button type="button" class="kind-btn on" data-qlkind="daily">日常</button>
              <button type="button" class="kind-btn" data-qlkind="key">重点</button>
            </div>
          </div>
        </div>
        <div class="quick-dates" style="margin-top:-4px">
          <button type="button" class="chip" data-qldays="0">今天</button>
          <button type="button" class="chip" data-qldays="1">昨天</button>
          <button type="button" class="chip" data-qldays="2">前天</button>
          <span class="hint" style="align-self:center">重点会进月报的「重点工作」</span>
        </div>
      </form>`,
    foot: `<div class="spacer" style="flex:1"></div><button class="btn btn-sm" data-close-btn="1">取消</button><button class="btn btn-sm btn-primary" id="qlSave">记下来</button>`,
    onMount(sheet) {
      const f = $("#qlForm", sheet);
      const ta = $("#qlText", sheet);
      ta.focus();
      sheet.querySelectorAll("[data-qlkind]").forEach((b) => {
        b.onclick = () => {
          kind = b.dataset.qlkind;
          sheet.querySelectorAll("[data-qlkind]").forEach((x) => x.classList.toggle("on", x === b));
        };
      });
      sheet.querySelectorAll("[data-qldays]").forEach((b) => {
        b.onclick = () => {
          const d = new Date();
          d.setDate(d.getDate() + Number(b.dataset.qldays));
          f.date.value = isoDate(d);
        };
      });
      const submit = () => {
        const text = ta.value.trim();
        if (!text) return toast("先写一句做了什么");
        const p = getProject(f.project.value);
        if (!p) return toast("这个项目不见了");
        const day = /^\d{4}-\d{2}-\d{2}$/.test(f.date.value) ? f.date.value : isoDate(new Date());
        const now = new Date();
        snapshot("记一笔");
        p.logs.push({
          id: uid(),
          at: `${day}T${pad2(now.getHours())}:${pad2(now.getMinutes())}:00`,
          text,
          kind
        });
        state.ui.currentId = p.id;
        save(true);
        closeModal();
        renderAll();
        toast(`已记到「${p.name}」`, {
          actionLabel: "看记录",
          onAction: () => {
            state.ui.currentId = p.id;
            state.ui.view = "records";
            state.ui.recProject = "all";
            state.ui.recRange = "month";
            save(true);
            renderAll();
          }
        });
      };
      $("#qlSave", sheet).onclick = submit;
      f.addEventListener("submit", (e) => {
        e.preventDefault();
        submit();
      });
    }
  });
}

/* ---------------- 设置 ---------------- */

async function openSettings() {
  const info = await window.desk.info();
  const isIOS = info.platform === "ios";
  const autos = isIOS ? { openAtLogin: false } : await window.desk.getAutostart();
  const backups = await window.desk.listBackups();

  openModal({
    title: "设置与备份",
    desc: isIOS ? "数据只保存在 iPad 的 App 里，不联网、不上传。" : "数据一直在你自己的电脑上，不联网、不上传。",
    width: 660,
    body: `
      <div class="set-list">
        <div class="set-row">
          <div class="set-main">
            <div class="set-name">数据保存位置</div>
            <div class="set-desc">${esc(info.dataPath)}</div>
          </div>
          ${isIOS ? "" : '<button class="btn btn-sm" id="reveal">打开文件夹</button>'}
        </div>
        <div class="set-row">
          <div class="set-main">
            <div class="set-name">每天自动备份</div>
            <div class="set-desc">每次保存时，当天第一份会自动留档，最多保留 20 天。</div>
          </div>
          <span class="card-sub">${backups.length} 份</span>
        </div>
        <div class="set-row">
          <div class="set-main">
            <div class="set-name">${isIOS ? "导入 / 导出数据" : "手动备份"}</div>
            <div class="set-desc">${isIOS ? "导出到文件 App，或从电脑导出的 data.json 导入。" : "导出一个 JSON，换电脑时用「导入」恢复。"}</div>
          </div>
          <div style="display:flex;gap:6px">
            <button class="btn btn-sm" id="exportBtn">导出</button>
            <button class="btn btn-sm" id="importBtn">导入</button>
          </div>
        </div>
        <div class="set-row">
          <div class="set-main">
            <div class="set-name">生成工作概况</div>
            <div class="set-desc">按本月记录自动汇总成「日常工作 / 重点工作」草稿。</div>
          </div>
          <button class="btn btn-sm btn-primary" id="setReport">生成</button>
        </div>
        ${isIOS ? "" : `<div class="set-row">
          <div class="set-main">
            <div class="set-name">开机自动打开</div>
            <div class="set-desc">登录 Windows 后自动启动工作台。</div>
          </div>
          <label class="switch"><input type="checkbox" id="autoStart" ${autos.openAtLogin ? "checked" : ""}/><i></i></label>
        </div>`}
        <div class="set-row" style="border-bottom:0">
          <div class="set-main">
            <div class="set-name">版本</div>
            <div class="set-desc">项目工作台 ${info.version} · ${info.electron}</div>
          </div>
        </div>
      </div>

      <div class="section-label" style="margin-top:18px">历史备份（点一下可以恢复）</div>
      <div style="max-height:180px;overflow:auto;border:1px solid var(--line-soft);border-radius:12px;padding:4px">
        ${
          backups.length
            ? backups
                .map(
                  (b) => `<div style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;cursor:pointer" class="bk-row" data-name="${esc(b.name)}">
              <span style="font-size:12.8px">${esc(b.name.replace("data-", "").replace(".json", ""))}</span>
              <span class="card-sub">${(b.size / 1024).toFixed(0)} KB</span>
              <span class="card-sub" style="margin-left:auto">恢复</span>
            </div>`
                )
                .join("")
            : `<div class="empty" style="padding:18px">还没有历史备份</div>`
        }
      </div>`,
    foot: `<div class="spacer" style="flex:1"></div><button class="btn btn-sm btn-primary" data-close-btn="1">完成</button>`,
    onMount(sheet) {
      const reveal = $("#reveal", sheet);
      if (reveal) reveal.onclick = () => window.desk.revealData();
      $("#exportBtn", sheet).onclick = async () => {
        const res = await window.desk.exportJSON(JSON.stringify(state, null, 2));
        if (res.ok) toast("已导出到 " + res.path);
        else if (!res.canceled) toast("导出失败：" + res.error);
      };
      $("#importBtn", sheet).onclick = doImport;
      $("#setReport", sheet).onclick = () => {
        closeModal();
        setTimeout(openReportModal, 80);
      };
      const autoStart = $("#autoStart", sheet);
      if (autoStart) autoStart.onchange = async (e) => {
        await window.desk.setAutostart(e.target.checked);
        toast(e.target.checked ? "已设为开机启动" : "已取消开机启动");
      };
      sheet.querySelectorAll(".bk-row").forEach((row) => {
        row.onmouseenter = () => (row.style.background = "#f7f4ee");
        row.onmouseleave = () => (row.style.background = "transparent");
        row.onclick = async () => {
          const res = await window.desk.readBackup(row.dataset.name);
          if (!res.ok) return toast("读取失败");
          applyImported(res.text, "恢复备份 " + row.dataset.name);
        };
      });
    }
  });
}

function applyImported(text, label) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return toast("这个文件不是有效的备份");
  }
  if (!data || !Array.isArray(data.projects)) return toast("这个文件里没有项目数据");
  openModal({
    title: "确认覆盖当前数据？",
    width: 460,
    body: `<div style="font-size:13.4px;color:var(--muted);line-height:1.7">即将用「${esc(label)}」覆盖现在的 ${state.projects.length} 个项目（备份里有 ${data.projects.length} 个）。<br>覆盖后可以立刻按 Ctrl+Z 撤回。</div>`,
    foot: `<div style="flex:1"></div><button class="btn btn-sm" data-close-btn="1">取消</button><button class="btn btn-sm btn-primary" id="okImp">覆盖</button>`,
    onMount(sheet) {
      $("#okImp", sheet).onclick = () => {
        snapshot("导入备份");
        state = normalizeState(data);
        save(true);
        closeModal();
        renderAll();
        toast("已恢复，共 " + state.projects.length + " 个项目");
      };
    }
  });
}

async function doImport() {
  const res = await window.desk.importJSON();
  if (!res.ok) {
    if (!res.canceled) toast("读取失败：" + res.error);
    return;
  }
  applyImported(res.text, res.path.split(/[\\/]/).pop());
}

/* ---------------- 工作概况 ---------------- */

function legacyCopy(text) {
  return new Promise((resolve, reject) => {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      resolve();
    } catch (e) {
      reject(e);
    }
  });
}

function copyText(text) {
  if (window.desk && window.desk.copyText) {
    return window.desk.copyText(text).then((res) => {
      if (res && res.ok === false) throw new Error(res.error || "copy failed");
      return true;
    });
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch(() => legacyCopy(text));
  }
  return legacyCopy(text);
}

async function exportText(text, name) {
  if (window.desk && window.desk.exportText) {
    const res = await window.desk.exportText({ text, defaultName: name });
    if (res && res.ok) toast("已导出到 " + res.path);
    else if (res && !res.canceled) toast("导出失败：" + (res.error || "未知错误"));
    return;
  }
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast("已下载 " + name);
}

/* ---------------- 项目资料 ---------------- */

async function addProjectFiles(pid) {
  const p = getProject(pid);
  if (!p) return;
  if (!window.desk || !window.desk.pickFiles) return toast("当前版本不支持添加文件");
  const res = await window.desk.pickFiles();
  if (!res || !res.ok) {
    if (res && !res.canceled) toast("选择文件失败：" + (res.error || "未知错误"));
    return;
  }
  const files = res.files || [];
  const skipped = res.skipped || [];
  if (!files.length) {
    if (skipped.length) return toast(`文件太大，未添加：${skipped.join("、")}`);
    return;
  }
  snapshot("添加项目资料");
  if (!Array.isArray(p.files)) p.files = [];
  const existing = new Set(p.files.map((f) => String(f.path).toLowerCase()));
  let added = 0;
  for (const f of files) {
    if (!f || !f.path || existing.has(String(f.path).toLowerCase())) continue;
    existing.add(String(f.path).toLowerCase());
    p.files.push({ ...f, id: uid(), addedAt: new Date().toISOString() });
    added++;
  }
  if (!added) {
    if (skipped.length) return toast(`没有新文件；${skipped.length} 个超过 50MB 未添加`);
    return toast("这些文件已经在项目里了");
  }
  save(true);
  renderAll();
  setTimeout(() => {
    const card = document.getElementById("filesCard");
    if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
  }, 80);
  toast(`已添加 ${added} 个文件${skipped.length ? `；${skipped.length} 个超过 50MB 未添加` : ""}`);
}

function projectFile(pid, fid) {
  const p = getProject(pid);
  if (!p) return null;
  return { p, f: (p.files || []).find((x) => x.id === fid) || null };
}

async function openProjectFile(pid, fid) {
  const it = projectFile(pid, fid);
  if (!it || !it.f) return;
  if (!window.desk || !window.desk.openFile) return toast("当前版本不支持直接打开文件");
  const res = await window.desk.openFile(it.f.path);
  if (!res || !res.ok) toast("打不开：" + ((res && res.error) || "文件可能被移动或删除"));
}

async function revealProjectFile(pid, fid) {
  const it = projectFile(pid, fid);
  if (!it || !it.f) return;
  if (!window.desk || !window.desk.revealFile) return toast("当前版本不支持定位文件");
  const res = await window.desk.revealFile(it.f.path);
  if (!res || !res.ok) toast("定位失败：" + ((res && res.error) || "文件可能被移动或删除"));
}

function removeProjectFile(pid, fid) {
  const it = projectFile(pid, fid);
  if (!it || !it.f) return;
  snapshot("移除项目资料");
  it.p.files = (it.p.files || []).filter((x) => x.id !== fid);
  save(true);
  closeModal();
  renderAll();
  toast("已从项目移除（原文件没有删除）", { actionLabel: "撤销", onAction: undo });
}

async function previewProjectFile(pid, fid) {
  const it = projectFile(pid, fid);
  if (!it || !it.f) return;
  const f = it.f;
  if (!window.desk || !window.desk.readFile) return toast("当前版本不支持预览文件");
  const res = await window.desk.readFile(f.path);
  let body = "";
  if (!res || !res.ok) {
    body = `<div class="file-preview-error"><b>读不到这个文件</b><p>${esc((res && res.error) || "文件可能被移动或删除")}</p><p class="file-path">${esc(f.path)}</p></div>`;
  } else if (res.kind === "image") {
    body = `<div class="file-preview-image"><img src="${res.data}" alt="${esc(f.name)}" /></div>`;
  } else if (res.kind === "text") {
    body = `<pre class="file-preview-text">${esc(res.text)}</pre>${res.truncated ? '<div class="report-tip">内容较长，预览只显示前 30 万个字符；完整内容请用默认程序打开。</div>' : ""}`;
  } else {
    body = `<div class="file-preview-other"><b>${esc((f.ext || "该格式").toUpperCase())} 文件</b><p>文字和图片可以直接预览，这个格式需要交给系统默认程序打开。</p><p class="file-path">${esc(f.path)}</p></div>`;
  }

  openModal({
    title: esc(f.name || f.path),
    desc: esc(f.path),
    width: 820,
    body,
    foot: `<button class="btn btn-sm btn-danger" id="fileRemove">从项目移除</button><div class="spacer" style="flex:1"></div><button class="btn btn-sm" id="fileReveal">在文件夹中显示</button><button class="btn btn-sm btn-primary" id="fileOpen">用默认程序打开</button><button class="btn btn-sm" data-close-btn="1">关闭</button>`,
    onMount(sheet) {
      $("#fileOpen", sheet).onclick = () => openProjectFile(pid, fid);
      $("#fileReveal", sheet).onclick = () => revealProjectFile(pid, fid);
      $("#fileRemove", sheet).onclick = () => removeProjectFile(pid, fid);
    }
  });
}

/* ---------------- 工作概况 ---------------- */

function openReportModal() {
  let currentKey = state.ui.recRange || "month";
  let range = rangeDef(currentKey);
  let summaryOn = true;
  let report = buildReport(range, { summary: summaryOn });
  let reportTitle = report ? report.title : "工作概况";

  const presetButtons = [
    ["month", "本月"],
    ["lastMonth", "上月"],
    ["week", "本周"],
    ["30", "近30天"],
    ["all", "全部"]
  ];

  function rangeChips() {
    return presetButtons
      .map(([k, label]) => `<button class="chip ${currentKey === k ? "on" : ""}" data-report-range="${k}">${label}</button>`)
      .join("");
  }

  openModal({
    title: "生成工作概况",
    desc: "可以按预设范围，也可以直接选“从哪天到哪天”；生成后能改、能润色、能复制或导出。",
    width: 820,
    body: `
      <div class="report-controls">
        <div class="report-presets" id="reportPresets">${rangeChips()}</div>
        <div class="report-dates">
          <label>从 <input type="date" id="reportStart" value="${range.start}" /></label>
          <span>—</span>
          <label>到 <input type="date" id="reportEnd" value="${range.end}" /></label>
          <button class="btn btn-sm" id="reportApply">按日期生成</button>
        </div>
        <label class="report-summary"><input type="checkbox" id="reportSummary" ${summaryOn ? "checked" : ""} /> 加一句总体情况</label>
        <span class="card-sub" id="reportMeta">${report ? `${report.counts.logs} 条记录 · ${report.counts.done} 个完成阶段 · ${report.range.label}` : ""}</span>
      </div>
      <textarea id="reportText" class="report-text" spellcheck="false">${esc(report ? report.text : "")}</textarea>
      <div class="report-tip">记录上的「日常 / 重点」决定分到哪一节；已完成的阶段会自动补进重点工作。切换范围或勾选总体情况会重新生成，已手改的文字会覆盖。</div>`,
    foot: `
      <div class="spacer"></div>
      <button class="btn btn-sm" id="reportPolish">润色文字</button>
      <button class="btn btn-sm" id="reportCopy">复制全文</button>
      <button class="btn btn-sm btn-primary" id="reportExport">导出 txt</button>
      <button class="btn btn-sm" data-close-btn="1">关闭</button>`,
    onMount(sheet) {
      const ta = $("#reportText", sheet);
      const startEl = $("#reportStart", sheet);
      const endEl = $("#reportEnd", sheet);
      const meta = $("#reportMeta", sheet);
      const presets = $("#reportPresets", sheet);

      function setDates(r) {
        startEl.value = r.start || "";
        endEl.value = r.end || "";
      }

      function rebuild(nextRange) {
        const built = buildReport(nextRange, { summary: summaryOn });
        if (!built) {
          toast("日期范围不对：结束日期不能早于开始日期");
          return false;
        }
        range = built.range;
        reportTitle = built.title;
        ta.value = built.text;
        meta.textContent = `${built.counts.logs} 条记录 · ${built.counts.done} 个完成阶段 · ${built.range.label}`;
        presets.innerHTML = rangeChips();
        presets.querySelectorAll("[data-report-range]").forEach((b) => {
          b.onclick = () => {
            currentKey = b.dataset.reportRange;
            const r = rangeDef(currentKey);
            setDates(r);
            rebuild(r);
          };
        });
        return true;
      }

      presets.querySelectorAll("[data-report-range]").forEach((b) => {
        b.onclick = () => {
          currentKey = b.dataset.reportRange;
          const r = rangeDef(currentKey);
          setDates(r);
          rebuild(r);
        };
      });

      $("#reportApply", sheet).onclick = () => {
        const s = startEl.value;
        const e = endEl.value;
        if (!s || !e) {
          toast("先选开始和结束日期");
          return;
        }
        const r = customRange(s, e);
        if (!r) {
          toast("日期范围不对：结束日期不能早于开始日期");
          return;
        }
        currentKey = "custom";
        rebuild(r);
      };

      $("#reportSummary", sheet).onchange = (e) => {
        summaryOn = e.target.checked;
        rebuild(range);
      };

      $("#reportPolish", sheet).onclick = () => {
        ta.value = polishReportText(ta.value);
        toast("已做格式和语句润色");
      };

      $("#reportCopy", sheet).onclick = () => {
        copyText(ta.value)
          .then(() => toast("已复制，可以直接贴进 Word"))
          .catch(() => toast("复制失败，请手动选中复制"));
      };
      $("#reportExport", sheet).onclick = () => {
        exportText(ta.value, reportTitle.replace(/[\\/:*?"<>|]/g, "-") + ".txt");
      };
    }
  });
}

/* ---------------- 搜索面板 ---------------- */

let palIndex = 0;
let palResults = [];

function openPalette() {
  const root = $("#paletteRoot");
  root.innerHTML = `
    <div class="backdrop" data-close="1"></div>
    <div class="palette">
      <div class="palette-input">
        <svg viewBox="0 0 24 24" width="16" height="16"><circle cx="11" cy="11" r="6.5" fill="none" stroke="#aaa29a" stroke-width="1.9"/><path d="m16 16 4.2 4.2" stroke="#aaa29a" stroke-width="1.9" stroke-linecap="round"/></svg>
        <input id="palInput" placeholder="搜索项目、阶段、工作记录…" />
        <kbd>Esc</kbd>
      </div>
      <div class="palette-list" id="palList"></div>
    </div>`;
  root.classList.add("on");
  const input = $("#palInput", root);
  input.focus();
  input.oninput = () => renderPalette(input.value);
  input.onkeydown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = $$(".pal-item", root).length;
      if (!n) return;
      palIndex = (palIndex + (e.key === "ArrowDown" ? 1 : -1) + n) % n;
      $$(".pal-item", root).forEach((el, i) => el.classList.toggle("active", i === palIndex));
    } else if (e.key === "Enter") {
      const el = $$(".pal-item", root)[palIndex];
      if (el) el.click();
    }
  };
  root.querySelector(".backdrop").onclick = closePalette;
  renderPalette("");
}

function closePalette() {
  const root = $("#paletteRoot");
  root.classList.remove("on");
  root.innerHTML = "";
}

function renderPalette(q) {
  palIndex = 0;
  const list = $("#palList");
  if (!q.trim()) {
    list.innerHTML = `
      <div class="pal-group">快捷操作</div>
      <div class="pal-item" data-act="quick-log"><span class="pt">记一笔</span><span class="ps">Ctrl Shift L</span></div>
      <div class="pal-item" data-act="new-project"><span class="pt">新建项目</span><span class="ps">N</span></div>
      <div class="pal-item" data-act="overview"><span class="pt">回到总览</span><span class="ps">1</span></div>
      <div class="pal-item" data-act="agenda"><span class="pt">看日程</span><span class="ps">3</span></div>
      <div class="pal-item" data-act="records"><span class="pt">看全部记录</span><span class="ps">4</span></div>
      <div class="pal-item" data-act="report"><span class="pt">生成工作概况</span><span class="ps"></span></div>
      <div class="pal-item" data-act="settings"><span class="pt">设置与备份</span><span class="ps"></span></div>`;
    list.querySelectorAll(".pal-item").forEach((el) => {
      el.onclick = () => {
        closePalette();
        const a = el.dataset.act;
        if (a === "quick-log") openQuickLog();
        if (a === "new-project") openProjectModal();
        if (a === "overview") go("overview");
        if (a === "agenda") go("agenda");
        if (a === "records") go("records");
        if (a === "report") openReportModal();
        if (a === "settings") openSettings();
      };
    });
    return;
  }

  const res = searchAll(q);
  if (!res.length) {
    list.innerHTML = `<div class="pal-group">没有找到「${esc(q)}」</div>`;
    return;
  }
  const groups = {};
  for (const r of res) (groups[r.kind] = groups[r.kind] || []).push(r);
  let idx = 0;
  list.innerHTML = Object.entries(groups)
    .map(
      ([k, arr]) => `
    <div class="pal-group">${k}</div>
    ${arr
      .map((r) => {
        const i = idx++;
        return `<div class="pal-item" data-i="${i}"><span class="pt">${highlight(r.title, q)}</span><span class="ps">${esc(r.sub || "")}</span></div>`;
      })
      .join("")}`
    )
    .join("");
  $$(".pal-item", list).forEach((el) => {
    el.onclick = () => {
      const r = res[Number(el.dataset.i)];
      closePalette();
      if (r) {
        state.ui.currentId = r.projectId;
        state.ui.view = "project";
        save(true);
        renderAll();
        scrollViewTop();
        if (r.nodeId) setTimeout(() => flashNode(r.nodeId), 80);
      }
    };
  });
}

function highlight(text, q) {
  const t = esc(String(text || ""));
  const key = esc(q.trim());
  if (!key) return t;
  try {
    return t.replace(new RegExp("(" + key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi"), "<mark>$1</mark>");
  } catch (e) {
    return t;
  }
}

/* ---------------- 提醒 ---------------- */

function checkReminders() {
  const now = Date.now();
  let changed = false;
  if (!remindRoot) {
    remindRoot = document.createElement("div");
    remindRoot.className = "remind-root";
    document.body.appendChild(remindRoot);
  }

  for (const p of state.projects) {
    if (p.status === "done") continue;
    for (const n of p.nodes || []) {
      if (n.status === "done" || !n.date) continue;
      const list = n.reminds || (n.remind ? [n.remind] : []);
      for (const r of list) {
        if (!r) continue;
        if (r.snoozeUntil && now < Number(r.snoozeUntil)) continue;
        const d = parseDate(n.date);
        if (!d) continue;
        d.setDate(d.getDate() - Number(r.days != null ? r.days : r.offset || 0));
        const parts = String(r.time || "09:00").split(":").map(Number);
        d.setHours(parts[0] || 0, parts[1] || 0, 0, 0);
        const fire = d.getTime();
        const last = r.last ? Number(r.last) : 0;
        if (now >= fire && now - fire < 86400000 && last < fire) {
          r.last = String(Date.now());
          r.snoozeUntil = 0;
          changed = true;
          showReminder(p, n, r);
        }
      }
    }
  }
  if (changed) save();
}

function showReminder(p, n, r) {
  const el = document.createElement("div");
  el.className = "remind";
  el.innerHTML = `
    <div class="r-top">⏰ 时间节点提醒</div>
    <div class="r-title">${esc(n.title)}</div>
    <div class="r-sub">${esc(p.name)} · ${n.date ? fullDateCN(n.date) : ""}</div>
    <div class="r-ops">
      <button class="btn btn-sm btn-primary" data-r="done">标记完成</button>
      <button class="btn btn-sm" data-r="open">去处理</button>
      <button class="btn btn-sm btn-ghost" data-r="later">10 分钟后</button>
      <button class="btn btn-sm btn-ghost" data-r="close">知道了</button>
    </div>`;
  remindRoot.appendChild(el);

  window.desk.notify({ title: "项目工作台 · 节点提醒", body: `${p.name}｜${n.title}` });

  const close = () => {
    el.style.transition = "opacity .2s, transform .2s";
    el.style.opacity = "0";
    el.style.transform = "translateX(10px)";
    setTimeout(() => el.remove(), 220);
    window.desk.stopFlash();
  };

  el.querySelector('[data-r="done"]').onclick = () => {
    snapshot("标记完成：" + n.title);
    n.status = "done";
    n.doneAt = isoDate(new Date());
    n.reminds = [];
    save(true);
    renderAll();
    close();
    toast("完成了一个阶段");
  };
  el.querySelector('[data-r="open"]').onclick = () => {
    state.ui.currentId = p.id;
    state.ui.view = "project";
    save(true);
    renderAll();
    scrollViewTop();
    close();
    setTimeout(() => flashNode(n.id), 100);
  };
  el.querySelector('[data-r="later"]').onclick = () => {
    r.last = "";
    r.snoozeUntil = Date.now() + 10 * 60000;
    save();
    close();
    toast("好的，10 分钟后再提醒你");
  };
  el.querySelector('[data-r="close"]').onclick = close;

  setTimeout(() => {
    if (el.isConnected) close();
  }, 12000);
}

/* ---------------- 跳转 ---------------- */

function go(view) {
  state.ui.view = view;
  save();
  renderAll();
  scrollViewTop();
}

function scrollViewTop() {
  const v = $("#view");
  if (v) v.scrollTop = 0;
}

function flashNode(id) {
  const el = document.getElementById("node-" + id);
  if (!el) return;
  el.classList.add("is-flash");
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  setTimeout(() => el.classList.remove("is-flash"), 2600);
}

/* ---------------- 事件 ---------------- */

function bindEvents() {
  document.addEventListener("click", (e) => {
    const closeBtn = e.target.closest("[data-close-btn]");
    if (closeBtn) {
      closeModal();
      return;
    }

    const el = e.target.closest("[data-action]");
    if (!el) return;
    const a = el.dataset.action;
    const id = el.dataset.id;

    switch (a) {
      case "open-project":
        state.ui.currentId = id;
        state.ui.view = "project";
        document.body.classList.remove("rail-open");
        save();
        renderAll();
        scrollViewTop();
        break;
      case "go-projects":
        state.ui.view = "projects";
        save();
        renderAll();
        scrollViewTop();
        break;
      case "projects-filter":
        state.ui.view = "projects";
        state.ui.projectFilter = el.dataset.k || "all";
        save();
        renderAll();
        scrollViewTop();
        break;
      case "go-projects-late":
        state.ui.view = "projects";
        state.ui.projectFilter = "late";
        save();
        renderAll();
        scrollViewTop();
        break;
      case "scroll-goals": {
        const card = document.getElementById("goalsCard");
        if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
        break;
      }
      case "scroll-files": {
        const card = document.getElementById("filesCard");
        if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
        break;
      }
      case "scroll-waiting": {
        const p = getProject(state.ui.currentId);
        if (!p) break;
        const n = (p.nodes || []).find((x) => x.status === "waiting");
        if (!n) {
          toast("这个项目没有等待中的阶段");
          break;
        }
        flashNode(n.id);
        break;
      }
      case "filter":
        state.ui.filter = el.dataset.k;
        renderRail();
        save();
        break;
      case "toggle-year": {
        const y = el.dataset.y;
        state.ui.yrClosed[y] = !state.ui.yrClosed[y];
        save();
        renderRail();
        break;
      }
      case "new-project":
        openProjectModal();
        break;
      case "edit-project":
        openProjectModal(id);
        break;
      case "delete-project":
        confirmDeleteProject(getProject(id));
        break;
      case "status-menu":
        openStatusMenu(getProject(id), el);
        break;
      case "complete-project": {
        const p = getProject(id);
        if (!p) break;
        snapshot("标记项目完成");
        p.status = "done";
        p.completedAt = isoDate(new Date());
        save(true);
        renderAll();
        toast("项目已收尾 🎉", { actionLabel: "撤销", onAction: undo, duration: 8000 });
        break;
      }
      case "add-node":
        openNodeModal(el.dataset.pid || state.ui.currentId, null);
        break;
      case "new-node-quick": {
        if (state.ui.view !== "project" || !state.ui.currentId) {
          go("projects");
          toast("先选一个项目，再加阶段");
          break;
        }
        openNodeModal(state.ui.currentId, null);
        break;
      }
      case "edit-node": {
        const pid = el.dataset.pid || state.ui.currentId;
        if (!pid) break;
        openNodeModal(pid, el.dataset.nid);
        break;
      }
      case "quick-node-done":
        toggleNodeDone(el.dataset.pid || state.ui.currentId, el.dataset.nid);
        break;
      case "toggle-goal": {
        const p = getProject(el.dataset.pid);
        const g = (p.goals || []).find((x) => x.id === el.dataset.gid);
        if (!g) break;
        snapshot("勾选目标");
        g.done = !g.done;
        save(true);
        renderAll();
        break;
      }
      case "delete-goal": {
        const p = getProject(el.dataset.pid);
        snapshot("删除目标");
        p.goals = p.goals.filter((x) => x.id !== el.dataset.gid);
        save(true);
        renderAll();
        break;
      }
      case "edit-log": {
        const p = getProject(el.dataset.pid);
        const log = (p.logs || []).find((x) => x.id === el.dataset.lid);
        if (log) openLogModal(p, log);
        break;
      }
      case "delete-log": {
        const p = getProject(el.dataset.pid);
        const log = (p.logs || []).find((x) => x.id === el.dataset.lid);
        if (!log) break;
        snapshot("删除记录");
        p.logs = p.logs.filter((x) => x.id !== log.id);
        save(true);
        renderAll();
        toast("记录已删除", { actionLabel: "撤销", onAction: undo });
        break;
      }
      case "add-files":
        addProjectFiles(el.dataset.pid || state.ui.currentId);
        break;
      case "preview-file":
        previewProjectFile(el.dataset.pid || state.ui.currentId, el.dataset.fid);
        break;
      case "open-file":
        openProjectFile(el.dataset.pid || state.ui.currentId, el.dataset.fid);
        break;
      case "reveal-file":
        revealProjectFile(el.dataset.pid || state.ui.currentId, el.dataset.fid);
        break;
      case "remove-file":
        removeProjectFile(el.dataset.pid || state.ui.currentId, el.dataset.fid);
        break;
      case "toggle-log-kind": {
        const p = getProject(el.dataset.pid);
        const log = (p.logs || []).find((x) => x.id === el.dataset.lid);
        if (!log) break;
        snapshot("切换记录类型");
        log.kind = logKind(log) === "key" ? "daily" : "key";
        save(true);
        renderAll();
        toast(`已标为${kindLabel(log.kind)}`);
        break;
      }
      case "log-date": {
        const form = el.closest("form");
        const inp = form && form.querySelector('input[name="date"]');
        if (inp) {
          const d = new Date();
          d.setDate(d.getDate() + Number(el.dataset.days || 0));
          inp.value = isoDate(d);
        }
        break;
      }
      case "composer-kind": {
        const form = el.closest("form");
        if (!form) break;
        const kind = el.dataset.kind === "key" ? "key" : "daily";
        const hidden = form.querySelector('input[name="kind"]');
        if (hidden) hidden.value = kind;
        form.querySelectorAll("[data-action='composer-kind']").forEach((b) => b.classList.toggle("on", b === el));
        break;
      }
      case "quick-log":
        openQuickLog(el.dataset.pid || null);
        break;
      case "open-records":
        state.ui.recProject = el.dataset.pid || "all";
        state.ui.recRange = "all";
        state.ui.recKind = "all";
        state.ui.recQuery = "";
        state.ui.view = "records";
        save();
        renderAll();
        scrollViewTop();
        break;
      case "view-records":
        state.ui.recProject = "all";
        state.ui.recRange = "month";
        state.ui.recKind = "all";
        state.ui.recQuery = "";
        state.ui.view = "records";
        save();
        renderAll();
        scrollViewTop();
        break;
      case "rec-range":
        state.ui.recRange = el.dataset.k;
        save();
        renderRecords();
        break;
      case "rec-kind":
        state.ui.recKind = el.dataset.k;
        save();
        renderRecords();
        break;
      case "rec-clear":
        state.ui.recQuery = "";
        save();
        renderRecords();
        break;
      case "open-report":
        openReportModal();
        break;
      case "goto-node": {
        state.ui.currentId = el.dataset.pid;
        state.ui.view = "project";
        document.body.classList.remove("rail-open");
        save(true);
        renderAll();
        scrollViewTop();
        setTimeout(() => flashNode(el.dataset.nid), 90);
        break;
      }
      case "view-agenda":
        go("agenda");
        break;
      case "go-late":
      case "go-overdue":
        state.ui.view = "projects";
        state.ui.projectFilter = "late";
        save();
        renderAll();
        scrollViewTop();
        break;
      case "settings":
        openSettings();
        break;
      case "toggle-rail":
        document.body.classList.toggle("rail-open");
        break;
    }
  });

  document.addEventListener("submit", (e) => {
    const form = e.target.closest("[data-form]");
    if (!form) return;
    e.preventDefault();
    const p = getProject(form.dataset.pid);
    if (!p) return;

    if (form.dataset.form === "add-goal") {
      const title = form.title.value.trim();
      if (!title) return;
      snapshot("添加目标");
      p.goals.push({ id: uid(), title, done: false });
      save(true);
      renderAll();
      const again = document.querySelector('[data-form="add-goal"] input[name="title"]');
      if (again) again.focus();
    }

    if (form.dataset.form === "add-log") {
      const text = form.text.value.trim();
      if (!text) return;
      const day = /^\d{4}-\d{2}-\d{2}$/.test(form.date.value) ? form.date.value : isoDate(new Date());
      const kind = form.kind && form.kind.value === "key" ? "key" : "daily";
      const now = new Date();
      snapshot("添加记录");
      p.logs.push({ id: uid(), at: `${day}T${pad2(now.getHours())}:${pad2(now.getMinutes())}:00`, text, kind });
      save(true);
      renderAll();
      toast("已记录 · " + shortDate(day));
    }
  });

  document.addEventListener("change", (e) => {
    if (e.target.id === "recProject") {
      state.ui.recProject = e.target.value || "all";
      save();
      renderRecords();
    }
  });

  let recTimer = null;
  document.addEventListener("input", (e) => {
    if (e.target.id !== "recSearch") return;
    const v = e.target.value;
    clearTimeout(recTimer);
    recTimer = setTimeout(() => {
      state.ui.recQuery = v;
      save();
      renderRecords();
      const el = $("#recSearch");
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    }, 260);
  });

  document.addEventListener("keydown", (e) => {
    const inField = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);

    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "l") {
      e.preventDefault();
      openQuickLog();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if ($("#paletteRoot").classList.contains("on")) closePalette();
      else openPalette();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !inField) {
      e.preventDefault();
      undo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && document.activeElement.tagName === "TEXTAREA") {
      const form = document.activeElement.closest("form");
      if (form) form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
      return;
    }
    if (e.key === "Escape") {
      if ($("#paletteRoot").classList.contains("on")) closePalette();
      else if ($("#modalRoot").classList.contains("on")) closeModal();
      else document.body.classList.remove("rail-open");
      return;
    }
    if (inField) return;

    if (e.key === "/") {
      e.preventDefault();
      openPalette();
    } else if (e.key === "1") go("overview");
    else if (e.key === "2") { state.ui.projectFilter = "all"; go("projects"); }
    else if (e.key === "3") go("agenda");
    else if (e.key === "4") go("records");
    else if (e.key.toLowerCase() === "n" && !e.ctrlKey && !e.metaKey) openProjectModal();
    else if (e.key === "?") {
      openModal({
        title: "快捷键",
        width: 460,
        body: `<div class="set-list">
          ${[
            ["Ctrl K / /", "搜索"],
            ["Ctrl Shift L", "记一笔"],
            ["N", "新建项目"],
            ["1 / 2 / 3 / 4", "总览 / 项目 / 日程 / 记录"],
            ["Ctrl Z", "撤销上一步"],
            ["Ctrl Enter", "提交工作记录"],
            ["Esc", "关闭弹窗"],
            ["?", "这个窗口"]
          ].map(([k, v]) => `<div class="set-row"><div class="set-main"><div class="set-name">${v}</div></div><kbd style="font-size:11px;border:1px solid var(--line);border-radius:5px;padding:2px 7px">${k}</kbd></div>`).join("")}
        </div>`,
        foot: `<div style="flex:1"></div><button class="btn btn-sm btn-primary" data-close-btn>知道了</button>`
      });
    }
  });

  $("#segNav").addEventListener("click", (e) => {
    const b = e.target.closest("[data-view]");
    if (!b) return;
    if (b.dataset.view === "projects") state.ui.projectFilter = "all";
    go(b.dataset.view);
  });

  $("#searchBtn").onclick = openPalette;

  window.addEventListener("blur", () => window.desk.stopFlash());

  window.addEventListener("beforeunload", () => {
    if (pendingSave) {
      try {
        window.desk.saveSync(JSON.stringify(state));
      } catch (e) {}
    }
  });
}

/* ---------------- 启动 ---------------- */

async function openImportWelcome() {
  openModal({
    title: "把工作台搬到 iPad",
    desc: "第一次在 iPad 上使用。先导入电脑上导出的 data.json，原有项目、阶段、记录都会保留。",
    width: 560,
    body: `
      <div class="welcome-box">
        <div class="welcome-step"><b>1</b><span>电脑上打开「项目工作台」→「设置与备份」→「导出」，得到 data.json。</span></div>
        <div class="welcome-step"><b>2</b><span>把 data.json 通过「文件」App、AirDrop 或 iCloud Drive 放到 iPad 上。</span></div>
        <div class="welcome-step"><b>3</b><span>点下面的「选择 data.json」，选这个文件导入。</span></div>
      </div>
      <div class="hintline">导入前不会动电脑上的文件；导入后这个 iPad 会保存一份本地副本。</div>`,
    foot: `<button class="btn btn-sm" id="welcomeBlank">先建一个空项目</button><div class="spacer" style="flex:1"></div><button class="btn btn-sm" data-close-btn="1">稍后</button><button class="btn btn-sm btn-primary" id="welcomeImport">选择 data.json</button>`,
    onMount(sheet) {
      $("#welcomeBlank", sheet).onclick = () => {
        closeModal();
        openProjectModal();
      };
      $("#welcomeImport", sheet).onclick = async () => {
        const res = await window.desk.importJSON();
        if (!res || !res.ok) {
          if (res && !res.canceled) toast("读取失败：" + (res.error || "未知错误"));
          return;
        }
        let data;
        try { data = JSON.parse(res.text); } catch (e) { return toast("这个文件不是有效的 data.json"); }
        if (!data || !Array.isArray(data.projects)) return toast("这个文件里没有项目数据");
        closeModal();
        openModal({
          title: "确认导入",
          width: 460,
          body: `<div style="font-size:13.4px;color:var(--muted);line-height:1.8">文件里有 <b>${data.projects.length}</b> 个项目。导入后会替换 iPad 上当前的空白数据，电脑上的原文件不受影响。</div>`,
          foot: `<div class="spacer" style="flex:1"></div><button class="btn btn-sm" data-close-btn="1">取消</button><button class="btn btn-sm btn-primary" id="okWelcomeImport">导入</button>`,
          onMount(s2) {
            $("#okWelcomeImport", s2).onclick = () => {
              snapshot("导入电脑数据");
              state = normalizeState(data);
              save(true);
              closeModal();
              renderAll();
              toast("已导入 " + state.projects.length + " 个项目");
            };
          }
        });
      };
    }
  });
}

async function init() {
  await loadState();
  if (!state.projects.length) state.ui.view = "overview";
  if (state.ui.view === "project" && !getProject(state.ui.currentId)) {
    state.ui.currentId = state.projects[0] ? state.projects[0].id : "";
    if (!state.ui.currentId) state.ui.view = "overview";
  }
  renderAll();
  bindEvents();
  scrollViewTop();
  setTimeout(scrollViewTop, 120);
  if (!state.projects.length) setTimeout(openImportWelcome, 450);
  window.__ready = true;
  setTimeout(checkReminders, 2600);
  setInterval(checkReminders, 30000);
}

document.addEventListener("DOMContentLoaded", init);
