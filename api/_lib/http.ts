// The request and response types Vercel's Node runtime passes to each function.
// Declared here so the repo doesn't need the @vercel/node package for types alone.
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface VercelRequest extends IncomingMessage {
  query: Partial<Record<string, string | string[]>>;
  cookies: Partial<Record<string, string>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- parsed JSON of any shape; handlers validate it
  body: any;
}

export interface VercelResponse extends ServerResponse {
  status(code: number): VercelResponse;
  json(body: unknown): VercelResponse;
  send(body: unknown): VercelResponse;
}
