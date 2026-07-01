"""Shared RAG helpers — chunk + embed (library + chat)."""

from __future__ import annotations

import time
from typing import Any, Optional

CHUNK_WORDS = 300
OVERLAP_WORDS = 37


def chunk_text(text: str, doc_name: str, doc_id: str) -> list[dict]:
    words = text.split()
    if not words:
        return []
    chunks: list[dict] = []
    start = 0
    index = 0
    while start < len(words):
        end = min(start + CHUNK_WORDS, len(words))
        content = " ".join(words[start:end]).strip()
        if content:
            doc_slug = doc_name.replace(" ", "_").replace("/", "_").replace(".", "_")
            chunks.append({
                "chunk_id": f"{doc_id}__{doc_slug}__{index}",
                "session_id": doc_id,
                "doc_name": doc_name,
                "chunk_index": index,
                "content": content,
                "word_start": start,
                "word_end": end,
                "embedding": None,
            })
            index += 1
        start += CHUNK_WORDS - OVERLAP_WORDS
    return chunks


def embed_chunks(mistral_client: Any, chunks: list[dict], batch_size: int = 20) -> list[dict]:
    if not mistral_client or not chunks:
        return chunks
    batches = [chunks[i:i + batch_size] for i in range(0, len(chunks), batch_size)]
    for batch_idx, batch in enumerate(batches):
        texts = [c["content"] for c in batch]
        for attempt in range(2):
            try:
                response = mistral_client.embeddings.create(
                    model="mistral-embed",
                    inputs=texts,
                )
                for chunk, emb_obj in zip(batch, response.data):
                    chunk["embedding"] = emb_obj.embedding
                break
            except Exception as e:
                if attempt == 0:
                    print(f"[embed] Batch {batch_idx} failed ({e}), retrying...")
                    time.sleep(2)
                else:
                    print(f"[embed] Batch {batch_idx} failed twice — skipping")
                    for chunk in batch:
                        chunk["embedding"] = None
    embedded = sum(1 for c in chunks if c.get("embedding") is not None)
    print(f"[embed] {embedded}/{len(chunks)} chunks embedded")
    return chunks


def synthesize_master_md(mistral_client: Any, text: str, system_prompt: str) -> str:
    """Short master reference — Mistral Small by default."""
    model = "mistral-small-latest"
    response = mistral_client.chat.complete(
        model=model,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": text[:120000]},
        ],
        max_tokens=4000,
        temperature=0.2,
    )
    return (response.choices[0].message.content or "").strip()
