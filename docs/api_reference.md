# ResolvIQ API Reference

ResolvIQ exposes clean RESTful endpoints through FastAPI for chat interaction, real-time document ingestion, health monitoring, and compliance auditing.

---

## Base URL
```
http://localhost:8080/api
```

---

## Endpoints

### 1. Health & Readiness Probe
`GET /api/health`

Verifies that the API service and vector index configurations are operational.

#### Response:
```json
{
  "status": "healthy",
  "service": "ResolvIQ - Enterprise IT Agentic Copilot",
  "environment": "development",
  "index_name": "resolviq-it-kb"
}
```

---

### 2. Copilot Query / Resolution
`POST /api/chat`

Executes the LangGraph Agentic RAG workflow on the employee's query.

#### Request Body:
```json
{
  "question": "How do I configure and connect to the Corporate Secure VPN?"
}
```

#### Response:
```json
{
  "answer": "To connect to the Corporate Secure VPN:\n1. Open the Enterprise Secure Connect client...\n2. Sign in with SSO credentials...\n3. Complete the MFA prompt...",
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

---

### 3. Document Ingestion
`POST /api/ingest`

Uploads an IT handbook, runbook, or security policy file, recursively chunks it, generates vector embeddings, and indexes it into Pinecone.

#### Headers:
- `X-Admin-Key`: Required. Matches `ADMIN_API_KEY` defined in `.env`.

#### Form Data:
- `file`: Binary file upload (`.pdf`, `.txt`, `.md`, or `.docx`).

#### Response:
```json
{
  "message": "Document successfully ingested and indexed",
  "file": "vpn_security_policy_2026.pdf",
  "chunks": 8,
  "ids_created": 8
}
```

---

### 4. Compliance Audit Logs
`GET /api/audit?limit=20`

Retrieves historical query execution traces, sources used, and timestamps for security compliance.

#### Headers:
- `X-Admin-Key`: Required. Matches `ADMIN_API_KEY`.

#### Response:
```json
{
  "audits": [
    {
      "id": 1,
      "created_at": "2026-11-02T08:00:00.000Z",
      "question": "How do I connect to VPN?",
      "source_used": "private_kb",
      "trace": [
        "Router → KB",
        "Private KB retrieval → 4 chunks",
        "KB evidence grade → GOOD",
        "Answer generation → PRIVATE KB"
      ]
    }
  ]
}
```
