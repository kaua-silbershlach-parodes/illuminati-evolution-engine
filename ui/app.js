// Update driver for the blank template shell.
// Uses the global Tauri API (app.withGlobalTauri = true in tauri.conf.json):
// no bundler and no npm packages are needed for the interface.
const { getVersion } = window.__TAURI__.app;
const { check } = window.__TAURI__.updater;
const { relaunch } = window.__TAURI__.process;

const el = (id) => document.getElementById(id);
let pendingUpdate = null;

function setState(text) {
  el('upd-state').textContent = text;
}

function logLine(text) {
  const log = el('upd-log');
  const time = new Date().toLocaleTimeString();
  log.textContent += `[${time}] ${text}\n`;
  log.scrollTop = log.scrollHeight;
}

async function init() {
  try {
    el('version').textContent = 'v' + (await getVersion());
  } catch (err) {
    logLine('Could not read the app version: ' + err);
  }
}

async function checkNow() {
  el('btn-check').disabled = true;
  setState('checking...');
  try {
    const update = await check();
    if (!update) {
      setState('up to date');
      logLine('No update available. You are on the newest version.');
      el('btn-check').disabled = false;
      return;
    }
    pendingUpdate = update;
    setState('update available: ' + update.version);
    logLine(`Update found: ${update.version} (current: ${update.currentVersion}).`);
    el('btn-download').disabled = false;
  } catch (err) {
    setState('check failed');
    logLine('Update check failed: ' + err);
    el('btn-check').disabled = false;
  }
}

async function downloadAndInstall() {
  if (!pendingUpdate) return;
  el('btn-download').disabled = true;
  setState('downloading...');
  let downloaded = 0;
  let total = 0;
  try {
    await pendingUpdate.downloadAndInstall((event) => {
      if (event.event === 'Started') {
        total = event.data.contentLength || 0;
        logLine(`Download started (${total} bytes).`);
      } else if (event.event === 'Progress') {
        downloaded += event.data.chunkLength;
        if (total > 0) {
          el('upd-bar').style.width = Math.round((downloaded / total) * 100) + '%';
        }
      } else if (event.event === 'Finished') {
        el('upd-bar').style.width = '100%';
        logLine('Download finished.');
      }
    });
    setState('update installed - restart to apply');
    logLine('Update installed. Restart the app to apply it.');
    el('btn-restart').classList.remove('hidden');
  } catch (err) {
    setState('install failed');
    logLine('Download/install failed: ' + err);
    el('btn-download').disabled = false;
  }
}

el('btn-check').addEventListener('click', checkNow);
el('btn-download').addEventListener('click', downloadAndInstall);
el('btn-restart').addEventListener('click', () => relaunch());
init();

function cycleSignal(status) {
  const signal = {
    status: status,
    project: el('cycle-project').value.trim(),
    checkpoint: el('cycle-checkpoint').value.trim(),
    release: status === 'ok' ? 'hold' : 'hold',
    ts: new Date().toISOString(),
  };
  el('cycle-state').textContent = status;
  el('cycle-log').textContent = JSON.stringify(signal, null, 2);
}

el('btn-cycle-ok').addEventListener('click', () => cycleSignal('ok'));
el('btn-cycle-blocked').addEventListener('click', () => cycleSignal('blocked'));

const chatHistory = [];

async function chatSend() {
  const key = el('chat-key').value.trim();
  const text = el('chat-input').value.trim();
  if (!key || !text) {
    el('chat-state').textContent = 'key and message required';
    return;
  }
  el('chat-input').value = '';
  chatHistory.push({ role: 'user', content: text });
  el('chat-log').textContent += 'You: ' + text + '\n';
  el('chat-state').textContent = 'waiting';
  try {
    const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'llama-3.3-70b-versatile', messages: chatHistory }),
    });
    const data = await resp.json();
    const reply = data.choices[0].message.content;
    chatHistory.push({ role: 'assistant', content: reply });
    el('chat-log').textContent += 'Assistant: ' + reply + '\n';
    el('chat-state').textContent = 'ok';
    const match = reply.match(/\{[\s\S]*"status"[\s\S]*\}/);
    if (match) {
      try {
        const signal = JSON.parse(match[0]);
        el('cycle-state').textContent = signal.status || 'ok';
        el('cycle-log').textContent = JSON.stringify(signal, null, 2);
      } catch (e) { /* not a signal */ }
    }
  } catch (err) {
    el('chat-state').textContent = 'failed';
    el('chat-log').textContent += 'Error: ' + err + '\n';
  }
}

el('btn-chat-send').addEventListener('click', chatSend);
el('chat-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') chatSend(); });

el('btn-run-cycle').addEventListener('click', async () => {
  const project = el('cycle-project').value.trim() || 'tailscale-commander-elite';
  const checkpoint = el('cycle-checkpoint').value.trim() || 'CP18';
  el('runner-state').textContent = 'running';
  el('chat-input').value =
    'Run the evolution cycle test for project ' + project + ' at checkpoint ' + checkpoint +
    '. Reply with a short status and end with the cycle signal JSON: ' +
    '{"status":"ok","project":"' + project + '","checkpoint":"' + checkpoint +
    '","techniques":0,"improvements":0,"tests":"0/0","release":"hold","next":""}';
  await chatSend();
  el('runner-state').textContent = el('chat-state').textContent;
});

el('btn-open-muse').addEventListener('click', async () => {
  try {
    await window.__TAURI__.core.invoke('open_muse');
    el('runner-state').textContent = 'muse open';
  } catch (err) {
    el('runner-state').textContent = 'muse failed: ' + err;
  }
});
