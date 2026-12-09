(function () {
  "use strict";

  chrome.action.onClicked.addListener((tab) => {
    if (!tab || tab.id == null) return;
    chrome.tabs.sendMessage(tab.id, { type: "kupas:toggle" }).catch(() => {});
  });
})();
