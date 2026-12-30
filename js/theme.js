// The Display choice (theme and text size), set before the page is drawn so the wrong
// theme never shows for a moment. Kept on this device only, in teach-us-to-pray-display;
// js/app.js offers the choice. With nothing kept: the device's theme, standard text.
try {
  const d = JSON.parse(localStorage.getItem('teach-us-to-pray-display')) || {};
  if (d.theme === 'light' || d.theme === 'dark') document.documentElement.dataset.theme = d.theme;
  if (d.size === 'l' || d.size === 'xl') document.documentElement.dataset.size = d.size;
} catch (e) { /* storage unavailable */ }
