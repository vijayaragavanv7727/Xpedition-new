import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

/**
 * Legacy five-step onboarding has been permanently removed.
 * Edge middleware redirects /onboarding before this route executes;
 * this server redirect acts as a defense-in-depth fallback.
 */
export default async function LegacyOnboardingRedirectPage() {
  const supabase = createClient();
  if (supabase) {
    const { data } = await supabase.auth.getUser();
    if (data?.user) {
      redirect('/home');
    }
  }
  redirect('/login');
}
