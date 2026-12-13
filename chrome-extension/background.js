// TaskBoard に送る：右クリックメニューから、選んだ文章・リンク・ページを Inbox に追加する。
// TaskBoard を小さなウィンドウで #add?content=…&note=… 付きで開き、アプリ側が追加して閉じる。
// （ログインは TaskBoard にログイン済みの状態をそのまま使うので、この拡張はパスワードなどを持たない）
const APP_URL = 'https://tanakax-y.github.io/task-board/'
const MAX_TITLE = 120

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'selection', title: '選んだ文章を Inbox に送る', contexts: ['selection'] })
    chrome.contextMenus.create({ id: 'link', title: 'リンクを Inbox に送る', contexts: ['link'] })
    chrome.contextMenus.create({ id: 'page', title: 'このページを Inbox に送る', contexts: ['page'] })
  })
})

const oneLine = s => (s || '').replace(/\s+/g, ' ').trim()
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const pageRef = tab => [oneLine(tab?.title), tab?.url].filter(Boolean).join('\n')

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'selection') {
    // 選んだ文章：1行目をタスク名に、長い場合は全文をメモに入れ、どのページからかも残す
    const text = (info.selectionText || '').trim()
    const title = oneLine(text)
    const full = title.length > MAX_TITLE || text.includes('\n')
    send(clip(title, MAX_TITLE), [full ? text : '', pageRef(tab)].filter(Boolean).join('\n\n'))
  } else if (info.menuItemId === 'link') {
    const label = oneLine(info.selectionText)
    send(clip(label || info.linkUrl, MAX_TITLE), [info.linkUrl, tab?.title ? `（${oneLine(tab.title)} より）` : ''].filter(Boolean).join('\n'))
  } else if (info.menuItemId === 'page') {
    sendPage(tab)
  }
})

// ツールバーのアイコン（または Alt+Shift+I）でも、いま見ているページを送れる
chrome.action.onClicked.addListener(sendPage)

function sendPage(tab) {
  if (!tab?.url) return
  send(clip(oneLine(tab.title) || tab.url, MAX_TITLE), tab.url)
}

const popups = new Set()   // この拡張が開いたウィンドウ

async function send(content, note) {
  if (!content) return
  const p = new URLSearchParams({ content, note: note || '', id: crypto.randomUUID() })
  const w = await chrome.windows.create({ url: `${APP_URL}#add?${p}`, type: 'popup', width: 440, height: 340, focused: true })
  popups.add(w.id)
}

// アプリが追加を終えると URL が #added になる。ページが自分で閉じられなかったときの予備として、こちらでも閉じる
chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (!popups.has(tab.windowId) || !change.url?.endsWith('#added')) return
  setTimeout(() => chrome.windows.remove(tab.windowId).catch(() => {}), 1500)
})
chrome.windows.onRemoved.addListener(id => popups.delete(id))
