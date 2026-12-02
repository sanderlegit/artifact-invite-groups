// Content scripts can't open the options page themselves, so they ask us.
browser.runtime.onMessage.addListener((msg) => {
  if (msg === "open-options") browser.runtime.openOptionsPage();
});
browser.action.onClicked.addListener(() => browser.runtime.openOptionsPage());
