/* ============================================================
 * store.js — 统一数据层
 * 所有模块共享同一份 localStorage 数据结构，实体之间用 id 关联。
 * ============================================================ */
(function (global) {
  'use strict';

  const KEY = 'ai_business_workbench_v1';
  const INIT_KEY = 'ai_business_workbench_initialized_v1';

  // ---------- 实体定义（字段 + 类型 + 选项） ----------
  // type: text | textarea | number | date | select | multiselect | checkbox | ref
  const SCHEMAS = {
    plans: {
      label: '目标与计划', titleField: 'name',
      fields: {
        name: { label: '目标名称', type: 'text', required: true },
        type: { label: '目标层级', type: 'select', options: ['长期目标', '年度目标', '季度目标', '月度计划'] },
        expectedResult: { label: '预期成果', type: 'textarea' },
        dueDate: { label: '计划完成时间', type: 'date' },
        progress: { label: '当前进度(%)', type: 'number', default: 0 },
        measures: { label: '执行措施', type: 'textarea' },
        stageTasks: { label: '阶段任务(每行一条)', type: 'textarea' },
        projectId: { label: '关联项目', type: 'ref', ref: 'projects' },
        status: { label: '状态', type: 'select', options: ['进行中', '已完成', '暂停', '未开始'], default: '进行中' }
      }
    },
    directions: {
      label: '事业方向', titleField: 'name',
      fields: {
        name: { label: '方向名称', type: 'text', required: true },
        category: { label: '方向类别', type: 'select', options: ['主营业务', '探索新业务', '个人副业', '未来计划'] },
        intro: { label: '业务介绍', type: 'textarea' },
        targetCustomer: { label: '目标客户', type: 'textarea' },
        product: { label: '产品或服务', type: 'textarea' },
        estInvestment: { label: '预计投入(元)', type: 'number', default: 0 },
        expectedGoal: { label: '预期目标', type: 'textarea' },
        stage: { label: '当前阶段', type: 'select', options: ['构思', '验证', '启动', '运营', 'scale', '调整'], default: '构思' }
      }
    },
    ideas: {
      label: '想法收集箱', titleField: 'title',
      fields: {
        title: { label: '想法标题', type: 'text', required: true },
        desc: { label: '想法描述', type: 'textarea' },
        source: { label: '来源', type: 'text' },
        potential: { label: '潜力评估', type: 'select', options: ['高', '中', '低'], default: '中' },
        status: { label: '状态', type: 'select', options: ['收集箱', '评估中', '已转项目', '已放弃'], default: '收集箱' },
        convertedProjectId: { label: '已转为项目', type: 'ref', ref: 'projects' }
      }
    },
    projects: {
      label: '项目', titleField: 'name',
      fields: {
        name: { label: '项目名称', type: 'text', required: true },
        type: { label: '项目类型', type: 'select', options: ['企业项目', '个人创业', '副业项目'] },
        background: { label: '项目背景', type: 'textarea' },
        goal: { label: '项目目标', type: 'textarea' },
        startDate: { label: '启动时间', type: 'date' },
        endDate: { label: '计划结束时间', type: 'date' },
        budget: { label: '预算(元)', type: 'number', default: 0 },
        spend: { label: '实际支出(元)', type: 'number', default: 0 },
        owner: { label: '项目负责人', type: 'text' },
        members: { label: '参与人员', type: 'text' },
        status: { label: '当前状态', type: 'select', options: ['待启动', '规划中', '进行中', '暂停中', '已完成', '已终止'], default: '规划中' },
        progress: { label: '进度(%)', type: 'number', default: 0 },
        businessId: { label: '所属业务', type: 'ref', ref: 'businesses' },
        clientId: { label: '关联客户', type: 'ref', ref: 'clients' },
        review: { label: '项目复盘', type: 'textarea' }
      }
    },
    tasks: {
      label: '任务', titleField: 'name',
      fields: {
        name: { label: '任务名称', type: 'text', required: true },
        desc: { label: '任务描述', type: 'textarea' },
        projectId: { label: '所属项目', type: 'ref', ref: 'projects' },
        owner: { label: '负责人', type: 'text' },
        startDate: { label: '开始时间', type: 'date' },
        dueDate: { label: '截止时间', type: 'date' },
        priority: { label: '优先级', type: 'select', options: ['高', '中', '低'], default: '中' },
        status: { label: '任务状态', type: 'select', options: ['待开始', '进行中', '待确认', '已完成', '已逾期'], default: '待开始' },
        doneCriteria: { label: '完成标准', type: 'textarea' }
      }
    },
    clients: {
      label: '客户', titleField: 'name',
      fields: {
        name: { label: '客户名称/企业', type: 'text', required: true },
        contact: { label: '联系方式', type: 'text' },
        source: { label: '客户来源', type: 'select', options: ['转介绍', '线上咨询', '线下活动', '内容引流', '老客户', '其他'], default: '线上咨询' },
        businessId: { label: '所属业务', type: 'ref', ref: 'businesses' },
        need: { label: '客户需求', type: 'textarea' },
        intention: { label: '合作意向', type: 'text' },
        status: { label: '客户状态', type: 'select', options: ['新客户', '跟进中', '意向客户', '合作中', '已成交', '暂缓合作'], default: '新客户' },
        owner: { label: '跟进负责人', type: 'text' },
        nextContact: { label: '下次联系时间', type: 'date' },
        followPlan: { label: '跟进计划', type: 'textarea' },
        contract: { label: '合同记录', type: 'textarea' }
      }
    },
    communications: {
      label: '沟通记录', titleField: 'content',
      fields: {
        clientId: { label: '关联客户', type: 'ref', ref: 'clients', required: true },
        date: { label: '沟通时间', type: 'date' },
        content: { label: '沟通内容', type: 'textarea', required: true },
        followUp: { label: '后续事项', type: 'textarea' }
      }
    },
    partners: {
      label: '合作资源', titleField: 'name',
      fields: {
        name: { label: '资源名称', type: 'text', required: true },
        type: { label: '资源类型', type: 'select', options: ['供应商', '渠道伙伴', '合作机构', '行业联系人', '其他'], default: '渠道伙伴' },
        cooperation: { label: '合作情况', type: 'textarea' },
        contact: { label: '联系方式', type: 'text' },
        note: { label: '备注', type: 'textarea' }
      }
    },
    meetings: {
      label: '会议', titleField: 'topic',
      fields: {
        topic: { label: '会议主题', type: 'text', required: true },
        time: { label: '会议时间', type: 'text' },
        attendees: { label: '参与人员', type: 'text' },
        content: { label: '会议内容', type: 'textarea' },
        decisions: { label: '决议事项(每行一条)', type: 'textarea' }
      }
    },
    schedules: {
      label: '重要日程', titleField: 'title',
      fields: {
        title: { label: '日程标题', type: 'text', required: true },
        date: { label: '日期', type: 'date' },
        time: { label: '时间', type: 'text' },
        type: { label: '类型', type: 'select', options: ['会议', '截止', '跟进', '个人', '其他'], default: '会议' },
        note: { label: '备注', type: 'textarea' }
      }
    },
    businesses: {
      label: '业务', titleField: 'name',
      fields: {
        name: { label: '业务名称', type: 'text', required: true },
        type: { label: '业务类型', type: 'select', options: ['主营业务', '咨询服务', '知识付费', '线上产品', '线下服务', '个人副业'], default: '主营业务' },
        targetCustomer: { label: '目标客户', type: 'textarea' },
        intro: { label: '产品或服务介绍', type: 'textarea' },
        pricing: { label: '定价方式', type: 'text' },
        salesTarget: { label: '销售目标(元)', type: 'number', default: 0 },
        status: { label: '当前状态', type: 'select', options: ['规划中', '运营中', '暂停', '已停止'], default: '运营中' },
        owner: { label: '负责人', type: 'text' },
        progress: { label: '阶段成果', type: 'textarea' }
      }
    },
    incomes: {
      label: '收入', titleField: 'source',
      fields: {
        date: { label: '收入日期', type: 'date', required: true },
        source: { label: '收入来源/摘要', type: 'text', required: true },
        projectId: { label: '所属项目', type: 'ref', ref: 'projects' },
        businessId: { label: '所属业务', type: 'ref', ref: 'businesses' },
        clientId: { label: '客户名称', type: 'ref', ref: 'clients' },
        amount: { label: '收入金额(元)', type: 'number', required: true, default: 0 },
        status: { label: '收款状态', type: 'select', options: ['已收款', '部分收款', '待收款'], default: '已收款' },
        expected: { label: '是否预计(预计不计入实际)', type: 'checkbox', default: false },
        note: { label: '备注', type: 'textarea' }
      }
    },
    expenses: {
      label: '支出', titleField: 'source',
      fields: {
        date: { label: '支出日期', type: 'date', required: true },
        type: { label: '支出类型', type: 'select', options: ['办公费用', '人员成本', '营销推广', '项目采购', '软件工具', '其他费用'], default: '办公费用' },
        source: { label: '支出摘要', type: 'text', required: true },
        projectId: { label: '所属项目', type: 'ref', ref: 'projects' },
        businessId: { label: '所属业务', type: 'ref', ref: 'businesses' },
        amount: { label: '支出金额(元)', type: 'number', required: true, default: 0 },
        status: { label: '支付状态', type: 'select', options: ['已支付', '待支付'], default: '已支付' },
        expected: { label: '是否预计', type: 'checkbox', default: false },
        voucher: { label: '相关凭证', type: 'text' }
      }
    },
    docs: {
      label: '资料', titleField: 'title',
      fields: {
        title: { label: '资料名称', type: 'text', required: true },
        category: { label: '分类', type: 'select', options: ['业务方案', '项目文件', '合同资料', '客户资料', '产品介绍', '工作文档', '学习资料', '经营复盘'], default: '工作文档' },
        tags: { label: '标签(逗号分隔)', type: 'text' },
        projectId: { label: '关联项目', type: 'ref', ref: 'projects' },
        businessId: { label: '关联业务', type: 'ref', ref: 'businesses' },
        clientId: { label: '关联客户', type: 'ref', ref: 'clients' },
        link: { label: '链接/存放位置', type: 'text' },
        content: { label: '内容摘要', type: 'textarea' }
      }
    },
    reviews: {
      label: '月度复盘', titleField: 'month',
      fields: {
        month: { label: '复盘月份', type: 'text', required: true, placeholder: '2026-12' },
        completed: { label: '本月完成事项', type: 'textarea' },
        results: { label: '经营成果', type: 'textarea' },
        keyProjects: { label: '重点项目进展', type: 'textarea' },
        problems: { label: '存在的问题', type: 'textarea' },
        lessons: { label: '经验总结', type: 'textarea' },
        nextPlan: { label: '下月计划', type: 'textarea' }
      }
    }
  };

  const ENTITY_KEYS = Object.keys(SCHEMAS);

  function emptyState() {
    const db = { meta: { version: 1, createdAt: new Date().toISOString() }, settings: {
      mode: 'personal', companyName: '艾克思盾（南宁）信息科技有限公司', ownerName: '', demo: false,
      storagePath: 'G:\\byccf\\公司\\艾克思盾\\工作台',
      website: 'www.aixdun.cn', email: 'service@aixdun.cn',
      businessScope: '以AI重塑未来、用技术连接世界；覆盖大健康、智慧生活、智慧办公等多领域，提供AI Agent、工作流、知识库、BOT、Skills、API封装、小程序、小红书小工具、APP开发、官网与后台系统等数字化升级服务',
      roles: ['管理员', '成员'], members: []
    } };
    ENTITY_KEYS.forEach(k => { db[k] = []; });
    return db;
  }

  let db = null;

  function uid() {
    return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function hasId(arr, id) { return arr && arr.some(x => x.id === id); }

  function normalize(record, key) {
    const schema = SCHEMAS[key];
    const out = Object.assign({}, record);
    Object.entries(schema.fields).forEach(([f, def]) => {
      if (out[f] === undefined || out[f] === null) {
        out[f] = def.default !== undefined ? def.default : (def.type === 'checkbox' ? false : '');
      }
      if (def.type === 'number') out[f] = Number(out[f]) || 0;
    });
    return out;
  }

  function load() {
    if (db) return db;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        db = JSON.parse(raw);
        // 兼容升级：补齐缺失实体
        ENTITY_KEYS.forEach(k => { if (!Array.isArray(db[k])) db[k] = []; });
        if (!db.settings) db.settings = emptyState().settings;
        return db;
      }
    } catch (e) { console.warn('读取本地数据失败', e); }
    db = emptyState();
    return db;
  }

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch (e) { console.error('保存失败', e); }
    // 云端同步：通知同步层把整份快照推送上去（同步层未就绪时自动忽略）
    try { if (global.Cloud && global.Cloud.schedulePush) global.Cloud.schedulePush(); }
    catch (e) { console.warn('云端同步推送失败', e); }
  }

  // 把云端拉取到的整份数据应用到本地（不触发反向推送，避免回环）
  function adoptRemote(remoteDb) {
    if (!remoteDb || typeof remoteDb !== 'object') return;
    const fresh = { meta: remoteDb.meta || { version: 1, createdAt: new Date().toISOString() }, settings: remoteDb.settings || emptyState().settings };
    ENTITY_KEYS.forEach(k => { fresh[k] = Array.isArray(remoteDb[k]) ? remoteDb[k].map(r => normalize(r, k)) : []; });
    db = fresh;
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { console.error('保存云端数据失败', e); }
    markInitialized();
  }

  function isInitialized() { return localStorage.getItem(INIT_KEY) === '1'; }
  function markInitialized() { localStorage.setItem(INIT_KEY, '1'); }

  // ---------- 通用 CRUD ----------
  function list(key, opts) {
    load();
    let arr = db[key].slice();
    if (opts && opts.filter) arr = arr.filter(opts.filter);
    if (opts && opts.sortBy) {
      const dir = opts.sortDir === 'desc' ? -1 : 1;
      arr.sort((a, b) => {
        const av = a[opts.sortBy], bv = b[opts.sortBy];
        if (av === bv) return 0;
        return (av > bv ? 1 : -1) * dir;
      });
    }
    return arr;
  }

  function get(key, id) {
    load();
    return db[key].find(x => x.id === id) || null;
  }

  function add(key, data) {
    load();
    const rec = normalize(Object.assign({}, data, { id: data.id || uid(), createdAt: new Date().toISOString() }), key);
    db[key].push(rec);
    persist();
    return rec;
  }

  function update(key, id, patch) {
    load();
    const idx = db[key].findIndex(x => x.id === id);
    if (idx < 0) return null;
    db[key][idx] = normalize(Object.assign({}, db[key][idx], patch, { id, updatedAt: new Date().toISOString() }), key);
    persist();
    return db[key][idx];
  }

  function remove(key, id) {
    load();
    const before = db[key].length;
    db[key] = db[key].filter(x => x.id !== id);
    // 清理关联引用
    const refClean = {
      plans: ['projectId'], ideas: ['convertedProjectId'], tasks: ['projectId'],
      clients: ['businessId'], communications: ['clientId'], projects: ['businessId', 'clientId'],
      incomes: ['projectId', 'businessId', 'clientId'], expenses: ['projectId', 'businessId'],
      docs: ['projectId', 'businessId', 'clientId']
    };
    ENTITY_KEYS.forEach(ek => {
      (refClean[ek] || []).forEach(f => {
        db[ek].forEach(r => { if (r[f] === id) r[f] = ''; });
      });
    });
    persist();
    return db[key].length < before;
  }

  function count(key) { load(); return db[key].length; }

  function settings(patch) {
    load();
    if (patch) { db.settings = Object.assign({}, db.settings, patch); persist(); }
    return db.settings;
  }

  function labelOf(key, refKey, id) {
    if (!id) return '—';
    const rec = get(refKey, id);
    if (!rec) return '—';
    return rec[SCHEMAS[refKey].titleField] || id;
  }

  // ---------- 统计（只统计实际发生、非预计数据） ----------
  function monthKey(dateStr) { return (dateStr || '').slice(0, 7); }
  function currentMonth() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }

  function actualIncomes(filterFn) {
    return list('incomes').filter(r => !r.expected && (!filterFn || filterFn(r)));
  }
  function actualExpenses(filterFn) {
    return list('expenses').filter(r => !r.expected && (!filterFn || filterFn(r)));
  }
  function sum(arr, field) { return arr.reduce((s, r) => s + (Number(r[field]) || 0), 0); }

  function stats() {
    load();
    const cm = currentMonth();
    const inc = actualIncomes(r => monthKey(r.date) === cm);
    const exp = actualExpenses(r => monthKey(r.date) === cm);
    const recv = sum(inc, 'amount');
    const paid = sum(exp, 'amount');
    const projects = db.projects;
    return {
      monthIncome: recv,
      monthExpense: paid,
      monthNet: recv - paid,
      projectTotal: projects.length,
      projectActive: projects.filter(p => p.status === '进行中' || p.status === '规划中').length,
      projectDone: projects.filter(p => p.status === '已完成').length,
      clientTotal: db.clients.length,
      todoTasks: db.tasks.filter(t => t.status !== '已完成').length,
      overdueTasks: db.tasks.filter(t => t.status === '已逾期' || (t.dueDate && t.status !== '已完成' && new Date(t.dueDate) < new Date(new Date().toDateString()))).length
    };
  }

  function monthlyTrend(months) {
    months = months || 12;
    const now = new Date();
    const keys = [];
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      keys.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'));
    }
    const inc = actualIncomes(), exp = actualExpenses();
    return {
      months: keys,
      income: keys.map(k => sum(inc.filter(r => monthKey(r.date) === k), 'amount')),
      expense: keys.map(k => sum(exp.filter(r => monthKey(r.date) === k), 'amount'))
    };
  }

  function sourceDistribution() {
    const map = {};
    db.clients.forEach(c => { const k = c.source || '其他'; map[k] = (map[k] || 0) + 1; });
    return Object.entries(map).map(([label, value]) => ({ label, value }));
  }

  function businessDistribution() {
    const map = {};
    actualIncomes().forEach(r => {
      const k = r.businessId ? labelOf('incomes', 'businesses', r.businessId) : '未归类';
      map[k] = (map[k] || 0) + (Number(r.amount) || 0);
    });
    return Object.entries(map).map(([label, value]) => ({ label, value }));
  }

  function projectStatusDistribution() {
    const map = {};
    ['待启动', '规划中', '进行中', '暂停中', '已完成', '已终止'].forEach(s => map[s] = 0);
    db.projects.forEach(p => { map[p.status] = (map[p.status] || 0) + 1; });
    return Object.entries(map).filter(([, v]) => v > 0).map(([label, value]) => ({ label, value }));
  }

  // ---------- 联动：任务完成 -> 项目进度 ----------
  function syncProjectProgress(projectId) {
    if (!projectId) return;
    const tasks = db.tasks.filter(t => t.projectId === projectId);
    if (!tasks.length) return;
    const done = tasks.filter(t => t.status === '已完成').length;
    const progress = Math.round(done / tasks.length * 100);
    const p = get('projects', projectId);
    if (p) {
      update('projects', projectId, { progress });
      if (progress === 100 && p.status !== '已完成') {
        // 自动形成项目复盘草稿
        const inc = sum(actualIncomes(r => r.projectId === projectId), 'amount');
        const exp = sum(actualExpenses(r => r.projectId === projectId), 'amount');
        const review = `【自动生成·项目完成于 ${new Date().toLocaleDateString('zh-CN')}】\n实际成果：全部 ${tasks.length} 项任务已完成，目标：${p.goal || '—'}\n投入成本：¥${exp}\n项目收入：¥${inc}\n净收益：¥${inc - exp}\n存在问题：（请补充）\n经验总结：（请补充）`;
        update('projects', projectId, { status: '已完成', review });
      }
    }
  }

  // ---------- 想法转项目 ----------
  function ideaToProject(ideaId) {
    const idea = get('ideas', ideaId);
    if (!idea) return null;
    const p = add('projects', {
      name: idea.title, type: '个人创业', background: idea.desc || '',
      goal: idea.desc || '', status: '规划中', progress: 0
    });
    update('ideas', ideaId, { status: '已转项目', convertedProjectId: p.id });
    return p;
  }

  // ---------- 演示数据 ----------
  function seedDemo() {
    const now = new Date();
    const ym = (offset) => {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 15);
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    };
    const today = ym(0);

    const biz = [
      { id: 'demo_b1', name: '企业 Agent 定制开发', type: '主营业务', targetCustomer: '有流程自动化需求的中小企业', intro: '为制造、电商、服务业企业定制业务 Agent，实现客服、销售、运营流程智能化。', pricing: '项目制，8万起', salesTarget: 600000, status: '运营中', owner: '我', progress: '已交付3个企业Agent，形成标准化交付模板。', demo: true },
      { id: 'demo_b2', name: '工作流自动化咨询', type: '咨询服务', targetCustomer: '希望降本增效的团队负责人', intro: '梳理业务流程，设计并落地自动化工作流（含低代码实现）。', pricing: '按人天 3000/天', salesTarget: 200000, status: '运营中', owner: '我', progress: '完成5家客户的流程诊断。', demo: true },
      { id: 'demo_b3', name: 'AI 知识库搭建', type: '线上产品', targetCustomer: '需要内部知识管理的企业', intro: '基于 RAG 的企业知识库搭建与维护服务。', pricing: '订阅制 2000/月', salesTarget: 120000, status: '运营中', owner: '我', progress: '2家客户订阅。', demo: true },
      { id: 'demo_b4', name: 'API 封装与对接服务', type: '咨询服务', targetCustomer: '需要打通第三方系统与能力的中小企业', intro: '将各类第三方能力/内部系统封装为统一 API，含鉴权、限流、文档与监控，支撑 Agent 与工作流调用。', pricing: '按接口数 or 项目制', salesTarget: 150000, status: '运营中', owner: '我', progress: '沉淀了 3 套通用连接器模板。', demo: true },
      { id: 'demo_b5', name: '小程序开发', type: '线上产品', targetCustomer: '需要轻量化移动入口的商家与机构', intro: '微信小程序定制开发，支持与 AI 能力、会员、订单系统打通。', pricing: '项目制 3万起', salesTarget: 120000, status: '运营中', owner: '我', progress: '完成 2 个行业模板。', demo: true },
      { id: 'demo_b6', name: '小红书运营小工具', type: '线上产品', targetCustomer: '小红书内容创作者与品牌方', intro: '选题、文案、封面与数据复盘的轻量工具，辅助内容生产效率提升。', pricing: '订阅制', salesTarget: 60000, status: '规划中', owner: '我', progress: '需求调研中。', demo: true },
      { id: 'demo_b7', name: 'APP 开发', type: '线上产品', targetCustomer: '有独立移动应用需求的企业', intro: 'iOS/Android 应用开发与现有 AI 服务集成。', pricing: '项目制，按需求报价', salesTarget: 200000, status: '规划中', owner: '我', progress: '储备中，待首批客户需求。', demo: true }
    ];

    const clients = [
      { id: 'demo_c1', name: '星澜制造有限公司', contact: '王总 138****1024', source: '转介绍', businessId: 'demo_b1', need: '客服工单自动分派与回复 Agent', intention: '高', status: '合作中', owner: '我', nextContact: today, followPlan: '确认二阶段需求范围', contract: '主合同已签，金额¥120,000', demo: true },
      { id: 'demo_c2', name: '悦购电商', contact: '李经理 li@demo.com', source: '内容引流', businessId: 'demo_b2', need: '订单处理工作流自动化', intention: '中', status: '意向客户', owner: '我', nextContact: ym(-1), followPlan: '发送方案与报价', contract: '', demo: true },
      { id: 'demo_c3', name: '启明培训', contact: '张老师 139****7788', source: '线下活动', businessId: 'demo_b3', need: '课程资料知识库', intention: '高', status: '已成交', owner: '我', nextContact: '', followPlan: '续费跟进', contract: '年度服务 ¥24,000', demo: true },
      { id: 'demo_c4', name: '云途科技', contact: '陈总', source: '线上咨询', businessId: 'demo_b1', need: '销售线索自动跟进 Bot', intention: '低', status: '新客户', owner: '我', nextContact: ym(-1), followPlan: '电话初访了解预算', contract: '', demo: true },
      { id: 'demo_c5', name: '恒信物流', contact: '刘经理', source: '老客户', businessId: 'demo_b2', need: '对账流程自动化', intention: '中', status: '跟进中', owner: '我', nextContact: today, followPlan: '约需求澄清会', contract: '', demo: true }
    ];

    const projects = [
      { id: 'demo_p1', name: '星澜客服Agent一期', type: '企业项目', background: '客户工单量大，人工分派效率低。', goal: '实现工单自动分类、分派与初筛回复，覆盖率≥70%', startDate: ym(-2), endDate: ym(1), budget: 80000, spend: 42300, owner: '我', members: '我、外包开发2人', status: '进行中', progress: 60, businessId: 'demo_b1', clientId: 'demo_c1', review: '', demo: true },
      { id: 'demo_p2', name: '启明课程知识库', type: '企业项目', background: '培训资料分散，检索困难。', goal: '搭建可对话的课程知识库', startDate: ym(-3), endDate: ym(-1), budget: 20000, spend: 15600, owner: '我', members: '我', status: '已完成', progress: 100, businessId: 'demo_b3', clientId: 'demo_c3', review: '', demo: true },
      { id: 'demo_p3', name: '个人Skills产品线探索', type: '副业项目', background: '将交付经验沉淀为标准Skills产品。', goal: '上线3个可售卖的AI Skills', startDate: ym(-1), endDate: ym(2), budget: 10000, spend: 2100, owner: '我', members: '我', status: '规划中', progress: 15, businessId: 'demo_b3', clientId: '', review: '', demo: true }
    ];

    const tasks = [
      { id: 'demo_t1', name: '完成工单意图分类模型调优', desc: '提升分类准确率到85%', projectId: 'demo_p1', owner: '我', startDate: ym(0), dueDate: today, priority: '高', status: '进行中', doneCriteria: '测试集准确率≥85%', demo: true },
      { id: 'demo_t2', name: '整理一期验收文档', desc: '', projectId: 'demo_p1', owner: '我', startDate: ym(0), dueDate: ym(-1), priority: '中', status: '待开始', doneCriteria: '客户确认签字', demo: true },
      { id: 'demo_t3', name: '知识库文档向量化', desc: '完成PDF/Word资料入库', projectId: 'demo_p2', owner: '我', startDate: ym(-2), dueDate: ym(-1), priority: '高', status: '已完成', doneCriteria: '检索可用', demo: true },
      { id: 'demo_t4', name: 'Skills产品定价调研', desc: '', projectId: 'demo_p3', owner: '我', startDate: ym(0), dueDate: ym(-1), priority: '中', status: '已逾期', doneCriteria: '输出定价表', demo: true },
      { id: 'demo_t5', name: '给云途科技做初访', desc: '了解预算与时间', projectId: '', owner: '我', startDate: today, dueDate: today, priority: '高', status: '待开始', doneCriteria: '完成通话记录', demo: true }
    ];

    const incomes = [];
    const incomeBase = [0, 0, 120000, 0, 24000, 0, 40000, 80000, 0, 0, 30000, 45000];
    for (let i = 11; i >= 0; i--) {
      const base = incomeBase[11 - i];
      if (base > 0) {
        incomes.push({ id: 'demo_i' + i, date: ym(i), source: i % 3 === 0 ? '项目交付回款' : '服务费', projectId: i % 2 === 0 ? 'demo_p1' : 'demo_p2', businessId: i % 4 === 0 ? 'demo_b2' : 'demo_b1', clientId: i % 5 === 0 ? 'demo_c3' : 'demo_c1', amount: base, status: '已收款', expected: false, note: '演示数据', demo: true });
      }
    }
    incomes.push({ id: 'demo_i_exp', date: ym(0), source: '预计·云途Bot项目', projectId: '', businessId: 'demo_b1', clientId: 'demo_c4', amount: 50000, status: '待收款', expected: true, note: '预计收入，不计入实际', demo: true });

    const expenses = [
      { id: 'demo_e1', date: ym(0), type: '人员成本', source: '外包开发劳务', projectId: 'demo_p1', businessId: 'demo_b1', amount: 18000, status: '已支付', expected: false, voucher: '', demo: true },
      { id: 'demo_e2', date: ym(0), type: '软件工具', source: '云服务与API', projectId: 'demo_p1', businessId: 'demo_b1', amount: 3200, status: '已支付', expected: false, voucher: '', demo: true },
      { id: 'demo_e3', date: ym(-1), type: '营销推广', source: '内容推广', projectId: '', businessId: 'demo_b3', amount: 5000, status: '已支付', expected: false, voucher: '', demo: true },
      { id: 'demo_e4', date: ym(0), type: '办公费用', source: '办公场地', projectId: '', businessId: '', amount: 4000, status: '已支付', expected: false, voucher: '', demo: true }
    ];

    const plans = [
      { id: 'demo_goal1', name: '年营收突破100万', type: '年度目标', expectedResult: '实际到账收入≥1,000,000元', dueDate: now.getFullYear() + '-12-31', progress: 45, measures: '拓展3家主营业务客户；上线标准Skills产品', stageTasks: 'Q1 完成产品标准化\nQ2 拓展企业客户\nQ3 上线Skills\nQ4 冲刺营收', projectId: '', status: '进行中', demo: true },
      { id: 'demo_goal2', name: 'Q4 完成3个Agent交付', type: '季度目标', expectedResult: '交付并验收3个企业Agent', dueDate: ym(2), progress: 35, measures: '星澜一期验收；云途Bot启动', stageTasks: '星澜一期验收\n云途Bot需求确认', projectId: 'demo_p1', status: '进行中', demo: true }
    ];

    const directions = [
      { id: 'demo_d1', name: '企业Agent定制', category: '主营业务', intro: '面向中小企业的业务Agent定制开发', targetCustomer: '制造/电商/服务业企业', product: '客服Agent、销售Bot、运营 Agent', estInvestment: 50000, expectedGoal: '年营收60万', stage: '运营', demo: true },
      { id: 'demo_d2', name: 'AI Skills 标准产品', category: '个人副业', intro: '把交付经验沉淀为可售卖的Skills', targetCustomer: 'AI从业者、中小企业', product: '标准化Skills包', estInvestment: 10000, expectedGoal: '上线3款，月被动收入5000', stage: '验证', demo: true },
      { id: 'demo_d3', name: 'API 封装与开放能力', category: '主营业务', intro: '把第三方与内部能力封装为统一管理API，支撑Agent/工作流调用', targetCustomer: '有系统集成需求的中小企业', product: '统一API网关、连接器模板', estInvestment: 20000, expectedGoal: '沉淀10套通用连接器', stage: '运营', demo: true },
      { id: 'demo_d4', name: '小程序 / 小红书工具 / APP', category: '探索新业务', intro: '面向B端的轻量应用开发：小程序、小红书运营工具、移动APP', targetCustomer: '商家、内容创作者、有移动入口需求的企业', product: '微信小程序、小红书工具、iOS/Android APP', estInvestment: 30000, expectedGoal: '完成2个行业模板并商用', stage: '构思', demo: true }
    ];

    const ideas = [
      { id: 'demo_idea1', title: '企业知识库健康度诊断工具', desc: '帮客户评估知识库质量并给出优化建议，可作为增值服务。', source: '客户反馈', potential: '高', status: '收集箱', convertedProjectId: '', demo: true },
      { id: 'demo_idea2', title: 'Agent交付SOP模板售卖', desc: '把内部交付流程做成模板包出售给同行。', source: '复盘总结', potential: '中', status: '评估中', convertedProjectId: '', demo: true }
    ];

    const docs = [
      { id: 'demo_doc1', title: '星澜Agent一期技术方案', category: '项目文件', tags: 'Agent,方案', projectId: 'demo_p1', businessId: 'demo_b1', clientId: 'demo_c1', link: '', content: '工单分类模型 + 分派规则 + 回复模板的技术方案。', demo: true },
      { id: 'demo_doc2', title: '企业Agent报价模板', category: '业务方案', tags: '报价,销售', projectId: '', businessId: 'demo_b1', clientId: '', link: '', content: '按模块与人天报价的标准化模板。', demo: true }
    ];

    const reviews = [
      { id: 'demo_rev1', month: ym(0).slice(0, 7), completed: '完成星澜一期主体开发；启动Skills产品线调研。', results: '本月回款¥30,000（演示），实际到账以台账为准。', keyProjects: '星澜客服Agent进度60%。', problems: '云途科技意向偏低，需加强跟进。', lessons: '标准模板能显著缩短交付周期。', nextPlan: '完成一期验收；推进2家新客户。', demo: true }
    ];

    const meetings = [
      { id: 'demo_m1', topic: '星澜项目周会', time: ym(0) + ' 10:00', attendees: '我、外包开发', content: '同步分类模型调优进度，讨论验收时间。', decisions: '本周五前完成调优\n下周一提交验收文档', demo: true }
    ];

    const schedules = [
      { id: 'demo_s1', title: '星澜项目验收', date: ym(1), time: '14:00', type: '截止', note: '需提前准备验收文档', demo: true },
      { id: 'demo_s2', title: 'AI行业分享会', date: today, time: '16:00', type: '会议', note: '线上', demo: true }
    ];

    const communications = [
      { id: 'demo_comm1', clientId: 'demo_c1', date: ym(0), content: '确认二阶段需求：增加工单统计分析。', followUp: '下周出报价', demo: true },
      { id: 'demo_comm2', clientId: 'demo_c2', date: ym(-1), content: '发送工作流自动化方案初稿。', followUp: '等待反馈', demo: true }
    ];

    const partners = [
      { id: 'demo_part1', name: '极客云算力', type: '供应商', cooperation: '云服务与GPU资源合作，月结', contact: '商务 021-****', note: '价格可谈', demo: true },
      { id: 'demo_part2', name: '企业服务联盟', type: '渠道伙伴', cooperation: '互相转介绍客户', contact: '周老师', note: '分成15%', demo: true }
    ];

    const seedMap = { businesses: biz, clients, projects, tasks, incomes, expenses, plans, directions, ideas, docs, reviews, meetings, schedules, communications, partners };
    ENTITY_KEYS.forEach(k => { if (seedMap[k]) db[k] = db[k].concat(seedMap[k].map(r => normalize(r, k))); });
    db.settings.demo = true;
    persist();
    markInitialized();
  }

  // 公司真实资料索引（非演示，指向本地资料目录）
  function seedCompanyAssets() {
    load();
    const ASSET_VERSION = 2; // 提升版本号可向已初始化环境补入真实项目
    if ((db._assetsVersion || 0) >= ASSET_VERSION) return;
    const base = 'G:\\byccf\\公司\\艾克思盾\\';
    const assets = [
      { title: '官网 www.aixdun.cn · 源码与后台', category: '产品介绍', tags: '官网,后台,已上线', link: base + '艾克思盾（南宁）信息科技有限公司\\app-艾克思盾官网.zip', content: '公司官网及后台管理系统。需求/PRD文档位于「项目计划书」目录：艾克思盾官网设计PRD需求文档_V1.0、官网后台管理系统需求文档_V1.0。' },
      { title: '电子名片 App · 源码', category: '产品介绍', tags: 'APP,电子名片,源码', link: base + '艾克思盾（南宁）信息科技有限公司\\app-电子名片源码.zip', content: '电子名片 App 源码，含移动端数据截图（电子名片11.4/11.5数据.png）。' },
      { title: '全屋智慧生活管家系统 · 商业计划书', category: '业务方案', tags: '智慧生活,BP,融资', link: base + '项目计划书\\全屋智慧生活管家系统_商业计划书_投资人版_V1.0.docx', content: '全国化战略拆解、主体架构、商业价值评估与启动资金方案、天使轮投资人版BP。' },
      { title: '智慧生活管家与智慧办公秘书 · 商业计划书', category: '业务方案', tags: '智慧办公,BP,路演,财务测算', link: base + '项目计划书\\智慧生活管家与智慧办公秘书系统_商业计划书_策划期投资人版_V2.0.docx', content: '含路演演示PPT、财务测算表（策划期/天使轮V2.0）。' },
      { title: '健康大数据管理与服务专业建设资料', category: '学习资料', tags: '大健康,健康大数据,专业论证', link: base + '健康大数据专业论证\\健康大数据管理与服务专业人才需求调研分析报告.docx', content: '人才需求调研分析报告、专业人才培养方案（2027级）、专家论证会材料。对应公司AI+大健康方向。' },
      { title: '【黄马商业】工作台实操手册(事业经营)', category: '经营复盘', tags: '手册,事业经营,工作台', link: base + '【黄马商业】工作台实操手册(事业经营).pdf', content: '工作台/事业经营实操手册，可作为本工作台使用参考。' },
      { title: '艾克思盾股权架构诊断与对外投资平台调整方案', category: '工作文档', tags: '股权,架构,投资', link: base + '项目计划书\\艾克思盾股权架构诊断与对外投资平台调整方案_20260929.docx', content: '公司股权架构诊断与对外投资平台调整方案。' },
      { title: 'AI与大健康交叉领域进展（公众号「艾克思盾」）', category: '学习资料', tags: '公众号,AI,大健康,智能体', link: 'https://www.aixdun.cn', content: '公众号「艾克思盾」记录公司在AI与大健康交叉领域（智能体、健康数据）的最新进展；以AI重塑未来，用技术连接世界。' },
      { title: '旗下项目域名一览（mp / modo / tk / cmo / djk）', category: '产品介绍', tags: '项目,域名,在研', link: 'https://www.aixdun.cn', content: '艾克思盾旗下项目：mp.aixdun.cn、modo.aixdun.cn、tk.aixdun.cn、cmo.aixdun.cn、djk.aixdun.cn。各项目具体业务与进度待补充。' },
      { title: 'AI 萌宠伴侣 · 项目', category: '产品介绍', tags: 'AI,萌宠,在研项目', link: '', content: 'AI萌宠伴侣项目，处于开发/进行中。产品细节、目标用户、阶段计划待补充。' }
    ];
    assets.forEach(a => {
      const exists = db.docs.some(d => d.title === a.title);
      if (!exists) db.docs.push(normalize(Object.assign({}, a, { id: uid(), createdAt: new Date().toISOString(), source: '真实资料·本地目录' }), 'docs'));
    });
    // 真实在研项目（非演示）
    const realProjects = [
      { name: 'mp.aixdun.cn 项目', type: '企业项目', status: '进行中', progress: 0, background: '艾克思盾旗下项目（域名 mp.aixdun.cn）。', goal: '待补充项目目标与验收标准。', owner: '艾克思盾团队' },
      { name: 'modo.aixdun.cn 项目', type: '企业项目', status: '进行中', progress: 0, background: '艾克思盾旗下项目（域名 modo.aixdun.cn）。', goal: '待补充项目目标与验收标准。', owner: '艾克思盾团队' },
      { name: 'tk.aixdun.cn 项目', type: '企业项目', status: '进行中', progress: 0, background: '艾克思盾旗下项目（域名 tk.aixdun.cn）。', goal: '待补充项目目标与验收标准。', owner: '艾克思盾团队' },
      { name: 'cmo.aixdun.cn 项目', type: '企业项目', status: '进行中', progress: 0, background: '艾克思盾旗下项目（域名 cmo.aixdun.cn）。', goal: '待补充项目目标与验收标准。', owner: '艾克思盾团队' },
      { name: 'djk.aixdun.cn 项目', type: '企业项目', status: '进行中', progress: 0, background: '艾克思盾旗下项目（域名 djk.aixdun.cn）。', goal: '待补充项目目标与验收标准。', owner: '艾克思盾团队' },
      { name: 'AI 萌宠伴侣', type: '个人创业', status: '规划中', progress: 0, background: 'AI 萌宠伴侣产品项目，处于开发/进行中。', goal: '待补充产品定位、目标用户与阶段计划。', owner: '艾克思盾团队' }
    ];
    realProjects.forEach(p => {
      const exists = db.projects.some(x => x.name === p.name);
      if (!exists) db.projects.push(normalize(Object.assign({}, p, { id: uid(), createdAt: new Date().toISOString(), source: '真实项目' }), 'projects'));
    });
    db._assetsVersion = ASSET_VERSION;
    persist();
  }

  function clearDemo() {
    load();
    ENTITY_KEYS.forEach(k => { db[k] = db[k].filter(r => !r.demo); });
    db.settings.demo = false;
    persist();
  }

  function resetAll() {
    db = emptyState();
    persist();
    localStorage.removeItem(INIT_KEY);
  }

  // ---------- 导入导出 ----------
  function exportAll() {
    load();
    return JSON.stringify(db, null, 2);
  }

  function importAll(json, mode) {
    const incoming = typeof json === 'string' ? JSON.parse(json) : json;
    mode = mode || 'merge';
    if (!incoming || typeof incoming !== 'object') throw new Error('数据格式不正确');
    if (mode === 'replace') {
      db = emptyState();
      if (incoming.settings) db.settings = Object.assign(db.settings, incoming.settings);
    }
    ENTITY_KEYS.forEach(k => {
      if (!Array.isArray(incoming[k])) return;
      incoming[k].forEach(raw => {
        const rec = normalize(Object.assign({}, raw, { id: raw.id || uid() }), k);
        const idx = db[k].findIndex(x => x.id === rec.id);
        if (idx >= 0) db[k][idx] = rec; else db[k].push(rec);
      });
    });
    persist();
  }

  function exportCSV(key) {
    load();
    const schema = SCHEMAS[key];
    const fields = Object.keys(schema.fields);
    const esc = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const lines = [fields.map(f => esc(schema.fields[f].label)).join(',')];
    db[key].forEach(r => {
      lines.push(fields.map(f => {
        let v = r[f];
        if (schema.fields[f].type === 'ref' && v) v = labelOf(key, schema.fields[f].ref, v);
        return esc(v);
      }).join(','));
    });
    return '\uFEFF' + lines.join('\r\n');
  }

  function importCSV(key, text) {
    const schema = SCHEMAS[key];
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) throw new Error('CSV 至少需要表头和一行数据');
    const parse = line => {
      const out = []; let cur = '', q = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
        else if (c === ',' && !q) { out.push(cur); cur = ''; }
        else cur += c;
      }
      out.push(cur); return out;
    };
    const headers = parse(lines[0]).map(h => h.trim());
    const labelToField = {};
    Object.entries(schema.fields).forEach(([f, d]) => { labelToField[d.label] = f; labelToField[f] = f; });
    let added = 0, skipped = 0;
    for (let i = 1; i < lines.length; i++) {
      const vals = parse(lines[i]);
      const rec = {};
      let ok = true;
      headers.forEach((h, idx) => {
        const f = labelToField[h];
        if (!f) return;
        let v = vals[idx] == null ? '' : vals[idx].trim();
        const def = schema.fields[f];
        if (def.required && !v) ok = false;
        if (def.type === 'number') v = v === '' ? 0 : Number(v);
        if (def.type === 'checkbox') v = (v === '是' || v === 'true' || v === '1');
        if (def.type === 'ref' && v) {
          const found = list(def.ref).find(x => (x[schema.fields[f].ref ? SCHEMAS[def.ref].titleField : 'name'] === v) || x.id === v);
          v = found ? found.id : '';
        }
        if (def.type === 'select' && def.options && v && def.options.indexOf(v) < 0) v = def.default || def.options[0];
        rec[f] = v;
      });
      if (!ok) { skipped++; continue; }
      // 简单去重：相同标题字段且关键字段一致
      const dupKey = schema.titleField;
      if (rec[dupKey] && db[key].some(x => x[dupKey] === rec[dupKey])) { skipped++; continue; }
      add(key, rec); added++;
    }
    return { added, skipped };
  }

  // ---------- 自动生成复盘取数 ----------
  function reviewSnapshot(month) {
    load();
    const inc = actualIncomes(r => monthKey(r.date) === month);
    const exp = actualExpenses(r => monthKey(r.date) === month);
    const doneProjects = db.projects.filter(p => p.status === '已完成');
    const activeProjects = db.projects.filter(p => p.status === '进行中');
    const newClients = db.clients.filter(c => c.status === '已成交');
    return {
      month,
      income: sum(inc, 'amount'),
      expense: sum(exp, 'amount'),
      net: sum(inc, 'amount') - sum(exp, 'amount'),
      incomeCount: inc.length,
      expenseCount: exp.length,
      doneProjects: doneProjects.length,
      activeProjects: activeProjects.length,
      activeProjectNames: activeProjects.map(p => p.name),
      dealtClients: newClients.length,
      taskDone: db.tasks.filter(t => t.status === '已完成').length,
      taskTotal: db.tasks.length,
      overdue: stats().overdueTasks
    };
  }

  global.Store = {
    SCHEMAS, ENTITY_KEYS, emptyState,
    load, persist, adoptRemote, isInitialized, markInitialized,
    list, get, add, update, remove, count, settings, labelOf,
    stats, monthlyTrend, sourceDistribution, businessDistribution, projectStatusDistribution,
    syncProjectProgress, ideaToProject,
    seedDemo, seedCompanyAssets, clearDemo, resetAll,
    exportAll, importAll, exportCSV, importCSV, reviewSnapshot,
    currentMonth, monthKey
  };
})(window);
