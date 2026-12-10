// Tải sẵn 2 phân hệ Mượn thiết bị và Xếp loại thi đua ngay khi mở trang chủ,
// để lúc bấm vào phân hệ thì mở nhanh (máy chủ Google đã "thức" và dữ liệu đã có sẵn).
import { ENV } from './config.js';
import { auth } from './api.js';

const URLS = {
  PROD: {
    tb: 'https://script.google.com/macros/s/AKfycbxmH6RXPxzPzteumirrRbOk7uvea4Gh-UpxRhu9gDC60JdidIIFONIvhsb7A8OLMA/exec',
    xl: 'https://script.google.com/macros/s/AKfycbwwaHXdc3KAvQOl6QG-AW0b31Ih8mw3qk6c4CPgGFFPqBC0UYGYyIVyEyaNuRA2zJNu/exec'
  },
  DEMO: {
    tb: 'https://script.google.com/macros/s/AKfycbyQoo10jBz7fuGW5v_l4kpdi5u30G1JHROjPJBmC-2Pc4jUzJD1SyArGKSiAY4FVE0/exec',
    xl: 'https://script.google.com/macros/s/AKfycbyr9HulsmLcsaDI29s740Ya-tGJh2PBaKDDp1n9FrNNHYb1QaSfD46rY_qGWFlYsnM/exec'
  }
};
const EK = ENV === 'DEMO' ? 'demo' : 'prod';

/* Gửi yêu cầu; nếu Google báo quá nhiều lượt chạy cùng lúc (trả về trang lỗi thay vì dữ liệu) thì tự đợi rồi gửi lại */
async function post(url, body, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
      const t = await r.text();
      try { return JSON.parse(t); } catch (e) { /* trang lỗi của Google */ }
    } catch (e) { /* mạng chập chờn */ }
    if (i < tries - 1) await new Promise(ok => setTimeout(ok, 1200 * (i + 1) + Math.random() * 1000));
  }
  return null;
}
const STATS_TTL = 10 * 60 * 1000;   // số liệu trang chủ: dùng lại trong 10 phút, đỡ tải cho máy chủ
function save(name, obj) { try { localStorage.setItem(name + ':' + EK, JSON.stringify(obj)); } catch (e) { /* bộ nhớ đầy: bỏ qua */ } }
function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function defaultWeek(today) {
  const p = String(today || '').split('-').map(Number);
  if (p.length !== 3) return '';
  const d = new Date(p[0], p[1] - 1, p[2]), w = d.getDay();
  d.setDate(d.getDate() - ((w + 6) % 7));
  if (w === 6 || w === 0) d.setDate(d.getDate() + 7);
  return ymd(d);
}

let started = false;
const DESK = () => { try { return window.matchMedia('(min-width:1024px)').matches; } catch (e) { return false; } };

/* Số liệu nhanh cho trang chủ (chỉ máy tính): lưu lại để lần sau hiện ngay, báo cho trang chủ qua sự kiện 'qlnt-stats' */
export function getStats() { try { return JSON.parse(localStorage.getItem('qlnt_stats:' + EK) || '{}'); } catch (e) { return {}; } }
function putStats(key, val) {
  const all = getStats(); all[key] = Object.assign({ at: Date.now(), tk: (auth.token || '').slice(-12) }, val);
  try { localStorage.setItem('qlnt_stats:' + EK, JSON.stringify(all)); } catch (e) { /* bỏ qua */ }
  try { window.dispatchEvent(new CustomEvent('qlnt-stats', { detail: { key, val: all[key] } })); } catch (e) { /* bỏ qua */ }
}

const ok = (it) => it && it.trangThai !== 'TU_CHOI' && it.trangThai !== 'HUY';
const row = (it) => ({ t: (it.tenTB || 'Thiết bị') + (Number(it.soLuong) > 1 ? ' ×' + it.soLuong : ''), d: [it.hoTen, it.lop, (it.buoi || '') + (it.tiet ? ' tiết ' + it.tiet : '')].filter(Boolean).join(' · ') });

export function warmModules() {
  const token = auth.token, u = URLS[ENV];
  if (!token || !u || started) return;
  started = true;
  const tk = token.slice(-12);
  const visible = typeof document === 'undefined' || document.visibilityState !== 'hidden';
  const st0 = getStats();
  const fresh = (v) => v && v.tk === tk && Date.now() - (v.at || 0) < STATS_TTL;
  // Chỉ lấy số liệu khi đang mở trên máy tính, trang đang hiện và số liệu cũ đã quá 10 phút
  const needTb = DESK() && visible && !fresh(st0.tb);
  const needXl = DESK() && visible && !fresh(st0.xl);
  const desk = needTb;
  // 'warm': máy chủ chỉ trả dữ liệu khi thầy cô đã có hồ sơ Mượn thiết bị (không tự tạo hồ sơ)
  post(u.tb, { action: 'warm', token }).then(j => {
    if (!j || !j.ok || j.none) { if (desk) putStats('tb', { none: true }); return; }
    save('mtb_boot', { at: Date.now(), tk, j });
    const roles = String((j.me && j.me.vaiTro) || '').split(',');
    const staff = roles.indexOf('ADMIN') >= 0 || roles.indexOf('TONGHOP') >= 0 || roles.indexOf('NVTB') >= 0;
    const tuanBD = defaultWeek(j.today);
    if (tuanBD && j.hayDung !== undefined) {   // chỉ giáo viên mới có phiếu báo mượn tuần
      post(u.tb, { action: 'myWeek', token, tuanBD }).then(w => {
        if (!w || !w.ok) return;
        save('mtb_week', { at: Date.now(), tk, tuanBD, j: w });
        if (desk && !staff) {
          const items = (w.items || []).filter(ok);
          const td = items.filter(it => it.ngay === j.today);
          putStats('tb', { mode: 'gv', today: td.length, week: items.length, list: td.slice(0, 6).map(row) });
        }
      }).catch(() => {});
    }
    if (desk && staff) {
      const sites = (roles.indexOf('ADMIN') >= 0 || roles.indexOf('TONGHOP') >= 0) ? ['DC', 'PH1', 'PH2'] : String((j.me && j.me.diemTruong) || '').split(',').filter(Boolean);
      Promise.all(sites.map(site => post(u.tb, { action: 'siteDay', token, site, ngay: j.today }).catch(() => null))).then(rs => {
        let n = 0, late = 0, list = [];
        rs.forEach(r => { if (r && r.ok) { const it = (r.items || []).filter(ok); n += it.length; late += (r.chuaTra || []).length; list = list.concat(it); } });
        list.sort((a, b) => ((a.buoi === 'Sáng' ? 1 : 2) * 100 + Number(a.tiet || 0)) - ((b.buoi === 'Sáng' ? 1 : 2) * 100 + Number(b.tiet || 0)));
        putStats('tb', { mode: 'nv', today: n, late, all: sites.length === 3, list: list.slice(0, 6).map(row) });
      });
    }
  }).catch(() => {});
  if (needXl) post(u.xl, { action: 'stats', token }).then(r => { if (r && r.ok) putStats('xl', r); }).catch(() => {});
  else post(u.xl, { action: 'warm', token }).catch(() => {});
}

/* Báo cho Mượn TB và Xếp loại xóa thông tin tài khoản đã nhớ tạm → nhận ngay thay đổi quyền (chỉ quản trị viên) */
export async function flushModules() {
  const u = URLS[ENV], token = auth.token;
  if (!u || !token) return [false, false];
  const rs = await Promise.all([post(u.tb, { action: 'flush', token }, 2), post(u.xl, { action: 'flush', token }, 2)]);
  try { localStorage.removeItem('qlnt_stats:' + EK); } catch (e) { /* bỏ qua */ }
  return rs.map(r => !!(r && r.ok));
}
