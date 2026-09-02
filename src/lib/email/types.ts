export type EmailMessage = {
  to: string;
  subject: string;
  /** Plain text is the source of truth; HTML is a courtesy wrapper. */
  text: string;
};

export type SendResult = { ok: true; id: string | null } | { ok: false; error: string };

export interface EmailProvider {
  readonly name: 'resend' | 'log';
  isConfigured(): boolean;
  send(message: EmailMessage): Promise<SendResult>;
}
