// Runs the checker only on sites the student turned on.
const FILES = ["core.js", "scan.js", "ucla.js", "any.js", "content.js"];

let queue = Promise.resolve();
const sync = () => queue = queue.then(async () => {
  const { origins = [] } = await chrome.permissions.getAll();
  const old = await chrome.scripting.getRegisteredContentScripts({ ids: ["clash"] });
  if (old.length) await chrome.scripting.unregisterContentScripts({ ids: ["clash"] });
  if (origins.length) await chrome.scripting.registerContentScripts([{ id: "clash", matches: origins, js: FILES, allFrames: true, runAt: "document_idle" }]);
}).catch(e => console.warn("Staggr:", e.message));

chrome.runtime.onInstalled.addListener(() => {
  sync();
  chrome.contextMenus.removeAll(() => chrome.contextMenus.create({ id: "check", title: "Check selected class times", contexts: ["selection"] }));
});
chrome.runtime.onStartup.addListener(sync);
chrome.permissions.onAdded.addListener(sync);
chrome.permissions.onRemoved.addListener(sync);

// For pages the checker can't read by itself: select the text, right-click, check.
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "check" || !tab?.id) return;
  try {
    const target = { tabId: tab.id, frameIds: [info.frameId || 0] };
    await chrome.scripting.executeScript({ target, files: FILES });
    await chrome.scripting.executeScript({ target, func: t => globalThis.ClashPage.checkText(t), args: [info.selectionText || ""] });
  } catch (e) { console.warn("Staggr:", e.message); }
});

chrome.runtime.onMessage.addListener((m, sender) => {
  if (m?.type !== "count" || !sender.tab?.id || sender.frameId) return;
  chrome.action.setBadgeBackgroundColor({ color: "#b3261e", tabId: sender.tab.id });
  chrome.action.setBadgeText({ text: m.n ? String(m.n) : "", tabId: sender.tab.id });
});
