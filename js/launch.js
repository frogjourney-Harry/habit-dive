// 只處理主畫面 App 的冷啟動，不讀寫玩家資料、不等待 Firebase。
(function () {
  const installed = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches;
  if (!installed) return;
  const root = document.documentElement;
  const theme = document.querySelector('meta[name="theme-color"]'), previousTheme = theme && theme.content;
  if (theme) theme.content = '#3290c6';
  root.classList.add('app-launching');
  let closing = false, timer;
  const clear = () => {
    clearTimeout(timer);
    root.classList.remove('app-launching', 'app-launch-leaving');
    if (theme && theme.content === '#3290c6') theme.content = previousTheme;
    document.getElementById('app-launch')?.remove();
  };
  window.finishAppLaunch = function () {
    if (closing) return;
    closing = true;
    clearTimeout(timer);
    // 遊戲已完成首次 render，再淡出；沒有最低展示秒數或假的載入百分比。
    root.classList.add('app-launch-leaving');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) clear();
    else timer = setTimeout(clear, 180);
  };
  // 腳本失敗或裝置長時間停在背景，也不讓啟動畫面永久攔住操作。
  timer = setTimeout(clear, 4000);
  addEventListener('pageshow', e => { if (e.persisted) clear(); });
})();
