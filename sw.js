// Service worker: lưu sẵn giao diện để mở nhanh. Không bao giờ lưu dữ liệu API.
// Bản chính thức (/donnghi/) và bản thử (/donnghi/demo/) cùng một tên miền: dùng bộ nhớ đệm riêng, không xóa của nhau.
const ENVP = /\/demo\//.test(self.location.pathname) ? 'demo' : 'prod';
const PREFIX = 'qlnt-' + ENVP + '-';
const VERSION = PREFIX + '0.8.1';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/api.js', 'js/ui.js', 'js/config.js', 'js/leavecalc.js', 'js/pdftools.js',
  'js/views/auth.js', 'js/views/home.js', 'js/views/leaveForm.js', 'js/views/leaveDetail.js', 'js/views/lists.js',
  'js/views/signPlacer.js', 'js/views/preview.js', 'js/views/signatureTool.js', 'js/views/profile.js', 'js/views/admin.js',
  'js/views/reports.js', 'js/views/announce.js', 'js/views/support.js', 'js/views/zalo.js', 'js/xlsx.js', 'js/install.js', 'js/sidenav.js', 'js/xungho.js', 'css/sidenav.css'


];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k.startsWith(PREFIX)).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;  // API Google: luôn đi mạng
  if (!url.pathname.startsWith(new URL('./', self.location).pathname)) return;  // chỉ lo trang của mình                  // trang bản thử: để bản thử tự lo
  // Mạng trước, lỗi mạng thì dùng bản đã lưu – để bản mới lên ngay khi có mạng.
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html')))
  );
});
