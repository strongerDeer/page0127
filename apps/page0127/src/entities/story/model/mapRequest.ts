export type MyMapRequest = {
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  created_at: string;
  status: 'requested' | 'making' | 'ready';
  slug: string | null;
};

export const mapRequestKey = (userId: string) =>
  ['my-map-requests', userId] as const;
