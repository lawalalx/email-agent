// Utility to load SKILL.md for a given category/type
// In production, load from S3 or DB. Here, just a stub for local file or fallback.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// ESM-compatible __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);



export function loadSkillContext(category: string): string {
  const skillsBaseDir = path.resolve(__dirname, '../../../.agents/skills/mastra');
  let context = '';

  // 1. ALWAYS load Global Core Skill first
  const globalSkillPath = path.join(skillsBaseDir, 'SKILL.md');
  if (fs.existsSync(globalSkillPath)) {
    context += `## CORE BANKING PRINCIPLES\n${fs.readFileSync(globalSkillPath, 'utf-8')}\n\n`;
  }

  // 2. APPEND Category-Specific Skill if it exists and isn't the global one
  if (category && category !== 'general') {
    const catSkillPath = path.join(skillsBaseDir, category, 'SKILL.md');
    if (fs.existsSync(catSkillPath)) {
      context += `## SPECIFIC ${category.toUpperCase()} INSTRUCTIONS\n${fs.readFileSync(catSkillPath, 'utf-8')}`;
    }
  }

  return context || 'Follow standard professional banking protocols.';
}
