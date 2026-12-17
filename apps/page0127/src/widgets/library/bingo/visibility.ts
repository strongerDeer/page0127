import { getAdminEmails, isAdminEmail } from '@/shared/lib/admin/config';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';

import type { AuthUser } from '@/shared/lib/auth/getVerifiedUser';

// Only pass the eligible owner's ID to the client. Wishlist access is independent.
export function bingoOwnerId(viewer: AuthUser | null, profileId: string) {
  return viewer?.id === profileId &&
    !isDemoUser(viewer) &&
    isAdminEmail(viewer.email, getAdminEmails())
    ? viewer.id
    : undefined;
}
