(() => {
  const platform = document.documentElement.dataset.agMobileBrowser;
  if (!platform) return;

  // The landing page can install without starting Firebase or reading account data.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  const button = document.getElementById('ag-install-button');
  const guide = document.getElementById('ag-install-guide');
  const show = message => {
    guide.hidden = false;
    guide.textContent = message;
    button.setAttribute('aria-expanded', 'true');
  };
  const installed = () => show('تم التنزيل. افتح Ahmad Ghanem من الشاشة الرئيسية.');
  const fallback = () => {
    const ua = navigator.userAgent || '';
    const inApp = /; wv\)|FBAN|FBAV|Instagram|WhatsApp|TikTok/i.test(ua);
    if (platform === 'ios') {
      const notSafari = inApp || /CriOS|EdgiOS|FxiOS/i.test(ua) || !/Safari\//i.test(ua);
      show((notSafari ? 'افتح الرابط في Safari، ثم ' : '') + 'اضغط مشاركة ← إضافة إلى الشاشة الرئيسية. فعّل «فتح كتطبيق ويب» إذا ظهر الخيار.');
    } else {
      show((inApp ? 'افتح الرابط في Chrome، ثم ' : '') + 'من قائمة المتصفح ⋮ اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». لو نزلته من قبل، افتحه من الشاشة الرئيسية.');
    }
  };
  window.addEventListener('appinstalled', () => {
    window.agMobilePrompt = null;
    installed();
  });
  button.addEventListener('click', async () => {
    const prompt = window.agMobilePrompt;
    if (!prompt) return fallback();
    window.agMobilePrompt = null;
    button.disabled = true;
    try {
      const result = await prompt.prompt();
      const choice = result?.outcome ? result : await prompt.userChoice;
      if (choice?.outcome === 'accepted') installed();
    } catch {
      fallback();
    } finally {
      button.disabled = false;
    }
  });
})();
