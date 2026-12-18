/* ============================================================
 * pages-core.js — 核心五模块：项目 / 客户 / 日常办公任务 / 业务 / 收支
 * ============================================================ */
(function (global) {
  'use strict';
  const S = global.Store, U = global.UI, C = global.Charts;
  const { $, $$, esc, money, badge, statusColor, isOverdue, today, monthNow } = U;
  const ref = (key, id) => id ? esc(S.labelOf(key, ({ projects: 'projects', clients: 'clients', businesses: 'businesses' })[key] || key, id)) : '—';
  const projName = id => id ? esc((S.get('projects', id) || {}).name || '—') : '—';
  const bizName = id => id ? esc((S.get('businesses', id) || {}).name || '—') : '—';
  const cliName = id => id ? esc((S.get('clients', id) || {}).name || '—') : '—';

  /* ===================== 项目管理 ===================== */
  U.register('projects', function (view) {
    view.innerHTML = `<div id="projStats" class="stat-strip"></div><div id="projView"></div>`;
    renderProjStats();
    U.crudPage({
      key: 'projects',
      header: U.sectionTitle('项目管理', '统一管理企业项目、个人创业与副业项目 · 点击「查看」进入项目详情', ''),
      columns: [
        { field: 'name', label: '项目名称', render: r => `<a class="cell-title" data-open="${r.id}">${esc(r.name)}</a>` },
        { field: 'type', label: '类型' },
        { field: 'clientId', label: '关联客户', render: r => cliName(r.clientId) },
        { field: 'status', label: '状态', render: r => badge(r.status) },
        { field: 'progress', label: '进度', render: r => `<div class="progress-cell"><div class="progress"><i style="width:${r.progress}%"></i></div><span>${r.progress}%</span></div>` },
        { field: 'budget', label: '预算', render: r => money(r.budget) },
        { field: 'owner', label: '负责人' }
      ],
      searchFields: ['name', 'background', 'goal', 'owner'],
      filters: [
        { field: 'status', label: '状态', options: ['待启动', '规划中', '进行中', '暂停中', '已完成', '已终止'] },
        { field: 'type', label: '类型', options: ['企业项目', '个人创业', '副业项目'] }
      ],
      defaultSort: 'startDate',
      onRowClick: openProjectDetail,
      onExtraAction: (act, id, refreshRow) => {
        if (act === 'open') openProjectDetail(id);
      },
      extraActions: r => [{ act: 'open', label: '详情' }],
      onDataChanged: renderProjStats
    }, $('#projView'));
    $$('[data-open]').forEach(a => a.onclick = () => openProjectDetail(a.dataset.open));
    function renderProjStats() {
      const all = S.list('projects');
      const c = s => all.filter(p => p.status === s).length;
      $('#projStats').innerHTML = [
        ['全部项目', all.length, 'blue'], ['进行中', c('进行中'), 'cyan'],
        ['规划中', c('规划中'), 'purple'], ['已完成', c('已完成'), 'green']
      ].map(([l, v, col]) => `<div class="mini-stat ${col}"><span>${l}</span><b>${v}</b></div>`).join('');
    }
  });

  function openProjectDetail(id) {
    const p = S.get('projects', id);
    if (!p) return;
    const tasks = S.list('tasks', { filter: t => t.projectId === id });
    const incomes = S.list('incomes', { filter: r => r.projectId === id && !r.expected });
    const expenses = S.list('expenses', { filter: r => r.projectId === id && !r.expected });
    const inc = incomes.reduce((s, r) => s + r.amount, 0);
    const exp = expenses.reduce((s, r) => s + r.amount, 0);
    const done = tasks.filter(t => t.status === '已完成').length;
    const tabs = ['概览', '任务', '财务', '复盘'];
    U.openModal({
      title: '项目详情 · ' + p.name, wide: true, okText: '关闭', noCancel: true,
      body: `<div class="detail">
        <div class="detail-head">
          <div><span class="badge b-${statusColor(p.status)}">${esc(p.status)}</span> <span class="muted">${esc(p.type || '—')}</span></div>
          <button class="btn primary sm" id="pdEdit">编辑项目</button>
        </div>
        <div class="detail-kv">
          <div><span>负责人</span><b>${esc(p.owner || '—')}</b></div>
          <div><span>周期</span><b>${esc(p.startDate || '—')} → ${esc(p.endDate || '—')}</b></div>
          <div><span>关联客户</span><b>${cliName(p.clientId)}</b></div>
          <div><span>所属业务</span><b>${bizName(p.businessId)}</b></div>
        </div>
        ${p.goal ? `<div class="detail-block"><h4>项目目标</h4><p>${esc(p.goal)}</p></div>` : ''}
        <div class="detail-metrics">
          <div><span>任务完成</span><b>${done}/${tasks.length}</b></div>
          <div><span>预算 / 支出</span><b>${money(p.budget)} / ${money(exp)}</b></div>
          <div><span>项目收入</span><b class="green">${money(inc)}</b></div>
          <div><span>净收益</span><b class="${inc - exp >= 0 ? 'green' : 'red'}">${money(inc - exp)}</b></div>
        </div>
        <div class="tabs">${tabs.map((t, i) => `<button class="tab ${i === 0 ? 'active' : ''}" data-tab="${i}">${t}</button>`).join('')}</div>
        <div class="tab-content" id="pdTab0">
          <div class="progress"><i style="width:${p.progress}%"></i></div><p class="muted">整体进度 ${p.progress}% · ${p.background ? esc(p.background) : '暂无背景说明'}</p>
        </div>
        <div class="tab-content" id="pdTab1" hidden>
          ${tasks.length ? `<table class="mini-table"><thead><tr><th>任务</th><th>负责人</th><th>截止</th><th>优先级</th><th>状态</th></tr></thead><tbody>${tasks.map(t => `<tr><td>${esc(t.name)}</td><td>${esc(t.owner || '—')}</td><td>${esc(t.dueDate || '—')}</td><td>${badge(t.priority)}</td><td>${badge(t.status)}</td></tr>`).join('')}</tbody></table>` : U.empty('暂无任务，可在「日常办公」中新增并关联本项目')}
          <button class="btn ghost sm" id="pdAddTask">＋ 添加项目任务</button>
        </div>
        <div class="tab-content" id="pdTab2" hidden>
          <div class="finance-mini">
            <div><h4>收入 <span class="green">${money(inc)}</span></h4>${incomes.length ? incomes.map(r => `<div class="fin-row"><span>${esc(r.date)} ${esc(r.source)}</span><b>${money(r.amount)}</b></div>`).join('') : U.empty('暂无收入')}</div>
            <div><h4>支出 <span class="red">${money(exp)}</span></h4>${expenses.length ? expenses.map(r => `<div class="fin-row"><span>${esc(r.date)} ${esc(r.source)}</span><b>${money(r.amount)}</b></div>`).join('') : U.empty('暂无支出')}</div>
          </div>
          <button class="btn ghost sm" id="pdAddFin">＋ 记一笔收支（关联本项目）</button>
        </div>
        <div class="tab-content" id="pdTab3" hidden>
          <div class="detail-block"><h4>项目复盘</h4><p class="prewrap">${esc(p.review || '项目完成后将自动生成复盘草稿，也可在此手动补充。')}</p></div>
          ${p.status === '已完成' ? '' : '<button class="btn ghost sm" id="pdComplete">标记为已完成并生成复盘</button>'}
        </div>
      </div>`,
      onOk: () => true
    });
    $$('.tab').forEach(b => b.onclick = () => {
      $$('.tab').forEach(x => x.classList.remove('active')); b.classList.add('active');
      $$('.tab-content').forEach(x => x.hidden = true);
      $('#pdTab' + b.dataset.tab).hidden = false;
    });
    $('#pdEdit').onclick = () => U.openForm('projects', id, () => { U.closeModal(); U.refresh(); });
    $('#pdAddTask').onclick = () => U.openForm('tasks', null, () => { S.syncProjectProgress(id); U.closeModal(); openProjectDetail(id); });
    $('#pdAddFin').onclick = () => chooseFinDialog(id, () => { U.closeModal(); openProjectDetail(id); });
    const complete = $('#pdComplete');
    if (complete) complete.onclick = () => {
      const inc2 = incomes.reduce((s, r) => s + r.amount, 0);
      S.update('projects', id, {
        status: '已完成', progress: 100,
        review: `【项目完成于 ${today()}】\n实际成果：${tasks.length} 项任务，目标：${p.goal || '—'}\n投入成本：${money(exp)}\n项目收入：${money(inc2)}\n净收益：${money(inc2 - exp)}\n存在问题：（请补充）\n经验总结：（请补充）`
      });
      U.toast('项目已完成，复盘草稿已生成'); U.closeModal(); U.refresh();
    };
  }

  function chooseFinDialog(projectId, done) {
    U.openModal({
      title: '记一笔收支',
      body: `<div class="choice-grid"><button class="choice-card" id="chIncome"><b>＋ 收入</b><span>记录项目回款</span></button><button class="choice-card" id="chExpense"><b>－ 支出</b><span>记录项目成本</span></button></div>`,
      okText: '取消', noCancel: true, onOk: () => true,
      onOpen: () => {
        $('#chIncome').onclick = () => { U.closeModal(); U.openForm('incomes', null, () => { U.closeModal(); done(); }); };
        $('#chExpense').onclick = () => { U.closeModal(); U.openForm('expenses', null, () => { U.closeModal(); done(); }); };
      }
    });
    // 预填项目：打开表单后设置
    setTimeout(() => {
      const sel = $('[name="f_projectId"]');
      if (sel) sel.value = projectId;
    }, 80);
  }

  /* ===================== 客户资源 ===================== */
  U.register('clients', function (view) {
    view.innerHTML = '<div id="clientView"></div>';
    U.crudPage({
      key: 'clients',
      header: U.sectionTitle('客户资源', '客户、跟进计划、沟通记录与合作资源统一管理'),
      columns: [
        { field: 'name', label: '客户名称', render: r => `<a class="cell-title" data-open="${r.id}">${esc(r.name)}</a>` },
        { field: 'source', label: '来源' },
        { field: 'businessId', label: '所属业务', render: r => bizName(r.businessId) },
        { field: 'intention', label: '意向', render: r => esc(r.intention || '—') },
        { field: 'status', label: '状态', render: r => badge(r.status) },
        { field: 'nextContact', label: '下次联系', render: r => r.nextContact ? `<span class="${new Date(r.nextContact) <= new Date(today()) ? 'red' : ''}">${esc(r.nextContact)}</span>` : '—' },
        { field: 'owner', label: '负责人' }
      ],
      searchFields: ['name', 'contact', 'need', 'intention', 'followPlan'],
      filters: [
        { field: 'status', label: '状态', options: ['新客户', '跟进中', '意向客户', '合作中', '已成交', '暂缓合作'] },
        { field: 'source', label: '来源' },
        { field: 'businessId', label: '业务', options: S.list('businesses').map(b => ({ value: b.id, label: b.name })) }
      ],
      extraActions: r => [{ act: 'follow', label: '跟进' }],
      onExtraAction: (act, id, refreshRow) => {
        if (act === 'follow') openClientDetail(id, true);
      },
      onRowClick: id => openClientDetail(id, false),
      onDataChanged: () => {}
    }, $('#clientView'));
    $$('[data-open]').forEach(a => a.onclick = () => openClientDetail(a.dataset.open, false));
  });

  function openClientDetail(id, focusFollow) {
    const c = S.get('clients', id);
    if (!c) return;
    const comms = S.list('communications', { filter: x => x.clientId === id, sortBy: 'date', sortDir: 'desc' });
    const projects = S.list('projects', { filter: p => p.clientId === id });
    const incomes = S.list('incomes', { filter: r => r.clientId === id && !r.expected });
    const total = incomes.reduce((s, r) => s + r.amount, 0);
    U.openModal({
      title: '客户详情 · ' + c.name, wide: true, okText: '关闭', noCancel: true,
      body: `<div class="detail">
        <div class="detail-head"><div>${badge(c.status)} <span class="muted">来源：${esc(c.source || '—')}</span></div><button class="btn primary sm" id="cdEdit">编辑客户</button></div>
        <div class="detail-kv">
          <div><span>联系方式</span><b>${esc(c.contact || '—')}</b></div>
          <div><span>跟进负责人</span><b>${esc(c.owner || '—')}</b></div>
          <div><span>下次联系</span><b>${esc(c.nextContact || '—')}</b></div>
          <div><span>累计收入</span><b class="green">${money(total)}</b></div>
        </div>
        ${c.need ? `<div class="detail-block"><h4>客户需求</h4><p>${esc(c.need)}</p></div>` : ''}
        ${c.followPlan ? `<div class="detail-block"><h4>跟进计划</h4><p>${esc(c.followPlan)}</p></div>` : ''}
        ${c.contract ? `<div class="detail-block"><h4>合同记录</h4><p>${esc(c.contract)}</p></div>` : ''}
        <div class="detail-block"><h4>关联项目（${projects.length}）</h4>${projects.length ? projects.map(p => `<div class="fin-row"><span>${esc(p.name)}</span>${badge(p.status)}</div>`).join('') : U.empty('暂无关联项目')}</div>
        <div class="detail-block">
          <div class="block-head"><h4>沟通记录（${comms.length}）</h4><button class="btn ghost sm" id="cdAddComm">＋ 添加记录</button></div>
          ${comms.length ? comms.map(x => `<div class="comm-row"><div><b>${esc(x.date || '—')}</b> ${esc(x.content)}${x.followUp ? `<div class="muted">后续：${esc(x.followUp)}</div>` : ''}</div></div>`).join('') : U.empty('暂无沟通记录')}
        </div>
        ${c.status === '已成交' || c.status === '合作中' ? `<div class="detail-block"><button class="btn ghost sm" id="cdToProject">由该客户创建项目</button> <button class="btn ghost sm" id="cdAddIncome">＋ 记录该客户收入</button></div>` : `<div class="detail-block"><button class="btn primary sm" id="cdDeal">标记为已成交</button></div>`}
      </div>`,
      onOk: () => true
    });
    $('#cdEdit').onclick = () => U.openForm('clients', id, () => { U.closeModal(); U.refresh(); });
    $('#cdAddComm').onclick = () => U.openForm('communications', null, () => {
      setTimeout(() => { const sel = $('[name="f_clientId"]'); if (sel) sel.value = id; }, 60);
      U.closeModal(); openClientDetail(id, false);
    });
    const deal = $('#cdDeal');
    if (deal) deal.onclick = () => { S.update('clients', id, { status: '已成交' }); U.toast('客户已标记为已成交'); U.closeModal(); U.refresh(); };
    const tp = $('#cdToProject');
    if (tp) tp.onclick = () => U.openForm('projects', null, () => {
      setTimeout(() => { const sel = $('[name="f_clientId"]'); if (sel) sel.value = id; }, 60);
      U.closeModal(); openClientDetail(id, false);
    });
    const ai = $('#cdAddIncome');
    if (ai) ai.onclick = () => U.openForm('incomes', null, () => {
      setTimeout(() => {
        const sel = $('[name="f_clientId"]'); if (sel) sel.value = id;
        const biz = $('[name="f_businessId"]'); if (biz) biz.value = c.businessId || '';
      }, 60);
      U.closeModal(); openClientDetail(id, false);
    });
    if (focusFollow) setTimeout(() => { const el = $('#cdAddComm'); if (el) el.focus(); }, 80);
  }

  /* ===================== 日常办公（任务/日程/会议） ===================== */
  U.register('office', function (view) {
    view.innerHTML = `
      <div class="subnav">
        <button class="subnav-item active" data-sub="tasks">任务清单</button>
        <button class="subnav-item" data-sub="calendar">日历视图</button>
        <button class="subnav-item" data-sub="meetings">会议管理</button>
        <button class="subnav-item" data-sub="schedules">重要日程</button>
      </div>
      <div id="officeSub"></div>`;
    const render = sub => {
      $$('.subnav-item').forEach(b => b.classList.toggle('active', b.dataset.sub === sub));
      if (sub === 'tasks') renderOfficeTasks();
      else if (sub === 'calendar') renderCalendar();
      else if (sub === 'meetings') renderMeetings();
      else renderSchedules();
    };
    $$('.subnav-item').forEach(b => b.onclick = () => render(b.dataset.sub));
    render('tasks');
    global._officeRender = render;
  });

  function renderOfficeTasks() {
    const box = $('#officeSub');
    box.innerHTML = '<div id="officeTasks"></div>';
    U.crudPage({
      key: 'tasks',
      header: U.sectionTitle('任务清单', '任务完成情况会自动同步到所属项目的进度'),
      columns: [
        { field: 'name', label: '任务' },
        { field: 'projectId', label: '所属项目', render: r => projName(r.projectId) },
        { field: 'dueDate', label: '截止', render: r => r.dueDate ? `<span class="${isOverdue(r) ? 'red' : ''}">${esc(r.dueDate)}${isOverdue(r) ? ' ⚠' : ''}</span>` : '—' },
        { field: 'priority', label: '优先级', render: r => badge(r.priority) },
        { field: 'owner', label: '负责人' },
        { field: 'status', label: '状态', render: r => badge(r.status) }
      ],
      searchFields: ['name', 'desc', 'owner', 'doneCriteria'],
      filters: [
        { field: 'status', label: '状态', options: ['待开始', '进行中', '待确认', '已完成', '已逾期'] },
        { field: 'priority', label: '优先级', options: ['高', '中', '低'] },
        { field: 'projectId', label: '项目', options: S.list('projects').map(p => ({ value: p.id, label: p.name })) }
      ],
      extraActions: r => r.status !== '已完成' ? [{ act: 'done', label: '完成' }] : [],
      onExtraAction: (act, id, refreshRow) => {
        if (act === 'done') {
          U.confirmBox('完成任务', '确认该任务已完成？完成后将自动更新项目进度。', () => {
            const t = S.get('tasks', id);
            S.update('tasks', id, { status: '已完成' });
            S.syncProjectProgress(t.projectId);
            U.toast('任务已完成，项目进度已同步'); refreshRow();
          });
        }
      },
      defaultSort: 'dueDate'
    }, $('#officeTasks'));
  }

  function renderCalendar() {
    const box = $('#officeSub');
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth();
    const first = new Date(y, m, 1);
    const startDow = first.getDay();
    const days = new Date(y, m + 1, 0).getDate();
    const byDate = {};
    S.list('tasks').forEach(t => { if (t.dueDate) (byDate[t.dueDate] = byDate[t.dueDate] || []).push({ type: 'task', label: t.name, rec: t }); });
    S.list('schedules').forEach(s => { if (s.date) (byDate[s.date] = byDate[s.date] || []).push({ type: 'sch', label: s.title, rec: s }); });
    let cells = '';
    for (let i = 0; i < startDow; i++) cells += '<div class="cal-cell out"></div>';
    for (let d = 1; d <= days; d++) {
      const key = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      const isToday = key === today();
      const items = byDate[key] || [];
      cells += `<div class="cal-cell ${isToday ? 'today' : ''}" data-date="${key}">
        <div class="cal-day">${d}${isToday ? '<span>今天</span>' : ''}</div>
        ${items.slice(0, 3).map(it => `<div class="cal-event ${it.type}">${esc(it.label)}</div>`).join('')}
        ${items.length > 3 ? `<div class="cal-more">+${items.length - 3}</div>` : ''}
      </div>`;
    }
    box.innerHTML = U.sectionTitle('日历视图', `${y} 年 ${m + 1} 月 · 任务截止日与重要日程（可按日/周/月查看数据）`, '') +
      `<div class="calendar"><div class="cal-head">${['日', '一', '二', '三', '四', '五', '六'].map(d => `<div>${d}</div>`).join('')}</div><div class="cal-grid">${cells}</div></div>`;
    $$('.cal-cell[data-date]').forEach(c => c.onclick = () => {
      const key = c.dataset.date;
      const items = (byDate[key] || []);
      U.openModal({
        title: key + ' 的安排', okText: '关闭', noCancel: true,
        body: items.length ? items.map(it => `<div class="comm-row"><div><b>[${it.type === 'task' ? '任务' : '日程'}]</b> ${esc(it.label)}</div></div>`).join('') : U.empty('当天暂无任务或日程'),
        onOk: () => true
      });
    });
  }

  function renderMeetings() {
    const box = $('#officeSub');
    box.innerHTML = '<div id="meetingView"></div>';
    U.crudPage({
      key: 'meetings',
      header: U.sectionTitle('会议管理', '会议决议中的每一行，可在保存后一键转为待办任务'),
      columns: [
        { field: 'topic', label: '会议主题' }, { field: 'time', label: '时间' },
        { field: 'attendees', label: '参与人员' }, { field: 'content', label: '会议内容', render: r => esc((r.content || '').slice(0, 40)) },
        { field: 'decisions', label: '决议', render: r => esc((r.decisions || '').slice(0, 30)) }
      ],
      extraActions: r => r.decisions ? [{ act: 'totask', label: '转任务' }] : [],
      onExtraAction: (act, id, refreshRow) => {
        if (act === 'totask') {
          const mt = S.get('meetings', id);
          const lines = (mt.decisions || '').split(/\n|；|;/).map(s => s.trim()).filter(Boolean);
          U.openModal({
            title: '将会议决议转为任务', wide: true,
            body: `<p class="muted">勾选要转为待办的事项：</p><div class="check-list">${lines.map((l, i) => `<label class="chk"><input type="checkbox" data-line="${i}" checked> <span>${esc(l)}</span></label>`).join('')}</div>`,
            onOk: () => {
              const picked = $$('[data-line]:checked').map(el => lines[Number(el.dataset.line)]);
              picked.forEach(l => S.add('tasks', { name: l, desc: '来自会议：' + mt.topic, status: '待开始', priority: '中' }));
              U.toast(`已创建 ${picked.length} 项待办任务`); return true;
            }
          });
        }
      }
    }, $('#meetingView'));
  }

  function renderSchedules() {
    const box = $('#officeSub');
    box.innerHTML = '<div id="schView"></div>';
    U.crudPage({
      key: 'schedules',
      header: U.sectionTitle('重要日程', '记录重要日期与提醒'),
      columns: [
        { field: 'title', label: '日程标题' }, { field: 'date', label: '日期' },
        { field: 'time', label: '时间' }, { field: 'type', label: '类型', render: r => badge(r.type) }, { field: 'note', label: '备注' }
      ],
      filters: [{ field: 'type', label: '类型', options: ['会议', '截止', '跟进', '个人', '其他'] }],
      defaultSort: 'date'
    }, $('#schView'));
  }

  /* ===================== 业务经营 ===================== */
  U.register('business', function (view) {
    view.innerHTML = `<div id="bizStats" class="stat-strip"></div><div id="bizView"></div>`;
    renderBizStats();
    U.crudPage({
      key: 'businesses',
      header: U.sectionTitle('业务经营', '多业务线独立统计，收入贡献汇总至经营总览'),
      columns: [
        { field: 'name', label: '业务名称' },
        { field: 'type', label: '类型', render: r => badge(r.type) },
        { field: 'targetCustomer', label: '目标客户', render: r => esc((r.targetCustomer || '').slice(0, 30)) },
        { field: 'pricing', label: '定价方式' },
        { field: 'salesTarget', label: '销售目标', render: r => money(r.salesTarget) },
        { field: 'incomeContribution', label: '实际收入', render: r => `<b class="green">${money(S.list('incomes').filter(x => x.businessId === r.id && !x.expected).reduce((s, x) => s + x.amount, 0))}</b>` },
        { field: 'status', label: '状态', render: r => badge(r.status) }
      ],
      searchFields: ['name', 'targetCustomer', 'intro', 'pricing'],
      filters: [{ field: 'type', label: '业务类型', options: ['主营业务', '咨询服务', '知识付费', '线上产品', '线下服务', '个人副业'] }],
      onDataChanged: renderBizStats
    }, $('#bizView'));
    function renderBizStats() {
      const bs = S.list('businesses');
      const inc = S.list('incomes').filter(x => !x.expected);
      const totalIncome = inc.reduce((s, x) => s + x.amount, 0);
      const target = bs.reduce((s, x) => s + (x.salesTarget || 0), 0);
      $('#bizStats').innerHTML = [
        ['业务线', bs.length, 'blue'], ['运营中', bs.filter(b => b.status === '运营中').length, 'green'],
        ['销售目标合计', money(target), 'purple'], ['实际收入合计', money(totalIncome), 'cyan']
      ].map(([l, v, col]) => `<div class="mini-stat ${col}"><span>${l}</span><b>${v}</b></div>`).join('');
    }
  });

  /* ===================== 收入与成本 ===================== */
  U.register('finance', function (view) {
    view.innerHTML = `
      <div class="subnav">
        <button class="subnav-item active" data-sub="income">收入台账</button>
        <button class="subnav-item" data-sub="expense">支出台账</button>
        <button class="subnav-item" data-sub="report">收支报表</button>
      </div>
      <div id="finSub"></div>`;
    const render = sub => {
      $$('.subnav-item').forEach(b => b.classList.toggle('active', b.dataset.sub === sub));
      if (sub === 'income') renderLedger('incomes');
      else if (sub === 'expense') renderLedger('expenses');
      else renderFinReport();
    };
    $$('.subnav-item').forEach(b => b.onclick = () => render(b.dataset.sub));
    render('income');
  });

  function renderLedger(key) {
    const box = $('#finSub');
    const isInc = key === 'incomes';
    box.innerHTML = '<div id="ledgerView"></div>';
    const columns = isInc ? [
      { field: 'date', label: '日期' }, { field: 'source', label: '收入来源' },
      { field: 'projectId', label: '所属项目', render: r => projName(r.projectId) },
      { field: 'businessId', label: '所属业务', render: r => bizName(r.businessId) },
      { field: 'clientId', label: '客户', render: r => cliName(r.clientId) },
      { field: 'amount', label: '金额', render: r => `<b class="${r.expected ? 'muted' : 'green'}">${money(r.amount)}</b>` },
      { field: 'status', label: '收款状态', render: r => badge(r.status) }
    ] : [
      { field: 'date', label: '日期' }, { field: 'source', label: '支出摘要' },
      { field: 'type', label: '类型', render: r => badge(r.type) },
      { field: 'projectId', label: '所属项目', render: r => projName(r.projectId) },
      { field: 'amount', label: '金额', render: r => `<b class="${r.expected ? 'muted' : 'red'}">${money(r.amount)}</b>` },
      { field: 'status', label: '支付状态', render: r => badge(r.status) }
    ];
    U.crudPage({
      key, columns,
      header: U.sectionTitle(isInc ? '收入台账' : '支出台账', isInc ? '仅「实际、非预计」收入计入经营统计；预计收入以灰色标注' : '按项目/业务/类型统计，凭证可记录在备注或凭证字段'),
      searchFields: ['source', 'note'],
      filters: isInc
        ? [{ field: 'status', label: '收款状态', options: ['已收款', '部分收款', '待收款'] }, { field: 'businessId', label: '业务', options: S.list('businesses').map(b => ({ value: b.id, label: b.name })) }]
        : [{ field: 'type', label: '支出类型', options: ['办公费用', '人员成本', '营销推广', '项目采购', '软件工具', '其他费用'] }, { field: 'projectId', label: '项目', options: S.list('projects').map(p => ({ value: p.id, label: p.name })) }],
      defaultSort: 'date',
      note: isInc ? '灰色金额为预计收入，不计入实际统计' : ''
    }, $('#ledgerView'));
  }

  function renderFinReport() {
    const box = $('#finSub');
    const months = S.monthlyTrend(12);
    const actualInc = S.list('incomes').filter(x => !x.expected);
    const actualExp = S.list('expenses').filter(x => !x.expected);
    const totalInc = actualInc.reduce((s, x) => s + x.amount, 0);
    const totalExp = actualExp.reduce((s, x) => s + x.amount, 0);
    const byProject = {};
    actualInc.filter(x => x.projectId).forEach(x => { byProject[x.projectId] = (byProject[x.projectId] || 0) + x.amount; });
    actualExp.filter(x => x.projectId).forEach(x => { byProject[x.projectId] = (byProject[x.projectId] || 0) - x.amount; });
    const projRows = Object.entries(byProject).sort((a, b) => b[1] - a[1]).map(([id, v]) => ({ id, v }));
    box.innerHTML = U.sectionTitle('收支报表与项目利润', '所有统计来自台账原始记录，可追溯') + `
      <div class="stat-strip">
        <div class="mini-stat green"><span>累计实际收入</span><b>${money(totalInc)}</b></div>
        <div class="mini-stat red"><span>累计实际支出</span><b>${money(totalExp)}</b></div>
        <div class="mini-stat blue"><span>累计净收益</span><b>${money(totalInc - totalExp)}</b></div>
        <div class="mini-stat amber"><span>预计收入(不计)</span><b>${money(S.list('incomes').filter(x => x.expected).reduce((s, x) => s + x.amount, 0))}</b></div>
      </div>
      <div class="chart-grid two">
        <div class="chart-card"><h3>近12月收支趋势</h3><div id="finTrendChart" class="chart-box"></div></div>
        <div class="chart-card"><h3>业务收入贡献</h3><div id="finBizChart" class="chart-box"></div></div>
      </div>
      <div class="table-card"><div class="table-head">项目利润分析</div>
        ${projRows.length ? `<div class="table-scroll"><table class="data-table"><thead><tr><th>项目</th><th>净收益</th></tr></thead><tbody>${projRows.map(r => `<tr><td>${projName(r.id)}</td><td><b class="${r.v >= 0 ? 'green' : 'red'}">${money(r.v)}</b></td></tr>`).join('')}</tbody></table></div>` : U.empty('暂无关联项目的收支记录')}
      </div>`;
    C.line($('#finTrendChart'), months.months.map(m => m.slice(5) + '月'), [
      { name: '收入', data: months.income, color: C.palette[2], area: true },
      { name: '支出', data: months.expense, color: C.palette[4] }
    ], { money: true });
    C.donut($('#finBizChart'), S.businessDistribution(), { money: true, centerLabel: '总收入' });
  }

  global.PagesCore = { openProjectDetail, openClientDetail };
})(window);
