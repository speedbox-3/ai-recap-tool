// ============================================================================
// history.js — Project History, Auto-Save Drafts, Backup Export/Import & Logs
// Pairs with storage.js (RecapStorage) and recap-studio.js (RecapStudio / UI)
// ============================================================================
(function (global) {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmtT = t => {
    t = Math.max(0, Number(t) || 0);
    return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  };

  let _dirtyTimer = 0;
  let _savingDraft = false;

  const store = () => global.RecapStorage || null;
  const toast = msg => {
    if (global.UI && typeof global.UI.toast === 'function') global.UI.toast(msg);
  };

  // ---------------- 1. Render Projects View (#view-projects) ----------------
  function ensureProjectToolbar() {
    const view = $('view-projects');
    if (!view || $('mrpToolbar')) return;
    const list = $('projectsList');
    if (!list) return;

    const bar = document.createElement('div');
    bar.id = 'mrpToolbar';
    bar.className = 'row';
    bar.style.cssText = 'justify-content:space-between;margin-bottom:12px;';
    bar.innerHTML = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="btn btn-soft btn-sm" id="mrpImportBtn">
          <i class="fa-solid fa-file-import"></i> Import .recap.json
        </button>
        <input type="file" id="mrpImportFile" accept=".json,.recap.json,application/json" hidden />
        <button type="button" class="btn btn-soft btn-sm" id="mrpRefreshBtn">
          <i class="fa-solid fa-rotate"></i> Refresh
        </button>
      </div>
      <span id="mrpQuotaInfo" style="font-size:12px;color:var(--mute);">Storage: checking...</span>
    `;
    view.insertBefore(bar, list);

    $('mrpImportBtn').addEventListener('click', () => $('mrpImportFile').click());
    $('mrpRefreshBtn').addEventListener('click', () => renderProjects());
    $('mrpImportFile').addEventListener('change', async e => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f || !store()) return;
      try {
        const rec = await store().importProjectJson(f);
        await addLog(`Imported project: ${rec.name}`);
        await renderProjects();
        toast('Project imported!');
      } catch (err) {
        toast('Import failed: ' + err.message);
      }
    });
  }

  async function updateQuotaLabel() {
    const el = $('mrpQuotaInfo');
    if (!el || !store()) return;
    const q = await store().getStorageEstimate();
    if (q.quotaMB > 0) {
      el.textContent = `Storage: ${q.usedMB} MB / ${q.quotaMB} MB (${q.pct}%)`;
    } else {
      el.textContent = 'Storage: IndexedDB Active';
    }
  }

  async function renderProjects() {
    const box = $('projectsList');
    if (!box || !store()) return;
    ensureProjectToolbar();
    updateQuotaLabel();

    try {
      const items = await store().listProjects();
      if (!items.length) {
        box.innerHTML = '<p style="color:var(--mute);font-size:13px;">No saved projects yet. Click "Save Current" after importing or transcribing.</p>';
        return;
      }

      box.innerHTML = items.map(p => {
        const cuesCount = (p.cues && p.cues.length) || (p.subs && p.subs.length) || 0;
        const metaParts = [
          p.dur ? fmtT(p.dur) : '',
          cuesCount ? `${cuesCount} cues` : '',
          p.meta || '',
          p.voBlob ? '🎙️ Audio' : '',
          p.outBlob ? '🎬 MP4' : ''
        ].filter(Boolean).join(' · ');

        const thumbHtml = p.thumb
          ? `<img src="${esc(p.thumb)}" alt="" style="width:72px;height:44px;object-fit:cover;border-radius:8px;border:1px solid var(--line-soft);flex:none;" />`
          : `<div style="width:48px;height:44px;border-radius:8px;background:rgba(0,210,255,0.12);border:1px solid var(--line);display:grid;place-items:center;flex:none;">🎬</div>`;

        return `
          <div class="seg-item" data-pid="${esc(p.id)}">
            <div style="display:flex;align-items:center;gap:12px;justify-content:space-between;flex-wrap:wrap;">
              <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
                ${thumbHtml}
                <div style="min-width:0;">
                  <b style="display:block;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(p.name || 'Untitled Project')}</b>
                  <small style="display:block;color:var(--mute);font-size:12px;">${esc(metaParts || 'Draft')}</small>
                  <small style="display:block;color:var(--mute);font-size:11px;">${esc(p.date || '')}</small>
                </div>
              </div>
              <div class="row" style="margin:0;">
                <button type="button" class="btn btn-green btn-sm" onclick="History2.open(${Number(p.id) ? p.id : `'${esc(p.id)}'`})">
                  <i class="fa-solid fa-folder-open"></i> Open
                </button>
                <button type="button" class="btn btn-soft btn-sm" onclick="History2.exportJson(${Number(p.id) ? p.id : `'${esc(p.id)}'`})" title="Export JSON Backup">
                  <i class="fa-solid fa-download"></i>
                </button>
                <button type="button" class="btn btn-danger btn-sm" onclick="History2.remove(${Number(p.id) ? p.id : `'${esc(p.id)}'`})" title="Delete">
                  <i class="fa-solid fa-trash"></i>
                </button>
              </div>
            </div>
          </div>
        `;
      }).join('');
    } catch (err) {
      box.innerHTML = `<p style="color:var(--red);font-size:13px;">Could not load projects: ${esc(err.message)}</p>`;
    }
  }

  // ---------------- 2. Render Activity Logs (#view-history) ----------------
  async function renderLogs() {
    const box = $('historyList');
    if (!box || !store()) return;
    try {
      const logs = await store().listHistory();
      box.innerHTML = logs.length
        ? logs.map(h => `
            <div class="seg-item">
              <div class="seg-head">
                <span>${esc(h.action)}</span>
                <small>${esc(h.time || '')}</small>
              </div>
              ${h.meta ? `<small style="color:var(--mute);font-size:12px;">${esc(h.meta)}</small>` : ''}
            </div>
          `).join('')
        : '<p style="color:var(--mute);font-size:13px;">No recent activity.</p>';
    } catch { /* ignore */ }
  }

  async function addLog(action, meta = '') {
    if (!store()) return;
    try {
      await store().addHistory(action, meta);
      await renderLogs();
    } catch { /* ignore */ }
  }

  // ---------------- 3. Draft Auto-Save & Recovery Banner ----------------
  function showDraftBanner(draft) {
    const studio = $('view-studio');
    if (!studio || $('mrpDraftBanner')) return;
    const count = (draft.subs && draft.subs.length) || (draft.cues && draft.cues.length) || 0;
    if (!count && !draft.name) return;

    const banner = document.createElement('div');
    banner.id = 'mrpDraftBanner';
    banner.className = 'sub-card';
    banner.style.cssText = 'border-color:var(--green);background:rgba(0,255,136,0.08);margin-bottom:16px;';
    banner.innerHTML = `
      <div class="sw-row" style="flex-wrap:wrap;">
        <div>
          <b style="color:var(--green);">💾 Unsaved Draft Found: ${esc(draft.name || 'Recap Draft')}</b>
          <p style="font-size:12px;color:var(--mute);margin-top:2px;">${count} cues · Last edited ${new Date(draft.updatedAt || Date.now()).toLocaleTimeString()}</p>
        </div>
        <div class="row" style="margin:0;">
          <button type="button" class="btn btn-green btn-sm" id="mrpRestoreDraft">Restore Draft</button>
          <button type="button" class="btn btn-soft btn-sm" id="mrpDismissDraft">Discard</button>
        </div>
      </div>
    `;
    studio.insertBefore(banner, studio.firstChild);

    $('mrpRestoreDraft').addEventListener('click', async () => {
      await restoreRecord(draft);
      banner.remove();
      toast('Draft restored!');
    });
    $('mrpDismissDraft').addEventListener('click', async () => {
      await store().clearDraft().catch(() => {});
      banner.remove();
    });
  }

  async function restoreRecord(rec) {
    if (!rec) return;
    if (global.RecapStudio && typeof global.RecapStudio.restore === 'function') {
      await global.RecapStudio.restore(rec);
      if (global.UI) global.UI.switchView('studio');
      return;
    }
    if (typeof global._rsLoadProj === 'function') {
      // Fallback for Turn 16 recap-studio.js
      await store().saveProject(rec);
      await global._rsLoadProj(rec.id);
      if (global.UI) global.UI.switchView('studio');
    }
  }

  // ---------------- 4. History2 Public API ----------------
  const History2 = {
    async add(rec) {
      if (!store() || !rec) return null;
      const saved = await store().saveProject(rec);
      await addLog(`Saved project: ${saved.name}`);
      await renderProjects();
      return saved;
    },

    async list() {
      return store() ? await store().listProjects() : [];
    },

    async open(id) {
      if (!store()) return;
      const rec = await store().getProject(id);
      if (!rec) return toast('Project not found');
      await restoreRecord(rec);
      await addLog(`Opened project: ${rec.name}`);
      toast('Project loaded: ' + rec.name);
    },

    async remove(id) {
      if (!store()) return;
      if (!confirm('Delete this saved project?')) return;
      await store().deleteProject(id);
      await addLog('Deleted a saved project');
      await renderProjects();
      toast('Project deleted');
    },

    async exportJson(id) {
      if (!store()) return;
      const rec = await store().getProject(id);
      if (!rec) return toast('Project not found');
      store().exportProjectJson(rec);
      toast('Exported .recap.json');
    },

    recapDirty() {
      clearTimeout(_dirtyTimer);
      _dirtyTimer = setTimeout(async () => {
        if (_savingDraft || !store()) return;
        if (!global.RecapStudio || typeof global.RecapStudio.snapshot !== 'function') return;
        _savingDraft = true;
        try {
          const snap = await global.RecapStudio.snapshot();
          if (snap) await store().saveDraft(snap);
        } catch { /* ignore background autosave failure */ }
        finally { _savingDraft = false; }
      }, 1800);
    },

    log: addLog,

    async clearLogs() {
      if (!store()) return;
      await store().clearHistory();
      await renderLogs();
      toast('History cleared');
    },

    refresh: async () => {
      await renderProjects();
      await renderLogs();
    }
  };

  global.History2 = History2;

  // ---------------- 5. Boot & Button Bindings ----------------
  window.addEventListener('DOMContentLoaded', async () => {
    const btnClear = $('btnClearHistory');
    if (btnClear) {
      btnClear.addEventListener('click', () => History2.clearLogs());
    }

    await renderProjects();
    await renderLogs();

    // Check for recoverable draft if workspace is currently empty
    if (store()) {
      try {
        const draft = await store().loadDraft();
        const isEmpty = !global.RecapStudio || typeof global.RecapStudio.isEmpty !== 'function' || global.RecapStudio.isEmpty();
        if (draft && isEmpty) showDraftBanner(draft);
      } catch { /* ignore */ }
    }
  });
})(window);