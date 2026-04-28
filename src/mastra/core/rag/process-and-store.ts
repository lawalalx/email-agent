import path from "path";
import crypto from "crypto";
import { MDocument } from "@mastra/rag";
import { embedMany } from "ai";

import { vectorStore, INDEX_NAME } from "./vector-store";
import { extractText } from "./ingest-files";
import { getEmbeddingModel } from "../llm/provider";

type ProcessInput = {
  filePath: string;
  category: string;
  type?: string | null;
  docId: string;
  reindex?: boolean;
};

/**
 * Main service function to handle document processing and vector storage.
 */
export async function processAndStore(input: ProcessInput) {
  const { filePath, category, type = null, docId, reindex = true } = input;

  // 1. Prepare Content
  const text = await extractText(filePath);
  if (!text?.trim()) throw new Error("Empty document: nothing to index");

  // 2. Prepare Metadata
  const metadataBase = {
    filename: path.basename(filePath),
    createdAt: new Date().toISOString(),
    hash: crypto.createHash("sha256").update(text).digest("hex"),
    docId,
    category,
    type,
    filePath,
    source: "upload",
    version: "v1",
  };

  // 3. Handle Clean-up (Reindexing)
  if (reindex) {
    await safeDelete(docId);
  }

  // 4. Transform to Chunks
  const chunks = await generateChunks(text);

  // 5. Generate Embeddings
  const { embeddings } = await embedMany({
    model: getEmbeddingModel(),
    values: chunks.map((c) => c.text),
  });

  // 6. Final Persistence
  await vectorStore.upsert({
    indexName: INDEX_NAME,
    vectors: embeddings,
    metadata: chunks.map((chunk, i) => ({
      ...metadataBase,
      text: chunk.text,
      chunkIndex: i,
      chunkId: chunk.id_,
    })),
  });

  return {
    success: true,
    docId,
    filename: metadataBase.filename,
    totalChunks: chunks.length,
    message: "Document indexed successfully",
  };
}

/** 
 * Helpers to keep the main function readable 
 */

async function safeDelete(docId: string) {
  try {
    await vectorStore.deleteVectors({
      indexName: INDEX_NAME,
      filter: { docId },
    });
  } catch (error: any) {
    if (!error.message?.includes("does not exist")) throw error;
    console.log(`[RAG] Skipping delete: Collection ${INDEX_NAME} not yet initialized.`);
  }
}

async function generateChunks(text: string) {
  const doc = MDocument.fromText(text);
  const chunks = await doc.chunk({
    strategy: "recursive",
    maxSize: 512,
    overlap: 50,
  });

  if (!chunks.length) throw new Error("Chunking failed: no content generated");
  return chunks;
}
