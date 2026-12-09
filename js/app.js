// Khung ứng dụng: trạng thái, định tuyến theo #hash, thanh điều hướng dưới theo vai trò, giao diện sáng/tối.
import { api, auth, setAuthHandlers, swrGet, swrPut, swrClear } from './api.js';
import { h, clear, icon, toast } from './ui.js';
import { ENV, API_URL } from './config.js';
import './install.js';   // bắt sự kiện cài ứng dụng càng sớm càng tốt
import * as Auth from './views/auth.js';
import * as Home from './views/home.js';
import * as LeaveForm from './views/leaveForm.js';
import * as LeaveDetail from './views/leaveDetail.js';
import * as Lists from './views/lists.js';
import * as Profile from './views/profile.js';
import * as Admin from './views/admin.js';
import * as Reports from './views/reports.js';
import * as Announce from './views/announce.js';
import * as Support from './views/support.js';

export const state = { boot: null };
const app = () => document.getElementById('app');

export function has(role) { return !!(state.boot && state.boot.user.roles.includes(role)); }
export const isManager = () => has('PRINCIPAL') || has('VICE') || has('LEADER');
export const isAdmin = () => has('ADMIN');
export function adminCan(perm) { const u = state.boot && state.boot.user; return !!u && u.roles.includes('ADMIN') && (u.isPrimaryAdmin || u.adminPerms.includes(perm)); }

/* ---------------- Giao diện sáng/tối ---------------- */
export function applyTheme(pref) {
  const p = pref || (state.boot && state.boot.user.themePref) || localStorage.getItem('dn_theme') || 'auto';
  try { localStorage.setItem('dn_theme', p); } catch (e) { /* bỏ qua */ }
  const dark = p === 'dark' || (p === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').setAttribute('content', dark ? '#0b1220' : '#3b82f6');
}
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme());

/* ---------------- Khung trang ---------------- */
function navItems() {
  const b = state.boot;
  const items = [{ href: '#/', label: 'Trang chủ', ic: 'home' }];
  if (b.canDecide) items.push({ href: '#/approvals', label: 'Duyệt đơn', ic: 'check', badge: 'pending' });
  if (b.canSubmit) items.push({ href: '#/new', label: 'Tạo đơn', ic: 'plus', fab: true });
  if (b.canSubmit) items.push({ href: '#/mine', label: 'Đơn của tôi', ic: 'list' });
  if (isManager()) items.push({ href: '#/school', label: 'Toàn trường', ic: 'school' });
  if (!b.canSubmit && !isManager() && isAdmin()) {
    if (adminCan('users')) items.push({ href: '#/admin/users', label: 'Tài khoản', ic: 'users' });
    items.push({ href: '#/admin', label: 'Quản trị', ic: 'settings' });
  }
  items.push({ href: '#/notifications', label: 'Thông báo', ic: 'bell', badge: 'unread' });
  return items.slice(0, 5);
}

/**
 * Dựng một trang: tiêu đề, nút quay lại (tùy chọn), nội dung, thanh dưới.
 * Trả về phần tử .page để view đổ nội dung vào.
 */
/* Giữa thanh tiêu đề trang chủ (chỉ máy tính): khẩu hiệu + ngày giờ, tự cập nhật */
function topbarMid() {
  const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const p2 = (n) => String(n).padStart(2, '0');
  const clock = h('b.tm-clock'), date = h('span.tm-date');
  const tick = () => {
    const d = new Date();
    clock.textContent = p2(d.getHours()) + ':' + p2(d.getMinutes());
    date.textContent = THU[d.getDay()] + ', ' + p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear();
  };
  tick();
  const box = h('div.topbar-mid',
    h('div.tm-slogan', 'Kỷ cương – Tình thương – Trách nhiệm'),
    h('div.tm-time', h('span.tm-ic', '🕒'), clock, h('span.tm-sep'), date));
  const t = setInterval(() => { if (!box.isConnected) return clearInterval(t); tick(); }, 20000);
  return box;
}

export function layout(title, opts = {}) {
  const u = state.boot && state.boot.user;
  const initials = u ? (u.fullName || '?').trim().split(/\s+/).filter((w) => /^\p{L}/u.test(w)).slice(-2).map((w) => w[0]).join('').toUpperCase() : '';
  const isHome = !opts.back && opts.home;
  // Mọi trang con đều có nút quay lại ở đầu trang và thanh Quay lại / Trang chủ ở cuối trang
  if (!isHome && !opts.back) opts.back = '#/';
  const goBack = () => (history.length > 1 ? history.back() : go(opts.back));
  const top = h('header.topbar' + (isHome ? '.home' : ''),
    h('div.topbar-in',
      opts.back
        ? h('button.icon-btn', { 'aria-label': 'Quay lại', title: 'Quay lại', onclick: goBack }, icon('back'))
        : h('a.brand-logo', { href: '#/', 'aria-label': 'Trang chủ' }, h('img', { src: '/quanly/icons/icon-192.png', alt: '', width: 36, height: 36 })),
      h('div.topbar-title',
        h('h1', title),
        h('div.topbar-sub', opts.sub || (isHome ? 'Trường THCS Nghĩa Lộc' : (state.boot && state.boot.settings.SCHOOL_NAME) || ''))),
      topbarMid(),
      opts.actions || null,
      u && !opts.actions ? h('a.avatar-btn', { href: '#/profile', 'aria-label': 'Cá nhân', title: u.fullName },
        h('span.avatar-name', u.fullName), h('span.avatar', initials)) : null),
    h('div.topbar-credit', 'Phần mềm được phát triển bởi: Thầy Đặng Cao Cường - GV Trường THCS Nghĩa Lộc'),
    h('div.qlnt-marquee', h('span', 'Xin chào quý thầy cô giáo – Chúc một ngày làm việc hiệu quả')));
  document.title = isHome ? 'Trang chủ' : title;
  const page = h('main.page' + (opts.action ? '.has-action' : ''));
  const parts = [top, page];
  if (!isHome) {
    parts.push(h('div.page-foot',
      h('button.btn', { type: 'button', onclick: goBack }, icon('back'), 'Quay lại'),
      h('a.btn.primary', { href: '#/' }, icon('home'), 'Trang chủ')));
  }
  if (state.boot && !opts.noNav) {
    const cur = location.hash || '#/';
    const items = navItems();
    // mục sáng là mục có đường dẫn khớp dài nhất (tránh "Tài khoản" và "Quản trị" cùng sáng)
    const match = items.filter((it) => (it.href === '#/' ? cur === '#/' || cur === '' : cur === it.href || cur.startsWith(it.href + '/')))
      .sort((a, b) => b.href.length - a.href.length)[0];
    const nav = h('nav.bottom-nav', items.map((it) => {
      const active = it === match;
      const badgeVal = it.badge === 'unread' ? state.boot.unread : it.badge === 'pending' ? state.boot.pendingCount : 0;
      return h('a' + (active ? '.active' : '') + (it.fab ? '.fab' : ''), { href: it.href },
        icon(it.ic), h('span', it.label), badgeVal ? h('span.badge-dot', badgeVal > 99 ? '99+' : String(badgeVal)) : null);
    }));
    parts.push(nav);
  } else {
    page.classList.add('no-nav');
  }
  clear(app(), ...parts);
  if (state.boot) mountSide(); else hideSide();
  window.scrollTo(0, 0);
  return page;
}

/* ---------------- Menu dọc bên trái (chỉ hiện trên máy tính, dùng js/sidenav.js) ---------------- */
function sideActive() {
  const h = location.hash || '#/';
  if (h === '#/' || h === '#' || h === '') return 'home';
  if (/^#\/(approvals)/.test(h)) return 'approvals';
  if (/^#\/(leave|new|edit|mine|school|delegation)/.test(h)) return 'leave';
  if (/^#\/notifications|^#\/announcement/.test(h)) return 'notif';
  if (/^#\/signature/.test(h)) return 'signature';
  if (/^#\/(profile|password|sessions|balance|support)/.test(h)) return 'profile';
  if (/^#\/reports/.test(h)) return 'reports';
  if (/^#\/admin/.test(h)) return 'admin';
  return '';
}
export function mountSide() {
  try { if (window.QLNTSide && state.boot) window.QLNTSide.mount({ active: sideActive(), base: '', boot: state.boot }); } catch (e) { /* bỏ qua */ }
}
export function hideSide() {
  const el = document.getElementById('qlnt-sidenav');
  if (el) el.remove();
  document.body.classList.remove('has-sidenav');
}

/** Cập nhật số trên biểu tượng Thông báo / Duyệt đơn mà không dựng lại trang. */
export function updateBadges() {
  const set = (href, n) => {
    const a = document.querySelector('.bottom-nav a[href="' + href + '"]');
    if (!a) return;
    let b = a.querySelector('.badge-dot');
    if (!n) { if (b) b.remove(); return; }
    if (!b) { b = h('span.badge-dot'); a.appendChild(b); }
    b.textContent = n > 99 ? '99+' : String(n);
  };
  set('#/notifications', state.boot.unread);
  set('#/approvals', state.boot.pendingCount);
  if (document.getElementById('qlnt-sidenav')) mountSide();
}

export function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }

/* ---------------- Khởi động và định tuyến ---------------- */
export async function refreshBoot() {
  state.boot = await api('me.bootstrap');   // đã kèm số đơn chờ duyệt
  swrPut('me.bootstrap', {}, state.boot);
  applyTheme(state.boot.user.themePref);
  return state.boot;
}

const ROUTES = [
  [/^#?\/?$/, () => Home.render()],
  [/^#\/new$/, () => LeaveForm.render(null)],
  [/^#\/edit\/(\w+)$/, (m) => LeaveForm.render(m[1])],
  [/^#\/leave\/(\w+)$/, (m) => LeaveDetail.render(m[1])],
  [/^#\/leave$/, () => Home.renderLeaveHub()],
  [/^#\/mine$/, () => Lists.renderMine()],
  [/^#\/approvals$/, () => Lists.renderApprovals()],
  [/^#\/school$/, () => Lists.renderSchool()],
  [/^#\/notifications$/, () => Lists.renderNotifications()],
  [/^#\/profile$/, () => Profile.render()],
  [/^#\/signature$/, () => Profile.renderSignature()],
  [/^#\/sessions$/, () => Profile.renderSessions()],
  [/^#\/balance$/, () => Profile.renderSessions()],
  [/^#\/password$/, () => Auth.renderChangePassword(false)],
  [/^#\/delegation$/, () => Admin.renderDelegation()],
  [/^#\/admin$/, () => Admin.renderMenu()],
  [/^#\/admin\/users$/, () => Admin.renderUsers()],
  [/^#\/admin\/user\/(\w+)$/, (m) => Admin.renderUserForm(m[1])],
  [/^#\/admin\/import$/, () => Admin.renderImport()],
  [/^#\/admin\/departments$/, () => Admin.renderDepartments()],
  [/^#\/admin\/campuses$/, () => Admin.renderCampuses()],
  [/^#\/admin\/balances$/, () => Admin.renderBalances()],
  [/^#\/admin\/settings$/, () => Admin.renderSettings()],
  [/^#\/admin\/audit$/, () => Admin.renderAudit()],
  [/^#\/admin\/years$/, () => Admin.renderYears()],
  [/^#\/admin\/bulk-password$/, () => Admin.renderBulkPassword()],
  [/^#\/admin\/backups$/, () => Admin.renderBackups()],
  [/^#\/admin\/template$/, () => Admin.renderTemplate()],
  [/^#\/admin\/support$/, () => Support.renderAdminList()],
  [/^#\/reports$/, () => Reports.renderReports()],
  [/^#\/announcements$/, () => Announce.renderList()],
  [/^#\/announcements\/new$/, () => Announce.renderForm()],
  [/^#\/announcement\/(\w+)$/, (m) => Announce.renderDetail(m[1])],
  [/^#\/support$/, () => Support.renderSupport()],
  [/^#\/support\/(\w+)$/, (m) => Support.renderDetail(m[1])]
];

let routeSeq = 0;
export async function route() {
  const hash = location.hash || '#/';
  if (hash.startsWith('#/reset')) return Auth.renderReset(new URLSearchParams(hash.split('?')[1] || '').get('t'));
  if (hash === '#/forgot') return Auth.renderForgot();
  if (!auth.token) { hideSide(); return Auth.renderLogin(); }
  try {
    if (!state.boot) {
      // Mở ứng dụng: dùng ngay thông tin lần trước, cập nhật lại ở nền (không bắt chờ máy chủ).
      const cached = swrGet('me.bootstrap', {});
      if (cached && cached.user) {
        state.boot = cached;
        applyTheme(cached.user.themePref);
        refreshBoot().then(() => updateBadges()).catch(() => {});
      } else await refreshBoot();
    }
  } catch (e) {
    if (!auth.token) return Auth.renderLogin();
    return renderFatal(e.message);
  }
  if (state.boot.user.mustChangePassword) return Auth.renderChangePassword(true);
  for (const [re, fn] of ROUTES) {
    const m = re.exec(hash);
    if (m) {
      const token = ++routeSeq;
      try { await fn(m); } catch (e) {
        if (token !== routeSeq) return;            // đã chuyển sang trang khác, bỏ qua lỗi của trang cũ
        if (e && e.code !== 'AUTH') renderFatal(e.message);
      }
      return;
    }
  }
  go('#/');
}

function renderFatal(msg) {
  const page = layout('Có lỗi', { back: '#/' });
  page.append(h('div.alert.bad', msg), h('button.btn.primary.block', { onclick: () => { state.boot = null; route(); } }, 'Thử lại'));
}

setAuthHandlers((msg) => {
  state.boot = null;
  swrClear();
  hideSide();
  toast(msg || 'Phiên đăng nhập đã hết.', 'bad');
  Auth.renderLogin();
}, () => { if (state.boot) state.boot.user.mustChangePassword = true; Auth.renderChangePassword(true); });

window.addEventListener('hashchange', route);

/* ---------------- Khởi chạy ---------------- */
applyTheme();
{
  // Dòng đầu trang: bản thử ghi rõ là thử nghiệm; bản chính thức ghi người phát triển.
  const b = document.getElementById('env-banner');
  if (ENV === 'DEMO') b.textContent = 'MÔI TRƯỜNG THỬ NGHIỆM – DỮ LIỆU MẪU';
  // Bản chính thức: dòng ghi người phát triển nằm ngay trong thanh tiêu đề (một khối màu), không tách thành thanh riêng.
  if (ENV === 'DEMO') b.hidden = false;
}
if (!API_URL) {
  clear(app(), h('div.auth-wrap', h('div.alert.warn', 'Chưa cấu hình địa chỉ máy chủ. Quản trị viên cần dán URL ứng dụng web Apps Script vào tệp js/config.js.')));
} else {
  route();
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw && nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          const bar = h('div.toast', { style: { cursor: 'pointer' } }, 'Có phiên bản mới – chạm để tải lại');
          bar.addEventListener('click', () => { nw.postMessage('skipWaiting'); location.reload(); });
          (document.querySelector('.toast-wrap') || document.body.appendChild(h('div.toast-wrap'))).appendChild(bar);
        }
      });
    });
  }).catch(() => { /* trình duyệt không hỗ trợ: vẫn dùng bình thường */ });
}
