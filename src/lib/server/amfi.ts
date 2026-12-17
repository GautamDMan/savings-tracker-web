import type { Nav } from '../types';

/** Mutual fund NAVs come from AMFI's public NAVAll.txt (updated each evening). */
const DEFAULT_URLS = ['https://www.amfiindia.com/spages/NAVAll.txt', 'https://portal.amfiindia.com/spages/NAVAll.txt'];
const TTL_MS = 30 * 60 * 1000;
const UA = 'Mozilla/5.0 (compatible; SavingsTracker/1.0)';

const MONTHS: Record<string, string> = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
function isoDate(s: string): string {
  const m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(s.trim());
  return m ? `${m[3]}-${MONTHS[m[2].toLowerCase()] ?? '01'}-${m[1].padStart(2, '0')}` : s.trim();
}

/** Lines look like: code;isin;isin;name;nav;dd-Mon-yyyy. Category/AMC header lines are skipped. */
export function parseNavAll(text: string): Nav[] {
  const out: Nav[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const p = raw.trim().split(';');
    if (p.length < 6 || !/^\d+$/.test(p[0].trim())) continue;
    const nav = parseFloat(p[4]);
    if (!Number.isFinite(nav)) continue; // "N.A." etc.
    out.push({ code: p[0].trim(), name: p[3].trim(), nav, date: isoDate(p[5]) });
  }
  return out;
}

export function searchSchemes(list: Nav[], query: string, limit = 25): Nav[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const tokens = q.split(/\s+/);
  return list
    .filter(s => s.code === q || tokens.every(t => s.name.toLowerCase().includes(t)))
    .sort((a, b) => a.name.length - b.name.length)
    .slice(0, limit);
}

interface Book { at: number; list: Nav[]; byCode: Map<string, Nav>; stale?: boolean }
let book: Book | null = null;
let inflight: Promise<Book> | null = null;

export const __resetAmfiCache = () => { book = null; inflight = null; };

async function download(): Promise<Book> {
  const urls = [process.env.AMFI_NAV_URL, ...DEFAULT_URLS].filter((u): u is string => !!u);
  let lastErr = 'AMFI could not be reached';
  for (const url of urls) {
    let res: Response;
    try { res = await fetch(url, { headers: { 'User-Agent': UA }, cache: 'no-store', signal: AbortSignal.timeout(25000) }); }
    catch { lastErr = 'AMFI could not be reached'; continue; } // any network failure, whichever runtime reports it
    if (!res.ok) { lastErr = `AMFI returned ${res.status}`; continue; }
    const list = parseNavAll(await res.text());
    if (list.length < 100) { lastErr = 'AMFI returned an unexpected file'; continue; }
    return { at: Date.now(), list, byCode: new Map(list.map(s => [s.code, s])) };
  }
  throw new Error(lastErr);
}

/** In-memory cache (the file is ~2 MB, too big for Next's fetch cache). Serves stale data if AMFI is down. */
export async function loadSchemes(): Promise<Book> {
  if (book && Date.now() - book.at < TTL_MS) return book;
  inflight ??= download().finally(() => { inflight = null; });
  try { book = await inflight; return book; }
  catch (e) {
    if (book) return { ...book, stale: true };
    throw e;
  }
}
