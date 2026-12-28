/** 学部ごとの、推測できないアドレス — GET /uni-<番号>。中身も学部の名前も出さず、家勉部（ログイン）へ渡すだけ。番号の決まりは netlify/lib/uni.mjs */
import { exists } from '../lib/uni.mjs';

const page = (body, status) => new Response('<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><title>THINKING</title><meta property="og:title" content="THINKING">' +
  '<style>body{margin:0;font:16px/1.8 system-ui,sans-serif;background:#1c1f3d;color:#fffaf0;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center}</style></head><body>' + body + '</body></html>',
{ status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow, noarchive', 'Referrer-Policy': 'no-referrer' } });

export default async (req, ctx) => {
  const code = new URL(req.url).pathname.replace(/\/$/, '').split('/uni-')[1] || '';
  try {
    if (!(await exists(code, ctx && ctx.ip))) return page('<p>ページが見つかりません</p>', 404);
    return page('<p>開いています</p><script>location.replace("/app/ippan/?u=' + code + '")</script><noscript><p>JavaScript を使える設定にしてください</p></noscript>', 200);   // code は番号の形を確かめた後の英数字だけ
  } catch (e) { console.error('uni', e.message); return page('<p>うまく開けませんでした。少したってから、もう一度開いてください</p>', 500); }
};

export const config = { path: '/uni-*' };   // '/uni-:code' の書き方だと Netlify に届かない（2026/12/28 に確かめた）
