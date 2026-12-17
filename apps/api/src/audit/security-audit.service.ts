import { Injectable, Logger } from '@nestjs/common';

export type SecurityEvent =
  | 'auth.login.succeeded'
  | 'auth.login.failed'
  | 'auth.register.succeeded'
  | 'auth.register.rejected'
  | 'auth.logout'
  | 'auth.refresh.replay_detected'
  | 'csrf.rejected'
  | 'rate_limit.exceeded'
  | 'auth.password.changed'
  | 'auth.session.revoked'
  | 'auth.account.deleted'
  | 'auth.email.verified'
  | 'auth.password.reset_requested'
  | 'auth.password.reset'
  | 'api_key.created'
  | 'api_key.revoked'
  | 'api_key.auth_failed';

export type SecurityEventFields = Record<string, unknown>;

@Injectable()
export class SecurityAuditService {
  private readonly logger = new Logger('SecurityAudit');

  record(event: SecurityEvent, fields: SecurityEventFields = {}): void {
    this.logger.log(
      JSON.stringify({
        securityEvent: event,
        timestamp: new Date().toISOString(),
        ...fields,
      }),
    );
  }
}
