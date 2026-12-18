/* ============================================================
 * cloud.js — 云端同步 + 身份认证 + 角色权限
 *  登录：微信扫码 OAuth、手机号验证码 OTP、WorkBuddy 账号（备用）
 *  角色：wb_join 加入、wb_my_role 查询、wb_set_role / wb_remove_member 管理
 *  数据：pull 拉取；写入经 wb_save_state（RLS 按角色放行）；3 秒轮询同步
 * ============================================================ */
(function (global) {
  'use strict';

  const CFG = {
    endpoint: 'https://aixdun-workbench.app.workbuddy.host',
    oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
    publishableKey: 'wbpk_1kvd1vTGMlJktXIbTmey0g_g5qFNqFTi652zerQnMAM3F5JIeJRS9FY'
  };
  const TABLE = 'workbench_state';
  const ROW_ID = 'main';
  const ROLE_LABEL = { owner: '所有者', admin: '管理员', editor: '编辑', viewer: '只读', pending: '待审批' };
  const CAN_WRITE = ['owner', 'admin', 'editor'];

  let cloud = null, ready = false;
  let session = null, user = null, role = 'pending';
  let pushTimer = null, pushing = false, poller = null, onRemoteCb = null;
  let pollMs = 3000, lastRemoteMs = 0;
  let statusCb = null, authCb = null, pendingOtp = null;

  function setStatus(s, msg) { if (statusCb) statusCb(s, msg); }
  function notifyAuth() { if (authCb) authCb({ session: session, user: user, role: role }); }
  function unwrap(res, label) {
    if (res && res.error) { const e = new Error(res.error.message || label); e.code = res.error.code; e.kind = res.error.kind; throw e; }
    return res ? res.data : null;
  }
  function scalar(rpcResult) {
    // rpc(...).select() 对标量函数返回 [{wb_xxx: value}] 或 [value]
    let v = Array.isArray(rpcResult) ? rpcResult[0] : rpcResult;
    if (v && typeof v === 'object') {
      const keys = Object.keys(v);
      v = keys.length ? v[keys[0]] : null;
    }
    return v;
  }

  function init() {
    try {
      const factory = global.WorkBuddyCloud && global.WorkBuddyCloud.createWorkBuddyCloud;
      if (!factory) throw new Error('SDK 未加载');
      cloud = factory(CFG);
      ready = true;
      if (cloud.auth && cloud.auth.onAuthStateChange) {
        cloud.auth.onAuthStateChange(function (event, s) {
          if (event === 'SIGNED_OUT') { session = null; user = null; role = 'pending'; }
          else if (s) { session = s; user = s.user || null; }
          notifyAuth();
        });
      }
      return Promise.resolve(true);
    } catch (e) {
      ready = false;
      console.warn('[cloud] init failed', e && e.message);
      return Promise.resolve(false);
    }
  }

  // 回调分发：必须在路由守卫之前调用
  async function handleAuthCallback() {
    const url = new URL(location.href);
    if (!url.searchParams.has('code') && !url.searchParams.has('error')) return { handled: false };
    const provider = url.searchParams.get('provider');
    if (provider !== 'wechat' && provider !== 'workbuddy') {
      return { handled: true, error: '授权回调缺少有效的登录方式，请重新登录。' };
    }
    try {
      const fn = provider === 'wechat' ? cloud.auth.handleWechatWebCallback : cloud.auth.handleWorkBuddyCallback;
      if (typeof fn !== 'function') return { handled: true, error: '当前环境暂不支持该登录方式。' };
      const s = unwrap(await fn.call(cloud.auth), '登录回调失败');
      for (const k of ['code', 'state', 'provider']) url.searchParams.delete(k);
      history.replaceState(null, '', url.pathname + url.search + url.hash);
      if (!s) return { handled: true, error: '登录未完成，请重试。' };
      session = s; user = s.user || null;
      return { handled: true, session: s };
    } catch (e) { return { handled: true, error: e.message || '登录失败，请重试。' }; }
  }

  async function getSession() {
    if (!ready) return null;
    try {
      const s = unwrap(await cloud.auth.getSession(), '获取会话失败');
      if (s) { session = s; user = s.user || null; }
      return s || null;
    } catch (e) { return null; }
  }

  function loginBackUrl() {
    const back = new URL(location.href);
    back.pathname = '/';
    for (const k of ['code', 'state', 'provider']) back.searchParams.delete(k);
    return back.toString();
  }

  async function signInWithWechat() {
    if (!ready) throw new Error('云端未就绪');
    const data = unwrap(await cloud.auth.signInWithOAuth({ provider: 'wechat', redirectTo: loginBackUrl() }), '发起微信登录失败');
    if (data && data.url) { location.assign(data.url); return true; }
    throw new Error('未获取到微信登录地址');
  }

  async function signInWithWorkBuddy() {
    if (!ready) throw new Error('云端未就绪');
    const data = unwrap(await cloud.auth.signInWithOAuth({ provider: 'workbuddy', redirectTo: loginBackUrl() }), '发起登录失败');
    if (data && data.url) { location.assign(data.url); return true; }
    throw new Error('未获取到登录地址');
  }

  async function sendSmsCode(phone) {
    if (!/^1\d{10}$/.test(phone)) throw new Error('请输入正确的 11 位手机号');
    if (!ready) throw new Error('云端未就绪');
    const sent = unwrap(await cloud.auth.sendOtp({ phone: phone }), '验证码发送失败');
    pendingOtp = { phone: phone, verificationId: sent.verificationId, isExistingUser: sent.isExistingUser };
    return true;
  }

  async function submitSmsCode(phone, code) {
    if (!pendingOtp || pendingOtp.phone !== phone) throw new Error('请先获取该手机号的验证码');
    if (!ready) throw new Error('云端未就绪');
    const s = unwrap(await cloud.auth.verifyOtp({
      phone: pendingOtp.phone, verificationId: pendingOtp.verificationId,
      isExistingUser: pendingOtp.isExistingUser, token: code
    }), '验证码错误或已过期');
    pendingOtp = null;
    if (!s) throw new Error('登录未完成，请重试');
    session = s; user = s.user || null;
    return s;
  }

  async function signOut() {
    if (ready && cloud.auth) { try { await cloud.auth.signOut(); } catch (e) {} }
    session = null; user = null; role = 'pending';
    if (poller) { clearInterval(poller); poller = null; }
    notifyAuth();
  }

  // ---------- 成员与角色 ----------
  async function join() {
    if (!ready || !session) return 'pending';
    const name = (user && (user.name || user.nickName)) || '';
    const provider = (user && user.provider) || '';
    const r = unwrap(await cloud.database.rpc('wb_join', { p_name: name, p_provider: provider }).select(), '加入工作台失败');
    role = scalar(r) || 'pending';
    notifyAuth();
    return role;
  }

  async function myRole() {
    if (!ready || !session) return 'pending';
    try {
      const r = unwrap(await cloud.database.rpc('wb_my_role').select(), '获取角色失败');
      role = scalar(r) || 'pending';
      return role;
    } catch (e) { return role; }
  }

  async function listMembers() {
    const rows = unwrap(await cloud.database.from('workbench_members')
      .select('uid, display_name, provider, role, joined_at').order('joined_at'), '获取成员失败');
    return rows || [];
  }

  async function setMemberRole(targetUid, newRole) {
    unwrap(await cloud.database.rpc('wb_set_role', { p_uid: targetUid, p_role: newRole }), '修改角色失败');
  }

  async function removeMember(targetUid) {
    unwrap(await cloud.database.rpc('wb_remove_member', { p_uid: targetUid }), '移除成员失败');
  }

  // ---------- 数据读写 ----------
  async function pull() {
    if (!ready || !session) return null;
    const d = unwrap(await cloud.database.from(TABLE)
      .select('data, updated_at, updated_by').eq('id', ROW_ID).maybeSingle(), '读取云端数据失败');
    if (!d) return null;
    return { data: d.data, updatedBy: d.updated_by, ms: Date.parse(d.updated_at) || 0 };
  }

  async function doPush() {
    if (!ready || !session || !global.Store || !canWrite()) return false;
    pushing = true; setStatus('syncing', '同步中…');
    try {
      const snapshot = JSON.parse(global.Store.exportAll());
      unwrap(await cloud.database.rpc('wb_save_state', { p_data: snapshot }), '保存失败');
      lastRemoteMs = Date.now();
      setStatus('synced', '云端已同步');
      return true;
    } catch (e) {
      if (e && e.code === '42501') setStatus('denied', '无写入权限（只读）');
      else setStatus('error', '同步失败，数据暂存在本地');
      console.warn('[cloud] push failed', e && (e.message || e.code));
      return false;
    } finally { pushing = false; }
  }

  function schedulePush() {
    if (!ready || !session || !canWrite()) return;
    setStatus('syncing', '待同步…');
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { pushTimer = null; doPush(); }, 700);
  }

  async function pushNow() {
    if (!ready || !session || !canWrite()) return false;
    if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
    return doPush();
  }

  async function tick() {
    if (pushTimer || pushing) return;
    try {
      const remote = await pull();
      if (!remote || !remote.data || remote.data._bootstrap) return;
      if (remote.ms > lastRemoteMs + 500) {
        if (global.Store) {
          global.Store.adoptRemote(remote.data);
          lastRemoteMs = remote.ms;
          if (typeof onRemoteCb === 'function') onRemoteCb();
          setStatus('synced', '已同步其他成员的更新');
        }
      } else if (remote.ms > lastRemoteMs) {
        lastRemoteMs = remote.ms;
      }
    } catch (e) {
      setStatus('error', '同步检查失败');
      console.warn('[cloud] pull failed', e && (e.message || e.code));
    }
  }

  function startPolling(onRemote) {
    onRemoteCb = onRemote || null;
    if (!ready || !session || poller) return;
    poller = setInterval(tick, pollMs);
  }

  function setPollInterval(ms) {
    pollMs = Math.max(1500, ms || 3000);
    if (poller) { clearInterval(poller); poller = setInterval(tick, pollMs); }
  }

  global.Cloud = {
    init: init, handleAuthCallback: handleAuthCallback, getSession: getSession,
    signInWithWechat: signInWithWechat, signInWithWorkBuddy: signInWithWorkBuddy,
    sendSmsCode: sendSmsCode, submitSmsCode: submitSmsCode, signOut: signOut,
    join: join, myRole: myRole, listMembers: listMembers,
    setMemberRole: setMemberRole, removeMember: removeMember,
    pull: pull, pushNow: pushNow, schedulePush: schedulePush,
    startPolling: startPolling, setPollInterval: setPollInterval,
    markSyncedFromRemote: function (ms) { lastRemoteMs = ms || 0; },
    canWrite: function () { return CAN_WRITE.indexOf(role) >= 0; },
    get ok() { return ready && !!session && role !== 'pending'; },
    get ready() { return ready; },
    get session() { return session; },
    get user() { return user; },
    get role() { return role; },
    get roleLabel() { return ROLE_LABEL[role] || role; },
    setRole: function (r) { role = r; notifyAuth(); },
    setStatusHandler: function (cb) { statusCb = cb; },
    setAuthHandler: function (cb) { authCb = cb; }
  };
})(window);
