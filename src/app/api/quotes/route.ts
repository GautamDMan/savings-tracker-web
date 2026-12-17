import { getQuotes } from '@/lib/server/stocks';

const SYMBOL = /^[A-Z0-9&.\-^=]{1,25}$/i;

// GET /api/quotes?symbols=RELIANCE.NS,TCS.NS  ->  { quotes, errors, source }
export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get('symbols') ?? '';
  const symbols = raw.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
  if (symbols.length === 0) return Response.json({ error: 'Pass ?symbols=RELIANCE.NS,TCS.NS' }, { status: 400 });
  if (symbols.length > 50) return Response.json({ error: 'At most 50 symbols per request' }, { status: 400 });
  if (symbols.some(s => !SYMBOL.test(s))) return Response.json({ error: 'Invalid symbol' }, { status: 400 });
  return Response.json(await getQuotes(symbols), { headers: { 'Cache-Control': 'no-store' } });
}
