/**
 * ResolvIQ - Enterprise IT Agentic Copilot
 * Frontend Controller & Trace Visualizer
 */

const chatArea = document.getElementById('chat');
const chatForm = document.getElementById('chatForm');
const questionInput = document.getElementById('question');
const traceContainer = document.getElementById('trace');
const traceCount = document.getElementById('traceCount');
const sourceUsedEl = document.getElementById('sourceUsed');
const sendBtn = document.getElementById('sendBtn');

// Helper: Escape HTML
function escapeHtml(str = '') {
  return str.replace(/[&<>'"]/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  }[c]));
}

// Markdown parser for assistant responses (code blocks, bold, lists, inline code)
function formatMarkdown(text = '') {
  let content = escapeHtml(text);

  // Fenced code blocks ```lang ... ```
  content = content.replace(/```([a-zA-Z0-9_\-]*)?\n([\s\S]*?)```/g, (match, lang, code) => {
    return `<pre><code>${code.trim()}</code></pre>`;
  });

  // Inline code `...`
  content = content.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Bold **...**
  content = content.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  // Bullet items (lines starting with - or * )
  const lines = content.split('\n');
  let inList = false;
  let formatted = [];

  for (let line of lines) {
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
      if (trimmed.length > 0) {
        formatted.push(`<p>${trimmed}</p>`);
      }
    }
  }
  if (inList) formatted.push('</ul>');

  return formatted.join('');
}

// Append message to chat
function appendMessage(role, rawText, source = '', citations = []) {
  const wrap = document.createElement('div');
  wrap.className = `message ${role}`;

  const isAssistant = role === 'assistant';
  const avatarHtml = isAssistant
    ? `<div class="avatar">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
        </svg>
      </div>`
    : '';

  let sourceBadge = '';
  if (source === 'private_kb') {
    sourceBadge = `<div class="answer-source-badge badge-kb">Private Enterprise KB Verified</div>`;
  } else if (source === 'web' || source === 'web_search') {
    sourceBadge = `<div class="answer-source-badge badge-web">Live Vendor Search (Tavily)</div>`;
  } else if (source === 'direct') {
    sourceBadge = `<div class="answer-source-badge badge-direct">Direct Conversation</div>`;
  } else if (source === 'insufficient_evidence') {
    sourceBadge = `<div class="answer-source-badge badge-warn">Insufficient Evidence &bull; Ticket Escalated</div>`;
  }

  let citationsHtml = '';
  if (citations && citations.length > 0) {
    citationsHtml = `
      <div class="citations-box">
        <span class="citations-title">Verified Citations & Runbook References:</span>
        ${citations.map(c => `
          <div class="citation-item">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
            </svg>
            ${c.url ? `<a href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.title || c.url)}</a>` : `<span>${escapeHtml(c.title)}</span>`}
          </div>
        `).join('')}
      </div>
    `;
  }

  const bodyHtml = isAssistant ? formatMarkdown(rawText) : `<p>${escapeHtml(rawText)}</p>`;
  const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  wrap.innerHTML = `
    ${avatarHtml}
    <div class="bubble">
      <div class="bubble-header">
        <span class="sender-name">${isAssistant ? 'ResolvIQ Copilot' : 'Employee Request'}</span>
        <span class="timestamp">${now}</span>
      </div>
      <div class="bubble-body">
        ${bodyHtml}
      </div>
      ${sourceBadge}
      ${citationsHtml}
    </div>
  `;

  chatArea.appendChild(wrap);
  chatArea.scrollTop = chatArea.scrollHeight;
}

// Render execution traces in right panel
function renderTraces(events = []) {
  if (!events || events.length === 0) {
    traceContainer.innerHTML = `
      <div class="empty-trace">
        <p>No active execution trace.</p>
      </div>`;
    traceCount.textContent = '0 Events';
    return;
  }

  traceCount.textContent = `${events.length} Events`;
  traceContainer.innerHTML = events.map(evt => `
    <div class="trace-item">${escapeHtml(evt)}</div>
  `).join('');
  traceContainer.scrollTop = traceContainer.scrollHeight;
}

// Set active sidebar step indicators
function setWorkflowStep(activeStepId) {
  document.querySelectorAll('.flow-step').forEach(el => el.classList.remove('active'));
  if (activeStepId) {
    const target = document.getElementById(activeStepId);
    if (target) target.classList.add('active');
  }
}

// Primary Ask Agent handler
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
      body: JSON.stringify({ question: userQuestion })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || 'Internal server error processing request');
    }

    appendMessage('assistant', data.answer, data.source_used, data.citations || []);
    renderTraces(data.trace || []);
    sourceUsedEl.textContent = data.source_used || 'Completed';

    // Step highlight depending on source used
    if (data.source_used === 'private_kb') setWorkflowStep('step-synthesize');
    else if (data.source_used === 'web' || data.source_used === 'web_search') setWorkflowStep('step-fallback');
    else setWorkflowStep(null);

  } catch (err) {
    appendMessage('assistant', `⚠️ **Execution Error**: ${err.message}`, 'error');
    renderTraces(['Pipeline interrupted with error', err.message]);
    sourceUsedEl.textContent = 'Failed';
    setWorkflowStep(null);
  } finally {
    sendBtn.disabled = false;
    questionInput.focus();
  }
}

// Event Listeners
chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  askAgent(questionInput.value);
});

// Allow Enter to submit (Shift+Enter for newline)
questionInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    chatForm.dispatchEvent(new Event('submit'));
  }
});

// Example Chips
document.querySelectorAll('.example-chip').forEach(btn => {
  btn.addEventListener('click', () => {
    askAgent(btn.textContent.trim());
  });
});

// Ingest Modal Handling
const modal = document.getElementById('uploadModal');
const openModalBtn = document.getElementById('openUpload');
const closeModalBtn = document.getElementById('closeUpload');
const uploadBtn = document.getElementById('uploadBtn');
const uploadStatus = document.getElementById('uploadStatus');

openModalBtn.addEventListener('click', () => modal.classList.remove('hidden'));
closeModalBtn.addEventListener('click', () => {
  modal.classList.add('hidden');
  uploadStatus.textContent = '';
  uploadStatus.className = 'upload-status';
});

uploadBtn.addEventListener('click', async () => {
  const fileInput = document.getElementById('fileInput');
  const adminKeyInput = document.getElementById('adminKey');
  const file = fileInput.files[0];
  const adminKey = adminKeyInput.value.trim();

  if (!file) {
    uploadStatus.textContent = 'Please choose a document first.';
    uploadStatus.className = 'upload-status error';
    return;
  }

  if (!adminKey) {
    uploadStatus.textContent = 'Admin key is required to ingest documents.';
    uploadStatus.className = 'upload-status error';
    return;
  }

  uploadStatus.textContent = `Chunking and embedding ${file.name}...`;
  uploadStatus.className = 'upload-status';
  uploadBtn.disabled = true;

  const formData = new FormData();
  formData.append('file', file);

  try {
    const res = await fetch('/api/ingest', {
      method: 'POST',
      headers: { 'X-Admin-Key': adminKey },
      body: formData
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Ingestion failed');

    uploadStatus.textContent = `Indexed "${data.file}" into ${data.chunks} chunks (${data.ids_created} Pinecone vectors created).`;
    uploadStatus.className = 'upload-status success';
    fileInput.value = '';
  } catch (err) {
    uploadStatus.textContent = `Error: ${err.message}`;
    uploadStatus.className = 'upload-status error';
  } finally {
    uploadBtn.disabled = false;
  }
});
