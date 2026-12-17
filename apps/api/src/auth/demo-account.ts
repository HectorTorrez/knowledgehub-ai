export const DEMO_ACCOUNT_EMAIL = 'demo@knowledgehub.ai';

export function isDemoAccountEmail(email: string): boolean {
  return email === DEMO_ACCOUNT_EMAIL;
}
