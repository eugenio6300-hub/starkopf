// 앱 설치(PWA): 서비스워커 등록 + 안드로이드/PC 크롬용 "앱 설치" 버튼
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(console.error));
}

let deferred = null;
const btn = document.getElementById('installBtn');

// 설치 가능할 때만 버튼 보이기 (이미 설치했거나 아이폰이면 안 보임)
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferred = e;
  btn.hidden = false;
});

btn.addEventListener('click', async () => {
  if (!deferred) return;
  deferred.prompt();
  await deferred.userChoice;
  deferred = null;
  btn.hidden = true;
});

window.addEventListener('appinstalled', () => { btn.hidden = true; });
