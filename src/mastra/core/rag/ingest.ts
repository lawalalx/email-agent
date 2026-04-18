// ingest.ts
import fs from "fs-extra";

import { PDFParse } from "pdf-parse";

import csvParser from "csv-parser";
import { MDocument } from "@mastra/rag";
import { embedMany } from "ai";
import { ModelRouterEmbeddingModel } from "@mastra/core/llm";
import { vectorStore, INDEX_NAME } from "./vector-store";

export async function extractText(filePath: string): Promise<string> {
  const ext = filePath.split(".").pop()?.toLowerCase();

  if (ext === "pdf") {
    const buffer = await fs.readFile(filePath);
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    return result.text;
  }

  if (ext === "txt") {
    return fs.readFile(filePath, "utf-8");
  }

  if (ext === "csv") {
    return new Promise((resolve, reject) => {
      let result = "";
      fs.createReadStream(filePath)
        .pipe(csvParser())
        .on("data", (row) => {
          result += Object.values(row).join(" ") + "\n";
        })
        .on("end", () => resolve(result))
        .on("error", reject);
    });
  }

  throw new Error("Unsupported file type");
}
