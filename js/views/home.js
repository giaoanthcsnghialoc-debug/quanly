import { warmModules, getStats } from '../warm.js';
// Trang chủ theo vai trò: giáo viên, người duyệt (HT/PHT được ủy quyền), quản lý (PHT, tổ trưởng, HT), quản trị.
import { api, apiSWR } from '../api.js';
import { h, icon, statusBadge, fmtDays, viDateTime, SESSION_VI } from '../ui.js';
import { state, layout, isManager, isAdmin, has, updateBadges } from '../app.js';
import { installCard } from '../install.js';

export function leaveRow(l, extra) {
  return h('a.list-item', { href: '#/leave/' + l.id },
    h('div.grow',
      h('div.row.between', h('span.title', l.fullName && extra !== 'mine' ? l.fullName : l.typeName || 'Đơn nháp'), statusBadge(l.status, l.statusLabel)),
      h('div.sub', (extra !== 'mine' ? l.typeName + ' · ' : '') + (l.period || 'Chưa chọn thời gian') + (l.days ? ' · ' + fmtDays(l.days) : '')),
      extra === 'mine' && l.code ? h('div.tiny', 'Mã đơn ' + l.code) : null,
      extra === 'done' && l.decidedAt ? h('div.tiny', 'Xử lý lúc ' + viDateTime(l.decidedAt) + (l.code ? ' · ' + l.code : '')) : null,
      extra === 'waiting' && l.waitingHours >= 0 ? h('div.tiny', 'Chờ ' + l.waitingHours + ' giờ' + (l.isRetroactive ? ' · Đơn nộp sau' : '')) : null,
      extra === 'today' ? h('div.tiny', 'Hôm nay nghỉ buổi: ' + l.todaySessions.map((s) => SESSION_VI[s].toLowerCase()).join(', ') + (l.campusNames.length ? ' · ' + l.campusNames.join(', ') : '')) : null),
    h('span.chev', icon('chev')));
}

export async function render() {
  setTimeout(warmModules, 300);
  const b = state.boot;
  const page = layout('QUẢN LÝ NHÀ TRƯỜNG', { home: true });
  page.append(h('div.splash', h('div.spinner')));
  await apiSWR('dash.home', {}, (d) => { if (page.isConnected) drawHome(page, b, d); });
}

function drawHome(page, b, d) {
  b.unread = d.unread;
  if (d.decider) b.pendingCount = d.decider.pendingCount;
  updateBadges();
  page.replaceChildren();
  page.classList.add('home-dash');
  // Máy tính: chia 2 cột (cột chính: đơn từ; cột phụ: quản lý, quản trị). Điện thoại: xếp dọc như cũ.
  const colMain = h('div.home-col.home-main'), colSide = h('div.home-col.home-side');
  const inst = installCard();
  if (inst) page.append(inst);
  if (b.canSubmit && !b.user.campusIds.length) page.append(h('a.card.alert.warn', { href: '#/profile', style: { display: 'block' } }, h('b', 'Chọn điểm trường công tác'), h('div.tiny', 'Bạn chưa chọn điểm trường nên chưa tạo được đơn. Chạm để vào Cá nhân → Công tác.')));

  const hello = h('div.card.hero',
    h('div.tiny', 'Xin chào'),
    h('h1', { style: { margin: '2px 0 10px' } }, b.user.fullName),
    b.canSubmit && b.balance ? h('div.stats',
      h('div.stat', h('b', String(b.balance.granted).replace('.', ',')), h('span', 'Phép năm được cấp')),
      h('div.stat', h('b', String(b.balance.used).replace('.', ',')), h('span', 'Đã nghỉ phép')),
      h('div.stat', h('b', String(b.balance.remaining).replace('.', ',')), h('span', 'Còn lại'))) : h('div.muted.small', (b.user.roles.map(roleName).join(' · '))));
  page.append(hello);
  page.append(kpiRow(b, d));

  // Ba phân hệ của nhà trường – đăng nhập một lần dùng chung
  const leaveHref = '#/leave';
  const tile = (href, emoji, title, sub, color) => {
    const el = h('a.module-tile', { href }, h('span.mt-ic', emoji), h('span.mt-tx', h('b', title), h('span', sub)), h('span.chev', icon('chev')));
    el.style.setProperty('--mt', color);
    return el;
  };
  page.append(h('section.modules',
    h('h2.modules-h', 'Phân hệ'),
    tile(leaveHref, '📝', 'Đơn xin nghỉ', 'Tạo, ký, duyệt đơn xin nghỉ', '#7c3aed'),
    tile('thietbi/', '🔬', 'Mượn thiết bị dạy học', 'Báo mượn, giao – trả, sổ mượn', '#0f7b4f'),
    tile('xeploai/', '🏆', 'Xếp loại thi đua', 'Nhập điểm, xếp loại các lớp', '#b45309')));

  if (b.delegation && b.delegation.viceId === b.user.id) {
    page.append(h('div.alert.info', 'Bạn đang được Hiệu trưởng ủy quyền duyệt đơn đến ' + viDateTime(b.delegation.endAt) + '.'));
  }
  if (has('PRINCIPAL') && b.delegation) {
    page.append(h('a.alert.info', { href: '#/delegation', style: { display: 'block', textDecoration: 'none' } }, 'Đang ủy quyền cho ' + b.delegation.viceName + ' đến ' + viDateTime(b.delegation.endAt) + '.'));
  }
  if (b.user.roles.length && b.canSubmit && !b.user.hasSignature) {
    page.append(h('a.alert.warn', { href: '#/signature', style: { display: 'block', textDecoration: 'none' } }, 'Bạn chưa có ảnh chữ ký. Chạm vào đây để chụp hoặc vẽ chữ ký trước khi gửi đơn.'));
  }

  // Người duyệt
  if (d.decider) {
    const c = h('section.card',
      h('div.card-title', h('h2', 'Đơn chờ duyệt'), h('span.days-pill', String(d.decider.pendingCount))),
      d.decider.overdue ? h('div.alert.warn', d.decider.overdue + ' đơn đã chờ quá 24 giờ.') : null);
    if (d.decider.pending.length) c.append(h('div.list', { style: { marginTop: '10px' } }, d.decider.pending.map((l) => leaveRow(l, 'waiting'))));
    else c.append(h('div.empty', 'Không có đơn nào đang chờ.'));
    colMain.append(c);
  }

  // Giáo viên
  if (b.canSubmit) {
    colMain.append(h('a.btn.primary.block', { href: '#/new' }, icon('plus'), 'Tạo đơn xin nghỉ'));
    const m = d.mine;
    const todo = [];
    if (m.needChanges) todo.push(h('a.alert.purple', { href: '#/mine', style: { display: 'block', textDecoration: 'none' } }, m.needChanges + ' đơn cần bổ sung theo yêu cầu của Hiệu trưởng.'));
    if (m.waitSign) todo.push(h('a.alert.info', { href: '#/mine', style: { display: 'block', textDecoration: 'none' } }, m.waitSign + ' đơn chưa chèn chữ ký nên chưa được gửi đi.'));
    if (m.draft) todo.push(h('a.alert.info', { href: '#/mine', style: { display: 'block', textDecoration: 'none' } }, m.draft + ' bản nháp chưa gửi.'));
    todo.forEach((t) => colMain.append(t));
    colMain.append(h('section.card',
      h('h2', 'Đơn của tôi'),
      h('div.stats', h('div.stat', h('b', String(m.pending)), h('span', 'Chờ duyệt')), h('div.stat', h('b', String(m.approved)), h('span', 'Đã duyệt')), h('div.stat', h('b', String(m.rejected)), h('span', 'Từ chối'))),
      m.upcoming.length ? [h('h3', { style: { margin: '14px 0 8px' } }, 'Lịch nghỉ sắp tới'), h('div.list', m.upcoming.map((l) => leaveRow(l, 'mine')))] : null));
  }

  // Quản lý
  if (d.manager) {
    const mg = d.manager;
    colSide.append(h('section.card',
      h('div.card-title', h('h2', 'Nghỉ hôm nay'), h('span.days-pill', String(mg.absentToday.length) + ' người')),
      mg.byCampusToday.length ? h('div.chips', { style: { marginBottom: '10px' } }, mg.byCampusToday.map((c) => h('span.chip', c.name + ': ' + c.count))) : null,
      mg.absentToday.length ? h('div.list', mg.absentToday.map((l) => leaveRow(l, 'today'))) : h('div.empty', 'Hôm nay không có ai nghỉ.')));
    colSide.append(h('section.card',
      h('h2', '7 ngày tới'),
      mg.upcoming.length ? h('div.list', mg.upcoming.map((l) => leaveRow(l))) : h('div.empty', 'Chưa có lịch nghỉ.')));
  }

  if (isAdmin()) {
    colSide.append(h('a.list-item.card.tight', { href: '#/admin' }, icon('settings'), h('div.grow', h('div.title', 'Quản trị hệ thống'), h('div.sub', 'Tài khoản, tổ, điểm trường, quỹ phép, cấu hình')), h('span.chev', icon('chev'))));
  }
  if (has('PRINCIPAL')) {
    colSide.append(h('a.list-item.card.tight', { href: '#/delegation' }, icon('shield'), h('div.grow', h('div.title', 'Ủy quyền duyệt đơn'), h('div.sub', 'Ủy quyền tạm thời cho Phó Hiệu trưởng')), h('span.chev', icon('chev'))));
  }
  if (!b.canSubmit && !isManager() && !isAdmin()) colMain.append(h('div.empty', 'Tài khoản chưa được gán vai trò.'));

  // Thẻ "Hôm nay & lối tắt" – chỉ hiện trên máy tính cho đỡ trống cột phải
  const now = new Date();
  const thu = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][now.getDay()];
  const dd = String(now.getDate()).padStart(2, '0') + '/' + String(now.getMonth() + 1).padStart(2, '0') + '/' + now.getFullYear();
  const q = (href, emoji, title, extra) => h('a.quick-link', { href }, h('span.ql-ic', emoji), h('span.ql-tx', title), extra || null);
  const links = [q('#/notifications', '🔔', 'Thông báo', b.unread ? h('span.days-pill', String(b.unread)) : null)];
  if (b.canSubmit) links.push(q('#/mine', '📄', 'Đơn của tôi'), q('#/signature', '✍️', 'Chữ ký của tôi'));
  links.push(q('#/profile', '👤', 'Thông tin cá nhân'), q('cai-dat.html', '💻', 'Cài phần mềm'));
  colSide.append(h('section.card.home-quick',
    h('div.hq-date', h('span.hq-day', thu), h('b', dd)),
    h('div.hq-title', 'Lối tắt'),
    h('div.quick-grid', links)));
  const cols = [colMain, colSide].filter((c) => c.childNodes.length);
  page.append(h('div.home-cols' + (cols.length < 2 ? '.one' : ''), cols));
}

export function roleName(r) {
  return { PRINCIPAL: 'Hiệu trưởng', VICE: 'Phó Hiệu trưởng', LEADER: 'Tổ trưởng', TEACHER: 'Giáo viên', STAFF: 'Nhân viên', ADMIN: 'Quản trị viên' }[r] || r;
}

/* Trang phân hệ Đơn xin nghỉ: gom các chức năng theo vai trò */
export function renderLeaveHub() {
  const b = state.boot;
  const page = layout('Đơn xin nghỉ', { back: '#/', sub: 'Phân hệ Đơn xin nghỉ' });
  const item = (href, emoji, title, sub) => h('a.list-item', { href },
    h('span.mt-ic', { style: { fontSize: '22px', width: '34px', textAlign: 'center' } }, emoji),
    h('div.grow', h('span.title', title), sub ? h('div.sub', sub) : null),
    h('span.chev', icon('chev')));
  const items = [];
  if (b.canSubmit) {
    items.push(item('#/new', '➕', 'Tạo đơn xin nghỉ', 'Soạn, ký và gửi đơn mới'));
    items.push(item('#/mine', '📄', 'Đơn của tôi', 'Theo dõi các đơn đã gửi, bản nháp'));
  }
  if (b.canDecide) items.push(item('#/approvals', '✅', 'Duyệt đơn', (b.pendingCount ? b.pendingCount + ' đơn đang chờ duyệt' : 'Không có đơn đang chờ')));
  if (isManager()) items.push(item('#/school', '🏫', 'Đơn toàn trường', 'Xem đơn nghỉ của giáo viên, nhân viên'));
  if (isManager() || isAdmin()) items.push(item('#/reports', '📊', 'Báo cáo, thống kê', 'Tổng hợp ngày nghỉ, xuất Excel'));
  if (has('PRINCIPAL')) items.push(item('#/delegation', '🤝', 'Ủy quyền duyệt đơn', 'Ủy quyền cho Phó Hiệu trưởng'));
  if (b.canSubmit) items.push(item('#/signature', '✍️', 'Chữ ký của tôi', 'Chụp hoặc vẽ ảnh chữ ký'));
  if (isAdmin()) items.push(item('#/admin', '⚙️', 'Quản trị', 'Tài khoản, tổ, điểm trường, cài đặt'));
  page.append(items.length
    ? h('section.card', h('div.list', items))
    : h('div.empty', 'Tài khoản của bạn chưa có chức năng nào trong phân hệ Đơn xin nghỉ.'));
}


/* ---------- Ba ô số liệu nhanh (chỉ hiện trên máy tính) ---------- */
const SITE_XL = ['Điểm chính', 'Phân hiệu 1', 'Phân hiệu 2'];
function kpiRow(b, d) {
  const tile = (href, ic, color, key) => {
    const el = h('a.kpi-tile', { href }, h('span.kpi-ic', ic), h('span.kpi-tx', h('b.kpi-v', '…'), h('span.kpi-l', 'Đang tải…'), h('span.kpi-s')));
    el.style.setProperty('--kc', color);
    el.dataset.k = key;
    return el;
  };
  const set = (el, v, l, sub) => {
    if (!el) return;
    el.querySelector('.kpi-v').textContent = v;
    el.querySelector('.kpi-l').textContent = l;
    el.querySelector('.kpi-s').textContent = sub || '';
  };
  const tLeave = tile('#/leave', '📝', '#7c3aed', 'leave');
  const tTb = tile('thietbi/', '🔬', '#0f7b4f', 'tb');
  const tXl = tile('xeploai/', '🏆', '#b45309', 'xl');
  // Đơn xin nghỉ: có sẵn ở trang chủ
  if (d.decider) set(tLeave, String(d.decider.pendingCount), 'Đơn xin nghỉ chờ duyệt', d.decider.overdue ? d.decider.overdue + ' đơn chờ quá 24 giờ' : 'Bấm để xem và duyệt');
  else if (d.manager) set(tLeave, String(d.manager.absentToday.length), 'Người nghỉ hôm nay', d.manager.upcoming.length + ' lịch nghỉ trong 7 ngày tới');
  else if (d.mine) set(tLeave, String(d.mine.pending), 'Đơn của tôi đang chờ duyệt', 'Đã duyệt: ' + d.mine.approved + ' · Từ chối: ' + d.mine.rejected);
  else set(tLeave, '–', 'Đơn xin nghỉ', '');
  const tk = (String(localStorage.getItem(/\/demo(\/|$)/.test(location.pathname) ? 'qlnt_demo_token' : 'qlnt_token') || '')).slice(-12);
  const showTb = (v) => {
    if (!v || v.tk !== tk) return;
    if (v.none) return set(tTb, '–', 'Mượn thiết bị dạy học', 'Chưa có hồ sơ mượn thiết bị');
    if (v.mode === 'nv') set(tTb, String(v.today), 'Lượt mượn thiết bị hôm nay' + (v.all ? ' (toàn trường)' : ''), v.late ? v.late + ' thiết bị chưa ghi nhận trả' : 'Không có thiết bị trả muộn');
    else set(tTb, String(v.today), 'Tiết mượn thiết bị hôm nay của tôi', 'Cả tuần: ' + v.week + ' tiết');
  };
  const showXl = (v) => {
    if (!v || v.tk !== tk) return;
    if (v.week === null || v.week === undefined) return set(tXl, '–', 'Xếp loại thi đua', 'Chưa có điểm tuần nào');
    const medal = ['🥇', '🥈', '🥉'];
    set(tXl, 'Tuần ' + v.week, 'Đã nhập điểm ' + v.done + '/' + v.total + ' lớp' + (v.scope !== 'all' && SITE_XL[v.scope] ? ' – ' + SITE_XL[v.scope] : ''),
      (v.top || []).map((r, i) => medal[i] + ' ' + r.name + ' (' + String(r.total).replace('.', ',') + ')').join('   '));
  };
  const st = getStats();
  showTb(st.tb); showXl(st.xl);
  const onStats = (e) => {
    if (!row.isConnected) return window.removeEventListener('qlnt-stats', onStats);
    if (e.detail.key === 'tb') showTb(e.detail.val);
    if (e.detail.key === 'xl') showXl(e.detail.val);
  };
  window.addEventListener('qlnt-stats', onStats);
  const row = h('section.home-kpis', tLeave, tTb, tXl);
  return row;
}
