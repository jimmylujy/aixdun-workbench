/* ============================================================
 * core.js — 应用核心：工具函数、路由、弹窗表单、通用 CRUD 表格
 * ============================================================ */
(function (global) {
  'use strict';
  const S = global.Store;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '¥' + Number(n || 0).toLocaleString('zh-CN');
  const pad2 = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
  const monthNow = () => today().slice(0, 7);
  const statusColor = s => ({
    '进行中': 'blue', '已完成': 'green', '待启动': 'slate', '规划中': 'purple', '暂停中': 'amber', '已终止': 'red',
    '新客户': 'cyan', '跟进中': 'blue', '意向客户': 'purple', '合作中': 'green', '已成交': 'green', '暂缓合作': 'amber',
    '已收款': 'green', '部分收款': 'amber', '待收款': 'red', '已支付': 'green', '待支付': 'red',
    '高': 'red', '中': 'amber', '低': 'slate', '待开始': 'slate', '待确认': 'amber', '已逾期': 'red',
    '运营中': 'green', '运营': 'green', '验证': 'amber', '构思': 'purple', '启动': 'blue', '调整': 'red',
    '收集箱': 'slate', '评估中': 'amber', '已转项目': 'green', '已放弃': 'red', '未开始': 'slate', '暂停': 'amber', '已停止': 'red'
  }[s] || 'slate');
  const badge = s => s ? `<span class="badge b-${statusColor(s)}">${esc(s)}</span>` : '<span class="muted">—</span>';
  const isOverdue = t => t.status !== '已完成' && t.dueDate && new Date(t.dueDate) < new Date(today());

  function toast(msg, type) {
    type = type || 'ok';
    const box = $('#toastBox');
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 2600);
  }

  function confirmBox(title, message, onYes) {
    openModal({
      title, body: `<p class="confirm-msg">${esc(message)}</p>`,
      okText: '确认', danger: true,
      onOk: () => { onYes(); return true; }
    });
  }

  /* ---------- 弹窗 ---------- */
  function openModal(opts) {
    const root = $('#modalRoot');
    const sizeClass = opts.wide ? 'modal wide' : 'modal';
    root.innerHTML = `
      <div class="modal-mask" data-close="1"></div>
      <div class="${sizeClass}" role="dialog" aria-modal="true">
        <div class="modal-head"><h3>${esc(opts.title || '')}</h3><button class="modal-x" data-close="1" aria-label="关闭">×</button></div>
        <div class="modal-body">${opts.body || ''}</div>
        <div class="modal-foot">
          ${opts.noCancel ? '' : '<button class="btn ghost" data-close="1">取消</button>'}
          <button class="btn ${opts.danger ? 'danger' : 'primary'}" id="modalOk">${esc(opts.okText || '保存')}</button>
        </div>
      </div>`;
    root.classList.add('show');
    $$('[data-close]', root).forEach(el => el.onclick = closeModal);
    $('#modalOk').onclick = async () => {
      if (!opts.onOk) return closeModal();
      const btn = $('#modalOk');
      btn.disabled = true;
      try {
        const result = await opts.onOk();
        if (result !== false) closeModal();
      } catch (e) { toast(e.message || '操作失败', 'err'); }
      finally { if (btn.isConnected) btn.disabled = false; }
    };
    if (opts.onOpen) opts.onOpen(root);
    const first = $('.modal-body input, .modal-body textarea, .modal-body select', root);
    if (first) setTimeout(() => first.focus(), 50);
  }
  function closeModal() { const root = $('#modalRoot'); root.classList.remove('show'); root.innerHTML = ''; }

  /* ---------- 表单字段生成 ---------- */
  function fieldHTML(key, def, value) {
    const v = value == null ? (def.default !== undefined ? def.default : '') : value;
    const lab = `<label class="fl">${esc(def.label)}${def.required ? ' <b class="req">*</b>' : ''}</label>`;
    let ctrl = '';
    const name = `f_${key}`;
    if (def.type === 'textarea') {
      ctrl = `<textarea name="${name}" rows="3" placeholder="${esc(def.placeholder || '')}">${esc(v)}</textarea>`;
    } else if (def.type === 'select') {
      const opts = (def.options || []).map(o => `<option value="${esc(o)}" ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('');
      ctrl = `<select name="${name}"><option value="">— 请选择 —</option>${opts}</select>`;
    } else if (def.type === 'ref') {
      const refSchema = S.SCHEMAS[def.ref];
      const titleF = refSchema.titleField;
      const opts = S.list(def.ref).map(r => `<option value="${r.id}" ${r.id === v ? 'selected' : ''}>${esc(r[titleF] || r.name || r.id)}</option>`).join('');
      ctrl = `<select name="${name}"><option value="">— 无 —</option>${opts}</select>`;
    } else if (def.type === 'checkbox') {
      ctrl = `<label class="chk"><input type="checkbox" name="${name}" ${v ? 'checked' : ''}> <span>${esc(def.hint || '是')}</span></label>`;
    } else if (def.type === 'number') {
      ctrl = `<input type="number" step="any" name="${name}" value="${esc(v)}" placeholder="${esc(def.placeholder || '0')}">`;
    } else if (def.type === 'date') {
      ctrl = `<input type="date" name="${name}" value="${esc(v)}">`;
    } else {
      ctrl = `<input type="text" name="${name}" value="${esc(v)}" placeholder="${esc(def.placeholder || '')}">`;
    }
    if (def.type === 'checkbox') return `<div class="form-item full">${lab}${ctrl}</div>`;
    const full = (def.type === 'textarea') ? ' full' : '';
    return `<div class="form-item${full}">${lab}${ctrl}</div>`;
  }

  function readForm(root, key) {
    const schema = S.SCHEMAS[key];
    const out = {};
    Object.entries(schema.fields).forEach(([f, def]) => {
      const el = $(`[name="f_${f}"]`, root);
      if (!el) return;
      if (def.type === 'checkbox') out[f] = el.checked;
      else out[f] = el.value.trim();
      if (def.required && !out[f]) throw new Error(`请填写「${def.label}」`);
      if (def.type === 'number') out[f] = out[f] === '' ? 0 : Number(out[f]);
    });
    return out;
  }

  function openForm(key, id, onSaved) {
    const schema = S.SCHEMAS[key];
    const rec = id ? S.get(key, id) : null;
    const items = Object.entries(schema.fields).map(([f, def]) => fieldHTML(f, def, rec ? rec[f] : undefined)).join('');
    openModal({
      title: (rec ? '编辑' : '新增') + schema.label, wide: true,
      body: `<form class="form-grid" id="entityForm" onsubmit="return false">${items}</form>`,
      okText: rec ? '保存修改' : '确认新增',
      onOk: () => {
        const data = readForm($('#modalRoot'), key);
        if (rec) {
          S.update(key, id, data);
          if (key === 'tasks') S.syncProjectProgress(data.projectId);
          toast('已保存修改');
        } else {
          const created = S.add(key, data);
          if (key === 'tasks') S.syncProjectProgress(created.projectId);
          toast('已新增记录');
        }
        if (onSaved) onSaved();
        else render();
        return true;
      }
    });
  }

  /* ---------- 通用表格页 ---------- */
  // config: { key, columns:[{field,label,render,width}], filters:[{field,label,options}], searchFields:[], defaultSort, onRowClick, extraActions, hideAdd }
  function crudPage(config, container) {
    const key = config.key;
    const schema = S.SCHEMAS[key];
    container = container || $('#view');
    const state = config._state || (config._state = { search: '', filters: {}, sortBy: config.defaultSort || '', sortDir: 'asc', page: 1, pageSize: 12 });
    const columns = config.columns || Object.keys(schema.fields).slice(0, 5).map(f => ({ field: f, label: schema.fields[f].label }));
    const searchFields = config.searchFields || Object.keys(schema.fields).filter(f => schema.fields[f].type === 'text' || schema.fields[f].type === 'textarea');

    function filtered() {
      let arr = S.list(key);
      if (state.search) {
        const q = state.search.toLowerCase();
        arr = arr.filter(r => searchFields.some(f => String(r[f] || '').toLowerCase().indexOf(q) >= 0));
      }
      Object.entries(state.filters).forEach(([f, v]) => { if (v) arr = arr.filter(r => String(r[f]) === v); });
      if (state.sortBy) arr = S.list(key, { sortBy: state.sortBy, sortDir: state.sortDir }).filter(r => arr.indexOf(r) >= 0);
      return arr;
    }

    function renderTable() {
      const wrap = $('#crudTableWrap');
      if (!wrap) return;
      let arr = filtered();
      // 状态筛选默认值等
      const total = arr.length;
      const pages = Math.max(1, Math.ceil(total / state.pageSize));
      if (state.page > pages) state.page = pages;
      arr = arr.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);
      let html = `<div class="table-scroll"><table class="data-table"><thead><tr>`;
      columns.forEach(c => {
        const sortable = c.field && schema.fields[c.field];
        const arrow = state.sortBy === c.field ? (state.sortDir === 'asc' ? ' ↑' : ' ↓') : '';
        html += `<th ${c.width ? `style="width:${c.width}"` : ''} ${sortable ? `class="sortable" data-sort="${c.field}"` : ''}>${esc(c.label)}${arrow}</th>`;
      });
      html += `<th style="width:${config.extraActions ? 150 : 96}px" class="ta-r">操作</th></tr></thead><tbody>`;
      if (!arr.length) {
        html += `<tr><td colspan="${columns.length + 1}"><div class="empty">暂无${schema.label}记录${state.search || Object.keys(state.filters).some(k => state.filters[k]) ? '，试试调整筛选条件' : '，点击右上角新增'}</div></td></tr>`;
      }
      arr.forEach(r => {
        html += `<tr data-id="${r.id}">`;
        columns.forEach(c => {
          let val;
          if (c.render) val = c.render(r);
          else {
            const def = schema.fields[c.field] || {};
            if (def.type === 'ref' && r[c.field]) val = esc(S.labelOf(key, def.ref, r[c.field]));
            else if (def.type === 'select' && (statusColor(r[c.field]) !== 'slate' || ['进行中', '已完成'].indexOf(r[c.field]) >= 0)) val = badge(r[c.field]);
            else if (def.type === 'number') val = esc(r[c.field]);
            else val = esc(r[c.field] || '—');
          }
          html += `<td>${val}</td>`;
        });
        html += `<td class="ta-r"><div class="row-actions">
          ${config.onRowClick ? `<button class="linkbtn" data-act="open" data-id="${r.id}">查看</button>` : ''}
          ${config.extraActions ? config.extraActions(r).map(a => `<button class="linkbtn" data-act="${a.act}" data-id="${r.id}">${esc(a.label)}</button>`).join('') : ''}
          <button class="linkbtn" data-act="edit" data-id="${r.id}">编辑</button>
          <button class="linkbtn danger" data-act="del" data-id="${r.id}">删除</button>
        </div></td></tr>`;
      });
      html += '</tbody></table></div>';
      html += `<div class="table-foot"><span>共 ${total} 条${config.note ? ' · ' + esc(config.note) : ''}</span>
        <div class="pager"><button data-page="prev" ${state.page <= 1 ? 'disabled' : ''}>上一页</button>
        <span>${state.page} / ${pages}</span><button data-page="next" ${state.page >= pages ? 'disabled' : ''}>下一页</button></div></div>`;
      wrap.innerHTML = html;

      $$('.sortable', wrap).forEach(th => th.onclick = () => {
        const f = th.dataset.sort;
        if (state.sortBy === f) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        else { state.sortBy = f; state.sortDir = 'asc'; }
        renderTable();
      });
      $$('[data-page]', wrap).forEach(b => b.onclick = () => {
        if (b.dataset.page === 'prev') state.page--; else state.page++;
        renderTable();
      });
      $$('[data-act]', wrap).forEach(b => b.onclick = () => {
        const id = b.dataset.id, act = b.dataset.act;
        if (act === 'edit') openForm(key, id, () => { renderTable(); if (config.onDataChanged) config.onDataChanged(); });
        else if (act === 'del') confirmBox('删除确认', '确定删除这条记录吗？相关引用会自动解除。', () => {
          S.remove(key, id); toast('已删除'); renderTable(); if (config.onDataChanged) config.onDataChanged();
        });
        else if (act === 'open' && config.onRowClick) config.onRowClick(id);
        else if (config.onExtraAction) config.onExtraAction(act, id, () => { renderTable(); if (config.onDataChanged) config.onDataChanged(); });
      });
      // 单元格内的自定义链接（data-open）每次重绘后重新绑定
      $$('[data-open]', wrap).forEach(a => a.onclick = () => { if (config.onRowClick) config.onRowClick(a.dataset.open); });
    }

    const filtersHTML = (config.filters || []).map(f => {
      let opts = f.options;
      if (!opts) {
        const set = new Set(S.list(key).map(r => r[f.field]).filter(Boolean));
        opts = Array.from(set);
      }
      // 兼容 [{value,label}] 与 ['字符串'] 两种写法
      const normalized = opts.map(o => (o && typeof o === 'object') ? { v: o.value, l: o.label } : { v: o, l: o });
      return `<select data-filter="${f.field}"><option value="">${esc(f.label)}：全部</option>${normalized.map(o => `<option value="${esc(o.v)}" ${state.filters[f.field] === o.v ? 'selected' : ''}>${esc(o.l)}</option>`).join('')}</select>`;
    }).join('');

    container.innerHTML = `
      ${config.header || ''}
      <div class="table-card">
        <div class="table-toolbar">
          <div class="search-box"><span class="ico-search">⌕</span><input id="crudSearch" type="search" placeholder="搜索${schema.label}…" value="${esc(state.search)}"></div>
          <div class="toolbar-right">
            ${filtersHTML}
            ${config.hideAdd ? '' : `<button class="btn primary" id="crudAdd">＋ 新增${schema.label}</button>`}
            <button class="btn ghost" id="crudImport" title="CSV 批量导入">导入</button>
            <button class="btn ghost" id="crudExport" title="导出 CSV">导出</button>
          </div>
        </div>
        <div id="crudTableWrap"></div>
      </div>`;

    let timer;
    $('#crudSearch').oninput = e => {
      clearTimeout(timer);
      timer = setTimeout(() => { state.search = e.target.value.trim(); state.page = 1; renderTable(); }, 200);
    };
    $$('[data-filter]').forEach(sel => sel.onchange = e => {
      state.filters[e.target.dataset.filter] = e.target.value; state.page = 1; renderTable();
    });
    if (!config.hideAdd) $('#crudAdd').onclick = () => openForm(key, null, () => { renderTable(); if (config.onDataChanged) config.onDataChanged(); });
    $('#crudExport').onclick = () => downloadFile(`${schema.label}_${today()}.csv`, S.exportCSV(key), 'text/csv;charset=utf-8');
    $('#crudImport').onclick = () => importCSVDialog(key, () => { renderTable(); if (config.onDataChanged) config.onDataChanged(); });
    renderTable();
    return { rerender: renderTable };
  }

  function downloadFile(name, content, type) {
    const blob = new Blob([content], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 100);
    toast('文件已导出');
  }

  function importCSVDialog(key, done) {
    openModal({
      title: 'CSV 批量导入 · ' + S.SCHEMAS[key].label,
      body: `<div class="import-box">
        <p class="muted">上传 CSV 文件，按表头（中文列名或字段名）自动匹配。必填项为空或重复的记录会跳过。</p>
        <input type="file" id="csvFile" accept=".csv,text/csv">
        <p class="hint">提示：可先点击「导出」获得标准表头模板，填写后再导入。</p>
        <div id="importResult"></div>
      </div>`,
      okText: '开始导入',
      onOk: () => {
        const file = $('#csvFile').files[0];
        if (!file) throw new Error('请先选择 CSV 文件');
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const res = S.importCSV(key, reader.result);
            toast(`导入完成：成功 ${res.added} 条，跳过 ${res.skipped} 条`);
            if (done) done();
          } catch (e) { toast('导入失败：' + e.message, 'err'); }
        };
        reader.readAsText(file, 'UTF-8');
        return true;
      }
    });
  }

  /* ---------- 空状态 / 卡片标题 ---------- */
  function sectionTitle(title, subtitle, action) {
    return `<div class="section-title"><div><h2>${esc(title)}</h2>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div>${action || ''}</div>`;
  }
  function empty(text) { return `<div class="empty">${esc(text)}</div>`; }

  /* ---------- 路由 ---------- */
  const routes = {};
  let currentRoute = '';
  function register(name, fn) { routes[name] = fn; }
  function navigate(name) {
    if (!routes[name]) name = 'home';
    currentRoute = name;
    location.hash = name;
    $$('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.route === name));
    const view = $('#view');
    view.innerHTML = '';
    try { routes[name](view); }
    catch (e) { view.innerHTML = `<div class="err-panel">页面加载失败：${esc(e.message)}</div>`; console.error(e); }
    window.scrollTo(0, 0);
  }
  function initRouter() {
    window.addEventListener('hashchange', () => {
      const name = location.hash.replace(/^#\/?/, '') || 'home';
      if (name !== currentRoute) navigate(name);
    });
    const name = location.hash.replace(/^#\/?/, '') || 'home';
    navigate(name);
  }
  function refresh() { navigate(currentRoute); }

  global.UI = {
    $, $$, esc, money, today, monthNow, badge, statusColor, isOverdue,
    toast, confirmBox, openModal, closeModal, openForm, fieldHTML, readForm,
    crudPage, downloadFile, importCSVDialog, sectionTitle, empty,
    register, navigate, initRouter, refresh,
    get currentRoute() { return currentRoute; }
  };
})(window);
