// process-and-store.ts

import path from "path";
import crypto from "crypto";
import { MDocument } from "@mastra/rag";
import { embedMany } from "ai";
import { vectorStore, INDEX_NAME } from "./vector-store";
import { extractText } from "./ingest";
import { getEmbeddingModel } from "../llm/provider";

type ProcessInput = {
  filePath: string;
  category: string;
  docId: string;
  reindex?: boolean; // optional flag
};

export async function processAndStore({
  filePath,
  category,
  docId,
  reindex = true,
}: ProcessInput) {
  // 1. Extract text
  const text = await extractText(filePath);

  if (!text || text.trim().length === 0) {
    throw new Error("Empty document: nothing to index");
  }

  // 2. Generate file metadata
  const filename = path.basename(filePath);
  const createdAt = new Date().toISOString();

  // 🔐 Optional: hash for deduplication
  const fileHash = crypto
    .createHash("sha256")
    .update(text)
    .digest("hex");

  // 3. Optional re-index (delete old vectors)
  if (reindex) {
    await vectorStore.deleteVectors({
      indexName: INDEX_NAME,
      filter: { docId },
    });
  }

  // 4. Create document
  const doc = MDocument.fromText(text);

  // 5. Chunking (best practice)
  const chunks = await doc.chunk({
    strategy: "recursive",
    maxSize: 512,
    overlap: 50,
  });

  if (!chunks.length) {
    throw new Error("Chunking failed: no chunks generated");
  }

  // 6. Embedding (batched for performance)
  const { embeddings } = await embedMany({
    model: getEmbeddingModel(),
    values: chunks.map((c) => c.text),
  });

  // 7. Store in vector DB with rich metadata
  await vectorStore.upsert({
    indexName: INDEX_NAME,
    vectors: embeddings,
    metadata: chunks.map((chunk, i) => ({
      // 🔹 core content
      text: chunk.text,
      chunkIndex: i,

      // 🔹 document identity
      docId,
      filename,
      filePath,

      // 🔹 organization
      category,

      // 🔹 tracking
      createdAt,
      hash: fileHash,
      chunkId: chunk.id_,

      // 🔹 optional future filters
      source: "upload",
      version: "v1",
    })),
  });

  return {
    success: true,
    docId,
    filename,
    category,
    totalChunks: chunks.length,
    message: "Document indexed successfully",
  };
}
