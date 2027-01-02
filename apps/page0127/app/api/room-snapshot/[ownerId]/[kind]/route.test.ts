import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from './route';

const { access, photo, download } = vi.hoisted(() => ({
  access: vi.fn(), photo: vi.fn(), download: vi.fn(),
}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({ storage: { from: () => ({ download }) } }),
}));
vi.mock('@/shared/lib/auth/getCurrentUser', () => ({ getCurrentUser: async () => null }));
vi.mock('@/entities/profile/api/getLibraryAccess', () => ({ canReadPrivateLibrary: access }));
vi.mock('@/features/growing-library/api/roomAccess', () => ({ canViewGrowingLibrary: async () => true }));
vi.mock('@/features/growing-library/api/getRoomSnapshot', () => ({ getRoomSnapshot: photo }));

const ownerId = '10000000-0000-0000-0000-000000000001';
const context = { params: Promise.resolve({ ownerId, kind: 'wide' }) };
const url = (version: string) => `https://example.test/api/room-snapshot/${ownerId}/wide?v=${version}`;

beforeEach(() => {
  vi.resetAllMocks();
  access.mockResolvedValue(true);
  photo.mockResolvedValue({ urls: { wide: url('1798081200000') } });
  download.mockResolvedValue({ data: new Blob(['fixture'], { type: 'image/webp' }), error: null });
});

describe('room snapshot access', () => {
  it('rejects removed or unapproved viewers before loading the file', async () => {
    access.mockResolvedValue(false);
    const response = await GET(new Request(url('1798081200000')), context);
    expect(response.status).toBe(404);
    expect(photo).not.toHaveBeenCalled();
    expect(download).not.toHaveBeenCalled();
  });

  it('only fetches the current version and never sends a shared-cache response', async () => {
    expect((await GET(new Request(url('1')), context)).status).toBe(404);
    expect(download).not.toHaveBeenCalled();
    const response = await GET(new Request(url('1798081200000')), context);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(download).toHaveBeenCalledWith(`${ownerId}/progress-safe/wide.webp`, { cacheNonce: '1798081200000' });
  });
});
