// scripts/run.ts
import { ingestFolderBatch } from "./ingest-folder";
import { ensureVectorIndex } from "./ensure-vector-index"
import path from "path";

(async () => {
  await ensureVectorIndex();
  await ingestFolderBatch(path.resolve("data/policies"), "policies");
})();



// npx tsx src/mastra/core/rag/run.ts                     
