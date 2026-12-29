import { UserStoreData } from './store';

export type OnboardingStep = 'goal' | 'calibrate' | 'ready';

/**
 * Legacy five-step onboarding has been permanently removed.
 * All authenticated learners proceed directly to /home and may customize
 * preferences anytime via Profile or Settings.
 */
export function getNextStep(_state: UserStoreData | null): OnboardingStep {
  return 'ready';
}
