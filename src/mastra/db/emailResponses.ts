// Persistent store for email agent responses with Postgres fallback
import { Pool } from 'pg';

export interface EmailAgentResponse {
  messageId: string;
  threadId: string;
  emailType: string;
  sender: string;
  timeReceived: string; // ISO
  emailBody: string;
}

// In-memory fallback
const responses: EmailAgentResponse[] = [];

const DATABASE_URL = process.env.DATABASE_URL;
let pool: Pool | undefined;
let useDb = false;

if (DATABASE_URL) {
  pool = new Pool({ connectionString: DATABASE_URL });
  useDb = true;
  // Ensure table exists
  (async () => {
    try {
      await pool!.query(`
        CREATE TABLE IF NOT EXISTS email_responses (
          message_id TEXT PRIMARY KEY,
          thread_id TEXT,
          email_type TEXT,
          sender TEXT,
          time_received TIMESTAMPTZ,
          email_body TEXT
        );
      `);
    } catch (err) {
      console.error('Failed to ensure email_responses table exists', err);
      useDb = false; // fallback to in-memory on error
    }
  })();
}

export async function saveEmailAgentResponse(response: EmailAgentResponse) {
  if (useDb && pool) {
    try {
      await pool.query(
        `INSERT INTO email_responses(message_id, thread_id, email_type, sender, time_received, email_body)
         VALUES($1,$2,$3,$4,$5,$6)
         ON CONFLICT (message_id) DO UPDATE SET
           thread_id = EXCLUDED.thread_id,
           email_type = EXCLUDED.email_type,
           sender = EXCLUDED.sender,
           time_received = EXCLUDED.time_received,
           email_body = EXCLUDED.email_body;
        `,
        [response.messageId, response.threadId, response.emailType, response.sender, response.timeReceived, response.emailBody]
      );
      return;
    } catch (err) {
      console.warn('Failed to save email response to Postgres, falling back to memory', err);
    }
  }

  // Fallback to in-memory
  responses.push(response);
}

export async function getEmailAgentResponses(page: number = 1, pageSize: number = 10): Promise<{ data: EmailAgentResponse[]; total: number; page: number; pageSize: number }> {
  if (useDb && pool) {
    const offset = (page - 1) * pageSize;
    try {
      const totalRes = await pool.query('SELECT COUNT(*)::int AS count FROM email_responses');
      const total = totalRes.rows[0]?.count ?? 0;
      const res = await pool.query(
        'SELECT message_id, thread_id, email_type, sender, to_char(time_received,\'YYYY-MM-DD"T"HH24:MI:SS"Z"\') AS time_received, email_body FROM email_responses ORDER BY time_received DESC LIMIT $1 OFFSET $2',
        [pageSize, offset]
      );
      const data = res.rows.map((r: any) => ({
        messageId: r.message_id,
        threadId: r.thread_id,
        emailType: r.email_type,
        sender: r.sender,
        timeReceived: r.time_received,
        emailBody: r.email_body,
      }));

      return { data, total, page, pageSize };
    } catch (err) {
      console.warn('Failed to read email responses from Postgres, falling back to memory', err);
    }
  }

  const total = responses.length;
  const start = (page - 1) * pageSize;
  const end = start + pageSize;
  return {
    data: responses.slice(start, end),
    total,
    page,
    pageSize,
  };
}

export async function getResponsesGroupedByThread(): Promise<{
  threadId: string;
  count: number;
  messages: EmailAgentResponse[];
}[]> {
  if (useDb && pool) {
    try {
      const res = await pool.query(`
        SELECT thread_id, COUNT(*)::int AS count,
          array_agg(json_build_object(
            'messageId', message_id,
            'threadId', thread_id,
            'emailType', email_type,
            'sender', sender,
            'timeReceived', to_char(time_received,'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
            'emailBody', email_body
          ) ORDER BY time_received DESC) AS messages
        FROM email_responses
        GROUP BY thread_id
        ORDER BY MAX(time_received) DESC;
      `);

      return res.rows.map((r: any) => ({
        threadId: r.thread_id,
        count: r.count,
        messages: (r.messages || []).map((m: any) => ({
          messageId: m.messageId,
          threadId: m.threadId,
          emailType: m.emailType,
          sender: m.sender,
          timeReceived: m.timeReceived,
          emailBody: m.emailBody,
        })),
      }));
    } catch (err) {
      console.warn('Failed to group email responses from Postgres, falling back to memory', err);
    }
  }

  // In-memory fallback: group responses by threadId
  const map: Record<string, EmailAgentResponse[]> = {};
  for (const r of responses) {
    if (!map[r.threadId]) map[r.threadId] = [];
    map[r.threadId].push(r);
  }

  const out = Object.keys(map).map((threadId) => ({
    threadId,
    count: map[threadId].length,
    messages: map[threadId].sort((a, b) => (b.timeReceived > a.timeReceived ? 1 : -1)),
  }));

  // sort by newest message
  out.sort((a, b) => (b.messages[0]?.timeReceived > a.messages[0]?.timeReceived ? 1 : -1));
  return out;
}
