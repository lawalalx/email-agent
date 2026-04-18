// In-memory store for email agent responses
// Replace with a persistent DB in production

export interface EmailAgentResponse {
  id: string;
  emailType: string;
  sender: string;
  timeReceived: string;
  emailBody: string;
}

const responses: EmailAgentResponse[] = [];

export function saveEmailAgentResponse(response: EmailAgentResponse) {
  responses.push(response);
}

export function getEmailAgentResponses(page: number = 1, pageSize: number = 10): { data: EmailAgentResponse[]; total: number; page: number; pageSize: number } {
  const total = responses.length;
  const start = (page - 1) * pageSize;
  const end = start + pageSize;
  return {
    data: responses.slice(start, end),
    total,
    page,
    pageSize
  };
}
