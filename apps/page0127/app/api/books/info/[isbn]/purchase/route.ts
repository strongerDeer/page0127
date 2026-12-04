import { getYes24AddonLink } from '@/shared/api/book-provider/yes24';
import { isValidIsbn13 } from '@/shared/lib/isbn';

import { yes24PurchaseFallback } from '@/entities/book/model/bookSource';

type RouteContext = { params: Promise<{ isbn: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  const isbn = (await params).isbn.trim();
  if (!isValidIsbn13(isbn)) {
    return new Response(null, { status: 404 });
  }

  const requestedItemId = new URL(request.url).searchParams.get('itemId');
  const providerItemId =
    requestedItemId && /^[1-9][0-9]*$/.test(requestedItemId)
      ? requestedItemId
      : null;
  const affiliate = await getYes24AddonLink({ isbn, providerItemId });
  return new Response(null, {
    status: 302,
    headers: {
      Location: affiliate ?? yes24PurchaseFallback(isbn, providerItemId),
      'Cache-Control': 'no-store',
    },
  });
}
