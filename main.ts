import { ensureMagicLinkRedirect } from './supabase';
import { initUI } from './ui';

// Kick off the app. First handle magic link tokens if present,
// then initialize the user interface.
(async () => {
  await ensureMagicLinkRedirect();
  await initUI();
})();