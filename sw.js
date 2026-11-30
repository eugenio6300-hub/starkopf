// 서비스워커: 앱 설치용 + 사이트 파일(화면) 임시 저장
// 항상 인터넷에서 먼저 새로 받아오고, 인터넷이 끊겼을 때만 저장해 둔 파일을 씀
// → 파일을 고쳐서 올리면 바로 반영돼요. 의뢰/로그 같은 데이터(Firebase)는 건드리지 않음
const CACHE = 'starkopf-v2';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  // 같은 사이트의 GET 요청만 (Firebase, 글꼴 등 바깥 주소는 그대로 통과)
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  // cache: 'no-cache' → 브라우저에 저장된 옛 파일 말고 서버에 새 파일이 있는지 꼭 확인
  const fresh = req.mode === 'navigate'
    ? fetch(req.url, { cache: 'no-cache' })
    : fetch(req, { cache: 'no-cache' });

  e.respondWith(
    fresh
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req).then(r => r || caches.match('./')))
  );
});
