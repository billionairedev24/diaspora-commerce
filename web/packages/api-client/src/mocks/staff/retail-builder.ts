/* The staff product builder (Inventory › New product) calls Seller Center's routes under /v1/staff/own/seller/, where
   the BFF acts as AfroTransact Retail. The seller mocks answer them, so the builder behaves as it does in Seller Center. */
import { getResponse, http } from 'msw';

const RETAIL_BUILDER = '/v1/staff/own/seller/';

export const retailBuilderHandlers = [
  http.all(`*${RETAIL_BUILDER}*`, async ({ request }) => {
    const { sellerHandlers } = await import('../seller/handlers');
    const url = new URL(request.url);
    url.pathname = url.pathname.replace(RETAIL_BUILDER, '/v1/seller/');
    const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer();
    const res = await getResponse(sellerHandlers, new Request(url, { method: request.method, headers: request.headers, body }));
    return res ?? new Response(null, { status: 404 });
  })
];
