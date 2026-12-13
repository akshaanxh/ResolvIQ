from pathlib import Path
import re
import threading
import time
import uuid
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Header, Query
from pydantic import BaseModel, Field
from app.core.config import get_settings
from app.rag.workflow import ask
from app.rag.vectorstore import add_documents, ensure_index
from app.services.ingestion import load_file, chunk_documents, SUPPORTED
from app.services.audit import write_audit, get_recent_audits

router = APIRouter(prefix="/api")
settings = get_settings()
_INGEST_JOBS: dict[str, dict] = {}
_JOBS_LOCK = threading.Lock()

class ChatRequest(BaseModel):
    question: str = Field(min_length=2, max_length=3000, description="The user query or IT problem description.")
    namespace: str | None = Field(default=None, description="Optional sandbox namespace for visitor-ingested docs.")

class ChatResponse(BaseModel):
    answer: str
    source_used: str
    trace: list[str] = []
    citations: list[dict] = []
    rewritten_query: str

@router.get("/health")
def health():
    return {
        "status": "healthy",
        "service": settings.app_name,
        "environment": settings.app_env,
        "index_name": settings.pinecone_index_name,
    }

@router.post("/chat", response_model=ChatResponse)
def chat(payload: ChatRequest):
    try:
        result = ask(payload.question, namespace=payload.namespace)
        write_audit(payload.question, result["source_used"], result.get("trace", []))

        return ChatResponse(
            answer=result["answer"],
            source_used=result["source_used"],
            trace=result.get("trace", []),
            citations=result.get("citations", []),
            rewritten_query=result.get("current_query", payload.question),
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

def _run_ingest_job(job_id: str, file_path: Path, namespace: str):
    started = time.time()
    try:
        with _JOBS_LOCK:
            _INGEST_JOBS[job_id]["status"] = "running"
            _INGEST_JOBS[job_id]["stage"] = f"Parsing & chunking {file_path.name}..."

        docs = load_file(file_path)
        chunks = chunk_documents(docs)

        if not chunks:
            raise ValueError("No readable text could be extracted from this file.")

        est = max(5, round(len(chunks) * 0.35 + 5))
        with _JOBS_LOCK:
            _INGEST_JOBS[job_id]["total_chunks"] = len(chunks)
            _INGEST_JOBS[job_id]["estimated_seconds"] = est
            _INGEST_JOBS[job_id]["stage"] = "Preparing Pinecone vector index..."

        ensure_index()

        with _JOBS_LOCK:
            _INGEST_JOBS[job_id]["stage"] = f"Embedding & indexing {len(chunks)} chunks..."

        def on_progress(done: int, total: int):
            with _JOBS_LOCK:
                _INGEST_JOBS[job_id]["processed_chunks"] = done
                _INGEST_JOBS[job_id]["stage"] = f"Indexed {done}/{total} chunks..."

        ids = add_documents(chunks, namespace=namespace, on_progress=on_progress)

        with _JOBS_LOCK:
            _INGEST_JOBS[job_id].update(
                {
                    "status": "completed",
                    "stage": "Completed",
                    "processed_chunks": len(chunks),
                    "ids_created": len(ids),
                    "elapsed_seconds": round(time.time() - started, 1),
                }
            )
    except Exception as exc:
        with _JOBS_LOCK:
            _INGEST_JOBS[job_id].update(
                {
                    "status": "failed",
                    "stage": "Failed",
                    "error": str(exc),
                    "elapsed_seconds": round(time.time() - started, 1),
                }
            )


@router.post("/ingest")
async def ingest(
    file: UploadFile = File(...),
    mode: str = Form(default="sandbox"),
    sandbox_key: str = Form(default=""),
    x_admin_key: str = Header(default=""),
):
    is_admin = mode == "admin"
    if is_admin:
        if x_admin_key != settings.admin_api_key:
            raise HTTPException(status_code=401, detail="Unauthorized: Invalid admin API key.")
        target_namespace = settings.pinecone_namespace
    else:
        clean_key = re.sub(r"[^a-zA-Z0-9_-]+", "-", sandbox_key.strip()).strip("-")[:32]
        if not clean_key:
            clean_key = uuid.uuid4().hex[:8]
        target_namespace = f"sandbox-{clean_key.lower()}"

    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in SUPPORTED:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported format '{suffix}'. Supported formats: {', '.join(sorted(SUPPORTED))}"
        )

    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    dest = upload_dir / Path(file.filename).name
    content = await file.read()
    dest.write_bytes(content)

    # Estimate roughly from file size so /api/ingest returns in <50ms without blocking
    estimated_seconds = max(8, min(60, round(len(content) / 40000) + 8))
    job_id = uuid.uuid4().hex[:12]

    with _JOBS_LOCK:
        _INGEST_JOBS[job_id] = {
            "job_id": job_id,
            "file": dest.name,
            "namespace": target_namespace,
            "mode": "admin" if is_admin else "sandbox",
            "status": "queued",
            "stage": "Queued for parsing...",
            "total_chunks": 0,
            "processed_chunks": 0,
            "ids_created": 0,
            "estimated_seconds": estimated_seconds,
            "started_at": time.time(),
            "elapsed_seconds": 0.0,
            "error": "",
        }

    threading.Thread(
        target=_run_ingest_job,
        args=(job_id, dest, target_namespace),
        daemon=True,
    ).start()

    return {
        "job_id": job_id,
        "message": "Document queued for background parsing and indexing",
        "file": dest.name,
        "namespace": target_namespace,
        "mode": "admin" if is_admin else "sandbox",
        "chunks": 0,
        "estimated_seconds": estimated_seconds,
    }


@router.get("/ingest/status/{job_id}")
def ingest_status(job_id: str):
    with _JOBS_LOCK:
        job = _INGEST_JOBS.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Ingestion job not found.")
        payload = dict(job)
        if payload["status"] in ("queued", "running"):
            payload["elapsed_seconds"] = round(time.time() - payload["started_at"], 1)
        payload.pop("started_at", None)
        return payload

@router.get("/audit")
def audit_logs(limit: int = Query(default=20, ge=1, le=100), x_admin_key: str = Header(default="")):
    if x_admin_key != settings.admin_api_key:
        raise HTTPException(status_code=401, detail="Unauthorized: Invalid admin API key.")
    return {"audits": get_recent_audits(limit=limit)}
