# ResolvIQ — Complete Project & Architecture Guide

## Overview
**ResolvIQ** is an autonomous Enterprise IT Service Copilot powered by a self-correcting **Agentic RAG** (Retrieval-Augmented Generation) pipeline built with **FastAPI**, **LangGraph**, **Pinecone Serverless**, **Tavily AI**, and **Groq / OpenAI**.

Instead of naive linear RAG, ResolvIQ uses a closed-loop state machine that classifies intent, retrieves private runbooks, grades evidence quality, falls back to live vendor web search when internal docs are insufficient, and reformulates queries when evidence is weak.

## Core Architecture (6 LangGraph Nodes)
1. **Intent Classifier (`route_question`)**: Classifies incoming requests as `direct` (casual greetings/chat, answered immediately without vector retrieval) or `kb` (IT policies, VPN, MFA, password resets, outages, troubleshooting).
2. **Private KB Retrieval (`retrieve_kb`)**: Queries the Pinecone Serverless vector index (`resolviq-it-kb`) using `llama-text-embed-v2` (Pinecone Inference, 1024-dim) or `text-embedding-3-small` (OpenAI, 1536-dim) with `top_k=4`.
3. **KB Evidence Grader (`grade_kb`)**: Evaluates retrieved private runbook chunks as `good` or `weak`. If `good`, it routes to `generate_from_kb`. If `weak`, it routes to live web fallback.
4. **Live Web Fallback (`search_web` & `grade_web`)**: Queries Tavily Search (`max_results=5`) for live vendor status pages and advisories, then grades the web evidence.
5. **Self-Healing Query Rewrite (`rewrite_query`)**: If web evidence is `weak` and `retry_count < max_retries`, the query is rewritten with sharper technical keywords and sent back to `retrieve_kb`.
6. **Grounded Synthesis (`generate_from_kb` / `generate_from_web` / `insufficient`)**: Generates answers strictly grounded in verified evidence with clickable citations, or stops safely with an escalation message if evidence remains insufficient.

## Knowledge Base Modes: Main KB vs Visitor Sandbox
- **Main Knowledge Base (`enterprise-it-runbooks`)**: Protected by `ADMIN_API_KEY`. Contains the official ResolvIQ documentation and enterprise IT runbooks.
- **Visitor Sandbox Mode**: Any visitor can test RAG on their own `.pdf`, `.docx`, `.md`, or `.txt` files by choosing a custom **Sandbox Workspace Key** in the **Ingest Knowledge Doc** modal without needing the main `ADMIN_API_KEY`. Queries then run against that isolated `sandbox_<key>` Pinecone namespace.

## API Endpoints & Audit Logging
- `GET /api/health` — Returns service health, active environment, and Pinecone index name.
- `POST /api/chat` — Executes the LangGraph pipeline and returns `answer`, `source_used`, `trace`, `citations`, and `rewritten_query`.
- `POST /api/ingest` — Queues background chunking and Pinecone indexing (`job_id` + live progress/ETA via `GET /api/ingest/status/{job_id}`).
- `GET /api/audit` — Returns recent SQLite audit logs (`data/audit.db`) when authenticated with `x-admin-key`.
