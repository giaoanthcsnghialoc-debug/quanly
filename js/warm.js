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

function post(url, body) {
  return fetch(url, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' } })
    .then(r => r.json());
}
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
export function warmModules() {
  const token = auth.token, u = URLS[ENV];
  if (!token || !u || started) return;
  started = true;
  const tk = token.slice(-12);
  // 'warm': máy chủ chỉ trả dữ liệu khi thầy cô đã có hồ sơ Mượn thiết bị (không tự tạo hồ sơ)
  post(u.tb, { action: 'warm', token }).then(j => {
    if (!j || !j.ok || j.none) return;
    save('mtb_boot', { at: Date.now(), tk, j });
    const tuanBD = defaultWeek(j.today);
    if (tuanBD && j.hayDung !== undefined) {   // chỉ giáo viên mới có phiếu báo mượn tuần
      post(u.tb, { action: 'myWeek', token, tuanBD }).then(w => { if (w && w.ok) save('mtb_week', { at: Date.now(), tk, tuanBD, j: w }); }).catch(() => {});
    }
  }).catch(() => {});
  post(u.xl, { action: 'warm', token }).catch(() => {});
}
