import { vectorStore, INDEX_NAME } from "./vector-store";

// vector-store.ts
export async function ensureVectorIndex() {
  try {
    console.log(`Checking/Creating index: ${INDEX_NAME}`);
    await vectorStore.createIndex({
      indexName: INDEX_NAME, // "email-agent-rag-documents"
      dimension: parseInt(process.env.PGVECTOR_EMBEDDING_DIM!), // Matches embedding model
    });
    console.log(`✅ Vector index "${INDEX_NAME}" is ready`);
  } catch (error) {
    console.error("Vector Index initialization failed:", error);
  }
}
