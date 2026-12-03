/* ============================================================
   项目工作台 iPad · Capacitor 本地桥
   数据、备份、资料都存 App 沙盒；不联网、不上传。
   ============================================================ */
(function () {
  const Cap = window.Capacitor || {};
  const Plugins = Cap.Plugins || {};
  const Fs = Plugins.Filesystem || null;
  const Share = Plugins.Share || null;
  const Clipboard = Plugins.Clipboard || null;
  const isNative = !!(Cap.isNativePlatform && Cap.isNativePlatform());
  const DATA = "DATA";
  const CACHE = "CACHE";
  const MAX_COPY_BYTES = 50 * 1024 * 1024;
  const TEXT_EXT = new Set([
    ".txt", ".md", ".markdown", ".json", ".csv", ".tsv", ".log", ".ini", ".cfg",
    ".conf", ".yml", ".yaml", ".xml", ".html", ".htm", ".css", ".js", ".ts",
    ".py", ".java", ".c", ".cpp", ".h", ".sql", ".bat", ".ps1", ".reg"
  ]);
  const IMAGE_MIME = {
    ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".gif": "image/gif", ".webp": "image/webp", ".bmp": "image/bmp",
    ".ico": "image/x-icon", ".svg": "image/svg+xml"
  };
  const mem = { data: null, files: new Map() };
  const empty = () => ({ version: 4, projects: [], ui: {} });

  function today() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  function extOf(name) {
    const i = String(name || "").lastIndexOf(".");
    return i >= 0 ? String(name).slice(i).toLowerCase() : "";
  }
  function kindOf(name) {
    const e = extOf(name);
    if (IMAGE_MIME[e]) return "image";
    if (TEXT_EXT.has(e)) return "text";
    return "other";
  }
  function b64Encode(buf) {
    let binary = "";
    const bytes = new Uint8Array(buf);
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }
  function b64Decode(str) {
    const binary = atob(str);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  async function fsReadText(path) {
    const res = await Fs.readFile({ path, directory: DATA, encoding: "utf8" });
    return res.data;
  }
  async function fsReadBase64(path) {
    const res = await Fs.readFile({ path, directory: DATA });
    return res.data;
  }
  async function fsWriteText(path, text) {
    await Fs.writeFile({ path, data: text, directory: DATA, encoding: "utf8", recursive: true });
  }
  async function fsWriteBase64(path, b64) {
    await Fs.writeFile({ path, data: b64, directory: DATA, recursive: true });
  }
  async function ensureDir(path) {
    try { await Fs.mkdir({ path, directory: DATA, recursive: true }); } catch (e) {}
  }
  async function dataExists() {
    try { await Fs.stat({ path: "data.json", directory: DATA }); return true; }
    catch (e) { return false; }
  }
  async function backupIfNeeded(raw) {
    try {
      await ensureDir("backups");
      const name = `data-${today()}.json`;
      let exists = false;
      try { await Fs.stat({ path: `backups/${name}`, directory: DATA }); exists = true; } catch (e) {}
      if (!exists) await fsWriteText(`backups/${name}`, raw);
    } catch (e) {}
  }
  async function trimBackups() {
    try {
      const res = await Fs.readdir({ path: "backups", directory: DATA });
      const files = (res.files || []).map((f) => f.name).filter((n) => /^data-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort();
      while (files.length > 20) {
        const old = files.shift();
        try { await Fs.deleteFile({ path: `backups/${old}`, directory: DATA }); } catch (e) {}
      }
    } catch (e) {}
  }
  function clickInput(accept, multiple) {
    return new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      if (accept) input.accept = accept;
      input.multiple = !!multiple;
      input.style.position = "fixed";
      input.style.left = "-9999px";
      input.style.opacity = "0";
      document.body.appendChild(input);
      let settled = false;
      const done = (val) => {
        if (settled) return;
        settled = true;
        input.remove();
        window.removeEventListener("focus", onFocus);
        resolve(val);
      };
      input.onchange = () => done(Array.from(input.files || []));
      input.oncancel = () => done([]);
      const onFocus = () => setTimeout(() => { if (!input.files || !input.files.length) done([]); }, 700);
      window.addEventListener("focus", onFocus);
      input.click();
    });
  }
  async function saveExportFile(text, name) {
    if (!Share) throw new Error("分享组件不可用");
    const path = `exports/${name}`;
    await Fs.writeFile({ path, data: text, directory: CACHE, encoding: "utf8", recursive: true });
    const uri = await Fs.getUri({ path, directory: CACHE });
    await Share.share({ title: name, url: uri, dialogTitle: "导出项目工作台数据" });
    return { ok: true, path: uri };
  }

  const desk = {
    isNative: () => isNative,
    async load() {
      if (!isNative) {
        const raw = localStorage.getItem("pd-data");
        return { ok: true, data: raw ? JSON.parse(raw) : empty(), path: "浏览器本地", empty: !raw };
      }
      try {
        if (!(await dataExists())) return { ok: true, data: empty(), path: "App 本地存储", empty: true };
        const raw = await fsReadText("data.json");
        return { ok: true, data: JSON.parse(raw), path: "App 本地存储", empty: false };
      } catch (e) {
        return { ok: false, error: String(e.message || e), path: "App 本地存储" };
      }
    },
    async save(json) {
      if (!isNative) {
        localStorage.setItem("pd-data", json);
        return { ok: true };
      }
      try {
        try {
          if (await dataExists()) {
            const old = await fsReadText("data.json");
            await backupIfNeeded(old);
          }
        } catch (e) {}
        await fsWriteText("data.json", json);
        await trimBackups();
        return { ok: true };
      } catch (e) {
        return { ok: false, error: String(e.message || e) };
      }
    },
    saveSync(json) {
      if (!isNative) { try { localStorage.setItem("pd-data", json); } catch (e) {} }
      return { ok: true };
    },
    async listBackups() {
      if (!isNative) return [];
      try {
        const res = await Fs.readdir({ path: "backups", directory: DATA });
        const out = [];
        for (const f of res.files || []) {
          if (!/^data-\d{4}-\d{2}-\d{2}\.json$/.test(f.name)) continue;
          let size = f.size || 0;
          let at = "";
          try {
            const st = await Fs.stat({ path: `backups/${f.name}`, directory: DATA });
            size = st.size || size;
            at = st.mtime ? new Date(st.mtime).toISOString() : "";
          } catch (e) {}
          out.push({ name: f.name, size, at });
        }
        return out.sort((a, b) => (a.name < b.name ? 1 : -1));
      } catch (e) {
        return [];
      }
    },
    async readBackup(name) {
      try {
        return { ok: true, text: await fsReadText(`backups/${name}`) };
      } catch (e) {
        return { ok: false, error: String(e.message || e) };
      }
    },
    async exportJSON(json) {
      if (!isNative) {
        const blob = new Blob([json], { type: "application/json;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `项目工作台-备份-${today()}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 800);
        return { ok: true, path: a.download };
      }
      try {
        return await saveExportFile(json, `项目工作台-备份-${today()}.json`);
      } catch (e) {
        return { ok: false, error: String(e.message || e) };
      }
    },
    async importJSON() {
      const files = await clickInput(".json,application/json", false);
      if (!files.length) return { ok: false, canceled: true };
      const text = await files[0].text();
      return { ok: true, text, path: files[0].name };
    },
    async exportText(payload) {
      const text = String((payload && payload.text) || "");
      const name = String((payload && payload.defaultName) || `工作概况-${today()}.txt`);
      if (!isNative) {
        const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 800);
        return { ok: true, path: name };
      }
      try {
        return await saveExportFile(text, name);
      } catch (e) {
        return { ok: false, error: String(e.message || e) };
      }
    },
    async pickFiles() {
      const picked = await clickInput("", true);
      if (!picked.length) return { ok: false, canceled: true, files: [] };
      const out = [];
      const skipped = [];
      for (const file of picked) {
        if (file.size > MAX_COPY_BYTES) {
          skipped.push(`${file.name}（超过 ${Math.round(MAX_COPY_BYTES / 1024 / 1024)}MB）`);
          continue;
        }
        const ext = extOf(file.name).replace(".", "");
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const safe = String(file.name).replace(/[\\/:*?"<>|]/g, "_");
        const path = `files/${id}-${safe}`;
        const buf = await file.arrayBuffer();
        const b64 = b64Encode(buf);
        if (isNative) {
          await fsWriteBase64(path, b64);
        } else {
          mem.files.set(path, { b64, name: file.name, ext, size: file.size });
        }
        out.push({
          path,
          name: file.name,
          ext,
          size: file.size,
          mtime: file.lastModified ? new Date(file.lastModified).toISOString() : "",
          kind: kindOf(file.name)
        });
      }
      return { ok: true, files: out, skipped };
    },
    async readFile(path) {
      const ext = extOf(path);
      const mime = IMAGE_MIME[ext];
      if (isNative) {
        try {
          if (mime) {
            const b64 = await fsReadBase64(path);
            return { ok: true, kind: "image", mime, data: `data:${mime};base64,${b64}` };
          }
          if (TEXT_EXT.has(ext)) {
            let text = await fsReadText(path);
            let truncated = false;
            if (text.length > 300000) { text = text.slice(0, 300000); truncated = true; }
            return { ok: true, kind: "text", text, truncated };
          }
          return { ok: true, kind: "other" };
        } catch (e) {
          return { ok: false, error: String(e.message || e) };
        }
      }
      const f = mem.files.get(path);
      if (!f) return { ok: false, error: "示例模式下没有这个文件" };
      if (mime) return { ok: true, kind: "image", mime, data: `data:${mime};base64,${f.b64}` };
      if (TEXT_EXT.has(ext)) {
        const text = new TextDecoder().decode(b64Decode(f.b64));
        return { ok: true, kind: "text", text: text.slice(0, 300000), truncated: text.length > 300000 };
      }
      return { ok: true, kind: "other" };
    },
    async openFile(path) {
      if (!isNative) return { ok: true };
      try {
        const uri = await Fs.getUri({ path, directory: DATA });
        if (Share) await Share.share({ title: "打开项目资料", url: uri, dialogTitle: "用其他 App 打开" });
        return { ok: true };
      } catch (e) {
        return { ok: false, error: String(e.message || e) };
      }
    },
    async revealFile(path) {
      return desk.openFile(path);
    },
    async fileExists(path) {
      if (!isNative) return { ok: true, exists: mem.files.has(path) };
      try { await Fs.stat({ path, directory: DATA }); return { ok: true, exists: true }; }
      catch (e) { return { ok: true, exists: false }; }
    },
    async copyText(text) {
      if (Clipboard) {
        try { await Clipboard.write({ string: String(text || "") }); return { ok: true }; } catch (e) {}
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        try { await navigator.clipboard.writeText(String(text || "")); return { ok: true }; } catch (e) {}
      }
      return { ok: false };
    },
    async notify() { return { ok: true }; },
    async stopFlash() { return { ok: true }; },
    async revealData() { return { ok: true }; },
    async info() {
      return {
        version: "2.2.0-ipad",
        electron: isNative ? "Capacitor / WKWebView" : "浏览器",
        platform: "ios",
        dataPath: isNative ? "App 本地存储" : "浏览器本地",
        userData: ""
      };
    },
    async getAutostart() { return { openAtLogin: false }; },
    async setAutostart() { return { openAtLogin: false }; }
  };

  window.desk = desk;
  window.__PD_IPAD__ = true;
  function markPlatform() {
    if (document.body) document.body.classList.add("platform-ios");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", markPlatform);
  else markPlatform();
})();
