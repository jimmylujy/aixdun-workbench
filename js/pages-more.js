/* ============================================================
 * pages-more.js — 首页总览 / 事业规划 / 经营分析 / 知识库 / AI助手 / 合作资源 / 系统设置
 * ============================================================ */
(function (global) {
  'use strict';
  const S = global.Store, U = global.UI, C = global.Charts;
  const { $, $$, esc, money, badge, statusColor, isOverdue, today, monthNow } = U;
  const projName = id => id ? esc((S.get('projects', id) || {}).name || '—') : '—';

  /* ===================== 首页：经营总览 ===================== */
  U.register('home', function (view) {
    const st = S.stats();
    const trend = S.monthlyTrend(12);
    const demo = S.settings().demo;
    view.innerHTML = `
      ${demo ? '<div class="demo-banner">当前展示的是<b>演示数据</b>（示例），数字不代表真实经营情况。可在「系统设置」中一键清除并录入自己的数据。<button class="linkbtn" id="clearDemoTop">清除演示数据</button></div>' : ''}
      <div class="welcome"><div><h1>经营驾驶舱</h1><p>${esc(S.settings().ownerName || '你好')}，今天是 ${new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}。这是你事业的实时概览。</p></div>
        <button class="btn primary" id="quickAdd">＋ 快速录入</button></div>
      <div class="kpi-grid" id="kpiGrid"></div>
      <div class="chart-grid two">
        <div class="chart-card"><div class="chart-head"><h3>近12月收入 / 支出趋势</h3><div class="seg" id="trendFilter"><button class="active" data-r="12">12月</button><button data-r="6">6月</button><button data-r="3">3月</button></div></div><div id="homeTrend" class="chart-box"></div></div>
        <div class="chart-card"><h3>业务收入分布</h3><div id="homeBiz" class="chart-box"></div></div>
      </div>
      <div class="chart-grid three">
        <div class="chart-card"><h3>项目状态</h3><div id="homeProj" class="chart-box chart-box-sm"></div></div>
        <div class="chart-card"><h3>客户来源</h3><div id="homeSource" class="chart-box chart-box-sm"></div></div>
        <div class="chart-card"><h3>项目完成情况</h3><div id="homeProjBar" class="chart-box chart-box-sm"></div></div>
      </div>
      <div class="dash-grid">
        <div class="dash-card"><div class="dash-head"><h3>近期项目进度</h3><button class="linkbtn" data-go="projects">查看全部 →</button></div><div id="homeProjects"></div></div>
        <div class="dash-card"><div class="dash-head"><h3>今日待办</h3><button class="linkbtn" data-go="office">查看全部 →</button></div><div id="homeTodos"></div></div>
        <div class="dash-card"><div class="dash-head"><h3>客户跟进提醒</h3><button class="linkbtn" data-go="clients">查看全部 →</button></div><div id="homeFollow"></div></div>
        <div class="dash-card"><div class="dash-head"><h3>重要日程</h3><button class="linkbtn" data-go="office">查看全部 →</button></div><div id="homeSchedules"></div></div>
      </div>
      <div class="dash-card"><div class="dash-head"><h3>近期经营动态</h3></div><div id="homeActivity" class="activity-list"></div></div>`;

    // KPI 卡片
    const kpis = [
      { l: '本月收入', v: money(st.monthIncome), sub: '实际到账', c: 'green', go: 'finance' },
      { l: '本月支出', v: money(st.monthExpense), sub: '实际支付', c: 'red', go: 'finance' },
      { l: '项目总数', v: st.projectTotal, sub: `进行中 ${st.projectActive}`, c: 'blue', go: 'projects' },
      { l: '进行中项目', v: st.projectActive, sub: `已完成 ${st.projectDone}`, c: 'cyan', go: 'projects' },
      { l: '客户总数', v: st.clientTotal, sub: '合作/成交见明细', c: 'purple', go: 'clients' },
      { l: '待办任务', v: st.todoTasks, sub: `逾期 ${st.overdueTasks}`, c: 'amber', go: 'office' }
    ];
    $('#kpiGrid').innerHTML = kpis.map(k => `<div class="kpi ${k.c}" data-go="${k.go}"><div class="kpi-top"><span>${k.l}</span><i>↗</i></div><div class="kpi-value">${k.v}</div><div class="kpi-sub">${k.sub}</div></div>`).join('');

    const drawTrend = r => {
      const t = S.monthlyTrend(r);
      C.line($('#homeTrend'), t.months.map(m => m.slice(5) + '月'), [
        { name: '收入', data: t.income, color: C.palette[2], area: true },
        { name: '支出', data: t.expense, color: C.palette[4] }
      ], { money: true });
    };
    drawTrend(12);
    $$('#trendFilter button').forEach(b => b.onclick = () => {
      $$('#trendFilter button').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); drawTrend(Number(b.dataset.r));
    });
    C.donut($('#homeBiz'), S.businessDistribution(), { money: true, centerLabel: '总收入' });
    C.donut($('#homeProj'), S.projectStatusDistribution(), { centerLabel: '项目数' });
    C.donut($('#homeSource'), S.sourceDistribution(), { centerLabel: '客户数' });
    C.bar($('#homeProjBar'), S.projectStatusDistribution(), { showValue: true });

    // 近期项目
    const projs = S.list('projects', { sortBy: 'startDate', sortDir: 'desc' }).slice(0, 5);
    $('#homeProjects').innerHTML = projs.length ? projs.map(p => `
      <div class="list-row"><div class="lr-main"><b>${esc(p.name)}</b><span>${badge(p.status)}</span></div>
      <div class="lr-progress"><div class="progress"><i style="width:${p.progress}%"></i></div><span>${p.progress}%</span></div></div>`).join('') : U.empty('暂无项目');

    // 今日待办
    const todos = S.list('tasks').filter(t => t.status !== '已完成' && (t.dueDate && new Date(t.dueDate) <= new Date(today() + 'T23:59:59'))).slice(0, 6);
    $('#homeTodos').innerHTML = todos.length ? todos.map(t => `
      <div class="list-row"><div class="lr-main"><label class="chk"><input type="checkbox" data-donetask="${t.id}"> <b class="${isOverdue(t) ? 'red' : ''}">${esc(t.name)}</b></label></div>
      <div class="lr-meta">${badge(t.priority)} <span class="muted">${esc(t.dueDate || '')}</span></div></div>`).join('') : U.empty('今日没有到期任务，安排得很从容 👍'.replace(' 👍', ''));

    // 客户跟进
    const follows = S.list('clients').filter(c => c.nextContact && new Date(c.nextContact) <= new Date(today() + 'T23:59:59') && c.status !== '已成交').slice(0, 6);
    $('#homeFollow').innerHTML = follows.length ? follows.map(c => `
      <div class="list-row"><div class="lr-main"><b>${esc(c.name)}</b>${badge(c.status)}</div><div class="lr-meta"><span class="red">${esc(c.nextContact)}</span> <span class="muted">${esc(c.owner || '')}</span></div></div>`).join('') : U.empty('暂无需要今天跟进的客户');

    // 重要日程
    const schs = S.list('schedules', { sortBy: 'date' }).filter(s => s.date && s.date >= today()).slice(0, 6);
    $('#homeSchedules').innerHTML = schs.length ? schs.map(s => `
      <div class="list-row"><div class="lr-main"><b>${esc(s.title)}</b>${badge(s.type)}</div><div class="lr-meta"><span>${esc(s.date)} ${esc(s.time || '')}</span></div></div>`).join('') : U.empty('近期没有安排日程');

    // 经营动态（最近创建的记录）
    const acts = [];
    S.list('incomes').slice(-4).forEach(r => acts.push({ d: r.date, t: '收入', txt: `${r.source} ${money(r.amount)}${r.expected ? '（预计）' : ''}` }));
    S.list('projects').slice(-3).forEach(r => acts.push({ d: r.startDate, t: '项目', txt: `${r.name} · ${r.status}` }));
    S.list('clients').slice(-3).forEach(r => acts.push({ d: r.createdAt ? r.createdAt.slice(0, 10) : '', t: '客户', txt: `${r.name} · ${r.status}` }));
    acts.sort((a, b) => String(b.d).localeCompare(String(a.d)));
    $('#homeActivity').innerHTML = acts.slice(0, 8).map(a => `<div class="activity-row"><span class="act-tag ${a.t === '收入' ? 'green' : a.t === '项目' ? 'blue' : 'purple'}">${a.t}</span><span>${esc(a.txt)}</span><span class="muted">${esc(a.d || '')}</span></div>`).join('');

    $$('[data-go]').forEach(el => el.onclick = e => {
      if (e.target.dataset.donetask) return;
      U.navigate(el.dataset.go);
    });
    $$('[data-donetask]').forEach(ch => ch.onchange = () => {
      if (ch.checked) {
        const t = S.get('tasks', ch.dataset.donetask);
        S.update('tasks', t.id, { status: '已完成' });
        S.syncProjectProgress(t.projectId);
        U.toast('任务已完成'); U.refresh();
      }
    });
    const cd = $('#clearDemoTop');
    if (cd) cd.onclick = () => confirmClearDemo();
    $('#quickAdd').onclick = quickAddDialog;
  });

  function quickAddDialog() {
    U.openModal({
      title: '快速录入',
      body: `<div class="choice-grid five">
        <button class="choice-card" data-q="projects"><b>项目</b><span>新建项目</span></button>
        <button class="choice-card" data-q="clients"><b>客户</b><span>新增客户</span></button>
        <button class="choice-card" data-q="tasks"><b>任务</b><span>新建任务</span></button>
        <button class="choice-card" data-q="incomes"><b>收入</b><span>记一笔收入</span></button>
        <button class="choice-card" data-q="expenses"><b>支出</b><span>记一笔支出</span></button>
      </div>`, okText: '关闭', noCancel: true, onOk: () => true,
      onOpen: root => $$('[data-q]', root).forEach(b => b.onclick = () => { U.closeModal(); U.openForm(b.dataset.q, null, () => U.refresh()); })
    });
  }

  function confirmClearDemo() {
    U.confirmBox('清除演示数据', '将删除所有标注为「演示」的记录，你自己录入的数据不受影响。此操作不可撤销。', () => {
      S.clearDemo(); U.toast('演示数据已清除'); U.refresh();
    });
  }

  /* ===================== 事业规划 ===================== */
  U.register('planning', function (view) {
    view.innerHTML = `
      <div class="subnav">
        <button class="subnav-item active" data-sub="goals">目标与计划</button>
        <button class="subnav-item" data-sub="directions">事业方向</button>
        <button class="subnav-item" data-sub="ideas">想法收集箱</button>
      </div><div id="planSub"></div>`;
    const render = sub => {
      $$('.subnav-item').forEach(b => b.classList.toggle('active', b.dataset.sub === sub));
      if (sub === 'goals') renderGoals();
      else if (sub === 'directions') renderDirections();
      else renderIdeas();
    };
    $$('.subnav-item').forEach(b => b.onclick = () => render(b.dataset.sub));
    render('goals');
  });

  function renderGoals() {
    const box = $('#planSub');
    box.innerHTML = '<div id="goalView"></div>';
    U.crudPage({
      key: 'plans',
      header: U.sectionTitle('目标与计划', '长期 → 年度 → 季度 → 月度层层拆解，可关联具体项目'),
      columns: [
        { field: 'name', label: '目标' }, { field: 'type', label: '层级', render: r => badge(r.type) },
        { field: 'expectedResult', label: '预期成果', render: r => esc((r.expectedResult || '').slice(0, 30)) },
        { field: 'dueDate', label: '完成时间' },
        { field: 'progress', label: '进度', render: r => `<div class="progress-cell"><div class="progress"><i style="width:${r.progress}%"></i></div><span>${r.progress}%</span></div>` },
        { field: 'projectId', label: '关联项目', render: r => projName(r.projectId) }
      ],
      filters: [{ field: 'type', label: '层级', options: ['长期目标', '年度目标', '季度目标', '月度计划'] }, { field: 'status', label: '状态', options: ['进行中', '已完成', '暂停', '未开始'] }],
      searchFields: ['name', 'expectedResult', 'measures', 'stageTasks']
    }, $('#goalView'));
  }

  function renderDirections() {
    const box = $('#planSub');
    box.innerHTML = '<div id="dirView"></div>';
    U.crudPage({
      key: 'directions',
      header: U.sectionTitle('事业方向管理', '主营业务 / 探索新业务 / 个人副业 / 未来计划'),
      columns: [
        { field: 'name', label: '方向' }, { field: 'category', label: '类别', render: r => badge(r.category) },
        { field: 'product', label: '产品/服务', render: r => esc((r.product || '').slice(0, 34)) },
        { field: 'estInvestment', label: '预计投入', render: r => money(r.estInvestment) },
        { field: 'expectedGoal', label: '预期目标', render: r => esc((r.expectedGoal || '').slice(0, 26)) },
        { field: 'stage', label: '阶段', render: r => badge(r.stage) }
      ],
      filters: [{ field: 'category', label: '类别', options: ['主营业务', '探索新业务', '个人副业', '未来计划'] }],
      searchFields: ['name', 'intro', 'targetCustomer', 'product']
    }, $('#dirView'));
  }

  function renderIdeas() {
    const box = $('#planSub');
    box.innerHTML = '<div id="ideaView"></div>';
    U.crudPage({
      key: 'ideas',
      header: U.sectionTitle('想法收集箱', '记录商业想法与机会，评估后可一键转为正式项目'),
      columns: [
        { field: 'title', label: '想法' }, { field: 'source', label: '来源' },
        { field: 'potential', label: '潜力', render: r => badge(r.potential) },
        { field: 'status', label: '状态', render: r => badge(r.status) },
        { field: 'convertedProjectId', label: '已转项目', render: r => projName(r.convertedProjectId) }
      ],
      filters: [{ field: 'status', label: '状态', options: ['收集箱', '评估中', '已转项目', '已放弃'] }, { field: 'potential', label: '潜力', options: ['高', '中', '低'] }],
      searchFields: ['title', 'desc', 'source'],
      extraActions: r => r.status !== '已转项目' ? [{ act: 'convert', label: '转为项目' }] : [],
      onExtraAction: (act, id, refreshRow) => {
        if (act === 'convert') U.confirmBox('转为项目', '将基于该想法创建一个新项目（状态为规划中），并把想法标记为已转项目。', () => {
          S.ideaToProject(id); U.toast('已转为项目，可在项目管理中完善'); refreshRow();
        });
      }
    }, $('#ideaView'));
  }

  /* ===================== 经营分析与复盘 ===================== */
  U.register('analysis', function (view) {
    view.innerHTML = `
      <div class="subnav">
        <button class="subnav-item active" data-sub="dash">经营分析</button>
        <button class="subnav-item" data-sub="reviews">月度复盘</button>
      </div><div id="anaSub"></div>`;
    const render = sub => {
      $$('.subnav-item').forEach(b => b.classList.toggle('active', b.dataset.sub === sub));
      if (sub === 'dash') renderAnalysis(); else renderReviews();
    };
    $$('.subnav-item').forEach(b => b.onclick = () => render(b.dataset.sub));
    render('dash');
  });

  function renderAnalysis() {
    const box = $('#anaSub');
    const months = S.monthlyTrend(12);
    const inc = S.list('incomes').filter(x => !x.expected);
    const exp = S.list('expenses').filter(x => !x.expected);
    const ti = inc.reduce((s, x) => s + x.amount, 0), te = exp.reduce((s, x) => s + x.amount, 0);
    const projects = S.list('projects');
    const doneRate = projects.length ? Math.round(projects.filter(p => p.status === '已完成').length / projects.length * 100) : 0;
    const clients = S.list('clients');
    const dealRate = clients.length ? Math.round(clients.filter(c => c.status === '已成交' || c.status === '合作中').length / clients.length * 100) : 0;
    const biz = S.list('businesses');
    const target = biz.reduce((s, b) => s + (b.salesTarget || 0), 0);
    const achieve = target ? Math.round(ti / target * 100) : 0;
    box.innerHTML = `
      <div class="filter-bar"><label>分析口径</label><select id="anaRange"><option value="12">近12个月</option><option value="6">近6个月</option><option value="3">近3个月</option></select>
        <button class="btn ghost" id="anaExport">导出分析数据</button></div>
      <div class="stat-strip">
        <div class="mini-stat green"><span>累计收入</span><b>${money(ti)}</b></div>
        <div class="mini-stat red"><span>累计支出</span><b>${money(te)}</b></div>
        <div class="mini-stat blue"><span>净收益</span><b>${money(ti - te)}</b></div>
        <div class="mini-stat purple"><span>目标达成率</span><b>${achieve}%</b></div>
        <div class="mini-stat cyan"><span>项目完成率</span><b>${doneRate}%</b></div>
        <div class="mini-stat amber"><span>客户成交率</span><b>${dealRate}%</b></div>
      </div>
      <div class="chart-grid two"><div class="chart-card"><h3>收入趋势</h3><div id="anaIncome" class="chart-box"></div></div>
      <div class="chart-card"><h3>支出结构</h3><div id="anaExpense" class="chart-box"></div></div></div>
      <div class="chart-card"><div class="chart-head"><h3>AI 经营洞察（基于真实数据）</h3><button class="btn primary sm" id="anaInsight">生成洞察</button></div><div id="anaInsightBox" class="insight-box">${U.empty('点击「生成洞察」，AI 将根据已录入的数据分析业务问题，不会编造数据。')}</div></div>`;
    const draw = r => {
      const t = S.monthlyTrend(r);
      C.line($('#anaIncome'), t.months.map(m => m.slice(5) + '月'), [{ name: '收入', data: t.income, color: C.palette[2], area: true }, { name: '支出', data: t.expense, color: C.palette[4] }], { money: true });
      const byType = {};
      exp.forEach(x => { byType[x.type] = (byType[x.type] || 0) + x.amount; });
      C.donut($('#anaExpense'), Object.entries(byType).map(([label, value]) => ({ label, value })), { money: true, centerLabel: '总支出' });
    };
    draw(12);
    $('#anaRange').onchange = e => draw(Number(e.target.value));
    $('#anaExport').onclick = () => U.downloadFile('经营分析数据_' + today() + '.json', S.exportAll(), 'application/json');
    $('#anaInsight').onclick = () => { $('#anaInsightBox').innerHTML = buildInsights(); };
  }

  function buildInsights() {
    const st = S.stats();
    const items = [];
    if (st.monthExpense > st.monthIncome && st.monthIncome > 0) items.push(['warn', `本月支出 ${money(st.monthExpense)} 高于收入 ${money(st.monthIncome)}，当月净收益为负，建议复核大项支出。`]);
    else if (st.monthIncome > 0) items.push(['ok', `本月收入 ${money(st.monthIncome)}，支出 ${money(st.monthExpense)}，净收益 ${money(st.monthNet)}。`]);
    if (st.overdueTasks > 0) items.push(['warn', `有 ${st.overdueTasks} 项任务已逾期，可能影响项目交付，建议优先处理或重排截止日期。`]);
    const follow = S.list('clients').filter(c => c.nextContact && new Date(c.nextContact) <= new Date(today() + 'T23:59:59') && c.status !== '已成交').length;
    if (follow > 0) items.push(['info', `${follow} 位客户今天需要跟进，及时联系有助于提升成交率。`]);
    const lowPotential = S.list('projects').filter(p => p.status === '进行中' && p.progress < 30);
    if (lowPotential.length) items.push(['info', `项目「${lowPotential.map(p => p.name).join('、')}」进度低于 30%，建议检查资源投入。`]);
    const bizInc = S.businessDistribution();
    if (bizInc.length > 1) {
      const top = bizInc.slice().sort((a, b) => b.value - a.value)[0];
      items.push(['ok', `收入贡献最高的业务是「${top.label}」（${money(top.value)}），可考虑加大投入。`]);
    }
    if (!S.list('reviews').length) items.push(['info', '尚未创建月度复盘，建议每月经营分析后记录一次复盘。']);
    if (!items.length) items.push(['ok', '数据运行平稳，暂无明显异常。继续记录经营数据以获得更准确的洞察。']);
    return `<div class="insight-list">${items.map(([t, txt]) => `<div class="insight ${t}"><i>${t === 'warn' ? '!' : t === 'ok' ? '✓' : 'i'}</i><span>${esc(txt)}</span></div>`).join('')}</div>
      <p class="muted insight-note">以上洞察完全基于你已录入的数据生成，不含推测数据；具体情况请结合原始记录判断。</p>`;
  }

  function renderReviews() {
    const box = $('#anaSub');
    box.innerHTML = '<div id="reviewView"></div>';
    U.crudPage({
      key: 'reviews',
      header: U.sectionTitle('月度复盘', '记录每月完成事项、经营成果、问题与下月计划；可从真实数据一键填入经营快照'),
      columns: [
        { field: 'month', label: '月份' },
        { field: 'completed', label: '完成事项', render: r => esc((r.completed || '').slice(0, 40)) },
        { field: 'results', label: '经营成果', render: r => esc((r.results || '').slice(0, 34)) },
        { field: 'nextPlan', label: '下月计划', render: r => esc((r.nextPlan || '').slice(0, 34)) }
      ],
      extraActions: r => [{ act: 'snapshot', label: '数据快照' }],
      onExtraAction: (act, id, refreshRow) => {
        if (act === 'snapshot') {
          const rv = S.get('reviews', id);
          const snap = S.reviewSnapshot(rv.month);
          U.openModal({
            title: rv.month + ' 经营数据快照', wide: true, okText: '关闭', noCancel: true,
            body: `<div class="detail"><div class="detail-metrics">
              <div><span>实际收入</span><b class="green">${money(snap.income)}</b></div>
              <div><span>实际支出</span><b class="red">${money(snap.expense)}</b></div>
              <div><span>净收益</span><b>${money(snap.net)}</b></div>
              <div><span>收入笔数</span><b>${snap.incomeCount}</b></div>
            </div>
            <div class="detail-block"><h4>项目与客户</h4><p>完成项目 ${snap.doneProjects} 个 · 进行中 ${snap.activeProjects} 个${snap.activeProjectNames.length ? '（' + esc(snap.activeProjectNames.join('、')) + '）' : ''}<br>已成交客户 ${snap.dealtClients} 位 · 完成任务 ${snap.taskDone}/${snap.taskTotal} · 逾期任务 ${snap.overdue}</p></div>
            <p class="muted">以上数字来自台账原始记录，可据此撰写复盘，不要将预计数据计入实际成果。</p></div>`, onOk: () => true
          });
        }
      }
    }, $('#reviewView'));
  }

  /* ===================== 知识与资料库 ===================== */
  U.register('knowledge', function (view) {
    view.innerHTML = '<div id="docView"></div>';
    U.crudPage({
      key: 'docs',
      header: U.sectionTitle('知识与资料库', '业务方案、项目文件、合同、客户资料、学习资料等统一管理并可关联项目/业务/客户'),
      columns: [
        { field: 'title', label: '资料名称' }, { field: 'category', label: '分类', render: r => badge(r.category) },
        { field: 'tags', label: '标签' },
        { field: 'projectId', label: '关联项目', render: r => projName(r.projectId) },
        { field: 'link', label: '存放位置', render: r => r.link ? `<a href="${esc(r.link)}" target="_blank" rel="noopener">打开链接 ↗</a>` : '—' },
        { field: 'content', label: '摘要', render: r => esc((r.content || '').slice(0, 34)) }
      ],
      filters: [{ field: 'category', label: '分类', options: ['业务方案', '项目文件', '合同资料', '客户资料', '产品介绍', '工作文档', '学习资料', '经营复盘'] }],
      searchFields: ['title', 'tags', 'content', 'link']
    }, $('#docView'));
  });

  /* ===================== 合作资源 ===================== */
  U.register('partners', function (view) {
    view.innerHTML = '<div id="partnerView"></div>';
    U.crudPage({
      key: 'partners',
      header: U.sectionTitle('合作资源', '供应商、渠道伙伴、合作机构、行业联系人等'),
      columns: [
        { field: 'name', label: '资源名称' }, { field: 'type', label: '类型', render: r => badge(r.type) },
        { field: 'cooperation', label: '合作情况', render: r => esc((r.cooperation || '').slice(0, 46)) },
        { field: 'contact', label: '联系方式' }, { field: 'note', label: '备注', render: r => esc((r.note || '').slice(0, 30)) }
      ],
      filters: [{ field: 'type', label: '类型', options: ['供应商', '渠道伙伴', '合作机构', '行业联系人', '其他'] }],
      searchFields: ['name', 'cooperation', 'contact', 'note']
    }, $('#partnerView'));
  });

  /* ===================== AI 事业助手 ===================== */
  U.register('ai', function (view) {
    const prompts = [
      { k: 'idea', t: '梳理商业想法', d: '把一个新想法整理成目标客户、产品方向、启动步骤、所需资源与阶段计划（生成待确认草案）' },
      { k: 'task', t: '任务拆解', d: '把一个目标拆解成可执行的阶段任务清单' },
      { k: 'client', t: '客户沟通整理', d: '整理客户沟通要点与跟进话术框架' },
      { k: 'plan', t: '业务方案框架', d: '生成一个业务/项目方案的骨架' },
      { k: 'report', t: '经营报告', d: '基于真实数据生成经营状况报告草稿' },
      { k: 'review', t: '月度复盘辅助', d: '结合项目、客户与收支数据生成复盘草稿' }
    ];
    view.innerHTML = `
      <div class="ai-hero"><div><h1>AI 事业助手</h1><p>根据你输入的经营需求和已有数据提供辅助。所有数字取自真实台账，AI 不编造客户、收入或成果；生成内容以「待确认草案」呈现，你可修改后保存到对应模块。</p></div><span class="ai-badge">本地规则引擎 · 隐私安全</span></div>
      <div class="ai-layout">
        <div class="ai-side"><h3>选择场景</h3>${prompts.map((p, i) => `<button class="ai-prompt ${i === 0 ? 'active' : ''}" data-k="${p.k}"><b>${p.t}</b><span>${p.d}</span></button>`).join('')}</div>
        <div class="ai-main">
          <div class="ai-input-wrap"><label id="aiLabel">描述你的想法或需求</label><textarea id="aiInput" rows="5" placeholder="例如：我想做一个面向培训机构的 AI 知识库代建服务…"></textarea>
            <div class="ai-actions"><button class="btn primary" id="aiGenerate">生成草案</button><button class="btn ghost" id="aiClear">清空</button><span class="muted" id="aiTip">提示：描述越具体，草案越贴近你的场景。</span></div>
          </div>
          <div id="aiResult" class="ai-result">${U.empty('生成结果会显示在这里，可复制或保存到对应模块。')}</div>
        </div>
      </div>`;
    let mode = 'idea';
    $$('.ai-prompt').forEach(b => b.onclick = () => {
      $$('.ai-prompt').forEach(x => x.classList.remove('active')); b.classList.add('active');
      mode = b.dataset.k;
      const labels = { idea: '描述你的商业想法', task: '描述要拆解的目标', client: '填写客户情况与沟通背景', plan: '描述业务/项目名称与目标', report: '点击生成即可（基于真实数据）', review: '输入复盘月份，如 2026-12' };
      $('#aiLabel').textContent = labels[mode];
      $('#aiInput').placeholder = mode === 'review' ? '例如：' + monthNow() : '请输入…';
    });
    $('#aiClear').onclick = () => { $('#aiInput').value = ''; $('#aiResult').innerHTML = U.empty('生成结果会显示在这里，可复制或保存到对应模块。'); };
    $('#aiGenerate').onclick = () => {
      const text = $('#aiInput').value.trim();
      if (mode !== 'report' && !text) { U.toast('请先输入内容', 'err'); return; }
      let data;
      if (mode === 'idea') data = aiIdea(text);
      else if (mode === 'task') data = aiTasks(text);
      else if (mode === 'client') data = aiClient(text);
      else if (mode === 'plan') data = aiPlan(text);
      else if (mode === 'report') data = aiReport();
      else data = aiReview(text);
      renderAIResult(data, mode);
    };
  });

  function aiIdea(text) {
    const title = text.split(/[，。,.\n]/)[0].slice(0, 30) || '新想法';
    return {
      title: '商业想法梳理 · 待确认草案',
      sections: [
        ['想法概述', text],
        ['目标客户', '建议先明确：① 客户画像（行业/规模/角色）；② 他们当前的痛点；③ 付费意愿与决策人。可结合你在「事业方向」里登记的目标客户。'],
        ['产品/服务方向', '① 最小可行产品（MVP）形态；② 核心价值主张；③ 与现有业务的协同点。'],
        ['启动步骤', '1. 客户访谈 3–5 位验证需求\n2. 设计最小可行方案并报价试销\n3. 完成 1 个付费验证案例\n4. 标准化交付流程并复制'],
        ['所需资源', '人力、时间、工具/算力预算、渠道。预计投入请到「事业方向」中登记，避免凭空估算。'],
        ['阶段计划', '第1阶段（验证）：需求访谈 + MVP；第2阶段（启动）：首批付费客户；第3阶段（增长）：标准化与规模化。']
      ],
      action: { label: '保存为想法', key: 'ideas', prefill: { title, desc: text, status: '收集箱' } }
    };
  }
  function aiTasks(text) {
    const lines = text.split(/[，,；;\n]/).map(s => s.trim()).filter(Boolean);
    const steps = lines.length > 1 ? lines : ['明确目标与验收标准', '拆解关键子任务', '排定优先级与截止时间', '执行与跟进', '验收与复盘'];
    return {
      title: '任务拆解 · 待确认草案',
      sections: [['目标', text], ['建议任务', steps.map((s, i) => `${i + 1}. ${s}`).join('\n')], ['提醒', '每项任务建议补充负责人、截止时间与完成标准，再保存到「日常办公」。']],
      action: { label: '保存为首个任务', key: 'tasks', prefill: { name: steps[0].replace(/^\d+\.\s*/, ''), desc: text, priority: '中', status: '待开始' } }
    };
  }
  function aiClient(text) {
    return {
      title: '客户沟通整理 · 待确认草案',
      sections: [
        ['客户背景', text],
        ['沟通要点', '1. 确认客户核心需求与紧急程度\n2. 了解预算范围与决策流程\n3. 明确下一步动作与时间节点'],
        ['跟进话术框架', '开场：回顾上次沟通结论 → 确认：需求是否有变化 → 推进：给出明确方案与下一步 → 收尾：约定下次联系时间'],
        ['提醒', '沟通后请到「客户资源」中添加沟通记录并设置下次联系时间。']
      ],
      action: { label: '保存为沟通记录', key: 'communications', prefill: { content: text, date: today() } }
    };
  }
  function aiPlan(text) {
    const name = text.split(/[，。,.\n]/)[0].slice(0, 30) || '新项目';
    return {
      title: '业务方案骨架 · 待确认草案',
      sections: [
        ['项目/业务', text],
        ['一、背景与目标', '说明客户现状、痛点，以及项目要达成的可量化目标。'],
        ['二、方案设计', '核心功能/服务内容、技术或交付路径、关键里程碑。'],
        ['三、资源与预算', '人力、工具、成本预算（请据实填写，勿臆造数字）。'],
        ['四、交付与验收', '交付物清单、时间节点、验收标准。'],
        ['五、风险与应对', '识别进度、需求变更、成本等风险及对策。']
      ],
      action: { label: '保存为项目', key: 'projects', prefill: { name, goal: text, status: '规划中' } }
    };
  }
  function aiReport() {
    const st = S.stats();
    const trend = S.monthlyTrend(6);
    return {
      title: '经营状况报告 · 基于真实数据',
      sections: [
        ['统计时间', '截至 ' + today()],
        ['本月概况', `本月实际收入 ${money(st.monthIncome)}，实际支出 ${money(st.monthExpense)}，净收益 ${money(st.monthNet)}。`],
        ['项目', `项目总数 ${st.projectTotal}，进行中 ${st.projectActive}，已完成 ${st.projectDone}。`],
        ['客户与任务', `客户总数 ${st.clientTotal}；待办任务 ${st.todoTasks}，其中逾期 ${st.overdueTasks}。`],
        ['近6月趋势', trend.months.map((m, i) => `${m}：收入 ${money(trend.income[i])} / 支出 ${money(trend.expense[i])}`).join('\n')],
        ['说明', '本报告仅汇总台账中「实际、非预计」的数据；预计收入未计入。数字均可追溯至原始记录。']
      ],
      action: null
    };
  }
  function aiReview(text) {
    const month = /^\d{4}-\d{2}$/.test(text) ? text : monthNow();
    const snap = S.reviewSnapshot(month);
    return {
      title: month + ' 月度复盘草稿 · 基于真实数据',
      sections: [
        ['经营成果（数据快照）', `实际收入 ${money(snap.income)}（${snap.incomeCount} 笔），实际支出 ${money(snap.expense)}（${snap.expenseCount} 笔），净收益 ${money(snap.net)}。`],
        ['重点项目', `完成项目 ${snap.doneProjects} 个，进行中 ${snap.activeProjects} 个${snap.activeProjectNames.length ? '：' + snap.activeProjectNames.join('、') : ''}。`],
        ['客户与任务', `已成交客户 ${snap.dealtClients} 位；完成任务 ${snap.taskDone}/${snap.taskTotal}，逾期 ${snap.overdue}。`],
        ['待补充', '完成事项、存在问题、经验总结、下月计划需你根据实际情况填写。'],
        ['提醒', '预计收入未计入实际成果；请到「经营分析」查看该月数据快照核对。']
      ],
      action: { label: '保存为月度复盘', key: 'reviews', prefill: { month, results: `实际收入 ${money(snap.income)}，支出 ${money(snap.expense)}，净收益 ${money(snap.net)}。` } }
    };
  }

  function renderAIResult(data, mode) {
    const box = $('#aiResult');
    box.innerHTML = `<div class="ai-result-head"><h3>${esc(data.title)}</h3><span class="badge b-amber">待确认草案</span></div>
      ${data.sections.map(([h, c]) => `<div class="ai-sec"><h4>${esc(h)}</h4><div class="prewrap">${esc(c)}</div></div>`).join('')}
      <div class="ai-result-foot"><button class="btn ghost sm" id="aiCopy">复制全文</button>${data.action ? `<button class="btn primary sm" id="aiSave">${esc(data.action.label)}</button>` : ''}<span class="muted">保存前请确认内容准确，AI 不会替你编造数据。</span></div>`;
    $('#aiCopy').onclick = () => {
      const full = data.sections.map(([h, c]) => `【${h}】\n${c}`).join('\n\n');
      navigator.clipboard ? navigator.clipboard.writeText(full).then(() => U.toast('已复制')) : U.toast('当前浏览器不支持自动复制', 'err');
    };
    const save = $('#aiSave');
    if (save) save.onclick = () => {
      const a = data.action;
      U.openForm(a.key, null, () => U.toast('已保存到对应模块，请继续完善'));
      setTimeout(() => {
        Object.entries(a.prefill || {}).forEach(([f, v]) => {
          const el = $('[name="f_' + f + '"]');
          if (el) el.value = v;
        });
      }, 80);
    };
  }

  /* ===================== 系统设置 ===================== */
  U.register('settings', function (view) {
    const st = S.settings();
    const counts = S.ENTITY_KEYS.map(k => `<div class="set-count"><span>${S.SCHEMAS[k].label}</span><b>${S.count(k)}</b></div>`).join('');
    view.innerHTML = `
      <div class="settings-wrap">
        <div class="settings-card"><h3>基本设置</h3>
          <div class="form-grid">
            <div class="form-item"><label class="fl">使用者称呼</label><input id="setOwner" type="text" value="${esc(st.ownerName || '')}" placeholder="如：张老师"></div>
            <div class="form-item"><label class="fl">企业/品牌名称</label><input id="setCompany" type="text" value="${esc(st.companyName || '')}" placeholder="选填"></div>
            <div class="form-item"><label class="fl">使用模式</label><select id="setMode"><option value="personal" ${st.mode === 'personal' ? 'selected' : ''}>个人使用（不显示团队审批流程）</option><option value="enterprise" ${st.mode === 'enterprise' ? 'selected' : ''}>企业使用（启用成员与协作字段）</option></select></div>
            <div class="form-item"><label class="fl">官网</label><input id="setWebsite" type="text" value="${esc(st.website || '')}" placeholder="www.aixdun.cn"></div>
            <div class="form-item"><label class="fl">服务邮箱</label><input id="setEmail" type="text" value="${esc(st.email || '')}" placeholder="service@aixdun.cn"></div>
            <div class="form-item full"><label class="fl">业务范围</label><input id="setScope" type="text" value="${esc(st.businessScope || '')}" placeholder="如：AI Agent、工作流、知识库、API封装、小程序、APP开发"></div>
            <div class="form-item full"><label class="fl">资料存储地址</label><input id="setStorage" type="text" value="${esc(st.storagePath || '')}" placeholder="本地资料库存放路径"></div>
          </div>
          <button class="btn primary" id="setSave">保存设置</button>
        </div>
        <div class="settings-card"><h3>数据管理</h3>
          <p class="muted">数据保存在云端，团队成员共用同一份，改动约 3 秒同步。仍建议定期导出 JSON 备份以防误删。</p>
          <div class="btn-row"><button class="btn ghost" id="setExportAll">导出全部数据（JSON 备份）</button><button class="btn ghost" id="setImportAll">导入全部数据</button><button class="btn ghost" id="setExportCsv">批量导出各类台账（CSV）</button></div>
          <div class="data-counts">${counts}</div>
        </div>
        <div class="settings-card"><h3>演示数据</h3>
          <p class="muted">${st.demo ? '当前含有演示数据（示例记录已标注）。清除后仅删除演示记录，不影响你自己录入的数据。' : '当前无演示数据。如需体验，可重新加载演示数据（会追加示例记录）。'}</p>
          <div class="btn-row">${st.demo ? '<button class="btn danger" id="setClearDemo">清除演示数据</button>' : '<button class="btn ghost" id="setLoadDemo">加载演示数据</button>'}<button class="btn ghost danger" id="setReset">清空所有数据（不可恢复）</button></div>
        </div>
        <div class="settings-card"><h3>成员与权限</h3>
          <p class="muted">当前登录角色：<b>${esc(global.Cloud ? global.Cloud.roleLabel : '未登录')}</b>。所有者/管理员可在此审批新成员、调整角色。权限由云端数据库强制执行。</p>
          <div id="memberPanel"></div>
        </div>
      </div>`;
    if (global.AuthUI) global.AuthUI.renderMemberPanel($('#memberPanel'));
    $('#setSave').onclick = () => {
      S.settings({ ownerName: $('#setOwner').value.trim(), companyName: $('#setCompany').value.trim(), mode: $('#setMode').value, website: $('#setWebsite').value.trim(), email: $('#setEmail').value.trim(), businessScope: $('#setScope').value.trim(), storagePath: $('#setStorage').value.trim() });
      U.toast('设置已保存');
    };
    $('#setExportAll').onclick = () => U.downloadFile('工作台数据备份_' + today() + '.json', S.exportAll(), 'application/json');
    $('#setExportCsv').onclick = csvBatchDialog;
    $('#setImportAll').onclick = () => {
      U.openModal({ title: '导入全部数据', body: `<div class="import-box"><p class="muted">选择之前导出的 JSON 备份文件。</p><p class="warn-text">合并：按记录 id 覆盖/追加；替换：清空现有数据后导入。</p><input type="file" id="allFile" accept=".json,application/json"><label class="chk"><input type="checkbox" id="allReplace"> <span>替换现有数据（谨慎）</span></label></div>`,
        onOk: () => {
          const f = $('#allFile').files[0]; if (!f) throw new Error('请选择文件');
          const reader = new FileReader();
          reader.onload = () => { try { S.importAll(reader.result, $('#allReplace').checked ? 'replace' : 'merge'); U.toast('导入完成'); U.refresh(); } catch (e) { U.toast('导入失败：' + e.message, 'err'); } };
          reader.readAsText(f, 'UTF-8'); return true;
        } });
    };
    const clear = $('#setClearDemo');
    if (clear) clear.onclick = confirmClearDemo;
    const load = $('#setLoadDemo');
    if (load) load.onclick = () => U.confirmBox('加载演示数据', '将追加一批标注为「演示」的示例记录，方便体验功能。', () => { S.seedDemo(); U.toast('演示数据已加载'); U.refresh(); });
    $('#setReset').onclick = () => U.confirmBox('清空所有数据', '将删除全部数据且不可恢复！建议先导出备份。确定继续吗？', () => { S.resetAll(); U.toast('数据已清空'); U.navigate('home'); });
  });

  function csvBatchDialog() {
    U.openModal({
      title: '批量导出台账 CSV', wide: true,
      body: `<p class="muted">勾选要导出的台账，点击确认后将打包下载为多个 CSV 文件。</p>
        <div class="check-grid">${S.ENTITY_KEYS.map(k => `<label class="chk"><input type="checkbox" data-exp="${k}" checked> <span>${esc(S.SCHEMAS[k].label)}</span></label>`).join('')}</div>`,
      okText: '导出所选',
      onOk: () => {
        const keys = $$('[data-exp]:checked').map(el => el.dataset.exp);
        if (!keys.length) throw new Error('请至少选择一项');
        keys.forEach((k, i) => setTimeout(() => U.downloadFile(S.SCHEMAS[k].label + '_' + today() + '.csv', S.exportCSV(k), 'text/csv;charset=utf-8'), i * 250));
        return true;
      }
    });
  }

  global.PagesMore = {};
})(window);
