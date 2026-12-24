import { isDemoUser } from '@/shared/lib/demo/demoAccount';

import type { AuthUser } from '@/shared/lib/auth/getVerifiedUser';

// Only pass the owner's own ID to the client. Wishlist access is independent.
// 2026-12-24: open to every signed-in member (was admin-only since #918).
// Demo accounts stay excluded because the API refuses their writes.
export function bingoOwnerId(viewer: AuthUser | null, profileId: string) {
  return viewer?.id === profileId && !isDemoUser(viewer)
    ? viewer.id
    : undefined;
}
