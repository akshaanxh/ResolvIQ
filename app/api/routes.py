from pathlib import Path
from fastapi import APIRouter, UploadFile, File, HTTPException, Header, Query
from pydantic import BaseModel, Field
from app.core.config import get_settings
from app.rag.workflow import ask
from app.rag.vectorstore import add_documents 
from app.services.ingestion import load_file, chunk_documents, SUPPORTED
from app.services.audit import write_audit, get_recent_audits

router = APIRouter(prefix="/api")
settings = get_settings()

class ChatRequest(BaseModel):
    question: str = Field(min_length=2, max_length=3000, description="The user query or IT problem description.")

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
        result = ask(payload.question)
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

@router.post("/ingest")
async def ingest(file: UploadFile = File(...), x_admin_key: str = Header(default="")):
    if x_admin_key != settings.admin_api_key:
        raise HTTPException(status_code=401, detail="Unauthorized: Invalid admin API key.")
    
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in SUPPORTED:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported format '{suffix}'. Supported formats: {', '.join(sorted(SUPPORTED))}"
        )
    
    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    dest = upload_dir / Path(file.filename).name
    dest.write_bytes(await file.read())

    docs = load_file(dest)
    chunks = chunk_documents(docs)
    ids = add_documents(chunks)

    return {
        "message": "Document successfully ingested and indexed",
        "file": dest.name,
        "chunks": len(chunks),
        "ids_created": len(ids)
    }

@router.get("/audit")
def audit_logs(limit: int = Query(default=20, ge=1, le=100), x_admin_key: str = Header(default="")):
    if x_admin_key != settings.admin_api_key:
        raise HTTPException(status_code=401, detail="Unauthorized: Invalid admin API key.")
    return {"audits": get_recent_audits(limit=limit)}
