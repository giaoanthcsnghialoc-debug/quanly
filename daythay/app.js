/* Phân hệ PHÂN DẠY THAY – Phần mềm được phát triển bởi: Thầy Đặng Cao Cường - GV Trường THCS Nghĩa Lộc
 * Tìm người trống tiết theo TKB. Dữ liệu GV và TKB chỉ nằm trên máy chủ của trường, không có trong tệp này. */
import('../js/config.js').then(({ API_URL, ENV }) => {
const TOKEN = ENV === 'DEMO' ? 'qlnt_demo_token' : 'qlnt_token';
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const SITE = { DC: 'Điểm chính', PH1: 'Phân hiệu 1', PH2: 'Phân hiệu 2' }, BUOI = { S: 'Sáng', C: 'Chiều' };
const MON = { 'Toán': 'Toán', 'Văn': 'Ngữ văn', 'T. Anh': 'Tiếng Anh', 'KHTN L': 'KHTN', 'KHTN H': 'KHTN', 'KHTN S': 'KHTN', 'LSĐL S': 'LS&ĐL', 'LSĐL Đ': 'LS&ĐL', 'GDTC': 'GDTC', 'Â.Nhạc': 'Nghệ thuật', 'MT': 'Nghệ thuật', 'GDCD': 'GDCD', 'Tin': 'Tin học', 'CNghệ': 'Công nghệ', 'CTĐP S': 'GDĐP', 'CTĐP V': 'GDĐP' };
const TENMON = { 'Toán': 'Toán học', 'LS&ĐL': 'Lịch sử và Địa lí', 'KHTN': 'Khoa học tự nhiên', 'Tiếng Anh': 'Ngoại ngữ', 'GDTC': 'Giáo dục thể chất', 'GDĐP': 'Nội dung giáo dục của địa phương' };
/* GV đào tạo ghép môn trước đây: chỉ tính môn thứ hai khi TKB cho thấy đang dạy môn đó */
const GHEP = { 'Toán': ['KHTN L'], 'Ngữ văn': ['LSĐL S', 'GDCD'] };
const BOMON = ['Ngữ văn', 'Toán', 'Tiếng Anh', 'KHTN', 'LS&ĐL', 'GDCD', 'Nghệ thuật', 'GDTC', 'Tin học', 'Công nghệ'];
const NH = { DT: 'DẠY THAY', QG: 'QUẢN GIỜ' }, mo = new Set();
let T = [], L = [], by = {}, day = {}, KB = null, B = {}, D = { abs: {}, as: {}, tay: {} }, thangTai = '';

const bd = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
const ten = x => x.c + ' ' + x.n;
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const thu = n => { const d = new Date(n + 'T12:00').getDay(); return d ? d + 1 : 8; };
const vn = n => n.split('-').reverse().join('/');
const cong = (n, k) => { const d = new Date(n + 'T12:00'); d.setDate(d.getDate() + k); return iso(d); };
const tuanCua = n => { const t2 = cong(n, 2 - thu(n)); return [0, 1, 2, 3, 4, 5, 6].map(i => cong(t2, i)); }; /* thứ 2 đến chủ nhật */
const NGUONG = 3; /* đủ số tiết này trong tuần (dạy thay + quản giờ) thì cảnh báo và xếp sau người khác */
const demTuan = n => { const w = tuanCua(n), c = {}; for (const k in D.as) { const d = k.slice(0, 10); if (d >= w[0] && d <= w[6]) c[D.as[k].g] = (c[D.as[k].g] || 0) + 1; } return c; };
const bao = s => { $('msg').textContent = s; $('msg').hidden = false; clearTimeout(bao.t); bao.t = setTimeout(() => $('msg').hidden = true, 4000); };

async function api(action, payload, write) {
  let token = ''; try { token = localStorage.getItem(TOKEN) || ''; } catch (e) { /* bỏ qua */ }
  if (!token) { location.replace('../'); throw new Error('Cần đăng nhập.'); }
  const body = { action, token, payload };
  if (write) body.requestId = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
  let r;
  for (let i = 0; ; i++) {
    try { r = await (await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' })).json(); break; }
    catch (e) { if (i > 1) throw new Error('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'); await new Promise(ok => setTimeout(ok, 800 * (i + 1))); }
  }
  if (!r.ok) { const e = r.error || {}; if (e.code === 'AUTH' || e.code === 'MUST_CHANGE_PASSWORD') location.replace('../'); throw new Error(e.message || 'Có lỗi xảy ra.'); }
  return r.data;
}

const laCN = m => /CN ?\d|HĐTN/.test(m); /* giờ của GVCN: SHDC - CN1, SHL - CN 3, HĐTN 1, HĐTN 3-SH */
/* ---------- Nạp TKB và dữ liệu tháng ---------- */
function napTKB(k) {
  KB = k; T = k.T.map((x, i) => ({ ...x, i }));
  L = k.L.map(([g, b, t, p, s, lop, mon]) => ({ g, b, t, p, s, lop, mon, cn: laCN(mon), cc: !lop && !laCN(mon) }));
  by = {}; for (const l of L) (by[l.g + l.b + l.t] ??= []).push(l);
  day = {}; for (const x of T) day[x.i] = { bm: new Set([x.b, ...(x.x || [])]), mon: new Set(), nha: new Set() };
  for (const l of L) { day[l.g].nha.add(l.s); if (l.lop) day[l.g].mon.add(l.mon); }
}
const at = (g, b, t) => by[g + b + t] || [], khac = b => b == 'S' ? 'C' : 'S';
const cungMon = (g, m) => day[g].bm.has(MON[m]) || day[g].mon.has(m) && (MON[m] == 'GDĐP' || (GHEP[T[g].b] || []).includes(m));
const id = (n, l) => [n, l.b, l.p, l.g].join('|');
const nghi = (n, g, b) => (D.abs[n] || []).some(a => a.g == g && (a.b == 'N' || a.b == b));
const tim = n => { const k = bd(n); return T.find(x => bd(x.n) == k); };

function dungNgay(n) { /* gộp đơn đã duyệt + GV thêm tay; D.abs xếp người thêm SAU CÙNG lên ĐẦU, D.tay lưu theo thứ tự thêm */
  const o = new Map();
  for (const l of B.don || []) { if (n < l.tu || n > l.den) continue; const x = tim(l.n); if (!x) continue;
    const s = !(n == l.tu && l.b1 == 'PM'), c = !(n == l.den && l.b2 == 'AM'); if (!s && !c) continue;
    const b = s && c ? 'N' : s ? 'S' : 'C', cu = o.get(x.i); o.set(x.i, { g: x.i, b: cu && cu.b != b ? 'N' : b, don: true }); }
  for (const a of D.tay[n] || []) { const x = tim(a.n), co = x && o.get(x.i); if (co) co.l ||= a.l; else if (x && !a.d) o.set(x.i, { g: x.i, b: a.b, l: a.l }); }
  D.abs[n] = [...o.values()].reverse();
}
async function tai(n, cu) {
  const m = n.slice(0, 7); if (!cu && thangTai == m) { dungNgay(n); return; }
  /* tải trọn các tuần có ngày trong tháng, để đếm số tiết dạy thay trong tuần cho đủ */
  const cuoi = m + '-' + String(new Date(+m.slice(0, 4), +m.slice(5), 0).getDate()).padStart(2, '0');
  const r = await api('daythay.get', { tu: tuanCua(m + '-01')[0], den: tuanCua(cuoi)[6], tkb: !KB });
  if (r.tkb) napTKB(r.tkb); B = { ...B, ...r }; thangTai = m;
  D = { abs: {}, as: {}, tay: {} }; for (const x of r.nghi || []) D.tay[x.d] = x.ds;
  for (const a of r.phan) { const x = tim(a.ab), y = tim(a.g); if (x && y) D.as[[a.d, a.b, a.p, x.i].join('|')] = { g: y.i, t: a.t }; }
  dungNgay(n);
}

/* ---------- Ứng viên cho một tiết, xếp theo thứ tự ưu tiên ---------- */
function goiY(n,l){
  const t=thu(n), out=[], ban=new Set(), hnay={}, thg={}, tuan=demTuan(n);
  for(const k in D.as){const [d,b,p]=k.split('|'),a=D.as[k];
    if(d==n&&b==l.b&&p==l.p&&k!=id(n,l))ban.add(a.g);
    if(d==n&&b==l.b)hnay[a.g]=(hnay[a.g]||0)+1;
    if(d.slice(0,7)==n.slice(0,7))thg[a.g]=(thg[a.g]||0)+1}
  for(const x of T){
    if(x.q||x.i==l.g||!day[x.i].nha.size||ban.has(x.i)||nghi(n,x.i,l.b))continue;
    const buoi=at(x.i,l.b,t), kia=at(x.i,khac(l.b),t);
    if(buoi.some(y=>y.p==l.p&&!(l.cn&&y.cc)))continue;
    const cung=!l.cn&&cungMon(x.i,l.mon), o=buoi.some(y=>y.s==l.s), okia=kia.some(y=>y.s==l.s);
    let nh,ghi;
    if(o){nh=cung?1:2;ghi=cung?'cùng bộ môn':x.b}
    else if(!buoi.length&&okia){nh=cung?3:3.5;ghi='chỉ có tiết buổi '+BUOI[khac(l.b)].toLowerCase()}
    else if(!cung)continue;
    else if(buoi.length){nh=4;ghi='phải di chuyển từ '+SITE[buoi[0].s]}
    else if(kia.length){nh=4.5;ghi='phải di chuyển, chỉ có tiết buổi '+BUOI[khac(l.b)].toLowerCase()}
    else{nh=day[x.i].nha.has(l.s)?5:5.5;ghi='nghỉ chuyên môn'+(nh>5?', điểm trường khác':'')}
    const ps=buoi.filter(y=>y.s==l.s).map(y=>y.p), giua=ps.some(p=>p<l.p)&&ps.some(p=>p>l.p);
    if(o&&giua)ghi+=', trống giữa 2 tiết';
    if(o&&buoi.some(y=>y.s!=l.s))ghi+=', buổi này dạy 2 điểm trường';
    const sat=ps.length?Math.min(...ps.map(p=>Math.abs(p-l.p))):9, h=hnay[x.i]||0, w=tuan[x.i]||0;
    /* công bằng: đủ NGUONG tiết trong tuần thì xuống sau mọi người còn lại đang có mặt; còn lại ai ít hơn lên trước */
    const nhom=w>=NGUONG?Math.max(2,Math.floor(nh))+.9:nh;
    out.push({x,nh:nhom,ghi,w,loai:cung?'DT':'QG',k:[nhom,cung&&!day[x.i].mon.has(l.mon)?1:0,nh<3?w:-h,w,giua?0:sat,thg[x.i]||0]});
  }
  return out.sort((a,b)=>{for(let i=0;i<a.k.length;i++)if(a.k[i]!=b.k[i])return a.k[i]-b.k[i];return a.x.n.localeCompare(b.x.n,'vi')});
}
const can = n => { const t = thu(n); return L.filter(l => l.t == t && !l.cc && nghi(n, l.g, l.b)).sort((a, b) => (a.b < b.b ? 1 : a.b > b.b ? -1 : a.p - b.p)); };
const banTiet = (g, l, t) => { const x = at(g, l.b, t).find(y => y.p == l.p && !(l.cn && y.cc)); return x ? `<span class="qua">Đang có tiết ${esc(x.lop || x.mon)} theo TKB, cần đổi người</span>` : ''; };
const nd = l => l.cn ? 'Chủ nhiệm (' + l.mon + ')' : l.lop + ' · ' + l.mon;

function ve() {
  const n = $('ngay').value; if (!n) return; const ds = can(n), t = thu(n), Q = B.duocPhan;
  $('abs').innerHTML = (D.abs[n] || []).map((a, i) => `<div>${esc(ten(T[a.g]))}${a.don ? ` <span class="mut">${{ N: 'cả ngày', S: 'sáng', C: 'chiều' }[a.b]}, có đơn đã duyệt</span>&nbsp;` : Q ? `<select id="b${i}" data-i="${i}" aria-label="Buổi nghỉ">${[['N', 'Cả ngày'], ['S', 'Sáng'], ['C', 'Chiều']].map(([v, s]) => `<option value="${v}"${a.b == v ? ' selected' : ''}>${s}`).join('')}</select><button data-x="${i}" aria-label="Bỏ ${esc(T[a.g].n)}">✕</button>` : ''}</div>`).join('');
  const xong = ds.filter(l => D.as[id(n, l)]).length;
  $('tom').textContent = t > 6 ? 'Ngày này không có trong TKB (thứ 2 đến thứ 6).' : ds.length ? `Thứ ${t}, ${vn(n)}: ${ds.length} tiết cần người, đã phân ${xong}` : `Thứ ${t}, ${vn(n)}: ` + ((D.abs[n] || []).length ? 'GV nghỉ không có tiết nào cần thay.' : 'chưa có GV nghỉ.');
  const W = demTuan(n); $('auto').hidden = !Q || xong == ds.length; $('copy').hidden = $('copyE').hidden = !xong;
  let h = ''; const thieu = [];
  /* gom theo từng GV nghỉ: tên ở đầu khung, các tiết của người đó nằm bên trong */
  for (const v of t > 6 ? [] : D.abs[n] || []) { const cua = ds.filter(l => l.g == v.g), con = cua.filter(l => !D.as[id(n, l)]).length; let b = '';
    if (con) thieu.push([v.g, con]); h += `<section class="ng" id="ng${v.g}"><h2><span class="nhan">GV NGHỈ</span> ${esc(ten(T[v.g]))}<span class="phu">${{ N: 'Cả ngày', S: 'Buổi sáng', C: 'Buổi chiều' }[v.b]}, ${!cua.length ? 'không có tiết cần phân' : cua.length + ' tiết, ' + (con ? `<b class="qua">còn ${con} tiết chưa phân</b>` : 'đã phân đủ')}</span></h2>` + (Q ? `<label class="ly">Lý do nghỉ<input data-ly="${v.g}" value="${esc(v.l || '')}" maxlength="100" list="dsLy" enterkeyhint="done" autocomplete="off" placeholder="Ví dụ: Việc riêng gia đình"></label>` : v.l ? `<p class="ly">Lý do nghỉ: ${esc(v.l)}</p>` : '');
  for (const l of cua) { const k = id(n, l), a = D.as[k];
    if (b != l.b) { b = l.b; h += `<h3 class="bu">Buổi ${BUOI[b].toLowerCase()}</h3>`; }
    h += `<div class="ls"><div><h4>Tiết ${l.p}: ${esc(nd(l))}</h4><p class="mut">${SITE[l.s]}</p></div><div class="cs">`;
    if (a) h += `<div class="done ${a.t}d"><span class="tag ${a.t}">${NH[a.t]}</span><b>${esc(ten(T[a.g]))}</b>${W[a.g] >= NGUONG ? `<span class="qua">${W[a.g]} tiết trong tuần này</span>` : ''}${banTiet(a.g, l, t)}${Q ? `<button data-bo="${k}">Đổi người</button>` : ''}</div>`;
    else { const g = goiY(n, l), het = mo.has(k);
      h += g.length ? (het ? g : g.slice(0, 4)).map(c => `<button ${Q ? '' : 'disabled '}class="${c.loai}b${c.w >= NGUONG ? ' nhieu' : ''}" data-k="${k}" data-g="${c.x.i}" data-t="${c.loai}"><span class="tag ${c.loai}">${NH[c.loai]}</span> ${esc(ten(c.x))}<small>${esc(c.ghi)}</small>${c.w ? `<small class="${c.w >= NGUONG ? 'qua' : ''}">${c.w >= NGUONG ? 'Đã nhận ' + c.w + ' tiết tuần này, nên chọn người khác' : 'Tuần này đã nhận ' + c.w + ' tiết'}</small>` : ''}</button>`).join('') + (g.length > 4 ? `<button class="more" data-mo="${k}">${het ? 'Thu gọn' : 'Xem đủ ' + g.length + ' người'}</button>` : '') : '<div class="none">Chưa có người. Cần tự xử lý.</div>'; }
    h += '</div></div>'; }
    /* nghỉ cả ngày mà TKB chỉ có tiết một buổi: nói rõ để khỏi tưởng app sót */
    if (v.b == 'N' && cua.length) for (const x of ['S', 'C']) if (!cua.some(l => l.b == x)) h += `<p class="khongtiet">Buổi ${BUOI[x].toLowerCase()}: không có tiết theo TKB, không cần phân.</p>`;
    h += '</section>'; }
  const thua = Object.keys(D.as).filter(k => k.startsWith(n + '|') && !ds.some(l => id(n, l) == k));
  if (thua.length) h += `<h2>Đã phân nhưng không còn khớp TKB hiện tại</h2>` + thua.map(k => { const [, b, p, g] = k.split('|'); return `<div class="ls"><div><h4>${BUOI[b]}, tiết ${p}</h4><p class="mut">thay ${esc(ten(T[g]))}</p></div><div class="cs"><div class="none">${esc(ten(T[D.as[k].g]))} ${Q ? `<button data-bo="${k}">Bỏ phân tiết này</button>` : ''}</div></div></div>`; }).join('');
  $('ds').innerHTML = h;
  $('con').innerHTML = thieu.length ? '<span>Còn thiếu người, bấm để đến:</span>' + thieu.map(([g, c]) => `<button data-den="${g}">${esc(ten(T[g]))}: ${c} tiết ↓</button>`).join('') : '';
}
/* ---------- Lưu: hiện ngay, gửi máy chủ sau; lỗi thì tải lại dữ liệu thật ---------- */
let ton = [], dangGui = null, loiLuu = '', hen = 0; /* ton: việc chưa gửi xong, giữ đúng thứ tự */
function tinLuu() { const e = $('luuP2'), g = new Date().toTimeString().slice(0, 5); e.textContent = loiLuu ? `Chưa lưu được lúc ${g}. ${loiLuu}` : ton.length ? 'Đang lưu…' : `Đã lưu lúc ${g}`; e.className = loiLuu ? 'loi' : ton.length ? 'mut' : 'DT'; }
addEventListener('beforeunload', e => { if (ton.length || choLyDo) e.preventDefault(); });
addEventListener('online', () => guiTiep());
function gui(action, payload) { $('txt').hidden = true; ve(); ton.push([action, payload]); if (!loiLuu) tinLuu(); return guiTiep(); }
function guiTiep() { clearTimeout(hen); return dangGui ??= (async () => {
  let lai = !!loiLuu, hong = '';
  while (ton.length) {
    try { await api(...ton[0], true); ton.shift(); }
    catch (e) {
      if (/^Không kết nối/.test(e.message)) { loiLuu = 'Mất kết nối, app sẽ tự gửi lại. Đừng đóng trang này.'; tinLuu(); hen = setTimeout(guiTiep, 8000); return; }
      ton = []; lai = true; hong = e.message + ' Xem lại phân công bên dưới.'; bao(e.message);
    }
  }
  loiLuu = hong; tinLuu();
  if (lai) try { await tai($('ngay').value, true); ve(); } catch (x) { /* giữ màn hình */ }
})().finally(() => { dangGui = null; if (ton.length && !loiLuu) guiTiep(); }); }
const goi = k => { const [d, b, p, g] = k.split('|'), a = D.as[k], l = at(+g, b, thu(d)).find(y => y.p == p) || {}; return { d, b, p: +p, ab: T[g].n, g: a ? T[a.g].n : '', t: a ? a.t : '', lop: l.lop, mon: l.mon, s: l.s }; };
const luuPhan = ks => gui('daythay.save', { items: ks.map(goi) });
const den = g => $('ng' + g)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' });
$('con').onclick = e => { const g = e.target.closest('button')?.dataset.den; if (g) den(g); };
const xepTay = n => D.tay[n] = D.abs[n].filter(a => !a.don || a.l).map(a => ({ n: T[a.g].n, b: a.b, ...a.l && { l: a.l }, ...a.don && { d: 1 } })).reverse();
/* Lý do nghỉ: lưu khi ngừng gõ, không vẽ lại trang để khỏi mất chỗ đang gõ hoặc hụt cú bấm kế tiếp */
let choLyDo = null, henLyDo = 0;
function luuLyDo() { clearTimeout(henLyDo); const n = choLyDo; if (!n) return; choLyDo = null; ton.push(['daythay.nghi', { d: n, ds: xepTay(n) }]); if (!loiLuu) tinLuu(); guiTiep(); }
$('ds').oninput = e => { const g = e.target.dataset.ly; if (g == null) return; const n = $('ngay').value, a = D.abs[n].find(x => x.g == g); if (!a) return;
  a.l = e.target.value.trim(); $('txt').hidden = true; choLyDo = n; clearTimeout(henLyDo); henLyDo = setTimeout(luuLyDo, 900); };
$('ds').onchange = e => { if (e.target.dataset.ly != null) luuLyDo(); };
$('ds').onkeydown = e => { if (e.key == 'Enter' && e.target.dataset.ly != null) e.target.blur(); };
function luuNghi(n) { /* đổi danh sách nghỉ: bỏ luôn các tiết đã phân không còn hợp lệ */
  if (choLyDo == n) { choLyDo = null; clearTimeout(henLyDo); }
  xepTay(n);
  const ok = new Set(can(n).map(l => id(n, l))), bo = Object.keys(D.as).filter(k => k.startsWith(n + '|') && (!ok.has(k) || nghi(n, D.as[k].g, k.split('|')[1])));
  const mat = bo.filter(k => ok.has(k)); if (mat.length) bao(`${ten(T[D.as[mat[0]].g])} đang được phân ${mat.length} tiết trong ngày này. Đã bỏ ra, cần chọn người khác.`);
  for (const k of bo) delete D.as[k];
  if (bo.length) luuPhan(bo); gui('daythay.nghi', { d: n, ds: D.tay[n] });
}
$('ngay').onchange = async () => { luuLyDo(); $('txt').hidden = true; const n = $('ngay').value; if (!n) return; try { await tai(n); ve(); } catch (e) { bao(e.message); } };
$('abs').onchange = e => { const n = $('ngay').value; D.abs[n][e.target.dataset.i].b = e.target.value; luuNghi(n); };
$('abs').onclick = e => { const i = e.target.dataset.x; if (i == null) return; const n = $('ngay').value; D.abs[n].splice(i, 1); luuNghi(n); };
$('ds').onclick = e => { const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.bo) { delete D.as[d.bo]; luuPhan([d.bo]); } else if (d.mo) { mo.has(d.mo) ? mo.delete(d.mo) : mo.add(d.mo); ve(); } else if (d.k) { D.as[d.k] = { g: +d.g, t: d.t }; luuPhan([d.k]); const c = demTuan(d.k.slice(0, 10))[d.g]; if (c > NGUONG) bao(ten(T[d.g]) + ' đã nhận ' + c + ' tiết trong tuần này'); } };
$('auto').onclick = () => { const n = $('ngay').value, ks = []; let th = 0;
  const c = can(n).filter(l => !D.as[id(n, l)]).map(l => [l, goiY(n, l).filter(x => x.nh == 1).length]).sort((a, b) => a[1] - b[1]);
  for (const [l] of c) { const g = goiY(n, l)[0], k = id(n, l); if (g) { D.as[k] = { g: g.x.i, t: g.loai }; ks.push(k); } else th++; }
  luuPhan(ks); bao(th ? `Còn ${th} tiết chưa có người` : 'Đã xếp xong. Bấm "Đổi người" nếu cần.'); };
async function chep(s, loi) { $('txt').value = s; $('txt').hidden = false; $('txt').style.height = 'auto'; $('txt').style.height = Math.min($('txt').scrollHeight + 4, 520) + 'px'; try { await navigator.clipboard.writeText(s); bao(loi); } catch (e) { $('txt').select(); bao('Chọn và chép nội dung trong khung'); } }
/* Tin Zalo: gom theo từng GV nghỉ, chỉ dùng chữ (biểu tượng màu không hiện được trên một số máy) */
$('copy').onclick = () => { const n = $('ngay').value, ds = can(n); let s = `PHÂN CÔNG DẠY THAY\nThứ ${thu(n)}, ngày ${vn(n)}\n`;
  for (const g of new Set(ds.map(l => l.g))) { const ly = D.abs[n].find(a => a.g == g)?.l; s += `\nGV NGHỈ: ${ten(T[g])}${ly ? ` (${ly})` : ''}\n`; let nhom = '';
    for (const l of ds.filter(l => l.g == g)) { const a = D.as[id(n, l)], m = `Buổi ${BUOI[l.b].toLowerCase()} - ${SITE[l.s]}:`; if (m != nhom) { nhom = m; s += m + '\n'; }
      s += `- Tiết ${l.p}, ${l.cn ? 'giờ chủ nhiệm' : 'lớp ' + l.lop + ' (' + l.mon + ')'}: ` + (a ? `${ten(T[a.g])} - ${a.t == 'DT' ? 'Dạy thay' : 'Quản giờ'}` : 'CHƯA CÓ NGƯỜI') + '\n'; } }
  chep(s, 'Đã chép, dán vào Zalo là được'); };
$('copyE').onclick = () => { const n = $('ngay').value; let s = 'Ngày | Lớp | Môn học | Tiết | Buổi | GV dạy thay\n', g = -1;
  for (const l of can(n).filter(l => D.as[id(n, l)] && l.lop).sort((a, b) => a.g - b.g)) { if (g != l.g) { g = l.g; s += `\nGV nghỉ: ${T[g].n}\n`; }
    const m = MON[l.mon]; s += [vn(n), l.lop, TENMON[m] || m, l.p, BUOI[l.b], T[D.as[id(n, l)].g].n].join(' | ') + '\n'; }
  chep(s, 'Đã chép theo thứ tự cột của vnEdu'); };
$('tim').oninput = () => { const q = bd($('tim').value).split(' ').filter(Boolean), co = (D.abs[$('ngay').value] || []).map(a => a.g);
  const r = q.length ? T.filter(x => !co.includes(x.i) && q.every(w => bd(x.n + ' ' + x.k + ' ' + x.b).split(/[\s.()]+/).some(y => y.startsWith(w)))).slice(0, 12) : [];
  $('sg').hidden = !q.length; $('sg').innerHTML = r.map(x => `<button data-g="${x.i}">${esc(ten(x))} <span class="mut">${esc(x.b)}</span></button>`).join('') || '<p class="mut" style="padding:12px">Không tìm thấy</p>'; };
$('tim').onkeydown = e => { if (e.key == 'Enter') { e.preventDefault(); $('sg').querySelector('button')?.click(); } if (e.key == 'Escape') $('sg').hidden = true; };
$('sg').onclick = e => { const b = e.target.closest('button'); if (!b) return; const n = $('ngay').value; (D.abs[n] ??= []).unshift({ g: +b.dataset.g, b: 'N' }); $('tim').value = ''; $('sg').hidden = true; $('tim').blur(); luuNghi(n); setTimeout(() => den(b.dataset.g), 350); /* chờ bàn phím điện thoại đóng */ };
document.addEventListener('click', e => { if (!e.target.closest('.find')) $('sg').hidden = true; });

function veTrong(){const t=+$('fT').value,b=$('fB').value,s=$('fS').value,m=$('fM').value;
  const co=T.filter(x=>!x.q&&at(x.i,b,t).some(l=>l.s==s)&&(!m||day[x.i].bm.has(m)));
  const max=Math.max(0,...L.filter(l=>l.t==t&&l.b==b&&l.s==s&&l.lop).map(l=>l.p));
  $('fr').innerHTML=max?Array.from({length:max},(_,i)=>{const p=i+1,r=co.filter(x=>!at(x.i,b,t).some(l=>l.p==p)),g={};for(const x of r)(g[m||x.b]??=[]).push(x);
    return `<div class="fr"><h3>Tiết ${p}: ${r.length} người trống</h3><dl>${Object.keys(g).sort((a,b)=>a.localeCompare(b,'vi')).map(k=>`<dt>${esc(k)}</dt><dd>${g[k].map(x=>esc(ten(x))).join(', ')}</dd>`).join('')}</dl></div>`}).join(''):'<p class="none" style="margin-top:10px">Buổi này không có tiết học ở điểm trường đã chọn.</p>'}
for(const i of['fT','fB','fS','fM'])$(i).onchange=veTrong;
/* ---------- Thống kê theo tuần / tháng: người nghỉ và người dạy thay ---------- */
const kyTK = () => { const n = $('mocTK').value; if ($('kieuTK').value == 'T') return tuanCua(n); const m = n.slice(0, 7), c = new Date(+m.slice(0, 4), +m.slice(5), 0).getDate(); return Array.from({ length: c }, (_, i) => m + '-' + String(i + 1).padStart(2, '0')); };
function veTK() {
  const ky = kyTK(), co = new Set(ky), theoTuan = $('kieuTK').value == 'T', c = {}, v = {};
  $('tenKy').textContent = theoTuan ? `Tuần từ ${vn(ky[0])} đến ${vn(ky[6])}` : `Tháng ${ky[0].slice(5, 7)}/${ky[0].slice(0, 4)}`;
  for (const k in D.as) if (co.has(k.slice(0, 10))) { const a = D.as[k]; (c[a.g] ??= { DT: 0, QG: 0 })[a.t]++; }
  for (const n of ky) { if (thu(n) > 6) continue; dungNgay(n); const ds = can(n);
    for (const a of D.abs[n]) { const x = v[a.g] ??= { ng: [], tiet: 0, thay: 0 }, cua = ds.filter(l => l.g == a.g); x.ng.push(vn(n).slice(0, 5) + { N: '', S: ' (sáng)', C: ' (chiều)' }[a.b]); x.tiet += cua.length; x.thay += cua.filter(l => D.as[id(n, l)]).length; } }
  const theo = (a, b) => T[a].n.localeCompare(T[b].n, 'vi');
  const N = Object.entries(v).sort((a, b) => b[1].tiet - a[1].tiet || theo(a[0], b[0])), R = Object.entries(c).sort((a, b) => b[1].DT + b[1].QG - a[1].DT - a[1].QG || theo(a[0], b[0]));
  const tong = (r, f) => r.reduce((s, x) => s + f(x[1]), 0);
  $('bang').innerHTML = `<h2>Giáo viên nghỉ (${N.length})</h2>` + (N.length ? `<table><thead><tr><th>Giáo viên</th><th>Ngày nghỉ</th><th class="r">Tiết nghỉ</th><th class="r">Đã có người</th></tr></thead><tbody>${N.map(([g, x]) => `<tr><td>${esc(ten(T[g]))}</td><td>${x.ng.join(', ')}</td><td class="r">${x.tiet}</td><td class="r${x.thay < x.tiet ? ' qua' : ''}">${x.thay}/${x.tiet}</td></tr>`).join('')}<tr class="tong"><td>Cộng</td><td></td><td class="r">${tong(N, x => x.tiet)}</td><td class="r">${tong(N, x => x.thay)}/${tong(N, x => x.tiet)}</td></tr></tbody></table>` : '<p class="mut">Không có ai nghỉ.</p>')
    + `<h2>Giáo viên dạy thay (${R.length})</h2>` + (R.length ? `<table><thead><tr><th>Giáo viên</th><th class="r DT">Dạy thay</th><th class="r QG">Quản giờ</th><th class="r">Tổng</th></tr></thead><tbody>${R.map(([g, x]) => { const t = x.DT + x.QG, q = theoTuan && t >= NGUONG; return `<tr><td>${esc(ten(T[g]))}${q ? '<br><span class="qua">Đã đủ ' + t + ' tiết, nên phân người khác</span>' : ''}</td><td class="r">${x.DT}</td><td class="r">${x.QG}</td><td class="r${q ? ' qua' : ''}">${t}</td></tr>`; }).join('')}<tr class="tong"><td>Cộng</td><td class="r">${tong(R, x => x.DT)}</td><td class="r">${tong(R, x => x.QG)}</td><td class="r">${tong(R, x => x.DT + x.QG)}</td></tr></tbody></table>` : '<p class="mut">Chưa phân tiết nào.</p>');
}
async function doiMoc(n) { if (!n) return; $('mocTK').value = n; if (n.slice(0, 7) != thangTai) { try { await tai(n); $('ngay').value = n; ve(); } catch (e) { bao(e.message); return; } } veTK(); }
$('mocTK').onchange = () => doiMoc($('mocTK').value);
$('kieuTK').onchange = veTK;
const buocTK = h => { const n = $('mocTK').value; if ($('kieuTK').value == 'T') return doiMoc(cong(n, 7 * h)); const d = new Date(+n.slice(0, 4), +n.slice(5, 7) - 1 + h, 1, 12); doiMoc(iso(d)); };
$('truocTK').onclick = () => buocTK(-1); $('sauTK').onclick = () => buocTK(1);

/* ---------- Cài đặt (quản trị): đọc TKB Word, chọn tổ phó ---------- */
async function giaiNen(buf, tenTep) {
  const u = new Uint8Array(buf), v = new DataView(buf); let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) != 0x06054b50) e--;
  if (e < 0) throw new Error('File không phải Word .docx');
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i--;) { const nl = v.getUint16(p + 28, true), n = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
    if (n == tenTep) { const kieu = v.getUint16(p + 10, true), sz = v.getUint32(p + 20, true), o = v.getUint32(p + 42, true), q = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true), x = u.slice(q, q + sz);
      return kieu ? new Response(new Blob([x]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(x); }
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
  throw new Error('File Word bị lỗi');
}
/* Khóa so tên viết tắt: bỏ qua dấu chấm, khoảng trắng, "Cô"/"C.", "Thầy"/"Th"/"T.", và cách đặt dấu (Thuỷ = Thủy) */
const khoaTen = g => { const t = g.normalize('NFC').trim(), m = t.match(/^(Cô|Co|Thầy|Thay|Th|C|T)(?=[\s.])[\s.]*(.*)$/i) || [0, '', t]; const c = m[1] ? (/^c/i.test(m[1]) ? 'c' : 't') : '';
  const x = m[2].normalize('NFD').replace(/[\s.]/g, '').toLowerCase(), thanh = x.match(/[\u0300\u0301\u0303\u0309\u0323]/g) || []; return c + ':' + x.replace(/[\u0300\u0301\u0303\u0309\u0323]/g, '').normalize('NFC') + thanh.join(''); };
const lech = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let tr = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const c = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, tr + (a[i - 1] != b[j - 1])); tr = c; } } return d[b.length]; };
function docTKB(xml) { /* mỗi bảng là TKB của một GV */
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', d = new DOMParser().parseFromString(xml, 'application/xml');
  const con = (e, t) => [...e.children].filter(c => c.localName == t), out = [], chu = c => [...c.getElementsByTagNameNS(W, 'p')].map(p => [...p.getElementsByTagNameNS(W, 't')].map(t => t.textContent).join('')).join(' ').normalize('NFC').replace(/\s+/g, ' ').trim();
  out.gv = new Set(); out.dau = '';
  for (const tb of d.getElementsByTagNameNS(W, 'tbl')) { let gv = '', buoi = '', hdr = null, tiet = 0;
    for (const tr of con(tb, 'tr')) { let col = 0; const cs = []; const pr = con(tr, 'trPr')[0], gb = pr && con(pr, 'gridBefore')[0]; if (gb) col = +gb.getAttributeNS(W, 'val');
      for (const tc of con(tr, 'tc')) { const q = con(tc, 'tcPr')[0], sp = q && con(q, 'gridSpan')[0], w = sp ? +sp.getAttributeNS(W, 'val') : 1; cs.push([col, w, chu(tc)]); col += w; }
      if (out.dau.length < 400 && !buoi) out.dau += ' ' + cs.map(c => c[2]).join(' ');
      const g = cs.find(c => /^Giáo viên /.test(c[2])); if (g && !gv) gv = g[2].slice(10).trim();
      const bu = cs.find(c => /^Buổi (sáng|chiều)/i.test(c[2])); if (bu) { buoi = /sáng/i.test(bu[2]) ? 'S' : 'C'; hdr = null; continue; }
      if (cs.some(c => /^THỨ \d/.test(c[2]))) { hdr = {}; tiet = 0; for (const [c, w, s] of cs) if (/^THỨ \d/.test(s)) for (let i = 0; i < w; i++) hdr[c + i] = +s.slice(4); continue; }
      if (!hdr || !buoi) continue; tiet++; const co = new Set();
      for (const [c, , s] of cs) { const t = hdr[c]; if (s && t && !co.has(t)) { co.add(t); out.push({ gv, b: buoi, t, p: tiet, s }); } } }
    if (gv) out.gv.add(gv); }
  /* điểm trường: xem đuôi tên lớp (8C1 là PH1, 8C2 là PH2, 8C là Điểm chính), không dựa vào tên file */
  const dem = { DC: 0, PH1: 0, PH2: 0 }; for (const x of out) { const m = x.s.match(/^\d[A-Z](\d?) - /); if (m) dem[{ '': 'DC', 1: 'PH1', 2: 'PH2' }[m[1]] || 'DC']++; }
  out.site = Object.keys(dem).sort((a, b) => dem[b] - dem[a])[0]; for (const x of out) x.site = out.site;
  return out;
}
/* ---------- Thay TKB: chọn file, xem trước, bấm Lưu (bản cũ bị xóa) ---------- */
$('thayT').onclick = () => $('fT3').click();
$('huyT').onclick = () => { cho = {}; choK = null; $('ghep').textContent = $('nhacT').textContent = ''; $('tenM').value = ''; $('khungT').hidden = true; };
let cho = {}, choK = null;
const khoaCu = () => { const m = new Map(); for (const [a, b] of Object.entries(KB?.ten2 || {})) { const [g, st] = a.split('@'); m.set(khoaTen(g) + (st ? '@' + st : ''), b); } return m; };
$('fT3').onchange = async () => { const loi = [];
  for (const f of [...$('fT3').files]) { try {
      if (f.name.endsWith('.json')) { const k = JSON.parse(await f.text()); if (!k.T || !k.L) throw new Error('không đúng file dữ liệu'); choK = k; cho = {}; $('tenM').value = k.ten || ''; continue; }
      if (!KB) throw new Error('cần nạp dữ liệu ban đầu trước');
      const x = docTKB(await giaiNen(await f.arrayBuffer(), 'word/document.xml')); if (!x.length) throw new Error('không đọc được tiết nào');
      x.file = f.name; cho[x.site] = x; choK = null;
      const la = x.dau.match(/L[ẦầAa][Nn]\s*(\d+)/), ng = x.dau.match(/Áp dụng từ ngày\s*(\d+)\s*tháng\s*(\d+)\s*năm\s*(\d+)/i);
      if (la || ng) $('tenM').value = ['TKB' + (la ? ' lần ' + la[1] : ''), ng ? 'áp dụng từ ' + ng[1] + '/' + ng[2] + '/' + ng[3] : ''].filter(Boolean).join(', ');
    } catch (e) { loi.push(f.name + ': ' + (e.message || 'không đọc được')); } }
  $('fT3').value = ''; hienGhep(loi); };
function hienGhep(loi = []) {
  $('khungT').hidden = false; $('xongT').textContent = '';
  const du = Object.keys(SITE).filter(s => cho[s]), thieu = Object.keys(SITE).filter(s => !cho[s]);
  const bang = choK ? `<p>${choK.T.length} GV, ${choK.L.length} tiết</p>` : Object.keys(SITE).map(s => `<li>${SITE[s]}: ${cho[s] ? `<b class="DT">đã nhận</b> ${cho[s].gv.size} GV, ${cho[s].length} ô có tiết <span class="mut">(${esc(cho[s].file)})</span>` : '<b class="qua">chưa chọn file</b>'}</li>`).join('');
  const cu = khoaCu(), moi = new Map(); for (const s of du) for (const g of cho[s].gv) if (!cu.has(khoaTen(g) + '@' + s) && !cu.has(khoaTen(g))) moi.set(khoaTen(g), g);
  const doan = k => { let t = '', b = 3; for (const [a, n] of cu) { const x = lech(k, a.split('@')[0]); if (x < b && a[0] == k[0]) { b = x; t = n; } } return b <= 2 && k.length > 5 ? t : ''; };
  const ds = KB ? [...KB.T].sort((a, b) => a.n.split(' ').pop().localeCompare(b.n.split(' ').pop(), 'vi')) : [];
  $('ghep').innerHTML = loi.map(x => `<p class="qua">${esc(x)}</p>`).join('') + `<ul class="tt">${bang}</ul>` + (moi.size ? `<p><b>${moi.size} tên viết khác lần trước.</b> Kiểm tra app ghép đúng người chưa, hoặc chọn lại:</p>` : '') + [...moi].map(([k, g], i) => { const d = doan(k); return `<label>TKB ghi "${esc(g)}"${d ? ' (app đoán, thầy xem lại)' : ''}<select id="m${i}" data-g="${esc(g)}" data-k="${esc(k)}"><option value="">Chọn người…</option><option value="+">GV mới (nhập bên dưới)</option>${ds.map(x => `<option${x.n == d ? ' selected' : ''}>${esc(x.n)}</option>`).join('')}</select><span class="bar" id="h${i}" hidden><input id="n${i}" placeholder="Họ tên GV mới" aria-label="Họ tên GV mới"><select id="c${i}" aria-label="Xưng hô"><option>Cô<option>Thầy</select><select id="k${i}" aria-label="Bộ môn">${BOMON.map(b => `<option>${esc(b)}`).join('')}</select></span></label>`; }).join('');
  for (const e of $('ghep').querySelectorAll('select[data-g]')) e.onchange = () => { $('h' + e.id.slice(1)).hidden = e.value != '+'; };
  $('nhacT').textContent = choK || !thieu.length ? (KB ? `Đã đủ file. Khi bấm Lưu, "${KB.ten}" sẽ bị xóa và thay bằng bản mới này.` : 'Đã đủ file. Bấm Lưu để áp dụng.') : du.length ? 'Còn thiếu: ' + thieu.map(s => SITE[s]).join(', ') + '. Chọn thêm file, các file đã nhận vẫn được giữ.' : '';
}
$('luuT').onclick = async () => { const nut = $('luuT'), cu0 = KB?.ten;
  try {
    let k = choK; const thieu = Object.keys(SITE).filter(s => !cho[s]);
    if (!k) { if (thieu.length == 3) throw new Error('Chưa chọn file nào. Bấm "Thay thời khóa biểu" và chọn 3 file TKB trước.'); if (thieu.length) throw new Error('Còn thiếu file của: ' + thieu.map(s => SITE[s]).join(', '));
      k = { T: KB.T.map(x => ({ ...x })), L: [], ten2: { ...KB.ten2 } }; const cu = khoaCu();
      for (const e of $('ghep').querySelectorAll('select[data-g]')) { const i = e.id.slice(1), g = e.dataset.g; let v = e.value; if (!v) throw new Error('Chưa chọn người cho "' + g + '"');
        if (v == '+') { v = $('n' + i).value.normalize('NFC').replace(/\s+/g, ' ').trim(); if (!v) throw new Error('Chưa nhập họ tên cho "' + g + '"'); if (!k.T.some(x => x.n == v)) k.T.push({ n: v, k: g, c: $('c' + i).value, b: $('k' + i).value, q: 0 }); }
        k.ten2[g] = v; cu.set(e.dataset.k, v); }
      const vt = new Map(k.T.map((x, i) => [x.n, i])), co = new Set(), o = new Map();
      for (const s of Object.keys(SITE)) for (const x of cho[s]) { if (/^Nghỉ CM/i.test(x.s)) continue; const q = khoaTen(x.gv), m = x.s.match(/^(\d[A-Z](\d?)) - (.*)$/), n = cu.get(q + '@' + s) || cu.get(q), g = vt.get(n);
        if (g == null) throw new Error('Không nhận ra GV "' + x.gv + '"');
        const l = [g, x.b, x.t, x.p, m ? { '': 'DC', 1: 'PH1', 2: 'PH2' }[m[2]] || s : s, m ? m[1] : '', m ? m[3] : x.s], j = JSON.stringify(l); if (co.has(j)) continue; co.add(j); k.L.push(l);
        const c = [g, x.b, x.t, x.p].join('|'); if (m) { if (o.has(c)) throw new Error(`${n} bị trùng giờ: thứ ${x.t}, ${BUOI[x.b].toLowerCase()} tiết ${x.p}, vừa ${o.get(c)} vừa ${m[1]}. Có thể ghép nhầm tên hai người.`); o.set(c, m[1]); } }
      const la = [...new Set(k.L.filter(l => l[5] && !MON[l[6]]).map(l => l[6]))]; if (la.length) throw new Error('Có tên môn lạ, app chưa biết thuộc bộ môn nào: ' + la.join(', ')); }
    k.ten = $('tenM').value.trim(); if (!k.ten) throw new Error('Nhập tên thời khóa biểu trước khi lưu.');
    nut.disabled = true; nut.textContent = 'Đang lưu…'; await api('daythay.tkb', { tkb: k }, true); napTKB(k); await tai($('ngay').value, true);
    cho = {}; choK = null; $('ghep').textContent = ''; $('nhacT').textContent = ''; $('tenM').value = ''; mienTKB(); veQuyen(); ve(); $('phan').hidden = true; $('khungT').hidden = true; $('xongT').textContent = cu0 && cu0 != k.ten ? `Đã thay xong. Đang dùng ${k.ten}; ${cu0} đã xóa.` : `Đã lưu ${k.ten}.`; bao('Đã lưu ' + k.ten);
  } catch (e) { $('nhacT').textContent = e.message; bao(e.message); }
  nut.disabled = false; nut.textContent = 'Lưu thời khóa biểu'; };
function mienTKB() { $('thayT').textContent = KB ? 'Thay thời khóa biểu' : 'Chọn file thời khóa biểu'; $('tenT').textContent = 'Trường THCS Nghĩa Lộc' + (KB ? ', ' + KB.ten : ''); $('ttT').textContent = KB ? `Đang dùng: ${KB.ten} (${new Set(KB.L.map(l => l[0])).size} GV, ${KB.L.length} tiết)` : 'Chưa có thời khóa biểu.'; $('fM').length = 1; $('fM').insertAdjacentHTML('beforeend', [...new Set(T.map(x => x.b))].sort((a, b) => a.localeCompare(b, 'vi')).map(x => `<option>${esc(x)}`).join('')); }
const demQ = () => { const c = [...$('dsP').querySelectorAll('input:checked')].map(x => x.dataset.n); $('demQ').textContent = c.length ? `Đang chọn ${c.length} người: ${c.join(', ')}` : 'Chưa chọn ai.'; };
function veQuyen() { $('dsP').innerHTML = [...B.nguoi].sort((a, b) => (b.tt - a.tt) || a.n.localeCompare(b.n, 'vi')).map(x => `<label><input type="checkbox" value="${esc(x.id)}" data-n="${esc(x.n)}"${B.quyen.includes(x.id) ? ' checked' : ''}><span>${esc(x.n)}${x.tt ? ' <span class="mut">(Tổ trưởng)</span>' : ''}</span></label>`).join(''); demQ();
  const co = new Set(B.nguoi.map(x => bd(x.n))), la = KB ? KB.T.filter(x => !co.has(bd(x.n))) : []; $('khop').hidden = !la.length;
  const du = B.nguoi.filter(u => !KB || !tim(u.n)).sort((a, b) => a.n.localeCompare(b.n, 'vi'));
  $('dsK').innerHTML = la.map((x, i) => `<label>${esc(ten(x))} (${esc(x.b)}, TKB ghi "${esc(x.k)}")<select id="g${i}" data-cu="${esc(x.n)}"><option value="">Chưa ghép</option>${du.map(u => `<option>${esc(u.n)}</option>`).join('')}</select></label>`).join(''); }
$('dsP').onchange = demQ;
$('locQ').oninput = () => { const q = bd($('locQ').value); for (const l of $('dsP').children) l.hidden = !bd(l.textContent).includes(q); };
const quyenHien = () => { document.querySelector('.find').hidden = !B.duocPhan; };
$('luuP').onclick = async () => { try { const r = await api('daythay.quyen', { ids: [...$('dsP').querySelectorAll('input:checked')].map(x => x.value) }, true); await tai($('ngay').value, true); quyenHien(); veQuyen(); ve(); bao('Đã cấp quyền cho ' + r.quyen.length + ' người'); } catch (e) { bao(e.message); } };
$('luuK').onclick = async () => { try { const doi = {}; for (const s of $('dsK').querySelectorAll('select')) if (s.value) doi[s.dataset.cu] = s.value; const v = Object.values(doi); if (!v.length) throw new Error('Chưa chọn tài khoản nào để ghép.'); if (new Set(v).size < v.length) throw new Error('Một tài khoản đang được ghép cho 2 GV.');
  const k = { ...KB, T: KB.T.map(x => doi[x.n] ? { ...x, n: doi[x.n] } : x), ten2: Object.fromEntries(Object.entries(KB.ten2).map(([a, b]) => [a, doi[b] || b])) };
  await api('daythay.tkb', { tkb: k }, true); napTKB(k); await tai($('ngay').value, true); veQuyen(); ve(); bao('Đã ghép ' + v.length + ' GV'); } catch (e) { bao(e.message); } };

const mucs = ['phan', 'trong', 'tk', 'cd'];
document.querySelector('nav').onclick = e => { const v = e.target.dataset.v; if (!v) return; for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-selected', b.dataset.v == v); for (const m of mucs) $(m).hidden = m != v;
  if (v == 'trong') { const t = thu($('ngay').value); if (t < 7) $('fT').value = t; veTrong(); } if (v == 'tk') { $('mocTK').value = $('ngay').value; veTK(); } };
if (ENV === 'PROD') { /* menu dọc dùng chung trên máy tính */
  const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = '../css/sidenav.css';
  const s = document.createElement('script'); s.src = '../js/sidenav.js'; s.onload = () => { try { window.QLNTSide.mount({ active: 'daythay', base: '../' }); } catch (e) { /* bỏ qua */ } };
  c.onload = () => document.body.append(s); document.head.append(c); } /* có kiểu rồi mới gắn menu, khỏi bị nháy */
(async () => {
  const d = new Date(); if (d.getHours() >= 17) d.setDate(d.getDate() + 1); while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() + 1); $('ngay').value = iso(d);
  try { await tai($('ngay').value, true); } catch (e) { $('cho').textContent = e.message; return; }
  $('cho').hidden = true;
  if (!B.xem) { document.querySelector('nav').hidden = true; $('rieng').hidden = false;
    $('dsR').innerHTML = B.phan.filter(a => a.d.slice(0, 7) == thangTai).sort((a, b) => a.d + a.b < b.d + b.b ? -1 : 1).map(a => `<div class="ls"><div><h3>${vn(a.d)}, ${BUOI[a.b].toLowerCase()} tiết ${a.p}</h3></div><div><span class="tag ${a.t}">${NH[a.t]}</span> ${esc(a.lop || 'Giờ chủ nhiệm')} ${esc(a.lop ? a.mon : '')}, ${SITE[a.s] || ''}<p class="mut">thay ${esc(a.ab)}</p></div></div>`).join('') || '<p class="mut">Tháng này thầy/cô chưa được phân tiết nào.</p>'; return; }
  mienTKB(); quyenHien();
  if (B.quanTri) { document.querySelector('[data-v=cd]').hidden = false; veQuyen(); }
  if (!KB) { if (B.quanTri) document.querySelector('[data-v=cd]').click(); else { $('cho').hidden = false; $('cho').textContent = 'Chưa có thời khóa biểu. Nhờ quản trị viên nạp trong mục Cài đặt.'; } return; }
  $('phan').hidden = false; ve();
})();
/*TEST*/
});
