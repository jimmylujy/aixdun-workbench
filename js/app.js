/* ============================================================
 * app.js — 启动引导：登录门禁 → 角色判定 → 数据加载 → 路由
 * ============================================================ */
(function (global) {
  'use strict';
  const S = global.Store, U = global.UI, C = global.Cloud, A = global.AuthUI;
  const { $, $$, esc } = U;

  const ROUTE_LABELS = {
    home: '首页经营总览', planning: '事业规划', projects: '项目管理', clients: '客户资源',
    office: '日常办公', business: '业务经营', finance: '收入与成本', analysis: '经营分析',
    knowledge: '知识与资料库', ai: 'AI 事业助手', partners: '合作资源', settings: '系统设置'
  };

  function updateChrome(route) {
    $('#crumb').textContent = ROUTE_LABELS[route] || '工作台';
    const mode = S.settings().mode;
    $('#modePill').textContent = C.ok ? ('☁ ' + (C.roleLabel || '云端')) : (mode === 'enterprise' ? '企业协作版' : '个人事业版');
    document.title = (ROUTE_LABELS[route] || '工作台') + ' · AI 事业经营工作台';
    applyRoleUI();
  }

  // 按角色控制写入类按钮：只读/待审批禁用新增、导入、清空等操作
  function applyRoleUI() {
    const writable = C.canWrite();
    $$('.btn[data-write], button[data-write]').forEach(b => {
      b.disabled = !writable;
      b.title = writable ? '' : '只读角色不可修改数据';
    });
    // 通用兜底：识别文本为新增/导入/清空/删除/保存的按钮
    $$('.view .btn').forEach(b => {
      const t = (b.textContent || '').trim();
      if (/新增|导入|清空|删除|重置|保存设置|生成/.test(t)) {
        if (!writable && !b.dataset.readonlyok) { b.disabled = true; b.title = '只读角色不可修改数据'; }
      }
    });
  }

  function bindSyncIndicator() {
    const ind = $('.save-indicator');
    if (!ind || !C) return;
    C.setStatusHandler((state, msg) => {
      ind.className = 'save-indicator sync-' + state;
      ind.innerHTML = '<i></i>' + esc(msg);
    });
  }

  function bindNav() {
    $$('.nav-item').forEach(btn => btn.onclick = () => U.navigate(btn.dataset.route));
    $('#sidebarToggle').onclick = () => document.body.classList.toggle('collapsed');
    $('#mobileToggle').onclick = () => document.body.classList.toggle('collapsed');
    $('#helpBtn').onclick = showHelp;
    const origNav = U.navigate;
    global.UI.navigate = function (name) {
      origNav(name);
      updateChrome(name);
      if (window.innerWidth <= 900) document.body.classList.remove('collapsed');
    };
    $$('.nav-item').forEach(btn => btn.onclick = () => global.UI.navigate(btn.dataset.route));
  }

  function showHelp() {
    U.openModal({
      title: '使用说明', wide: true, okText: '知道了', noCancel: true,
      body: `<div class="help">
        <h4>这是一个多人协作的经营工作台</h4>
        <ul>
          <li><b>登录与角色</b>：用微信扫码登录。首位登录者自动成为「所有者」，可在「系统设置 → 成员与权限」审批新成员、分配角色（所有者/管理员/编辑/只读）。</li>
          <li><b>数据真实联动</b>：任务完成自动更新项目进度；项目收支自动汇总到财务台账与首页；客户可关联项目；复盘调用真实经营数据。</li>
          <li><b>多人实时协作</b>：所有登录成员共用同一份云端数据，任一改动约 3 秒内自动同步到其他成员页面。右上角状态灯显示同步情况。</li>
          <li><b>权限边界</b>：只读角色仅查看，不能新增/修改/删除；待审批账号看不到任何业务数据。写入权限由云端数据库强制，不是页面隐藏。</li>
          <li><b>预计 ≠ 实际</b>：标记「预计」的收入不计入实际统计。</li>
          <li><b>演示数据</b>：所有者可在「系统设置」清除演示数据后录入真实数据。</li>
        </ul>
        <h4>快速开始</h4>
        <p>① 所有者清除演示数据 → ② 成员与权限里批准同事 → ③ 业务经营录入业务线 → ④ 项目管理建项目 → ⑤ 日常办公拆任务 → ⑥ 收入与成本记账 → ⑦ 每天看首页驾驶舱。</p>
      </div>`, onOk: () => true
    });
  }

  async function boot() {
    bindSyncIndicator();
    if (C && C.init) await C.init();
    if (!C || !C.ready) { A.showGate('login', '云服务未能连接，请检查网络后刷新重进。'); return; }

    // 1) 先处理 OAuth 回调（必须在路由守卫之前），再恢复会话
    const cb = await C.handleAuthCallback();
    if (cb.handled && cb.error) { A.showGate('login', cb.error); return; }
    const sess = await C.getSession();
    if (!sess) { A.showGate('login'); return; }

    // 2) 加入成员体系，取回角色
    let r = await C.join();
    r = await C.myRole() || r;
    C.setRole(r);

    // 3) 待审批：显示等待页，不加载业务数据
    if (r === 'pending') {
      A.showGate('pending', '账号：' + ((C.user && (C.user.name || C.user.phone || C.user.email)) || '已登录用户'));
      return;
    }
    A.hideGate();

    // 4) 拉取云端共享数据；云端为空则把本地数据作为初始快照推送
    try {
      const remote = await C.pull();
      if (remote && remote.data && !remote.data._bootstrap) {
        S.adoptRemote(remote.data);
        C.markSyncedFromRemote(remote.ms);
      } else if (C.canWrite() && (S.count('projects') > 0 || S.count('clients') > 0)) {
        await C.pushNow();
      }
    } catch (e) { console.warn('拉取云端数据失败，使用本地数据', e); }

    // 5) 首次进入：加载演示数据（仅所有者/编辑可写时才有意义）
    if (!S.isInitialized() && S.count('projects') === 0 && S.count('clients') === 0 && C.canWrite()) {
      S.seedDemo();
    }
    S.seedCompanyAssets();

    // 6) 界面与路由
    bindNav();
    U.initRouter();
    updateChrome(U.currentRoute);

    // 7) 启动 3 秒轮询同步
    C.startPolling(() => { U.refresh(); updateChrome(U.currentRoute); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
