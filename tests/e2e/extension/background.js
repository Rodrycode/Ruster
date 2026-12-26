chrome.runtime.onInstalled.addListener(() =>
  chrome.contextMenus.create({ id: 'm', title: 'Marca de la extensión', contexts: ['page'] }),
);
chrome.contextMenus.onClicked.addListener(() => chrome.action.setBadgeText({ text: 'ok' }));
chrome.action.setBadgeText({ text: '7' });
chrome.action.setBadgeBackgroundColor({ color: '#c00000' });
const l = new OffscreenCanvas(32, 32).getContext('2d');
l.fillStyle = '#7b3ff2';
l.fillRect(4, 4, 24, 24);
chrome.action.setIcon({ imageData: l.getImageData(0, 0, 32, 32) });
