export const WEBHOOK_LOG_REPOSITORY = Symbol('WEBHOOK_LOG_REPOSITORY');

export interface WebhookLogRecord {
  id: string;
  eventId: string;
  provider: string;
  payload: Record<string, any>;
  processedAt: Date;
}

export interface IWebhookLogRepository {
  exists(eventId: string): Promise<boolean>;
  record(eventId: string, provider: string, payload: Record<string, any>): Promise<void>;
}
