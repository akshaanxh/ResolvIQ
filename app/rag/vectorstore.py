import time
from pinecone import Pinecone , ServerlessSpec
from langchain_core.embeddings import Embeddings
from langchain_openai import OpenAIEmbeddings
from langchain_pinecone import PineconeVectorStore
from app.core.config import get_settings

settings = get_settings()


_embeddings = None
_vectorstores: dict[str, PineconeVectorStore] = {}


EMBEDDING_DIMENSIONS = {
    "text-embedding-3-small": 1536,
    "text-embedding-3-large": 3072,
    "text-embedding-ada-002": 1536,
    "all-minilm-l6-v2": 384,
    "llama-text-embed-v2": 1024,
    "multilingual-e5-large": 1024,
}


class PineconeInferenceEmbeddings(Embeddings):
    """Hosted Pinecone Inference embeddings (no OpenAI key required)."""

    def __init__(self, api_key: str, model: str = "llama-text-embed-v2"):
        self.pc = Pinecone(api_key=api_key)
        self.model = model

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        vectors: list[list[float]] = []
        batch_size = 64
        for start in range(0, len(texts), batch_size):
            batch = texts[start : start + batch_size]
            res = self.pc.inference.embed(
                model=self.model,
                inputs=batch,
                parameters={"input_type": "passage", "truncate": "END"},
            )
            vectors.extend(item["values"] for item in res)
        return vectors

    def embed_query(self, text: str) -> list[float]:
        res = self.pc.inference.embed(
            model=self.model,
            inputs=[text],
            parameters={"input_type": "query", "truncate": "END"},
        )
        return res[0]["values"]



def get_embedding_dimension(model_name: str | None = None) -> int:
    if not settings.openai_api_key and settings.pinecone_api_key:
        return 1024
    name = (model_name or settings.embedding_model or "").strip()
    if not name:
        raise RuntimeError("Embedding model is not configured")

    normalized = name.lower()
    if normalized in EMBEDDING_DIMENSIONS:
        return EMBEDDING_DIMENSIONS[normalized]
    if "text-embedding-3-small" in normalized:
        return 1536
    if "text-embedding-3-large" in normalized:
        return 3072
    if "text-embedding-ada-002" in normalized:
        return 1536
    if "all-minilm" in normalized:
        return 384

    raise ValueError(
        f"Unsupported embedding model '{model_name or settings.embedding_model}' for Pinecone. "
        "Add the matching dimension to EMBEDDING_DIMENSIONS."
    )



def get_embeddings():
    global _embeddings
    if _embeddings is None:
        if settings.openai_api_key:
            _embeddings = OpenAIEmbeddings(
                model=settings.embedding_model,
                api_key=settings.openai_api_key,
            )
        elif settings.pinecone_api_key:
            _embeddings = PineconeInferenceEmbeddings(
                api_key=settings.pinecone_api_key,
                model="llama-text-embed-v2",
            )
        else:
            raise RuntimeError("Set OPENAI_API_KEY or PINECONE_API_KEY for embeddings.")
    return _embeddings




def ensure_index():
    if not settings.pinecone_api_key:
        raise RuntimeError("PINECONE_API_KEY is missing")

    desired_dimension = get_embedding_dimension()
    pc = Pinecone(api_key=settings.pinecone_api_key)
    names = [x["name"] for x in pc.list_indexes()]

    if settings.pinecone_index_name in names:
        index_info = pc.describe_index(settings.pinecone_index_name)
        current_dimension = getattr(index_info, "dimension", None)
        if current_dimension is None and isinstance(index_info, dict):
            current_dimension = index_info.get("dimension")

        if current_dimension is not None and current_dimension != desired_dimension:
            pc.delete_index(name=settings.pinecone_index_name)
            while settings.pinecone_index_name in [x["name"] for x in pc.list_indexes()]:
                time.sleep(1)

    if settings.pinecone_index_name not in [x["name"] for x in pc.list_indexes()]:
        pc.create_index(
            name=settings.pinecone_index_name,
            dimension=desired_dimension,
            metric="cosine",
            spec=ServerlessSpec(cloud="aws", region="us-east-1"),
        )
        while not pc.describe_index(settings.pinecone_index_name).status["ready"]:
            time.sleep(1)

    return pc.Index(settings.pinecone_index_name)





def get_vectorstore(namespace: str | None = None):
    ns = (namespace or settings.pinecone_namespace).strip() or settings.pinecone_namespace
    if ns not in _vectorstores:
        index = ensure_index()
        _vectorstores[ns] = PineconeVectorStore(
            index=index,
            embedding=get_embeddings(),
            namespace=ns,
        )
    return _vectorstores[ns]


def get_retriever(namespace: str | None = None):
    return get_vectorstore(namespace=namespace).as_retriever(search_kwargs={"k": settings.top_k})


def add_documents(chunks, namespace: str | None = None, on_progress=None):
    store = get_vectorstore(namespace=namespace)
    ids: list[str] = []
    batch_size = 32
    total = len(chunks)
    for start in range(0, total, batch_size):
        batch = chunks[start : start + batch_size]
        ids.extend(store.add_documents(batch))
        if on_progress:
            on_progress(min(start + len(batch), total), total)
    return ids


def seed_main_kb_if_empty():
    """Populate the main namespace with sample_kb docs if it has zero vectors."""
    try:
        if not settings.pinecone_api_key:
            return
        index = ensure_index()
        stats = index.describe_index_stats()
        namespaces = stats.get("namespaces", {}) if isinstance(stats, dict) else getattr(stats, "namespaces", {}) or {}
        main_ns = settings.pinecone_namespace
        ns_info = namespaces.get(main_ns, {})
        vec_count = ns_info.get("vector_count", 0) if isinstance(ns_info, dict) else getattr(ns_info, "vector_count", 0)
        if vec_count and vec_count > 0:
            return

        from pathlib import Path
        from app.services.ingestion import load_file, chunk_documents, SUPPORTED

        kb_dir = Path(settings.sample_kb_dir)
        if not kb_dir.exists():
            return
        docs = []
        for f in sorted(kb_dir.iterdir()):
            if f.is_file() and f.suffix.lower() in SUPPORTED:
                docs.extend(load_file(f))
        if docs:
            chunks = chunk_documents(docs)
            add_documents(chunks, namespace=main_ns)
            print(f"Seeded {len(chunks)} chunks into main KB namespace '{main_ns}'.")
    except Exception as exc:
        print(f"Main KB auto-seed skipped: {exc}")
