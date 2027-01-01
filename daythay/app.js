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
/* Tổ: chỉ phân, xóa cho GV nghỉ thuộc tổ mình; BGH được cấp quyền và quản trị làm được mọi tổ. Máy chủ kiểm tra lại. */
const TENTO = { XH: 'KHXH', TN: 'KHTN', NK: 'Năng khiếu' }, toCua = g => (B.to || {})[T[g].n] || '', toToi = () => { const x = tim(B.me); return x ? toCua(x.i) : ''; };
const quyenG = g => !!B.duocPhan && (B.moiTo || !!toCua(g) && toCua(g) == toToi()), quyenN = n => { if (B.moiTo) return !!B.duocPhan; const x = tim(n); return !!x && quyenG(x.i); };
const tenTo = g => TENTO[toCua(g)] ? 'Tổ ' + TENTO[toCua(g)] : 'Chưa xếp tổ';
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
  const n = $('ngay').value; if (!n) return; const ds = can(n), t = thu(n), cuaToi = ds.filter(l => quyenG(l.g));
  $('toP').textContent = !B.duocPhan || B.moiTo ? '' : toToi() ? `Thầy/cô phân cho GV nghỉ của tổ ${TENTO[toToi()]}. GV tổ khác do tổ đó phân, ở đây chỉ xem.` : 'Thầy/cô chưa được xếp tổ nên chưa phân được. Nhờ quản trị viên xếp trong Cài đặt.';
  $('abs').innerHTML = (D.abs[n] || []).map((a, i) => `<div>${esc(ten(T[a.g]))}${a.don ? ` <span class="mut">${{ N: 'cả ngày', S: 'sáng', C: 'chiều' }[a.b]}, có đơn đã duyệt</span>&nbsp;` : quyenG(a.g) ? `<select id="b${i}" data-i="${i}" aria-label="Buổi nghỉ">${[['N', 'Cả ngày'], ['S', 'Sáng'], ['C', 'Chiều']].map(([v, s]) => `<option value="${v}"${a.b == v ? ' selected' : ''}>${s}`).join('')}</select><button data-x="${i}" aria-label="Bỏ ${esc(T[a.g].n)}">✕</button>` : ` <span class="mut">${{ N: 'cả ngày', S: 'sáng', C: 'chiều' }[a.b]}</span>&nbsp;`}</div>`).join('');
  const xong = ds.filter(l => D.as[id(n, l)]).length;
  $('tom').textContent = t > 6 ? 'Ngày này không có trong TKB (thứ 2 đến thứ 6).' : ds.length ? `Thứ ${t}, ${vn(n)}: ${ds.length} tiết cần người, đã phân ${xong}` : `Thứ ${t}, ${vn(n)}: ` + ((D.abs[n] || []).length ? 'GV nghỉ không có tiết nào cần thay.' : 'chưa có GV nghỉ.');
  const W = demTuan(n); $('auto').hidden = !cuaToi.some(l => !D.as[id(n, l)]); $('copy').hidden = $('copyE').hidden = $('taoAnh').hidden = !(B.duocPhan && !B.moiTo ? cuaToi : ds).some(l => D.as[id(n, l)]);
  let h = ''; const thieu = [];
  /* gom theo từng GV nghỉ: tên ở đầu khung, các tiết của người đó nằm bên trong */
  for (const v of t > 6 ? [] : D.abs[n] || []) { const cua = ds.filter(l => l.g == v.g), con = cua.filter(l => !D.as[id(n, l)]).length, Q = quyenG(v.g); let b = '';
    if (con && Q) thieu.push([v.g, con]); h += `<section class="ng" id="ng${v.g}"><h2><span class="nhan">GV NGHỈ</span> ${esc(ten(T[v.g]))} <span class="mut">${esc(tenTo(v.g))}</span><span class="phu">${{ N: 'Cả ngày', S: 'Buổi sáng', C: 'Buổi chiều' }[v.b]}, ${!cua.length ? 'không có tiết cần phân' : cua.length + ' tiết, ' + (con ? `<b class="qua">còn ${con} tiết chưa phân</b>` : 'đã phân đủ')}</span></h2>` + (Q ? `<label class="ly">Lý do nghỉ<input data-ly="${v.g}" value="${esc(v.l || '')}" maxlength="100" list="dsLy" enterkeyhint="done" autocomplete="off" placeholder="Ví dụ: Việc riêng gia đình"></label>` : v.l ? `<p class="ly">Lý do nghỉ: ${esc(v.l)}</p>` : '');
  for (const l of cua) { const k = id(n, l), a = D.as[k];
    if (b != l.b) { b = l.b; h += `<h3 class="bu">Buổi ${BUOI[b].toLowerCase()}</h3>`; }
    h += `<div class="ls"><div><h4>Tiết ${l.p}: ${esc(nd(l))}</h4><p class="mut">${SITE[l.s]}</p></div><div class="cs">`;
    if (a) h += `<div class="done ${a.t}d"><span class="tag ${a.t}">${NH[a.t]}</span><b>${esc(ten(T[a.g]))}</b>${W[a.g] >= NGUONG ? `<span class="qua">${W[a.g]} tiết trong tuần này</span>` : ''}${banTiet(a.g, l, t)}${Q ? `<button data-bo="${k}">Đổi người</button>` : ''}</div>`;
    else if (!Q) h += `<div class="cho">Chưa phân${B.duocPhan ? `, chờ ${esc(tenTo(v.g).replace('Tổ', 'tổ'))} phân` : ''}</div>`;
    else { const g = goiY(n, l), het = mo.has(k);
      h += g.length ? (het ? g : g.slice(0, 4)).map(c => `<button class="${c.loai}b${c.w >= NGUONG ? ' nhieu' : ''}" data-k="${k}" data-g="${c.x.i}" data-t="${c.loai}"><span class="tag ${c.loai}">${NH[c.loai]}</span> ${esc(ten(c.x))}<small>${esc(c.ghi)}</small>${c.w ? `<small class="${c.w >= NGUONG ? 'qua' : ''}">${c.w >= NGUONG ? 'Đã nhận ' + c.w + ' tiết tuần này, nên chọn người khác' : 'Tuần này đã nhận ' + c.w + ' tiết'}</small>` : ''}</button>`).join('') + (g.length > 4 ? `<button class="more" data-mo="${k}">${het ? 'Thu gọn' : 'Xem đủ ' + g.length + ' người'}</button>` : '') : '<div class="none">Chưa có người. Cần tự xử lý.</div>'; }
    h += '</div></div>'; }
    /* nghỉ cả ngày mà TKB chỉ có tiết một buổi: nói rõ để khỏi tưởng app sót */
    if (v.b == 'N' && cua.length) for (const x of ['S', 'C']) if (!cua.some(l => l.b == x)) h += `<p class="khongtiet">Buổi ${BUOI[x].toLowerCase()}: không có tiết theo TKB, không cần phân.</p>`;
    h += '</section>'; }
  const thua = Object.keys(D.as).filter(k => k.startsWith(n + '|') && !ds.some(l => id(n, l) == k));
  if (thua.length) h += `<h2>Đã phân nhưng không còn khớp TKB hiện tại</h2>` + thua.map(k => { const [, b, p, g] = k.split('|'); return `<div class="ls"><div><h4>${BUOI[b]}, tiết ${p}</h4><p class="mut">thay ${esc(ten(T[g]))}</p></div><div class="cs"><div class="none">${esc(ten(T[D.as[k].g]))} ${quyenG(+g) ? `<button data-bo="${k}">Bỏ phân tiết này</button>` : ''}</div></div></div>`; }).join('');
  $('ds').innerHTML = h;
  $('con').innerHTML = thieu.length ? '<span>Còn thiếu người, bấm để đến:</span>' + thieu.map(([g, c]) => `<button data-den="${g}">${esc(ten(T[g]))}: ${c} tiết ↓</button>`).join('') : '';
}
/* ---------- Lưu: hiện ngay, gửi máy chủ sau; lỗi thì tải lại dữ liệu thật ---------- */
let ton = [], dangGui = null, loiLuu = '', hen = 0; /* ton: việc chưa gửi xong, giữ đúng thứ tự */
function tinLuu() { const e = $('luuP2'), g = new Date().toTimeString().slice(0, 5); e.textContent = loiLuu ? `Chưa lưu được lúc ${g}. ${loiLuu}` : ton.length ? 'Đang lưu…' : `Đã lưu lúc ${g}`; e.className = loiLuu ? 'loi' : ton.length ? 'mut' : 'DT'; }
addEventListener('beforeunload', e => { if (ton.length || choLyDo) e.preventDefault(); });
addEventListener('online', () => guiTiep());
function gui(action, payload) { anTin(); ve(); ton.push([action, payload]); if (!loiLuu) tinLuu(); return guiTiep(); }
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
const doiTay = a => ({ n: T[a.g].n, b: a.b, ...a.l && { l: a.l }, ...a.don && { d: 1 } });
/* D.tay giữ đủ mọi tổ để hiện; gửi máy chủ chỉ gồm GV của tổ mình (máy chủ giữ nguyên phần tổ khác) */
const xepTay = n => { const ds = D.abs[n].filter(a => !a.don || a.l).reverse(); D.tay[n] = ds.map(doiTay); return ds.filter(a => quyenG(a.g)).map(doiTay); };
/* Lý do nghỉ: lưu khi ngừng gõ, không vẽ lại trang để khỏi mất chỗ đang gõ hoặc hụt cú bấm kế tiếp */
let choLyDo = null, henLyDo = 0;
function luuLyDo() { clearTimeout(henLyDo); const n = choLyDo; if (!n) return; choLyDo = null; ton.push(['daythay.nghi', { d: n, ds: xepTay(n) }]); if (!loiLuu) tinLuu(); guiTiep(); }
$('ds').oninput = e => { const g = e.target.dataset.ly; if (g == null) return; const n = $('ngay').value, a = D.abs[n].find(x => x.g == g); if (!a) return;
  a.l = e.target.value.trim(); anTin(); choLyDo = n; clearTimeout(henLyDo); henLyDo = setTimeout(luuLyDo, 900); };
$('ds').onchange = e => { if (e.target.dataset.ly != null) luuLyDo(); };
$('ds').onkeydown = e => { if (e.key == 'Enter' && e.target.dataset.ly != null) e.target.blur(); };
function luuNghi(n) { /* đổi danh sách nghỉ: bỏ luôn các tiết đã phân không còn hợp lệ */
  if (choLyDo == n) { choLyDo = null; clearTimeout(henLyDo); }
  const gui1 = xepTay(n);
  const ok = new Set(can(n).map(l => id(n, l))), bo = Object.keys(D.as).filter(k => k.startsWith(n + '|') && (!ok.has(k) || nghi(n, D.as[k].g, k.split('|')[1])) && (quyenG(+k.split('|')[3]) || quyenG(D.as[k].g) && nghi(n, D.as[k].g, k.split('|')[1])));
  const mat = bo.filter(k => ok.has(k)); if (mat.length) bao(`${ten(T[D.as[mat[0]].g])} đang được phân ${mat.length} tiết trong ngày này. Đã bỏ ra, ${mat.every(k => quyenG(+k.split('|')[3])) ? 'cần chọn người khác' : 'nhớ báo tổ của ' + ten(T[+mat.find(k => !quyenG(+k.split('|')[3])).split('|')[3]]) + ' chọn người khác'}.`);
  for (const k of bo) delete D.as[k];
  gui('daythay.nghi', { d: n, ds: gui1 }); if (bo.length) luuPhan(bo); /* báo nghỉ trước: máy chủ dựa vào đó mà cho rút GV khỏi tiết của tổ khác */
}
$('ngay').onchange = async () => { luuLyDo(); anTin(); const n = $('ngay').value; if (!n) return; try { await tai(n); ve(); } catch (e) { bao(e.message); } };
$('abs').onchange = e => { const n = $('ngay').value; D.abs[n][e.target.dataset.i].b = e.target.value; luuNghi(n); };
$('abs').onclick = e => { const i = e.target.dataset.x; if (i == null) return; const n = $('ngay').value; D.abs[n].splice(i, 1); luuNghi(n); };
$('ds').onclick = e => { const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.bo) { delete D.as[d.bo]; luuPhan([d.bo]); } else if (d.mo) { mo.has(d.mo) ? mo.delete(d.mo) : mo.add(d.mo); ve(); } else if (d.k) { D.as[d.k] = { g: +d.g, t: d.t }; luuPhan([d.k]); const c = demTuan(d.k.slice(0, 10))[d.g]; if (c > NGUONG) bao(ten(T[d.g]) + ' đã nhận ' + c + ' tiết trong tuần này'); } };
$('auto').onclick = () => { const n = $('ngay').value, ks = []; let th = 0;
  const c = can(n).filter(l => quyenG(l.g) && !D.as[id(n, l)]).map(l => [l, goiY(n, l).filter(x => x.nh == 1).length]).sort((a, b) => a[1] - b[1]);
  for (const [l] of c) { const g = goiY(n, l)[0], k = id(n, l); if (g) { D.as[k] = { g: g.x.i, t: g.loai }; ks.push(k); } else th++; }
  luuPhan(ks); bao(th ? `Còn ${th} tiết chưa có người` : 'Đã xếp xong. Bấm "Đổi người" nếu cần.'); };
function hienTin(s, zalo) { const t = $('txt'); t.value = s; t.dataset.zalo = zalo; t.hidden = false; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 4, 520) + 'px'; }
async function chep(s, loi, zalo = '1') { hienTin(s, zalo); try { await navigator.clipboard.writeText(s); bao(loi); } catch (e) { $('txt').select(); bao('Chọn và chép nội dung trong khung'); } }
/* Tin Zalo: gom theo từng GV nghỉ, chỉ dùng chữ (biểu tượng màu không hiện được trên một số máy) */
/* Tổ trưởng, tổ phó chép phần tổ mình; người làm được mọi tổ và BGH chép cả trường */
const dsChep = n => can(n).filter(l => !B.duocPhan || B.moiTo || quyenG(l.g));
/* GV khác tổ với người nghỉ thì ghi "Nhờ … tổ …" cho lịch sự */
const nguoiThay = (l, a) => { const t = toCua(a.g); return (t && toCua(l.g) && t != toCua(l.g) ? `Nhờ ${ten(T[a.g])} tổ ${TENTO[t]}` : ten(T[a.g])) + (a.t == 'DT' ? ' - Dạy thay' : ' - Quản giờ'); };
function tinZalo() { const n = $('ngay').value, ds = dsChep(n); let s = `PHÂN CÔNG DẠY THAY\nThứ ${thu(n)}, ngày ${vn(n)}\n`;
  for (const g of new Set(ds.map(l => l.g))) { const ly = D.abs[n].find(a => a.g == g)?.l; s += `\nGV NGHỈ: ${ten(T[g])}${ly ? ` (${ly})` : ''}\n`; let nhom = '';
    for (const l of ds.filter(l => l.g == g)) { const a = D.as[id(n, l)], m = `Buổi ${BUOI[l.b].toLowerCase()} - ${SITE[l.s]}:`; if (m != nhom) { nhom = m; s += m + '\n'; }
      s += `- Tiết ${l.p}, ${l.cn ? 'giờ chủ nhiệm' : 'lớp ' + l.lop + ' (' + l.mon + ')'}: ` + (a ? nguoiThay(l, a) : 'CHƯA CÓ NGƯỜI') + '\n'; } }
  return s; }
$('copy').onclick = () => { anTin(); chep(tinZalo(), 'Đã chép, dán vào Zalo là được'); };
/* ---------- Ảnh tin nhắn: vẽ từ đúng nội dung trong ô tin, sửa chữ trong ô thì ảnh đổi theo ---------- */
let anhBlob = null, henAnh = 0;
function anTin() { $('txt').hidden = $('anhP').hidden = true; anhBlob = null; }
async function veAnh(s) {
  const W = 1080, LE = 48, F = '"Segoe UI",Roboto,-apple-system,"Helvetica Neue",Arial,sans-serif', c = document.createElement('canvas'), x = c.getContext('2d'), fo = (co, dam) => `${dam ? 700 : 400} ${co}px ${F}`;
  /* doan: [[chữ, màu, đậm]…]; tự xuống dòng theo từ, trả về chiều cao */
  const chu = (doan, x0, y, rong, co, ve) => { let cx = x0, cy = y; const cao = Math.round(co * 1.4);
    for (const [t, mau, dam] of doan) { x.font = fo(co, dam); x.fillStyle = mau; for (const w of t.match(/[^ ]+ ?| /g) || []) { const r = x.measureText(w.replace(/ $/, '')).width; if (cx > x0 && cx + r > x0 + rong) { cx = x0; cy += cao; } if (ve) x.fillText(w, cx, cy + co); cx += x.measureText(w).width; } } return cy + cao - y; };
  const M = { den: '#0f172a', mo: '#475569', do: '#b91c1c', DT: '#15803d', QG: '#b45309', xanh: '#1d4ed8' }, dong = s.trim().split('\n');
  const chay = ve => { let y = 0, dau = 0;
    for (const d0 of dong) { const d = d0.trim(); if (!d) { y += 22; continue; } let m;
      if (dau == 0) { dau = 1; if (ve) { x.fillStyle = M.xanh; x.fillRect(0, 0, W, 156); x.textAlign = 'center'; x.font = fo(46, true); x.fillStyle = '#fff'; x.fillText(d, W / 2, 68, W - 2 * LE); x.textAlign = 'left'; } y = 92; }
      else if (dau == 1) { dau = 2; if (ve) { x.textAlign = 'center'; x.font = fo(34); x.fillStyle = '#fff'; x.fillText(d, W / 2, 122, W - 2 * LE); x.textAlign = 'left'; } y = 156; }
      else if (m = /^GV NGHỈ:\s*(.*)$/.exec(d)) { const doan = [['GV nghỉ: ', M.do, true], [m[1], M.den, true]], h = chu(doan, LE, 0, W - 2 * LE, 38) + 30; if (ve) { x.fillStyle = '#fde8e8'; x.fillRect(0, y, W, h); chu(doan, LE, y + 13, W - 2 * LE, 38, true); } y += h; }
      else if (m = /^- (.+?): (.+)$/.exec(d)) { const k = / - (Dạy thay|Quản giờ)$/.exec(m[2]), p = k ? [[m[2].slice(0, k.index) + ' ', M.den, true], ['-\u00a0' + k[1].replace(' ', '\u00a0'), k[1] == 'Dạy thay' ? M.DT : M.QG, true]] : [[m[2], m[2] == 'CHƯA CÓ NGƯỜI' ? M.do : M.den, true]];
        const h = Math.max(chu([[m[1], M.mo]], LE, 0, 350, 33), chu(p, 420, 0, W - 420 - LE, 34)) + 30; if (ve) { x.fillStyle = '#e2e8f0'; x.fillRect(LE, y, W - 2 * LE, 2); chu([[m[1], M.mo]], LE, y + 15, 350, 33, true); chu(p, 420, y + 15, W - 420 - LE, 34, true); } y += h; }
      else { const h = chu([[d, M.xanh, true]], LE, 0, W - 2 * LE, 33) + 26; if (ve) chu([[d, M.xanh, true]], LE, y + 15, W - 2 * LE, 33, true); y += h; } }
    return y + 36; };
  const H = Math.ceil(chay(false)); c.width = W; c.height = H; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); chay(true);
  return new Promise((ok, loi) => c.toBlob(b => b ? ok(b) : loi(new Error('Máy này không tạo được ảnh.')), 'image/png'));
}
const tepAnh = () => new File([anhBlob], `DayThay_${$('ngay').value}.png`, { type: 'image/png' });
async function hienAnh(s) { const b = await veAnh(s); anhBlob = b; const u = $('anh').src; $('anh').src = URL.createObjectURL(b); if (u.startsWith('blob:')) URL.revokeObjectURL(u);
  $('anhGui').hidden = !(matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [tepAnh()] })); $('anhChep').hidden = !(window.ClipboardItem && navigator.clipboard?.write); $('anhP').hidden = false; }
$('taoAnh').onclick = async () => { const s = $('txt').dataset.zalo && !$('txt').hidden ? $('txt').value : tinZalo(); try { hienTin(s, '1'); await hienAnh(s); $('anhP').scrollIntoView({ block: 'nearest' }); } catch (e) { bao(e.message); } };
$('txt').oninput = () => { if (!$('anhP').hidden) { clearTimeout(henAnh); henAnh = setTimeout(() => hienAnh($('txt').value).catch(e => bao(e.message)), 300); } };
$('anhGui').onclick = async () => { try { await navigator.share({ files: [tepAnh()] }); } catch (e) { if (e.name != 'AbortError') bao('Không mở được chia sẻ. Dùng Tải ảnh.'); } };
$('anhChep').onclick = async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': anhBlob })]); bao('Đã chép ảnh, dán vào Zalo là được'); } catch (e) { bao('Máy không cho chép ảnh. Dùng Tải ảnh.'); } };
$('anhTai').onclick = () => { const u = URL.createObjectURL(anhBlob), a = document.createElement('a'); a.href = u; a.download = tepAnh().name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
$('copyE').onclick = () => { anTin(); const n = $('ngay').value; let s = 'Ngày | Lớp | Môn học | Tiết | Buổi | GV dạy thay\n', g = -1;
  for (const l of dsChep(n).filter(l => D.as[id(n, l)] && l.lop).sort((a, b) => a.g - b.g)) { if (g != l.g) { g = l.g; s += `\nGV nghỉ: ${T[g].n}\n`; }
    const m = MON[l.mon]; s += [vn(n), l.lop, TENMON[m] || m, l.p, BUOI[l.b], T[D.as[id(n, l)].g].n].join(' | ') + '\n'; }
  chep(s, 'Đã chép theo thứ tự cột của vnEdu', ''); };
$('tim').oninput = () => { const q = bd($('tim').value).split(' ').filter(Boolean), co = (D.abs[$('ngay').value] || []).map(a => a.g);
  const r = q.length ? T.filter(x => !co.includes(x.i) && q.every(w => bd(x.n + ' ' + x.k + ' ' + x.b).split(/[\s.()]+/).some(y => y.startsWith(w)))).slice(0, 12) : [];
  $('sg').hidden = !q.length; $('sg').innerHTML = r.map(x => quyenG(x.i) ? `<button data-g="${x.i}">${esc(ten(x))} <span class="mut">${esc(x.b)}</span></button>` : `<button disabled>${esc(ten(x))} <span class="mut">${esc(tenTo(x.i))}, do tổ đó phân</span></button>`).join('') || '<p class="mut" style="padding:12px">Không tìm thấy</p>'; };
$('tim').onkeydown = e => { if (e.key == 'Enter') { e.preventDefault(); $('sg').querySelector('button:not([disabled])')?.click(); } if (e.key == 'Escape') $('sg').hidden = true; };
$('sg').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const n = $('ngay').value; (D.abs[n] ??= []).unshift({ g: +b.dataset.g, b: 'N' }); $('tim').value = ''; $('sg').hidden = true; $('tim').blur(); luuNghi(n); setTimeout(() => den(b.dataset.g), 350); /* chờ bàn phím điện thoại đóng */ };
document.addEventListener('click', e => { if (!e.target.closest('.find')) $('sg').hidden = true; });

function veTrong(){const t=+$('fT').value,b=$('fB').value,s=$('fS').value,m=$('fM').value;
  const co=T.filter(x=>!x.q&&at(x.i,b,t).some(l=>l.s==s)&&(!m||day[x.i].bm.has(m)));
  const max=Math.max(0,...L.filter(l=>l.t==t&&l.b==b&&l.s==s&&l.lop).map(l=>l.p));
  $('fr').innerHTML=max?Array.from({length:max},(_,i)=>{const p=i+1,r=co.filter(x=>!at(x.i,b,t).some(l=>l.p==p)),g={};for(const x of r)(g[m||x.b]??=[]).push(x);
    return `<div class="fr"><h3>Tiết ${p}: ${r.length} người trống</h3><dl>${Object.keys(g).sort((a,b)=>a.localeCompare(b,'vi')).map(k=>`<dt>${esc(k)}</dt><dd>${g[k].map(x=>esc(ten(x))).join(', ')}</dd>`).join('')}</dl></div>`}).join(''):'<p class="none" style="margin-top:10px">Buổi này không có tiết học ở điểm trường đã chọn.</p>'}
for(const i of['fT','fB','fS','fM'])$(i).onchange=veTrong;
/* ---------- Thống kê: tuần, tháng, học kỳ, năm học, tùy chọn ----------
 * Số liệu lấy thẳng từ máy chủ theo khoảng ngày và cộng theo TÊN người, nên đổi TKB giữa năm không làm mất tiết đã phân. */
let TK = null, lanTK = 0, choXoa = null; const moTK = new Set();
const songay = b => b == 'N' ? 1 : .5, so = x => String(x).replace('.', ','), BN = { N: 'Cả ngày', S: 'Buổi sáng', C: 'Buổi chiều' };
const namHoc = () => { const n = $('mocTK').value || iso(new Date()); return +n.slice(0, 4) - (+n.slice(5, 7) < 8); };
function mocHK(y) { let m = null; try { m = JSON.parse(localStorage.getItem('dt_hk_' + y)); } catch (e) { /* bỏ qua */ } return Array.isArray(m) && m.length == 4 ? m : [y + '-09-01', y + 1 + '-01-17', y + 1 + '-01-18', y + 1 + '-05-31']; }
function kyTK() { const k = $('kieuTK').value, n = $('mocTK').value;
  if (k == 'T') { const w = tuanCua(n); return [w[0], w[6]]; }
  if (k == 'M') { const m = n.slice(0, 7); return [m + '-01', m + '-' + String(new Date(+m.slice(0, 4), +m.slice(5), 0).getDate()).padStart(2, '0')]; }
  if (k == 'C') return [$('tuTK').value, $('denTK').value];
  const h = mocHK(namHoc()); return k == '1' ? [h[0], h[1]] : k == '2' ? [h[2], h[3]] : [h[0], h[3]]; }
function tenKyTK() { const [a, b] = kyTK(), k = $('kieuTK').value, y = namHoc(), nh = `năm học ${y}-${y + 1}`;
  return ({ T: 'Tuần', M: `Tháng ${a.slice(5, 7)}/${a.slice(0, 4)}`, 1: 'Học kỳ I ' + nh, 2: 'Học kỳ II ' + nh, N: 'N' + nh.slice(1), C: '' })[k] + (k == 'T' || k == 'C' ? `${k == 'T' ? ' từ' : 'Từ'} ${vn(a)} đến ${vn(b)}` : ` (từ ${vn(a)} đến ${vn(b)})`); }
/* Gộp ngày nghỉ (đơn đã duyệt + thêm tay) và tiết đã phân thành số liệu từng người */
function tinhTK(r, tu, den) {
  const P = new Map(), ng = new Map(), nguoi = n => { const k = bd(n); if (!P.has(k)) { const x = tim(n); P.set(k, { k, ten: x ? ten(x) : n, n: x ? x.n : n, ngay: 0, tiet: 0, co: 0, DT: 0, QG: 0, nghi: [], thay: [] }); } return P.get(k); };
  for (const l of r.don || []) { if (!tim(l.n)) continue;
    for (let d = l.tu > tu ? l.tu : tu; d <= den && d <= l.den; d = cong(d, 1)) { if (thu(d) > 6) continue;
      const s = !(d == l.tu && l.b1 == 'PM'), c = !(d == l.den && l.b2 == 'AM'); if (!s && !c) continue;
      const k = d + '|' + bd(l.n), b = s && c ? 'N' : s ? 'S' : 'C', cu = ng.get(k); ng.set(k, { d, n: l.n, b: cu && cu.b != b ? 'N' : b, don: true, l: '' }); } }
  for (const x of r.nghi || []) for (const a of x.ds) { if (thu(x.d) > 6) continue; const k = x.d + '|' + bd(a.n), cu = ng.get(k); if (cu) cu.l ||= a.l || ''; else if (!a.d) ng.set(k, { d: x.d, n: a.n, b: a.b, l: a.l || '' }); }
  /* TKB đang dùng chỉ đúng từ ngày áp dụng ghi trong tên; các ngày trước đó chỉ tính tiết đã phân */
  const m = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(KB?.ten || ''), tuTKB = m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
  for (const v of ng.values()) { const p = nguoi(v.n), x = tim(v.n), co = r.phan.filter(a => a.d == v.d && bd(a.ab) == p.k && (v.b == 'N' || a.b == v.b)), tiet = new Set(co.map(a => a.b + a.p));
    if (x && v.d >= tuTKB) for (const b of v.b == 'N' ? ['S', 'C'] : [v.b]) for (const l of at(x.i, b, thu(v.d))) if (l.lop || l.cn) tiet.add(b + l.p);
    v.tiet = tiet.size; v.co = co.length; p.ngay += songay(v.b); p.tiet += v.tiet; p.co += v.co; p.nghi.push(v); }
  for (const a of r.phan) { const p = nguoi(a.g), v = ng.get(a.d + '|' + bd(a.ab)); a.la = !v || v.b != 'N' && v.b != a.b; p[a.t == 'DT' ? 'DT' : 'QG']++; p.thay.push(a); }
  for (const p of P.values()) { p.nghi.sort((a, b) => a.d < b.d ? -1 : 1); p.thay.sort((a, b) => a.d + (a.b == 'S' ? 0 : 1) + a.p < b.d + (b.b == 'S' ? 0 : 1) + b.p ? -1 : 1); }
  return { P: [...P.values()].sort((a, b) => a.n.split(' ').pop().localeCompare(b.n.split(' ').pop(), 'vi') || a.n.localeCompare(b.n, 'vi')), cu: tuTKB && tu < tuTKB && [...ng.values()].some(v => v.d < tuTKB) ? tuTKB : '' };
}
async function napTK() {
  const k = $('kieuTK').value, tm = k == 'T' || k == 'M'; $('oMoc').hidden = !tm; $('oTu').hidden = $('oDen').hidden = tm; $('truocTK').hidden = $('sauTK').hidden = k == 'C';
  if (k != 'C') [$('tuTK').value, $('denTK').value] = kyTK();
  const [tu, den] = kyTK(), lan = ++lanTK; TK = null; choXoa = null; $('xuatTK').disabled = true; $('bang').innerHTML = '';
  if (!tu || !den || tu > den) { $('tenKy').textContent = 'Chọn "Từ ngày" trước hoặc bằng "Đến ngày".'; return; }
  $('tenKy').textContent = tenKyTK() + ': đang tính…';
  try { luuLyDo(); await guiTiep(); if (ton.length) throw new Error('Còn thay đổi chưa lưu được. Kiểm tra mạng rồi mở lại mục này.');
    const r = await api('daythay.get', { tu, den }); if (lan != lanTK) return; TK = { ...tinhTK(r, tu, den), tu, den }; $('tenKy').textContent = tenKyTK(); $('xuatTK').disabled = !TK.P.length; veTK(); }
  catch (e) { if (lan == lanTK) $('tenKy').textContent = e.message; }
}
const locP = () => { const q = bd($('locTK').value).split(' ').filter(Boolean); return TK.P.filter(p => q.every(w => bd(p.ten).split(/[\s.()]+/).some(y => y.startsWith(w)))); };
function nutXoa(k, chu) { const f = k.split('|'); return quyenN(f[0] == 'n' ? f[2] : f[4]) ? `<button class="xoa${choXoa == k ? ' chac' : ''}" data-xoa="${esc(k)}">${choXoa == k ? esc(chu) : 'Xóa'}</button>` : ''; }
const dongTiet = a => `<li><span><b>${vn(a.d)}</b>, thứ ${thu(a.d)}, ${BUOI[a.b].toLowerCase()} tiết ${a.p}: ${esc(a.lop ? 'lớp ' + a.lop + ' (' + a.mon + ')' : 'giờ chủ nhiệm')}, <span class="${a.t}">${a.t == 'DT' ? 'dạy thay' : 'quản giờ'}</span> cho ${esc(a.ab)}${a.la ? '<br><span class="qua">Ngày này GV đó không có trong danh sách nghỉ, có thể phân nhầm</span>' : ''}</span>${nutXoa(['t', a.d, a.b, a.p, a.ab].join('|'), 'Bấm lần nữa để xóa')}</li>`;
const dongNghi = v => `<li><span><b>${vn(v.d)}</b>, thứ ${thu(v.d)}: ${BN[v.b].toLowerCase()}, ${v.tiet} tiết${v.tiet ? `, đã có người ${v.co}/${v.tiet}` : ''}${v.l ? `<br>Lý do: ${esc(v.l)}` : ''}</span>${v.don ? '<span class="mut">theo đơn đã duyệt</span>' : nutXoa(khoaNghi(v), chuNghi(v))}</li>`;
/* Nút Xóa ngoài dòng: chỉ có một mục thì xóa luôn (bấm hai lần), nhiều mục thì mở danh sách để chọn đúng mục */
const khoaNghi = v => ['n', v.d, v.n].join('|'), khoaTiet = a => ['t', a.d, a.b, a.p, a.ab].join('|'), chuNghi = v => v.co ? `Bấm lần nữa: xóa ngày nghỉ và ${v.co} tiết đã phân` : 'Bấm lần nữa để xóa';
function nutDong(p, l) { if (!B.duocPhan) return ''; const ds = l == 'n' ? p.nghi.filter(v => !v.don && quyenN(v.n)) : p.thay.filter(a => quyenN(a.ab)); if (!ds.length) return `<span class="mut">${l == 'n' && p.nghi.every(v => v.don) ? 'Theo đơn' : 'Tổ khác'}</span>`;
  if (ds.length == 1 && (l == 'n' ? p.nghi : p.thay).length == 1) return l == 'n' ? nutXoa(khoaNghi(ds[0]), chuNghi(ds[0])) : nutXoa(khoaTiet(ds[0]), 'Bấm lần nữa để xóa');
  return `<button class="xoa" data-chon="${esc(l + p.k)}">Xóa</button>`; }
function veTK() {
  const P = locP(), N = P.filter(p => p.nghi.length), R = P.filter(p => p.thay.length), tong = (r, f) => so(r.reduce((s, x) => s + f(x), 0)), tuan = $('kieuTK').value == 'T', la = TK.P.flatMap(p => p.thay.filter(a => a.la).map(a => ({ ...a, g: p.ten })));
  const Q = B.duocPhan, cot = Q ? '<th class="r"></th>' : '', cuoi = Q ? '<td></td>' : '', o = (p, l) => Q ? `<td class="r">${nutDong(p, l)}</td>` : '';
  const toi = TK.P.find(p => p.k == bd(B.me)) || { ngay: 0, tiet: 0, DT: 0, QG: 0 };
  const ten1 = (p, l) => { const k = l + p.k; return `<button class="mot" data-mot="${esc(k)}" aria-expanded="${moTK.has(k)}">${moTK.has(k) ? '▾' : '▸'} ${esc(p.ten)}</button>`; }, ct = (p, l, c, ds) => moTK.has(l + p.k) ? `<tr class="ct"><td colspan="${c}"><ul>${ds.join('')}</ul></td></tr>` : '';
  $('bang').innerHTML = `<p class="toi"><b>${esc(B.me)}:</b> nghỉ ${so(toi.ngay)} ngày (${toi.tiet} tiết), dạy thay ${toi.DT} tiết, quản giờ ${toi.QG} tiết.</p>`
    + (la.length ? `<div class="none" style="font-weight:400"><b>${la.length} tiết có thể phân nhầm</b> (GV được thay không có trong danh sách nghỉ ngày đó):<ul>${la.map(a => `<li><span>${vn(a.d)}, ${BUOI[a.b].toLowerCase()} tiết ${a.p}${a.lop ? ', lớp ' + esc(a.lop) : ''}: ${esc(a.g)} thay ${esc(a.ab)}</span>${nutXoa(['t', a.d, a.b, a.p, a.ab].join('|'), 'Bấm lần nữa để xóa')}</li>`).join('')}</ul></div>` : '')
    + `<h2>Giáo viên nghỉ (${N.length})</h2>` + (N.length ? `<table><thead><tr><th>Giáo viên</th><th class="r">Số ngày</th><th class="r">Số tiết</th><th class="r">Đã có người</th>${cot}</tr></thead><tbody>${N.map(p => `<tr><td>${ten1(p, 'n')}</td><td class="r">${so(p.ngay)}</td><td class="r">${p.tiet}</td><td class="r${p.co < p.tiet ? ' qua' : ''}">${p.co}/${p.tiet}</td>${o(p, 'n')}</tr>` + ct(p, 'n', 5, p.nghi.map(dongNghi))).join('')}<tr class="tong"><td>Cộng</td><td class="r">${tong(N, p => p.ngay)}</td><td class="r">${tong(N, p => p.tiet)}</td><td class="r">${tong(N, p => p.co)}/${tong(N, p => p.tiet)}</td>${cuoi}</tr></tbody></table>` : '<p class="mut">Không có ai nghỉ.</p>')
    + `<h2>Giáo viên dạy thay (${R.length})</h2>` + (R.length ? `<table><thead><tr><th>Giáo viên</th><th class="r DT">Dạy thay</th><th class="r QG">Quản giờ</th><th class="r">Tổng</th>${cot}</tr></thead><tbody>${R.map(p => { const t = p.DT + p.QG, q = tuan && t >= NGUONG; return `<tr><td>${ten1(p, 't')}${q ? `<br><span class="qua">Đã đủ ${t} tiết, nên phân người khác</span>` : ''}</td><td class="r">${p.DT}</td><td class="r">${p.QG}</td><td class="r${q ? ' qua' : ''}">${t}</td>${o(p, 't')}</tr>` + ct(p, 't', 5, p.thay.map(dongTiet)); }).join('')}<tr class="tong"><td>Cộng</td><td class="r">${tong(R, p => p.DT)}</td><td class="r">${tong(R, p => p.QG)}</td><td class="r">${tong(R, p => p.DT + p.QG)}</td>${cuoi}</tr></tbody></table>` : '<p class="mut">Chưa phân tiết nào.</p>')
    + (TK.cu ? `<p class="mut" style="margin-top:12px">Trước ngày ${vn(TK.cu)} dùng TKB cũ, app không còn giữ, nên "Số tiết" của các ngày đó chỉ tính tiết đã phân người. Số ngày nghỉ, dạy thay, quản giờ vẫn đủ.</p>` : '');
}
$('bang').onclick = async e => { const b = e.target.closest('button'); if (!b || !TK) return; const m = b.dataset.mot, k = b.dataset.xoa, chon = b.dataset.chon;
  if (chon) { moTK.add(chon); choXoa = null; veTK(); bao(chon[0] == 'n' ? 'Bấm Xóa ở đúng ngày cần xóa.' : 'Bấm Xóa ở đúng tiết cần xóa.'); return; }
  if (m) { moTK.has(m) ? moTK.delete(m) : moTK.add(m); choXoa = null; veTK(); return; }
  if (choXoa != k) { choXoa = k; veTK(); clearTimeout(henXoa); henXoa = setTimeout(() => { if (choXoa == k) { choXoa = null; if (TK) veTK(); } }, 6000); return; }
  clearTimeout(henXoa); choXoa = null; b.disabled = true; b.textContent = 'Đang xóa…';
  try { const f = k.split('|');
    if (f[0] == 't') await api('daythay.save', { items: [{ d: f[1], b: f[2], p: +f[3], ab: f[4], g: '' }] }, true);
    else { const r = await api('daythay.get', { tu: f[1], den: f[1] }), ks = r.phan.filter(a => bd(a.ab) == bd(f[2])); /* đọc lại ngày đó để không ghi đè người khác vừa thêm */
      if (ks.length) await api('daythay.save', { items: ks.map(a => ({ d: a.d, b: a.b, p: a.p, ab: a.ab, g: '' })) }, true);
      await api('daythay.nghi', { d: f[1], ds: (r.nghi[0]?.ds || []).filter(a => bd(a.n) != bd(f[2]) && quyenN(a.n)) }, true); }
    bao('Đã xóa'); await tai($('ngay').value, true); ve(); } catch (x) { bao(x.message); }
  napTK(); };
let henXoa = 0;
$('mocTK').onchange = $('kieuTK').onchange = () => { if (!$('mocTK').value) $('mocTK').value = $('ngay').value; napTK(); };
$('tuTK').onchange = $('denTK').onchange = () => { const k = $('kieuTK').value, a = $('tuTK').value, b = $('denTK').value;
  if (k != 'C' && a && b && a <= b) { const y = namHoc(), h = mocHK(y); if (k == '1') [h[0], h[1]] = [a, b]; else if (k == '2') [h[2], h[3]] = [a, b]; else [h[0], h[3]] = [a, b]; try { localStorage.setItem('dt_hk_' + y, JSON.stringify(h)); } catch (e) { /* bỏ qua */ } }
  if (k != 'C' && !(a && b && a <= b)) { bao('"Từ ngày" phải trước hoặc bằng "Đến ngày".'); return; } napTK(); };
const buocTK = h => { const n = $('mocTK').value, k = $('kieuTK').value; $('mocTK').value = k == 'T' ? cong(n, 7 * h) : k == 'M' ? iso(new Date(+n.slice(0, 4), +n.slice(5, 7) - 1 + h, 1, 12)) : namHoc() + h + '-10-01'; napTK(); };
$('truocTK').onclick = () => buocTK(-1); $('sauTK').onclick = () => buocTK(1);
$('locTK').oninput = () => { choXoa = null; $('toiTK').textContent = $('locTK').value && $('locTK').value == B.me ? 'Xem tất cả' : 'Chỉ xem của tôi'; if (!TK) return; const P = $('locTK').value.trim() ? locP() : []; moTK.clear(); if (P.length == 1) { moTK.add('n' + P[0].k); moTK.add('t' + P[0].k); } veTK(); };
$('toiTK').onclick = () => { $('locTK').value = $('locTK').value == B.me ? '' : B.me; $('locTK').oninput(); };
$('xuatTK').onclick = async () => { if (!TK) return; try {
  const { buildXlsx, XLSX_MIME } = await import('../js/xlsx.js'), P = locP(), ky = tenKyTK(), tong = f => P.reduce((s, p) => s + f(p), 0), N = P.flatMap(p => p.nghi.map(v => [p, v])), R = P.flatMap(p => p.thay.map(a => [p, a]));
  if (!P.length) throw new Error('Không có số liệu để xuất.');
  const sub = 'Trường THCS Nghĩa Lộc. ' + ky, x = buildXlsx([
    { name: 'Tổng hợp', title: 'TỔNG HỢP GIÁO VIÊN NGHỈ VÀ DẠY THAY', subtitle: sub, header: ['TT', 'Giáo viên', 'Số ngày nghỉ', 'Số tiết nghỉ', 'Tiết nghỉ đã có người', 'Số tiết dạy thay', 'Số tiết quản giờ', 'Tổng dạy thay và quản giờ'], widths: [6, 30, 12, 12, 16, 14, 14, 18],
      rows: [...P.map((p, i) => [i + 1, p.ten, p.ngay, p.tiet, p.co, p.DT, p.QG, p.DT + p.QG]), ['', 'Cộng', tong(p => p.ngay), tong(p => p.tiet), tong(p => p.co), tong(p => p.DT), tong(p => p.QG), tong(p => p.DT + p.QG)]] },
    { name: 'Chi tiết GV nghỉ', title: 'CHI TIẾT GIÁO VIÊN NGHỈ', subtitle: sub, header: ['TT', 'Giáo viên', 'Ngày', 'Thứ', 'Buổi', 'Số ngày', 'Số tiết', 'Đã có người', 'Lý do', 'Nguồn'], widths: [6, 30, 13, 7, 14, 9, 9, 13, 30, 20],
      rows: N.map(([p, v], i) => [i + 1, p.ten, vn(v.d), thu(v.d), BN[v.b], songay(v.b), v.tiet, v.co, v.l, v.don ? 'Đơn đã duyệt' : 'Tổ thêm']) },
    { name: 'Chi tiết dạy thay', title: 'CHI TIẾT DẠY THAY VÀ QUẢN GIỜ', subtitle: sub, header: ['TT', 'Giáo viên dạy thay', 'Ngày', 'Thứ', 'Buổi', 'Tiết', 'Lớp', 'Môn', 'Điểm trường', 'Hình thức', 'Thay cho', 'Ghi chú'], widths: [6, 30, 13, 7, 9, 7, 8, 14, 15, 13, 30, 24],
      rows: R.map(([p, a], i) => [i + 1, p.ten, vn(a.d), thu(a.d), BUOI[a.b], a.p, a.lop, a.lop ? MON[a.mon] || a.mon : 'Chủ nhiệm', SITE[a.s] || '', a.t == 'DT' ? 'Dạy thay' : 'Quản giờ', a.ab, a.la ? 'GV này không có trong danh sách nghỉ' : '']) }]);
  const u = URL.createObjectURL(new Blob([x], { type: XLSX_MIME })), l = document.createElement('a'); l.href = u; l.download = `ThongKeDayThay_${TK.tu}_${TK.den}.xlsx`; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); bao('Đã xuất file Excel');
} catch (e) { bao(e.message); } };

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
    nut.disabled = true; nut.textContent = 'Đang lưu…'; await api('daythay.tkb', { tkb: k }, true); KB = null; await tai($('ngay').value, true);
    cho = {}; choK = null; $('ghep').textContent = ''; $('nhacT').textContent = ''; $('tenM').value = ''; mienTKB(); veQuyen(); ve(); $('phan').hidden = true; $('khungT').hidden = true; $('xongT').textContent = cu0 && cu0 != k.ten ? `Đã thay xong. Đang dùng ${k.ten}; ${cu0} đã xóa.` : `Đã lưu ${k.ten}.`; bao('Đã lưu ' + k.ten);
  } catch (e) { $('nhacT').textContent = e.message; bao(e.message); }
  nut.disabled = false; nut.textContent = 'Lưu thời khóa biểu'; };
function mienTKB() { $('thayT').textContent = KB ? 'Thay thời khóa biểu' : 'Chọn file thời khóa biểu'; $('tenT').textContent = 'Trường THCS Nghĩa Lộc' + (KB ? ', ' + KB.ten : ''); $('ttT').textContent = KB ? `Đang dùng: ${KB.ten} (${new Set(KB.L.map(l => l[0])).size} GV, ${KB.L.length} tiết)` : 'Chưa có thời khóa biểu.'; $('fM').length = 1; $('fM').insertAdjacentHTML('beforeend', [...new Set(T.map(x => x.b))].sort((a, b) => a.localeCompare(b, 'vi')).map(x => `<option>${esc(x)}`).join('')); }
const demQ = () => { const c = [...$('dsP').querySelectorAll('input:checked')].map(x => x.dataset.n); $('demQ').textContent = c.length ? `Đang chọn ${c.length} người: ${c.join(', ')}` : 'Chưa chọn ai.'; };
function veQuyen() { $('dsP').innerHTML = [...B.nguoi].sort((a, b) => (b.tt - a.tt) || a.n.localeCompare(b.n, 'vi')).map(x => `<label><input type="checkbox" value="${esc(x.id)}" data-n="${esc(x.n)}"${B.quyen.includes(x.id) ? ' checked' : ''}><span>${esc(x.n)}${(x => x ? ` <span class="mut">(${esc([x[0], x[1]].filter(Boolean).join(', '))})</span>` : '')([x.tt ? 'Tổ trưởng' : '', KB && tim(x.n) ? tenTo(tim(x.n).i) : 'không có trong TKB'])}</span></label>`).join(''); demQ(); veTo();
  const co = new Set(B.nguoi.map(x => bd(x.n))), la = KB ? KB.T.filter(x => !co.has(bd(x.n))) : []; $('khop').hidden = !la.length;
  const du = B.nguoi.filter(u => !KB || !tim(u.n)).sort((a, b) => a.n.localeCompare(b.n, 'vi'));
  $('dsK').innerHTML = la.map((x, i) => `<label>${esc(ten(x))} (${esc(x.b)}, TKB ghi "${esc(x.k)}")<select id="g${i}" data-cu="${esc(x.n)}"><option value="">Chưa ghép</option>${du.map(u => `<option>${esc(u.n)}</option>`).join('')}</select></label>`).join(''); }
$('dsP').onchange = demQ;
/* ---------- Xếp tổ ---------- */
const demTo = () => { const c = {}; for (const s of $('dsTo').querySelectorAll('select')) c[s.value] = (c[s.value] || 0) + 1; $('demTo').textContent = Object.entries(TENTO).map(([k, v]) => `${v}: ${c[k] || 0} GV`).join(', ') + (c[''] ? `, chưa xếp: ${c['']}` : ''); };
function veTo() { if (!KB || !B.quanTri) return; $('dsTo').innerHTML = [...T].sort((a, b) => a.n.split(' ').pop().localeCompare(b.n.split(' ').pop(), 'vi') || a.n.localeCompare(b.n, 'vi')).map(x => `<label><span>${esc(ten(x))} <span class="mut">(${esc(x.b)})</span></span><select data-n="${esc(x.n)}">${toCua(x.i) ? '' : '<option value="">Chưa xếp'}${Object.entries(TENTO).map(([k, v]) => `<option value="${k}"${toCua(x.i) == k ? ' selected' : ''}>${v}`).join('')}</select></label>`).join(''); demTo(); locTo(); }
const locTo = () => { const q = bd($('locTo').value); for (const l of $('dsTo').children) l.hidden = !bd(l.firstElementChild.textContent).includes(q); };
$('locTo').oninput = locTo; $('dsTo').onchange = demTo;
$('luuTo').onclick = async () => { const b = $('luuTo'); b.disabled = true; try { const r = await api('daythay.to', { to: Object.fromEntries([...$('dsTo').querySelectorAll('select')].map(s => [s.dataset.n, s.value])) }, true); B.to = r.to; veTo(); veQuyen(); ve(); bao('Đã lưu tổ của ' + T.length + ' GV'); } catch (e) { bao(e.message); } b.disabled = false; };
$('locQ').oninput = () => { const q = bd($('locQ').value); for (const l of $('dsP').children) l.hidden = !bd(l.textContent).includes(q); };
const quyenHien = () => { document.querySelector('.find').hidden = !B.duocPhan; };
$('luuP').onclick = async () => { try { const r = await api('daythay.quyen', { ids: [...$('dsP').querySelectorAll('input:checked')].map(x => x.value) }, true); await tai($('ngay').value, true); quyenHien(); veQuyen(); ve(); bao('Đã cấp quyền cho ' + r.quyen.length + ' người'); } catch (e) { bao(e.message); } };
$('luuK').onclick = async () => { try { const doi = {}; for (const s of $('dsK').querySelectorAll('select')) if (s.value) doi[s.dataset.cu] = s.value; const v = Object.values(doi); if (!v.length) throw new Error('Chưa chọn tài khoản nào để ghép.'); if (new Set(v).size < v.length) throw new Error('Một tài khoản đang được ghép cho 2 GV.');
  const k = { ...KB, T: KB.T.map(x => doi[x.n] ? { ...x, n: doi[x.n] } : x), ten2: Object.fromEntries(Object.entries(KB.ten2).map(([a, b]) => [a, doi[b] || b])) };
  await api('daythay.tkb', { tkb: k }, true); KB = null; await tai($('ngay').value, true); veQuyen(); ve(); bao('Đã ghép ' + v.length + ' GV'); } catch (e) { bao(e.message); } };

const mucs = ['phan', 'trong', 'tk', 'cd'];
document.querySelector('nav').onclick = e => { const v = e.target.dataset.v; if (!v) return; for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-selected', b.dataset.v == v); for (const m of mucs) $(m).hidden = m != v;
  if (v == 'trong') { const t = thu($('ngay').value); if (t < 7) $('fT').value = t; veTrong(); } if (v == 'tk') { $('mocTK').value = $('ngay').value; napTK(); } };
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
