/* ============================================================
 * auth-ui.js — 登录页 / 待审批页 / 成员管理
 * ============================================================ */
(function (global) {
  'use strict';
  const C = global.Cloud, U = global.UI;
  const { $, esc } = U;
  const ROLE_LABEL = { owner: '所有者', admin: '管理员', editor: '编辑', viewer: '只读', pending: '待审批' };

  // 全屏遮罩：未登录 / 待审批
  function showGate(kind, message) {
    let gate = $('#authGate');
    if (!gate) {
      gate = document.createElement('div');
      gate.id = 'authGate';
      gate.className = 'auth-gate';
      document.body.appendChild(gate);
    }
    if (kind === 'pending') {
      gate.innerHTML = `
        <div class="auth-card">
          <div class="auth-logo">AI</div>
          <h2>账号等待审批</h2>
          <p class="auth-sub">你的账号已提交，请联系工作台所有者或管理员在「系统设置 → 成员与权限」中批准。</p>
          <div class="auth-info">${esc(message || '')}</div>
          <button class="btn ghost" id="gateRefresh" style="margin-top:18px">我已获批准，刷新重试</button>
          <button class="linkish" id="gateSignout" style="margin-top:10px">切换账号</button>
        </div>`;
      $('#gateRefresh').onclick = () => location.reload();
      $('#gateSignout').onclick = async () => { await C.signOut(); location.reload(); };
      return;
    }
    gate.innerHTML = `
      <div class="auth-card">
        <div class="auth-logo">AI</div>
        <h2>艾克思盾 · 事业经营工作台</h2>
        <p class="auth-sub">请使用微信扫码登录，登录后按角色使用工作台功能。</p>
        ${message ? '<div class="auth-err">' + esc(message) + '</div>' : ''}
        <button class="btn primary auth-btn" id="wxLogin">微信扫码登录</button>
        <div class="auth-tip" id="authTip"></div>
        <p class="auth-hint">首次登录后需由所有者或管理员在「系统设置 → 成员与权限」中批准，方可查看数据。</p>
      </div>`;
    const tip = (m, bad) => { const t = $('#authTip'); if (t) { t.textContent = m || ''; t.className = 'auth-tip' + (bad ? ' bad' : ''); } };
    $('#wxLogin').onclick = async () => {
      try { await C.signInWithWechat(); } catch (e) { tip(e.message, true); }
    };
  }

  function hideGate() { const g = $('#authGate'); if (g) g.remove(); }

  // 成员管理：渲染到容器（系统设置页调用）
  async function renderMemberPanel(container) {
    if (!container) return;
    const canManage = C.role === 'owner' || C.role === 'admin';
    container.innerHTML = '<div class="loading-line">加载成员列表…</div>';
    let members;
    try { members = await C.listMembers(); }
    catch (e) { container.innerHTML = '<div class="auth-err">加载失败：' + esc(e.message) + '</div>'; return; }
    container.innerHTML = `
      <div class="member-head">
        <div><b>团队成员</b><span class="muted"> · 共 ${members.length} 人</span></div>
        <button class="btn ghost sm" id="memRefresh">刷新</button>
      </div>
      <div class="member-tip">角色说明：所有者可管理成员与全部数据；管理员可管理成员与业务数据；编辑可增删改业务数据；只读仅查看；待审批暂无任何数据权限。</div>
      <table class="member-table">
        <thead><tr><th>成员</th><th>登录方式</th><th>加入时间</th><th>角色</th><th>操作</th></tr></thead>
        <tbody>
        ${members.map(m => {
          const isSelf = m.uid === (C.user && C.user.id);
          const opts = ['pending', 'viewer', 'editor', 'admin', 'owner'].map(r =>
            `<option value="${r}" ${m.role === r ? 'selected' : ''}>${ROLE_LABEL[r]}</option>`).join('');
          return `<tr>
            <td>${esc(m.display_name || '未命名成员')}${isSelf ? ' <span class="tag-me">我</span>' : ''}<div class="muted mono-sm">${esc(String(m.uid).slice(0, 12))}…</div></td>
            <td>${esc(m.provider || '—')}</td>
            <td>${m.joined_at ? new Date(m.joined_at).toLocaleString('zh-CN') : '—'}</td>
            <td>${canManage
              ? `<select class="role-sel" data-uid="${esc(m.uid)}">${opts}</select>`
              : `<span class="role-badge role-${esc(m.role)}">${ROLE_LABEL[m.role] || m.role}</span>`}</td>
            <td>${canManage && !isSelf ? `<button class="btn ghost sm mem-remove" data-uid="${esc(m.uid)}">移除</button>` : '—'}</td>
          </tr>`;
        }).join('')}
        </tbody>
      </table>`;
    $('#memRefresh').onclick = () => renderMemberPanel(container);
    container.querySelectorAll('.role-sel').forEach(sel => {
      sel.onchange = async () => {
        try {
          await C.setMemberRole(sel.dataset.uid, sel.value);
          U.toast('角色已更新');
          renderMemberPanel(container);
        } catch (e) { U.toast(e.message || '修改失败'); sel.value = members.find(m => m.uid === sel.dataset.uid).role; }
      };
    });
    container.querySelectorAll('.mem-remove').forEach(btn => {
      btn.onclick = () => U.confirmBox('移除成员', '移除后该成员将无法访问工作台数据，确定吗？', async () => {
        try { await C.removeMember(btn.dataset.uid); U.toast('成员已移除'); renderMemberPanel(container); }
        catch (e) { U.toast(e.message || '移除失败'); }
      });
    });
  }

  global.AuthUI = { showGate: showGate, hideGate: hideGate, renderMemberPanel: renderMemberPanel, ROLE_LABEL: ROLE_LABEL };
})(window);
