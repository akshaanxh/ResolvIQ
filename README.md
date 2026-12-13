<div align="center">

# ⚡ ResolvIQ

### Autonomous Enterprise IT Service Copilot with Self-Correcting Agentic RAG

[![Python Version](https://img.shields.io/badge/python-3.11%2B-blue.svg?logo=python&logoColor=white)](https://www.python.org/)
[![LangGraph](https://img.shields.io/badge/Orchestration-LangGraph%20v1.1-orange.svg)](https://github.com/langchain-ai/langgraph)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI%200.116-009688.svg?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Pinecone](https://img.shields.io/badge/VectorDB-Pinecone%20Serverless-000000.svg?logo=pinecone&logoColor=white)](https://www.pinecone.io/)
[![Tavily](https://img.shields.io/badge/Search-Tavily%20AI-5b21b6.svg)](https://tavily.com/)
[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED.svg?logo=docker&logoColor=white)](Dockerfile)

<br />

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/akshaanxh/ResolvIQ)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-resolviq--wuck.onrender.com-5B46F6?style=for-the-badge)](https://resolviq-wuck.onrender.com/)

<p align="center">
  <b>Live App:</b> <a href="https://resolviq-wuck.onrender.com/">https://resolviq-wuck.onrender.com/</a>
</p>

<p align="center">
  <b>ResolvIQ</b> is a production-grade, self-healing enterprise IT support engine designed to resolve Tier-1 and Tier-2 IT inquiries with sub-second intent classification, private runbook vector retrieval, real-time live vendor intelligence fallback, and strict anti-hallucination guardrails.
</p>

[Key Features](#-key-features) •
[The Problem](#-the-enterprise-problem) •
[Architecture](#-system-architecture) •
[Quickstart](#-quickstart--installation) •
[API Reference](#-api-endpoints) •
[Docker Deployment](#-docker-deployment) •
[Author](#-author)

---

</div>

## 📌 The Enterprise Problem

Modern enterprise IT helpdesks are overwhelmed by repetitive support tickets (VPN troubleshooting, SSO/SAML configuration, MFA resets, endpoint security lockdowns, and peripheral diagnostics). 

Traditional IT chatbots rely on **Static / Naive RAG** which routinely causes critical failures in enterprise production:

1. **Context Blindness & Hallucinations**: Naive RAG unconditionally feeds retrieved vector chunks into LLM context, regardless of whether the retrieved documents actually answer the user's specific problem.
2. **Zero-Day Incidents & Stale Knowledge**: When external services suffer major outages (e.g., Microsoft 365, AWS, Okta, Slack, Cloudflare), static internal runbooks contain zero telemetry. Naive chatbots either hallucinate outdated internal fixes or provide misleading advice.
3. **Absence of Self-Correction**: When an employee submits an ambiguous query or technical jargon, naive systems fail silently rather than expanding search parameters, reformulating queries, or retrying.
4. **Vector Database Noise & Budget Waste**: Trivial conversational inputs (e.g. *"Hello"*, *"Thank you"*) trigger unnecessary embedding vector searches, degrading latency and inflating cloud costs.

---

## 💡 The ResolvIQ Solution

**ResolvIQ** transforms IT service automation by replacing naive linear retrieval with an autonomous **Closed-Loop LangGraph State Machine**:

- **Zero-Latency Intent Routing**: Instantly classifies incoming queries in <200ms, routing casual chat to direct conversational completion while routing technical tickets to the knowledge pipeline.
- **High-Precision Private KB Retrieval**: Queries Pinecone Serverless vector indexes using OpenAI embeddings (`text-embedding-3-small`) scoped to tenant-isolated namespaces.
- **Autonomous Evidence Grading**: An LLM-evaluator node grades private evidence relevance. If private documentation is incomplete, outdated, or absent, the graph autonomously triggers external fallback.
- **Real-Time Live Vendor Intelligence**: Integrates Tavily AI search to retrieve live cloud status pages, vendor incident reports, and zero-day patch advisories when internal runbooks fall short.
- **Self-Healing Query Reformulation Loop**: If initial evidence grades weak, an autonomous query expansion node reformulates the technical keywords and executes a corrective retry sequence.
- **Anti-Hallucination Guardrails & Source Citations**: Answers are strictly grounded in verified context. Every recommendation includes clickable source citations, runbook filenames, or vendor URLs.
- **Compliance & SOC2 Audit Trail**: Full observability into graph traversal decisions, node timings, and queries recorded in SQLite/Postgres for audit logging and IT compliance.
- **Dual LLM & Zero-OpenAI Embeddings:** Supports **Groq** (`GROQ_API_KEY` with automatic `/v1/models` resolution) or **OpenAI** (`OPENAI_API_KEY`), paired with **Pinecone Inference** (`llama-text-embed-v2`, 1024-dim) or `text-embedding-3-small`.
- **Visitor Sandbox + Auto-Seeded Main KB:** Visitors can upload and test their own `.pdf`/`.docx`/`.md`/`.txt` files in an isolated `sandbox-<key>` namespace without an admin key, while the main `enterprise-it-runbooks` namespace stays protected by `ADMIN_API_KEY` and auto-seeds [`resolviq_project_guide.md`](data/sample_kb/resolviq_project_guide.md) on startup.
- **Background Ingestion with Live ETA:** `POST /api/ingest` parses, chunks, and indexes documents asynchronously with live progress and time-remaining polling (`GET /api/ingest/status/{job_id}`).
- **Modern Editorial Desk & Onboarding:** 3-column workspace with Light/Dark mode (`Bricolage Grotesque` + `Plus Jakarta Sans` + `JetBrains Mono`), a collapsible 4-step New User Quickstart Guide, and live Decision Trace observability.

---

## 📊 Comparison: Naive RAG vs. ResolvIQ

| Capability | Naive RAG | Advanced Multi-Query RAG | ResolvIQ Agentic Copilot |
| :--- | :---: | :---: | :---: |
| **Intent Classification** | ❌ None (Search always runs) | ❌ None | ✅ Structured LLM Router |
| **Evidence Grading & Validation** | ❌ Blind pass-through | ⚠️ Heuristic score only | ✅ Self-reflective LLM Grader |
| **Real-time Live Vendor Fallback** | ❌ Vector DB only | ❌ Vector DB only | ✅ Autonomous Tavily Fallback |
| **Self-Correction & Query Expansion** | ❌ Fails on miss | ⚠️ Static query expansion | ✅ Dynamic adaptive retry loop |
| **Hallucination Protection** | ❌ Prone to extrapolation | ⚠️ Moderate | ✅ Strict Grounded Synthesis |
| **Observability & Traceability** | ❌ Black box | ⚠️ Partial logs | ✅ Node-by-node execution trace |
| **Zero-Downtime Document Ingestion** | ❌ Batch scripts only | ❌ Manual re-index | ✅ Secure authenticated API |

---

## 🏗️ System Architecture

### LangGraph Agentic Execution Flow

```mermaid
graph TD
    Start([User Request]) --> Router{01. Intent Router}
    
    Router -->|Conversational / Greeting| Direct[06. Direct Response Node]
    Router -->|IT Inquiry / Runbook| RetrieveKB[02. Pinecone Vector Retrieval]
    
    RetrieveKB --> GradeKB{03. Evidence Grader}
    GradeKB -->|Sufficient / High Confidence| GenKB[05. Grounded Runbook Synthesis]
    GradeKB -->|Insufficient / Stale / Absent| WebSearch[04. Real-time Live Web Search]
    
    WebSearch --> GradeWeb{Web Evidence Grader}
    GradeWeb -->|Relevant External Data| GenWeb[05. Grounded Vendor Synthesis]
    GradeWeb -->|Ambiguous Evidence| RetryCheck{Retry Budget < Max?}
    
    RetryCheck -->|Yes| RewriteQuery[04b. Autonomous Query Reformulator]
    RewriteQuery --> RetrieveKB
    RetryCheck -->|No| Escalation[07. Graceful Helpdesk Escalation]
    
    GenKB --> Audit([Compliance Audit Log & Output])
    GenWeb --> Audit
    Direct --> Audit
    Escalation --> Audit
```

---

## 🛠️ Tech Stack

- **Orchestration**: [LangGraph](https://github.com/langchain-ai/langgraph) (StateGraph state machines)
- **Backend Framework**: [FastAPI](https://fastapi.tiangolo.com/) (Asynchronous REST API, Pydantic v2)
- **Vector Database**: [Pinecone Serverless](https://www.pinecone.io/) (Cosine similarity, metadata filtering)
- **LLM & Embeddings**: [OpenAI](https://openai.com/) (`gpt-4o-mini`, `text-embedding-3-small`)
- **External Web Intelligence**: [Tavily AI](https://tavily.com/)
- **Document Ingestion**: [PyPDF](https://pypi.org/project/pypdf/), [python-docx](https://python-docx.readthedocs.io/), [LangChain Text Splitters](https://python.langchain.com/)
- **Frontend UI**: Vanilla ES6 JavaScript, HTML5, Modern CSS Glassmorphism & JetBrains Mono
- **Deployment**: Docker, Uvicorn, Gunicorn-compatible

---

## 🚀 Quickstart & Installation

### Prerequisites
- Python 3.11+
- Git
- OpenAI API Key
- Pinecone API Key
- Tavily API Key

### 1. Clone the Repository
```bash
git clone https://github.com/akshaanxh/ResolvIQ.git
cd ResolvIQ
```

### 2. Configure Environment Variables
Copy the template and provide your API keys:
```bash
cp .env.example .env
```
Edit `.env` with your preferred credentials:
```env
APP_NAME="ResolvIQ - Enterprise IT Agentic Copilot"
APP_ENV=development

OPENAI_API_KEY=sk-proj-...
OPENAI_MODEL=gpt-4o-mini
EMBEDDING_MODEL=text-embedding-3-small

PINECONE_API_KEY=pcsk_...
PINECONE_INDEX_NAME=resolviq-it-kb
PINECONE_NAMESPACE=enterprise-it-runbooks

TAVILY_API_KEY=tvly-...
ADMIN_API_KEY=admin-secret-key
```

### 3. Create Virtual Environment & Install Dependencies
```bash
python -m venv venv

# On Linux/macOS:
source venv/bin/activate

# On Windows (PowerShell):
.\venv\Scripts\Activate.ps1

pip install --upgrade pip
pip install -r requirements.txt
```

### 4. Seed the Enterprise Knowledge Base
Index the default corporate IT handbooks and service desk runbooks into Pinecone:
```bash
python ingest_sample_kb.py
```

### 5. Launch ResolvIQ
```bash
python run.py
```
Open your browser and navigate to:
```
http://localhost:8080
```

---

## 🐳 Docker Deployment

ResolvIQ is containerized for seamless cloud deployment (AWS ECS, Google Cloud Run, Azure Container Instances, or Kubernetes).

### Build & Run Container
```bash
# Build Docker image
docker build -t resolviq:latest .

# Run container with environment configuration
docker run -d -p 8080:8080 --env-file .env --name resolviq-app resolviq:latest
```
Check health:
```bash
curl http://localhost:8080/api/health
```

---

## 📡 API Endpoints

### 1. Query Copilot
```http
POST /api/chat
Content-Type: application/json

{
  "question": "How do I configure and connect to the Corporate Secure VPN?"
}
```

**Response**:
```json
{
  "answer": "To configure and connect to the Corporate Secure VPN:\n1. Open the Enterprise Secure Connect client...\n2. Sign in with SSO credentials...\n3. Complete MFA authentication push...",
  "source_used": "private_kb",
  "trace": [
    "Router → KB",
    "Private KB retrieval → 4 chunks",
    "KB evidence grade → GOOD",
    "Answer generation → PRIVATE KB"
  ],
  "citations": [
    {
      "title": "company_it_handbook.md",
      "url": "",
      "type": "private_kb"
    }
  ],
  "rewritten_query": "How do I configure and connect to the Corporate Secure VPN?"
}
```

### 2. Ingest Enterprise Document (Background Job + Live Status)
```http
POST /api/ingest
Content-Type: multipart/form-data

mode=sandbox&sandbox_key=my-test-kb&file=@enterprise_vpn_policy_2026.pdf
```
*(Pass `mode=admin` with header `X-Admin-Key: <ADMIN_API_KEY>` to index into the main `enterprise-it-runbooks` namespace.)*

**Response (`POST /api/ingest`)**:
```json
{
  "job_id": "a1b2c3d4e5f6",
  "message": "Document queued for background parsing and indexing",
  "file": "enterprise_vpn_policy_2026.pdf",
  "namespace": "sandbox-my-test-kb",
  "mode": "sandbox",
  "estimated_seconds": 10
}
```
Poll live progress & ETA: `GET /api/ingest/status/{job_id}`.

### 3. Compliance Audit Logs
```http
GET /api/audit?limit=25
X-Admin-Key: admin-secret-key
```

### 4. Health Check
```http
GET /api/health
```

---

## 📁 Repository Structure

```text
ResolvIQ/
├── app/
│   ├── api/
│   │   ├── __init__.py
│   │   └── routes.py             # FastAPI REST endpoints (/chat, /ingest, /audit, /health)
│   ├── core/
│   │   ├── __init__.py
│   │   ├── config.py             # Centralized Pydantic application settings
│   │   └── logging.py            # Structured logging configuration
│   ├── rag/
│   │   ├── __init__.py
│   │   ├── state.py              # TypedDict LangGraph state schema & Pydantic models
│   │   ├── vectorstore.py        # Pinecone vector store & OpenAI embeddings interface
│   │   └── workflow.py           # Core LangGraph agentic state machine & nodes
│   ├── services/
│   │   ├── __init__.py
│   │   ├── audit.py              # SQLite audit logging service & SOC2 tracking
│   │   └── ingestion.py          # Document loader (PDF/DOCX/TXT/MD) & chunker
│   └── main.py                   # FastAPI initialization & static asset mounting
├── data/
│   └── sample_kb/                # Production-ready IT handbooks & runbooks
│       ├── company_it_handbook.md
│       └── service_desk_runbook.md
├── docs/                         # Technical documentation
│   ├── architecture.md           # Deep dive into agentic state transitions
│   └── api_reference.md          # REST API specifications & schemas
├── notebooks/                    # Interactive development & testing notebooks
│   └── agentic_rag_pipeline.ipynb
├── static/                       # Production frontend assets
│   ├── css/style.css             # Glassmorphism dark theme styling
│   └── js/app.js                 # Real-time trace visualizer & chat controller
├── templates/
│   └── index.html                # Enterprise copilot dashboard template
├── uploads/                      # Target directory for ingested runtime docs
├── .dockerignore
├── .env.example                  # Environment variable reference template
├── .gitignore
├── Dockerfile                    # Production container configuration
├── LICENSE                       # Apache 2.0 License
├── README.md                     # Product documentation
├── ingest_sample_kb.py           # Automated knowledge base seeder script
├── requirements.txt              # Production Python package manifest
└── run.py                        # Uvicorn production entry point
```

---

## 🔒 Security & Privacy

- **Data Privacy**: Private internal runbooks indexed in Pinecone are queried strictly against tenant-isolated namespaces.
- **Zero Internet Leakage on Private Queries**: Questions answerable via private documentation never trigger external search queries or leak internal policy context to third parties.
- **Role-Based Ingestion**: The `/api/ingest` and `/api/audit` endpoints require strict `X-Admin-Key` header authentication.
- **SOC2 Audit Compliance**: All agent transitions, user questions, resolution sources, and timestamps are recorded for audit compliance.

---

## 👤 Author

**Akshaansh Veer**  
- **GitHub**: [@akshaanxh](https://github.com/akshaanxh)  
- **Contact**: workwakshaansh@gmail.com

---

## 📄 License

This project is licensed under the **Apache License 2.0** — see the [LICENSE](LICENSE) file for complete details.
