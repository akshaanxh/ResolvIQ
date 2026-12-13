/**
 * ResolvIQ - Enterprise IT Agentic Copilot
 * Frontend Controller, Onboarding & Trace Visualizer
 */

const chatArea = document.getElementById('chat');
const chatForm = document.getElementById('chatForm');
const questionInput = document.getElementById('question');
const traceContainer = document.getElementById('trace');
const traceCount = document.getElementById('traceCount');
const sourceUsedEl = document.getElementById('sourceUsed');
const sendBtn = document.getElementById('sendBtn');
const activeKbBadge = document.getElementById('activeKbBadge');
const resetKbBtn = document.getElementById('resetKbBtn');

let activeNamespace = localStorage.getItem('resolviq_namespace') || '';

function updateActiveKbUi() {
  if (!activeKbBadge || !resetKbBtn) return;
  if (activeNamespace) {
    activeKbBadge.textContent = `KB: ${activeNamespace}`;
    resetKbBtn.classList.remove('hidden');
  } else {
    activeKbBadge.textContent = 'KB: MAIN (ResolvIQ Docs)';
    resetKbBtn.classList.add('hidden');
  }
}
updateActiveKbUi();

if (resetKbBtn) {
  resetKbBtn.addEventListener('click', () => {
    activeNamespace = '';
    localStorage.removeItem('resolviq_namespace');
    updateActiveKbUi();
  });
}

// Theme Toggle
const themeToggle = document.getElementById('themeToggle');
(function initTheme() {
  const saved = localStorage.getItem('resolviq_theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  if (themeToggle) themeToggle.textContent = saved === 'dark' ? '☀️' : '🌙';
})();

if (themeToggle) {
  themeToggle.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('resolviq_theme', next);
    themeToggle.textContent = next === 'dark' ? '☀️' : '🌙';
  });
}

// Onboarding Guide Toggle
const onboardingPanel = document.getElementById('onboardingPanel');
const toggleGuideBtn = document.getElementById('toggleGuideBtn');
if (toggleGuideBtn && onboardingPanel) {
  toggleGuideBtn.addEventListener('click', () => {
    const isHidden = onboardingPanel.classList.toggle('hidden');
    toggleGuideBtn.textContent = isHidden ? 'Show Guide' : 'Hide Guide';
  });
}

// Clear Chat
const clearChatBtn = document.getElementById('clearChatBtn');
if (clearChatBtn) {
  clearChatBtn.addEventListener('click', () => {
    chatArea.innerHTML = '';
    renderTraces([]);
    sourceUsedEl.textContent = '—';
    setWorkflowStep(null);
  });
}

function escapeHtml(str = '') {
  return str.replace(/[&<>'"]/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  }[c]));
}

function formatMarkdown(text = '') {
  let content = escapeHtml(text);
  content = content.replace(/```([a-zA-Z0-9_\-]*)?\n([\s\S]*?)```/g, (m, lang, code) => `<pre><code>${code.trim()}</code></pre>`);
  content = content.replace(/`([^`]+)`/g, '<code>$1</code>');
  content = content.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  const lines = content.split('\n');
  let inList = false;
  let formatted = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      if (!inList) {
        formatted.push('<ul>');
        inList = true;
      }
      formatted.push(`<li>${trimmed.substring(2)}</li>`);
    } else if (/^\d+\.\s/.test(trimmed)) {
      if (!inList) {
        formatted.push('<ol>');
        inList = true;
      }
      formatted.push(`<li>${trimmed.replace(/^\d+\.\s/, '')}</li>`);
    } else {
      if (inList) {
        formatted.push('</ul>');
        inList = false;
      }
      if (trimmed.length > 0) formatted.push(`<p>${trimmed}</p>`);
    }
  }
  if (inList) formatted.push('</ul>');
  return formatted.join('');
}

async function parseJsonSafe(res) {
  const raw = await res.text();
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`Server returned non-JSON response (HTTP ${res.status}). Please retry.`);
  }
}

function appendMessage(role, rawText, source = '', citations = []) {
  const wrap = document.createElement('div');
  wrap.className = `message ${role}`;

  const isAssistant = role === 'assistant';
  const avatarHtml = isAssistant ? '<div class="msg-avatar">RQ</div>' : '';

  let sourceBadge = '';
  if (source === 'private_kb') {
    sourceBadge = '<div class="answer-source-badge badge-kb">Private Enterprise KB Verified</div>';
  } else if (source === 'web' || source === 'web_search') {
    sourceBadge = '<div class="answer-source-badge badge-web">Live Vendor Search (Tavily)</div>';
  } else if (source === 'direct') {
    sourceBadge = '<div class="answer-source-badge badge-direct">Direct Conversation</div>';
  } else if (source === 'insufficient_evidence') {
    sourceBadge = '<div class="answer-source-badge badge-warn">Insufficient Evidence • Escalate to IT</div>';
  }

  let citationsHtml = '';
  if (citations && citations.length > 0) {
    citationsHtml = `
      <div class="citations-box">
        <span class="citations-title">Verified Citations &amp; References:</span>
        ${citations.map(c => `
          <div class="citation-item">
            ${c.url ? `<a href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer">↗ ${escapeHtml(c.title || c.url)}</a>` : `<span>📄 ${escapeHtml(c.title)}</span>`}
          </div>
        `).join('')}
      </div>
    `;
  }

  const bodyHtml = isAssistant ? formatMarkdown(rawText) : `<p>${escapeHtml(rawText)}</p>`;
  const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  wrap.innerHTML = `
    ${avatarHtml}
    <div class="msg-card">
      <div class="msg-meta">
        <span class="msg-sender">${isAssistant ? 'ResolvIQ Copilot' : 'You'}</span>
        <span>${now}</span>
      </div>
      <div class="msg-body">${bodyHtml}</div>
      ${sourceBadge}
      ${citationsHtml}
    </div>
  `;

  chatArea.appendChild(wrap);
  chatArea.scrollTop = chatArea.scrollHeight;
}

function renderTraces(events = []) {
  if (!events || events.length === 0) {
    traceContainer.innerHTML = '<div class="empty-trace"><p>No active trace yet.<br>Send a query to inspect agent routing.</p></div>';
    traceCount.textContent = '0 Events';
    return;
  }

  traceCount.textContent = `${events.length} Events`;
  traceContainer.innerHTML = events.map(evt => `<div class="trace-item">${escapeHtml(evt)}</div>`).join('');
  traceContainer.scrollTop = traceContainer.scrollHeight;
}

function setWorkflowStep(activeStepId) {
  document.querySelectorAll('.flow-step').forEach(el => el.classList.remove('active'));
  if (activeStepId) {
    const target = document.getElementById(activeStepId);
    if (target) target.classList.add('active');
  }
}

async function askAgent(query) {
  if (!query || !query.trim()) return;

  const userQuestion = query.trim();
  appendMessage('user', userQuestion);
  questionInput.value = '';

  sendBtn.disabled = true;
  sourceUsedEl.textContent = 'Evaluating...';
  renderTraces(['LangGraph: Initiating execution graph...', 'Node START -> route_question']);
  setWorkflowStep('step-route');

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: userQuestion,
        namespace: activeNamespace || null
      })
    });

    const data = await parseJsonSafe(res);
    if (!res.ok) throw new Error(data.detail || 'Internal server error processing request');

    appendMessage('assistant', data.answer, data.source_used, data.citations || []);
    renderTraces(data.trace || []);
    sourceUsedEl.textContent = data.source_used || 'Completed';

    if (data.source_used === 'private_kb') setWorkflowStep('step-synthesize');
    else if (data.source_used === 'web' || data.source_used === 'web_search') setWorkflowStep('step-fallback');
    else setWorkflowStep(null);
  } catch (err) {
    appendMessage('assistant', `**Execution Error**: ${err.message}`, 'insufficient_evidence');
    renderTraces(['Pipeline interrupted with error', err.message]);
    sourceUsedEl.textContent = 'Failed';
    setWorkflowStep(null);
  } finally {
    sendBtn.disabled = false;
    questionInput.focus();
  }
}

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  askAgent(questionInput.value);
});

questionInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    chatForm.dispatchEvent(new Event('submit'));
  }
});

document.querySelectorAll('.example-chip').forEach(btn => {
  btn.addEventListener('click', () => askAgent(btn.textContent.trim()));
});

// Ingest Modal Handling
const modal = document.getElementById('uploadModal');
const openModalBtn = document.getElementById('openUpload');
const closeModalBtn = document.getElementById('closeUpload');
const uploadBtn = document.getElementById('uploadBtn');
const uploadStatus = document.getElementById('uploadStatus');
const ingestProgressWrap = document.getElementById('ingestProgressWrap');
const ingestStage = document.getElementById('ingestStage');
const ingestEta = document.getElementById('ingestEta');
const ingestBarFill = document.getElementById('ingestBarFill');
const modeSandboxBtn = document.getElementById('modeSandboxBtn');
const modeAdminBtn = document.getElementById('modeAdminBtn');
const sandboxKeyGroup = document.getElementById('sandboxKeyGroup');
const adminKeyGroup = document.getElementById('adminKeyGroup');

let ingestMode = 'sandbox';

if (modeSandboxBtn && modeAdminBtn) {
  modeSandboxBtn.addEventListener('click', () => {
    ingestMode = 'sandbox';
    modeSandboxBtn.classList.add('active');
    modeAdminBtn.classList.remove('active');
    sandboxKeyGroup.classList.remove('hidden');
    adminKeyGroup.classList.add('hidden');
  });
  modeAdminBtn.addEventListener('click', () => {
    ingestMode = 'admin';
    modeAdminBtn.classList.add('active');
    modeSandboxBtn.classList.remove('active');
    adminKeyGroup.classList.remove('hidden');
    sandboxKeyGroup.classList.add('hidden');
  });
}

openModalBtn.addEventListener('click', () => modal.classList.remove('hidden'));
closeModalBtn.addEventListener('click', () => {
  modal.classList.add('hidden');
  uploadStatus.textContent = '';
  uploadStatus.className = 'upload-status';
  if (ingestProgressWrap) ingestProgressWrap.classList.add('hidden');
});

uploadBtn.addEventListener('click', async () => {
  const fileInput = document.getElementById('fileInput');
  const adminKeyInput = document.getElementById('adminKey');
  const sandboxKeyInput = document.getElementById('sandboxKey');
  const file = fileInput.files[0];
  const adminKey = adminKeyInput ? adminKeyInput.value.trim() : '';
  const sandboxKey = sandboxKeyInput ? sandboxKeyInput.value.trim() : '';

  if (!file) {
    uploadStatus.textContent = 'Please choose a document first.';
    uploadStatus.className = 'upload-status error';
    return;
  }

  if (ingestMode === 'admin' && !adminKey) {
    uploadStatus.textContent = 'Main Admin Key is required for Main KB ingestion.';
    uploadStatus.className = 'upload-status error';
    return;
  }

  uploadStatus.textContent = `Uploading & chunking ${file.name}...`;
  uploadStatus.className = 'upload-status';
  uploadBtn.disabled = true;

  if (ingestProgressWrap) {
    ingestProgressWrap.classList.remove('hidden');
    ingestStage.textContent = 'Uploading file...';
    ingestEta.textContent = 'Calculating ETA...';
    ingestBarFill.style.width = '12%';
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('mode', ingestMode);
  formData.append('sandbox_key', sandboxKey);

  try {
    const headers = {};
    if (ingestMode === 'admin') {
      headers['X-Admin-Key'] = adminKey;
    }

    const res = await fetch('/api/ingest', {
      method: 'POST',
      headers,
      body: formData
    });

    const startData = await parseJsonSafe(res);
    if (!res.ok) throw new Error(startData.detail || 'Ingestion failed');

    const jobId = startData.job_id;
    const estTotal = startData.estimated_seconds || 10;

    if (ingestProgressWrap) {
      ingestStage.textContent = startData.chunks > 0
        ? `Queued (${startData.chunks} chunks)...`
        : 'Queued for PDF/doc parsing...';
      ingestEta.textContent = `Est. ~${estTotal}s`;
      ingestBarFill.style.width = '20%';
    }

    while (true) {
      await new Promise(r => setTimeout(r, 1000));
      const pollRes = await fetch(`/api/ingest/status/${jobId}`);
      const job = await parseJsonSafe(pollRes);
      if (!pollRes.ok) throw new Error(job.detail || 'Failed to check ingestion status');

      const elapsed = Math.round(job.elapsed_seconds || 0);
      const remaining = Math.max(0, Math.round((job.estimated_seconds || estTotal) - elapsed));
      const pct = job.total_chunks > 0
        ? Math.min(95, Math.max(20, Math.round((job.processed_chunks / job.total_chunks) * 100)))
        : 35;

      if (ingestProgressWrap) {
        ingestStage.textContent = job.stage || 'Indexing...';
        ingestEta.textContent = job.status === 'completed'
          ? `Done in ${elapsed}s`
          : `~${remaining}s left (${elapsed}s elapsed)`;
        ingestBarFill.style.width = job.status === 'completed' ? '100%' : `${pct}%`;
      }

      if (job.status === 'completed') {
        if (job.mode === 'sandbox' && job.namespace) {
          activeNamespace = job.namespace;
          localStorage.setItem('resolviq_namespace', activeNamespace);
        } else {
          activeNamespace = '';
          localStorage.removeItem('resolviq_namespace');
        }
        updateActiveKbUi();

        uploadStatus.textContent = `Indexed "${job.file}" into ${job.total_chunks} chunks in namespace "${job.namespace}" (${elapsed}s). Chat is now querying this KB!`;
        uploadStatus.className = 'upload-status success';
        fileInput.value = '';
        break;
      }

      if (job.status === 'failed') {
        throw new Error(job.error || 'Background ingestion failed');
      }
    }
  } catch (err) {
    uploadStatus.textContent = `Error: ${err.message}`;
    uploadStatus.className = 'upload-status error';
  } finally {
    uploadBtn.disabled = false;
  }
});
