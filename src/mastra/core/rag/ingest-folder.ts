// scripts/ingest-folder-batch.ts
import fs from "fs-extra";
import path from "path";
import pLimit from "p-limit";
import { processAndStore } from "../rag/process-and-store";
import { v4 as uuidv4 } from "uuid";

const limit = pLimit(3); // control concurrency

export async function ingestFolderBatch(relativeFolder: string, category: string) {


  const folderPath = path.resolve(relativeFolder);

  console.log(`\n📁 Ingesting files from: ${folderPath}\n`);
  console.log(`📂 Category: ${category}\n`);


  // check if exists first
  if (!(await fs.pathExists(folderPath))) {
    throw new Error(`Folder does not exist: ${folderPath}`);
  }

  const files = await fs.readdir(folderPath);

  const tasks = files.map((file) =>
    limit(async () => {
      const ext = path.extname(file).toLowerCase();
      if (![".pdf", ".txt", ".csv"].includes(ext)) return;

      const fullPath = path.join(folderPath, file);

      console.log(`🚀 Processing: ${file}`);

      await processAndStore({
        filePath: fullPath,
        category,
        docId: uuidv4(),
      });
    })
  );

  await Promise.all(tasks);

  console.log("✅ Batch ingestion complete");
}
