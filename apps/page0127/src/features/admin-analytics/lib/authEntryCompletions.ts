import type { AuthEntryCompletion } from '@/shared/lib/attribution/authEntry';

export type AuthEntryEventRow = {
  page_path: string;
  kind: AuthEntryCompletion;
};
export type AuthEntryPage = {
  path: string;
  existingLogins: number;
  signups: number;
};

export function groupAuthEntryPages(
  events: AuthEntryEventRow[]
): AuthEntryPage[] {
  const byPage = new Map<string, AuthEntryPage>();
  for (const event of events) {
    const page = byPage.get(event.page_path) ?? {
      path: event.page_path,
      existingLogins: 0,
      signups: 0,
    };
    if (event.kind === 'existing_login') page.existingLogins++;
    else page.signups++;
    byPage.set(page.path, page);
  }
  return [...byPage.values()].sort(
    (a, b) =>
      b.signups - a.signups ||
      b.existingLogins - a.existingLogins ||
      a.path.localeCompare(b.path)
  );
}
