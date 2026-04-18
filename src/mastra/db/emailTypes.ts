// In-memory store for email types and their scripts/templates
// Replace with a persistent DB in production

export interface EmailTypeScript {
  type: string;
  script: string;
}

const emailTypes: EmailTypeScript[] = [
  { type: 'complaint', script: 'We acknowledge your complaint and will address it promptly.' },
  { type: 'atm', script: 'Regarding your ATM issue, we apologize for the inconvenience and will assist you.' },
  { type: 'account_opening', script: 'Thank you for your interest in opening an account with us.' },
  { type: 'general', script: 'Thank you for contacting us. We appreciate your message.' }
];

export function getScriptForType(type: string): string {
  const found = emailTypes.find(e => e.type === type);
  return found ? found.script : emailTypes.find(e => e.type === 'general')!.script;
}

export function addEmailType(type: string, script: string) {
  if (!emailTypes.find(e => e.type === type)) {
    emailTypes.push({ type, script });
  }
}

export function listEmailTypes(): EmailTypeScript[] {
  return emailTypes;
}
