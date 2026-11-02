# ResolvIQ Technical Architecture

ResolvIQ is an enterprise-grade Autonomous IT Support & Service Desk Copilot driven by a self-correcting **Agentic Retrieval-Augmented Generation (Agentic RAG)** state machine orchestrated via **LangGraph**.

---

## 1. High-Level Architectural Overview

Traditional naive RAG workflows blindly retrieve semantic chunks and immediately pass them to an LLM for response synthesis. In enterprise IT environments, this causes critical failures:
1. **Hallucination over Stale Data**: When external incidents occur (e.g., Microsoft 365 outage, AWS region degradation), local private documentation cannot diagnose the outage.
2. **Context Degradation & Noise**: Retrieving irrelevant policies leads to inaccurate instructions that violate enterprise security protocols.
3. **High Latency & Cloud Costs**: Invoking vector search and embeddings for greetings or trivial interactions wastes budget.

ResolvIQ resolves these vulnerabilities by replacing naive linear RAG with a **Closed-Loop Agentic State Machine**.

```
                           ┌───────────────────────────────┐
                           │   Employee / API Request      │
                           └───────────────┬───────────────┘
                                           │
                                           ▼
                           ┌───────────────────────────────┐
                           │    01. Intent Classifier      │
                           └───────┬───────────────┬───────┘
                                   │               │
                            [Direct Chat]     [IT / Policy]
                                   │               │
                                   ▼               ▼
                ┌─────────────────────┐   ┌──────────────────────────────┐
                │ 06. Direct Response │   │ 02. Private KB Retrieval     │
                │     (Zero Cost)     │   │     (Pinecone Serverless)    │
                └─────────────────────┘   └───────────────┬──────────────┘
                                                          │
                                                          ▼
                                          ┌──────────────────────────────┐
                                          │ 03. Evidence Evaluation Node │
                                          └───────┬───────────────┬──────┘
                                                  │               │
                                              [Good]            [Weak]
                                                  │               │
                                                  │               ▼
                                                  │   ┌──────────────────────────┐
                                                  │   │ 04. Real-time Live Web   │
                                                  │   │     Intelligence (Tavily)│
                                                  │   └───────────┬──────────────┘
                                                  │               │
                                                  │               ▼
                                                  │   ┌──────────────────────────┐
                                                  │   │ 05. Web Evidence Grader  │
                                                  │   └─────┬──────────────┬─────┘
                                                  │         │              │
                                                  │      [Good]          [Weak]
                                                  │         │              │
                                                  │         │      (retry < max_retries)
                                                  │         │              │
                                                  │         │              ▼
                                                  │         │   ┌───────────────────────┐
                                                  │         │   │ Query Reformulation & │
                                                  │         │   │ Self-Correction Loop  │
                                                  │         │   └──────────┬────────────┘
                                                  │         │              │
                                                  │         │              └────┐
                                                  │         │                   │ (loop back)
                                                  ▼         ▼                   ▼
                                          ┌───────────────────────────┐ ┌───────────────┐
                                          │ Grounded Answer Synthesis │ │ 07. Graceful  │
                                          │ (Cited Runbooks/URLs)     │ │     Ticket    │
                                          └─────────────┬─────────────┘ │     Handoff   │
                                                        │               └───────┬───────┘
                                                        ▼                       ▼
                                          ┌─────────────────────────────────────────────┐
                                          │ Compliance & Audit Logging (SQLite / DB)    │
                                          └─────────────────────────────────────────────┘
```

---

## 2. Core Agentic Graph Components

### Node 01: Intent Classifier (`route_question`)
- **Model**: `gpt-4o-mini` with structured JSON schema (`RouteDecision`).
- **Function**: Classifies query into `kb` (technical IT, policy, troubleshooting) or `direct` (greetings, conversational interactions).
- **Impact**: Bypasses vector database searches for ~40% of non-technical enterprise chat traffic.

### Node 02: Private Knowledge Base Retrieval (`retrieve_kb`)
- **Store**: Pinecone Serverless vector database.
- **Embedding**: OpenAI `text-embedding-3-small` (1536 dimensions).
- **Retrieval Metric**: Cosine similarity top-$k$ MMR retrieval with namespace isolation (`enterprise-it-runbooks`).

### Node 03: Private Evidence Grader (`grade_kb`)
- **Model**: Structured JSON evaluator (`EvidenceGrade`).
- **Function**: Validates if retrieved chunks contain specific, actionable, and definitive steps to resolve the query.
- **Output**: Returns `good` (proceeds to synthesis) or `weak` (triggers web search fallback).

### Node 04: Real-Time Web Intelligence (`search_web`)
- **Engine**: Tavily Search API.
- **Function**: When private runbooks lack answers (e.g. cloud provider outages, zero-day CVE advisories, third-party software bugs), queries public vendor documentation in real-time.

### Node 05: Web Evidence Grader & Query Rewriter (`rewrite_query`)
- **Self-Correction**: If both private knowledge and initial web search yield ambiguous evidence, an LLM-powered query reformulator enriches technical keywords, expands acronyms, and retries the retrieval sequence before exhausting the attempt budget.

### Node 06: Grounded Synthesis (`generate_from_kb` / `generate_from_web`)
- Strict system prompts enforce that the LLM must answer **strictly** from verified context.
- Generates clear step-by-step resolution plans.
- Attaches structured citations (document filenames and external URLs).

### Node 07: Compliance & Audit Logging (`audit.py`)
- Every execution traces node transitions, timestamps, user queries, resolution sources, and latency into an audit log for SOC2/ISO27001 compliance.

---

## 3. Ingestion Engine Pipeline

```text
[Document Upload: PDF / DOCX / TXT / MD]
                   │
                   ▼
       [Type & Extension Validation]
                   │
                   ▼
[Document Parsing & Text Extraction via PyPDF / python-docx]
                   │
                   ▼
[Recursive Character Chunking (Size: 900, Overlap: 120)]
                   │
                   ▼
      [OpenAI Embedding Vectorization]
                   │
                   ▼
  [Upsert into Pinecone Namespace with Metadata]
```
