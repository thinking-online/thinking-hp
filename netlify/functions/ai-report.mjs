/**
 * シンクの利用レポート（その月のページ。PDF で保存できる）
 * GET  ?m=2026-12&s=署名   … 毎月1日の LINE に付くリンク。署名がその月のものと合うときだけ開ける
 * POST { month }（先生の通行証）… その月のまとめを今すぐ先生の LINE に送る（試し用）
 */
import { verifySession } from '../lib/session.mjs';
import { compute, page, okSig, sendReport, lastMonth } from '../lib/aireport.mjs';

const txt = (t, status) => new Response(t, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export default async (req) => {
  try {
    if (req.method === 'POST') {
      let who;
      try { who = verifySession(req.headers.get('authorization')); } catch { return Response.json({ error: 'auth' }, { status: 401 }); }
      if (who.role !== 'staff' || who.ro) return Response.json({ error: 'not_allowed' }, { status: 403 });
      let b = {}; try { b = await req.json(); } catch { /* 空でよい */ }
      return Response.json(await sendReport(/^\d{4}-\d{2}$/.test(b.month || '') ? b.month : lastMonth()));
    }
    const u = new URL(req.url), m = u.searchParams.get('m') || '';
    if (!/^\d{4}-\d{2}$/.test(m) || !okSig(m, u.searchParams.get('s'))) return txt('このリンクは使えません', 403);
    return new Response(page(await compute(m)), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' } });
  } catch (e) {
    console.error('ai-report', e.message);
    return txt('レポートを作れませんでした', 500);
  }
};
