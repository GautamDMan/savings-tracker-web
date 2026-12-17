import { loadSchemes, searchSchemes } from '@/lib/server/amfi';

// GET /api/mf?q=parag parikh flexi   ->  { results }
// GET /api/mf?codes=119551,120503    ->  { navs, missing, stale }
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = params.get('q');
  const codes = (params.get('codes') ?? '').split(',').map(c => c.trim()).filter(Boolean);
  if (q === null && codes.length === 0) return Response.json({ error: 'Pass ?q=name or ?codes=119551,120503' }, { status: 400 });
  if (codes.length > 100 || codes.some(c => !/^\d{3,10}$/.test(c))) return Response.json({ error: 'Invalid scheme codes' }, { status: 400 });
  try {
    const book = await loadSchemes();
    const headers = { 'Cache-Control': 'no-store' };
    if (q !== null) return Response.json({ results: searchSchemes(book.list, q) }, { headers });
    const navs: Record<string, unknown> = {};
    const missing: string[] = [];
    for (const c of codes) { const n = book.byCode.get(c); if (n) navs[c] = n; else missing.push(c); }
    return Response.json({ navs, missing, stale: !!book.stale, source: 'AMFI' }, { headers });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : 'AMFI could not be reached' }, { status: 502 });
  }
}
