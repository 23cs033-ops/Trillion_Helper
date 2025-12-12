chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "askOneMark",
    title: "Ask (1 Mark)",
    contexts: ["selection"]
  });

  chrome.contextMenus.create({
    id: "askCoding",
    title: "Ask Coding",
    contexts: ["selection"]
  });

  chrome.contextMenus.create({
    id: "openField",
    title: "Open Field (Paste Code)",
    contexts: ["selection"]
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab.id || !tab.url.startsWith("http")) return;

  chrome.scripting.executeScript(
    {
      target: { tabId: tab.id },
      files: ["content.js"]
    },
    () => {
      chrome.tabs.sendMessage(tab.id, {
        type: info.menuItemId,
        text: info.selectionText || ""
      });
    }
  );
});

// AIzaSyAEA6a8PQebxJSCec-cJlcM8W4uMMAKXF8