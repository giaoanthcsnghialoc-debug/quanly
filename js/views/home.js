import { warmModules, getStats } from '../warm.js';
// Trang chủ theo vai trò: giáo viên, người duyệt (HT/PHT được ủy quyền), quản lý (PHT, tổ trưởng, HT), quản trị.
import { api, apiSWR, swrGet, swrPut } from '../api.js';
import { h, icon, statusBadge, fmtDays, viDateTime, SESSION_VI } from '../ui.js';
import { state, layout, isManager, isAdmin, has, updateBadges, go } from '../app.js';
import { installCard } from '../install.js';
import { xungHo } from '../xungho.js';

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

  // Điện thoại: lời chào gọn trong hai dòng để các phân hệ hiện đủ trên một màn hình
  const xh = xungHo(b.user), so = (v) => String(v).replace('.', ',');
  const hello = h('div.card.hero', { style: { padding: '9px 16px' } },
    h('h1', { style: { margin: '0', fontSize: '1.08rem', lineHeight: '1.35' } }, 'Xin chào ' + (xh ? xh + ' ' : '') + b.user.fullName),
    h('div', { style: { fontSize: '.84rem', lineHeight: '1.35', opacity: '.92' } }, b.canSubmit && b.balance
      ? ['Phép năm: ' + so(b.balance.granted) + ' · Đã nghỉ: ' + so(b.balance.used) + ' · ', h('b', 'Còn lại: ' + so(b.balance.remaining) + ' ngày')]
      : b.user.roles.map(roleName).join(' · ')));
  hello.classList.add('mob-only');
  page.append(dashHead(b));
  page.append(kpiRow(b, d));
  page.append(absentCard());
  page.append(dashGrid(b, d));
  page.append(hello);

  // Ba phân hệ của nhà trường – đăng nhập một lần dùng chung
  const leaveHref = '#/leave';
  const tile = (href, emoji, title, sub, color) => {
    const el = h('a.module-tile', { href }, h('span.mt-ic', emoji), h('span.mt-tx', h('b', title), h('span', sub)), h('span.chev', icon('chev')));
    el.style.setProperty('--mt', color);
    if (window.innerWidth < 760) el.style.padding = '10px 16px';   // điện thoại: đủ 4 phân hệ trên một màn hình
    return el;
  };
  page.append(h('section.modules.mob-only',
    h('h2.modules-h', 'Phân hệ'),
    tile(leaveHref, '📝', 'Đơn xin nghỉ', 'Tạo, ký, duyệt đơn xin nghỉ', '#7c3aed'),
    tile('thietbi/', '🔬', 'Mượn thiết bị dạy học', 'Báo mượn, giao – trả, sổ mượn', '#0f7b4f'),
    tile('xeploai/', '🏆', 'Xếp loại thi đua', 'Nhập điểm, xếp loại các lớp', '#b45309'),
    tile('daythay/', '🔁', 'Phân dạy thay', 'Tìm GV trống tiết, phân dạy thay', '#0369a1')));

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
      h('div.card-title', h('h2', 'Có đơn nghỉ hôm nay'), h('span.days-pill', String(mg.absentToday.length) + ' người')),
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
  page.append(h('div.home-cols.mob-only' + (cols.length < 2 ? '.one' : ''), cols));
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
  else if (d.manager) set(tLeave, String(d.manager.absentToday.length), 'Người có đơn nghỉ hôm nay', d.manager.upcoming.length + ' lịch nghỉ trong 7 ngày tới');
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


/* ---------- Trang chủ kiểu bảng điều khiển (chỉ máy tính, khi có menu dọc) ---------- */
const isDesk = () => { try { return window.matchMedia('(min-width:1024px)').matches; } catch (e) { return false; } };
function dashHead(b) {
  const u = b.user, bal = b.canSubmit && b.balance;
  const fmt = (v) => String(v).replace('.', ',');
  return h('div.dash-head.dash-only',
    h('div.dh-l',
      h('div.dh-crumb', 'Trang chủ'),
      h('h1.dh-hi', 'Xin chào ' + (xungHo(u) ? xungHo(u) + ' ' : '') + u.fullName + ' 👋'),
      bal ? h('div.dh-sub', 'Phép năm: được cấp ' + fmt(bal.granted) + ' ngày · đã nghỉ ' + fmt(bal.used) + ' · còn lại ', h('b', fmt(bal.remaining) + ' ngày'))
        : h('div.dh-sub', (u.roles || []).map(roleName).join(' · '))),
    b.canSubmit ? h('a.btn.primary.dh-new', { href: '#/new' }, icon('plus'), 'Tạo đơn xin nghỉ') : null);
}

function dcard(title, href, linkText, body) {
  return h('section.dcard',
    h('div.dcard-h', h('h2', title), href ? h('a.dcard-more', { href }, (linkText || 'Xem tất cả') + ' ›') : null),
    h('div.dcard-b', body));
}
const drow = (main, side, href, extra) => h(href ? 'a.drow' : 'div.drow', href ? { href } : {}, h('span.drow-m', main), side != null ? h('span.drow-s', side) : null, extra || null);
const dempty = (t) => h('div.dempty', t);

function dashGrid(b, d) {
  // Ô 1: đơn xin nghỉ theo vai trò
  let c1;
  if (d.decider) {
    const list = d.decider.pending.slice(0, 5);
    c1 = dcard('Đơn chờ duyệt', '#/approvals', 'Duyệt đơn', list.length ? h('div.list', list.map((l) => leaveRow(l, 'waiting'))) : dempty('Không có đơn nào đang chờ duyệt.'));
  } else if (d.manager) {
    const mg = d.manager;
    c1 = dcard('Có đơn nghỉ hôm nay (' + mg.absentToday.length + ' người)', '#/school', 'Toàn trường',
      [mg.byCampusToday.length ? h('div.chips', { style: { marginBottom: '8px' } }, mg.byCampusToday.map((c) => h('span.chip', c.name + ': ' + c.count))) : null,
        mg.absentToday.length ? h('div.list', mg.absentToday.slice(0, 5).map((l) => leaveRow(l, 'today'))) : dempty('Hôm nay không có ai nghỉ.')]);
  } else if (d.mine) {
    const m = d.mine;
    c1 = dcard('Đơn của tôi', '#/mine', 'Xem tất cả',
      [h('div.stats', h('div.stat', h('b', String(m.pending)), h('span', 'Chờ duyệt')), h('div.stat', h('b', String(m.approved)), h('span', 'Đã duyệt')), h('div.stat', h('b', String(m.rejected)), h('span', 'Từ chối'))),
        m.upcoming.length ? [h('h3', { style: { margin: '12px 0 6px' } }, 'Lịch nghỉ sắp tới'), h('div.list', m.upcoming.slice(0, 3).map((l) => leaveRow(l, 'mine')))] : null]);
  } else c1 = dcard('Đơn xin nghỉ', '#/leave', 'Mở', dempty('Chưa có dữ liệu.'));

  // Ô 2: thiết bị đang được mượn hôm nay; Ô 3: top 3 thi đua (lấy từ số liệu nhanh)
  const b2 = h('div'), b3 = h('div'), b4 = h('div');
  const c2 = dcard('Thiết bị đang được mượn hôm nay', 'thietbi/', 'Mở Mượn thiết bị', b2);
  const c3 = dcard('Thi đua – 3 lớp dẫn đầu', 'xeploai/', 'Xem xếp loại', b3);
  const c4 = dcard('Thông báo mới', '#/notifications', 'Xem tất cả', b4);
  const tk = String(localStorage.getItem(/\/demo(\/|$)/.test(location.pathname) ? 'qlnt_demo_token' : 'qlnt_token') || '').slice(-12);
  const fill2 = (v) => {
    if (!v || v.tk !== tk) return;
    if (v.none) return b2.replaceChildren(dempty('Thầy/cô chưa có hồ sơ mượn thiết bị.'));
    const list = v.list || [];
    b2.replaceChildren(...[list.length ? h('div', list.map((r) => drow(r.t, r.d, 'thietbi/'))) : dempty(v.mode === 'gv' ? 'Hôm nay thầy/cô không mượn thiết bị.' : 'Hôm nay chưa có lượt mượn nào.'),
      v.today > list.length ? h('div.dmore', '… và ' + (v.today - list.length) + ' lượt khác') : null].filter(Boolean));
  };
  const fill3 = (v) => {
    if (!v || v.tk !== tk) return;
    c3.querySelector('h2').textContent = v.week != null ? 'Thi đua tuần ' + v.week + ' – 3 lớp dẫn đầu' : 'Thi đua – 3 lớp dẫn đầu';
    const medal = ['🥇', '🥈', '🥉'];
    const top = v.top || [];
    b3.replaceChildren(...[top.length ? h('div', top.map((r, i) => drow(medal[i] + ' Lớp ' + r.name, h('b', String(r.total).replace('.', ',') + ' điểm'), 'xeploai/'))) : dempty('Chưa có lớp nào đủ điểm tuần này.'),
      v.week != null ? h('div.dmore', 'Đã nhập điểm ' + v.done + '/' + v.total + ' lớp') : null].filter(Boolean));
  };
  b2.append(h('div.dempty', 'Đang tải…')); b3.append(h('div.dempty', 'Đang tải…')); b4.append(h('div.dempty', 'Đang tải…'));
  const st = getStats(); fill2(st.tb); fill3(st.xl);
  const grid = h('section.dash-grid.dash-only', c1, c2, c3, c4);
  const onStats = (e) => {
    if (!grid.isConnected) return window.removeEventListener('qlnt-stats', onStats);
    if (e.detail.key === 'tb') fill2(e.detail.val);
    if (e.detail.key === 'xl') fill3(e.detail.val);
  };
  window.addEventListener('qlnt-stats', onStats);
  // Ô 4: thông báo mới (chỉ tải trên máy tính)
  if (isDesk()) {
    apiSWR('notify.list', { limit: 5 }, (rows) => {
      if (!grid.isConnected) return;
      rows = (rows || []).slice(0, 5);
      b4.replaceChildren(rows.length ? h('div', rows.map((n) => h('a.drow' + (n.read ? '' : '.unread'), {
        href: n.link || '#/notifications',
        onclick: () => { if (!n.read) api('notify.markRead', { ids: [n.id] }).catch(() => {}); }
      }, h('span.drow-m', n.title), h('span.drow-s', viDateTime(n.at))))) : dempty('Chưa có thông báo.'));
    }).catch(() => b4.replaceChildren(dempty('Chưa tải được thông báo.')));
  }
  return grid;
}

/* ---------- GV nghỉ hôm nay (gộp đơn đã duyệt + GV thêm tay ở Phân dạy thay) ----------
 * Máy chủ chỉ trả danh sách này cho quản trị, BGH, tổ trưởng và người được cấp quyền phân dạy thay; người khác không thấy ô. */
const boDau = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
const homNay = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
function tinhNghi(r, n) {
  if (!r.xem) return { d: n, xem: false, at: Date.now() };
  const k = r.tkb, thu = new Date(n + 'T12:00:00').getDay() + 1, ds = new Map();
  if (!k) return { d: n, xem: true, ds: [] };
  const tim = (ten) => { const x = boDau(ten); return k.T.findIndex((g) => boDau(g.n) === x); };
  for (const l of r.don || []) {
    const i = tim(l.n); if (i < 0 || n < l.tu || n > l.den) continue;
    const s = !(n === l.tu && l.b1 === 'PM'), c = !(n === l.den && l.b2 === 'AM'); if (!s && !c) continue;
    const b = s && c ? 'N' : s ? 'S' : 'C', cu = ds.get(i);
    ds.set(i, cu && cu !== b ? 'N' : b);
  }
  const don = new Set(ds.keys());
  for (const x of r.nghi || []) if (x.d === n) for (const a of x.ds) { if (a.d) continue; const i = tim(a.n); if (i >= 0 && !don.has(i)) ds.set(i, a.b); }
  const daPhan = new Set((r.phan || []).filter((a) => a.d === n && a.g).map((a) => [a.b, a.p, tim(a.ab)].join('|')));
  return { d: n, xem: true, ds: [...ds].reverse().map(([i, b]) => {
    // Tiết cần người: tiết có lớp hoặc giờ chủ nhiệm (không tính chào cờ, SHDC chung) – giống trang Phân dạy thay
    const t = k.L.filter((l) => l[0] === i && l[2] === thu && (b === 'N' || l[1] === b) && (l[5] || /CN ?\d|HĐTN/.test(l[6])));
    return { n: (k.T[i].c ? k.T[i].c + ' ' : '') + k.T[i].n, b, t: t.length, x: t.filter((l) => daPhan.has([l[1], l[3], i].join('|'))).length };
  }) };
}
let dangTaiNghi = null;
function absentCard() {
  const desk = isDesk(), n = homNay(), box = h('section' + (desk ? '.dcard' : '.card'), { 'aria-live': 'polite' });
  box.style.display = 'none';
  const ve = (v) => {
    if (!v || v.d !== n) return;
    box.style.display = v.xem ? '' : 'none'; if (!v.xem) return;
    const ds = v.ds, con = ds.reduce((s, a) => s + a.t - a.x, 0), buoi = { N: 'Cả ngày', S: 'Buổi sáng', C: 'Buổi chiều' };
    if (!desk) {   // điện thoại: một ô thấp, tên ngắn trên một dòng, để không đẩy các phân hệ xuống dưới
      const ngan = (x) => { const m = /^(\S+) .*?(\S+)( \([^)]*\))?$/.exec(x); return m ? m[1] + ' ' + m[2] + (m[3] || '') : x; };
      const cat = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
      box.style.padding = '0';
      box.replaceChildren(h('a.list-item', { href: 'daythay/', style: { border: '0', padding: '10px 14px' } },
        h('div.grow', { style: { minWidth: '0' } },
          h('span.title', ds.length ? ds.length + ' GV nghỉ' + (con ? '' : ' hôm nay') : 'Hôm nay chưa có GV nghỉ', con ? h('span', { style: { color: '#c2410c' } }, ' · còn ' + con + ' tiết chưa phân') : null),
          ds.length ? h('div.sub', { style: cat }, ds.map((a) => ngan(a.n)).join(', ')) : null),
        h('span.chev', icon('chev'))));
      return;
    }
    const rows = ds.slice(0, 8).map((a) => {
      const phu = [buoi[a.b] + ' · ', !a.t ? 'không có tiết' : a.x < a.t ? h('b', { style: { color: '#c2410c' } }, 'còn ' + (a.t - a.x) + '/' + a.t + ' tiết chưa phân') : 'đã phân đủ ' + a.t + ' tiết'];
      return drow(a.n, phu, 'daythay/');
    });
    const than = ds.length ? h('div', rows, ds.length > 8 ? h('div.dmore', '… và ' + (ds.length - 8) + ' giáo viên khác') : null) : h('div.dempty', 'Hôm nay chưa có giáo viên nghỉ.');
    const tieuDe = ds.length ? 'Hôm nay có ' + ds.length + ' GV nghỉ' + (con ? ', còn ' + con + ' tiết chưa phân' : '') : 'GV nghỉ hôm nay';
    const xem = h('a.dcard-more', { href: 'daythay/' }, 'Phân dạy thay ›');
    box.replaceChildren(h('div.dcard-h', h('h2', tieuDe), xem), h('div.dcard-b', than));
  };
  const cu = swrGet('home.gvnghi', {});
  ve(cu);
  if (cu && cu.d === n && !cu.xem && Date.now() - (cu.at || 0) < 6 * 3600e3) return box;   // GV thường: không hỏi máy chủ lại liên tục
  dangTaiNghi = dangTaiNghi || api('daythay.get', { tu: n, den: n, tkb: true }).then((r) => { const v = tinhNghi(r, n); swrPut('home.gvnghi', {}, v); return v; }).finally(() => { setTimeout(() => { dangTaiNghi = null; }, 15000); });
  dangTaiNghi.then(ve).catch(() => {});
  return box;
}
