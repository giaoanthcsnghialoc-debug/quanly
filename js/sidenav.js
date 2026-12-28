/* Menu dọc bên trái (chỉ hiện trên máy tính) – dùng chung cho cổng chính, Mượn thiết bị, Xếp loại thi đua.
 * Phần mềm được phát triển bởi: Thầy Đặng Cao Cường - GV Trường THCS Nghĩa Lộc. */
(function () {
  var DEMO = /\/demo(\/|$)/.test(location.pathname);
  var TOKEN_KEY = DEMO ? 'qlnt_demo_token' : 'qlnt_token';
  var SWR = DEMO ? 'qlnt_demo_swr:' : 'qlnt_swr:';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* Thông tin đăng nhập lần gần nhất mà cổng chính đã lưu (dùng khi đang ở Mượn TB / Xếp loại) */
  function cachedBoot() {
    try {
      var t = localStorage.getItem(TOKEN_KEY) || '';
      var v = localStorage.getItem(SWR + t.slice(0, 10) + ':me.bootstrap:{}');
      return v ? JSON.parse(v) : null;
    } catch (e) { return null; }
  }

  var ROLE_VI = { PRINCIPAL: 'Hiệu trưởng', VICE: 'Phó Hiệu trưởng', LEADER: 'Tổ trưởng', TEACHER: 'Giáo viên', STAFF: 'Nhân viên', ADMIN: 'Quản trị viên' };

  /**
   * opts.active: 'home' | 'leave' | 'approvals' | 'thietbi' | 'xeploai' | 'notif' | 'signature' | 'profile' | 'admin' | 'reports'
   * opts.base:   đường dẫn về thư mục gốc của cổng ('' ở cổng chính, '../' ở thietbi/, xeploai/)
   * opts.boot:   thông tin đăng nhập (nếu không có thì lấy bản đã lưu)
   * opts.name:   tên hiển thị dự phòng
   */
  function html(opts) {
    opts = opts || {};
    var base = opts.base || '';
    var b = opts.boot || cachedBoot() || null;
    var u = b && b.user;
    var roles = (u && u.roles) || [];
    var has = function (r) { return roles.indexOf(r) >= 0; };
    var isMgr = has('PRINCIPAL') || has('VICE') || has('LEADER');
    var isAdm = has('ADMIN');
    var a = opts.active || '';
    var badge = function (n) { return n ? '<span class="sn-bd">' + (n > 99 ? '99+' : n) + '</span>' : ''; };
    var item = function (key, href, ic, label, n) {
      return '<a class="sn-i' + (a === key ? ' on' : '') + '" href="' + href + '" data-sn="' + key + '"><span class="sn-ic">' + ic + '</span><span class="sn-tx">' + label + '</span>' + badge(n) + '</a>';
    };
    var name = (u && u.fullName) || opts.name || '';
    var ini = name.trim().split(/\s+/).slice(-2).map(function (w) { return w.charAt(0); }).join('').toUpperCase();
    var roleTx = roles.map(function (r) { return ROLE_VI[r] || r; }).join(' · ');
    var out = '<div class="sn-brand"><a href="' + base + '#/" class="sn-logo"><img src="' + base + 'icons/icon-192.png" alt=""></a>' +
      '<div><b>QUẢN LÝ NHÀ TRƯỜNG</b><span>Trường THCS Nghĩa Lộc</span></div></div>' +
      '<nav class="sn-menu">' +
      item('home', base + '#/', '🏠', 'Trang chủ') +
      '<div class="sn-h">Phân hệ</div>' +
      item('leave', base + '#/leave', '📝', 'Đơn xin nghỉ', b && b.canDecide ? b.pendingCount : 0) +
      item('thietbi', base + 'thietbi/', '🔬', 'Mượn thiết bị dạy học') +
      item('xeploai', base + 'xeploai/', '🏆', 'Xếp loại thi đua') +
      item('daythay', base + 'daythay/', '🔁', 'Phân dạy thay') +
      '<div class="sn-h">Cá nhân</div>' +
      item('notif', base + '#/notifications', '🔔', 'Thông báo', b ? b.unread : 0) +
      (b && b.canSubmit ? item('signature', base + '#/signature', '✍️', 'Chữ ký của tôi') : '') +
      item('profile', base + '#/profile', '👤', 'Thông tin cá nhân') +
      ((isAdm || isMgr) ? '<div class="sn-h">Hệ thống</div>' : '') +
      (b && b.canDecide ? item('approvals', base + '#/approvals', '✅', 'Duyệt đơn', b.pendingCount) : '') +
      (isMgr || isAdm ? item('reports', base + '#/reports', '📊', 'Báo cáo, thống kê') : '') +
      (isAdm ? item('admin', base + '#/admin', '⚙️', 'Quản trị hệ thống') : '') +
      '</nav>' +
      '<div class="sn-credit">Phần mềm được phát triển bởi: Thầy Đặng Cao Cường - GV Trường THCS Nghĩa Lộc</div>' +
      (name ? '<a class="sn-user" href="' + base + '#/profile"><span class="sn-av">' + esc(ini) + '</span><span class="sn-ut"><b>' + esc(name) + '</b><small>' + esc(roleTx || 'Thông tin cá nhân') + '</small></span></a>' : '');
    return out;
  }

  /** Gắn menu vào trang (tạo mới hoặc thay nội dung cũ). */
  function mount(opts) {
    var el = document.getElementById('qlnt-sidenav');
    if (!el) {
      el = document.createElement('aside');
      el.id = 'qlnt-sidenav';
      el.className = 'sidenav';
      document.body.insertBefore(el, document.body.firstChild);
    }
    el.innerHTML = html(opts);
    document.body.classList.add('has-sidenav');
    return el;
  }

  window.QLNTSide = { html: html, mount: mount, cachedBoot: cachedBoot };
})();
