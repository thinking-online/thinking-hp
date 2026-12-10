/**
 * 決まったリンク（/room/… と /coach/…）から Zoom へ飛ばす部品
 *
 * LINE のトークで押したリンクは、LINE の中のブラウザで開く。そこからは Zoom のアプリが立ち上がらないことがある
 * （特にタブレット・PC）。ポータルの「自習室に入る」は LINE の外のブラウザで開くので入れるが、決まったリンクは入れなかった。
 *   1. LINE の中で開かれたら、?openExternalBrowser=1 を付けて開き直す（LINE がふだんのブラウザで開き直してくれる）
 *   2. それでも LINE の中なら、Zoom を開くボタンと「ブラウザで開く」の案内を出す
 *   3. LINE の外なら、そのまま Zoom へ
 */
export function goZoom(req, joinUrl, page) {
  const ua = req.headers.get('user-agent') || '', u = new URL(req.url), inLine = /\bLine\//i.test(ua);
  const nostore = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
  if (inLine && !u.searchParams.has('openExternalBrowser')) {
    u.searchParams.set('openExternalBrowser', '1');
    return new Response(null, { status: 302, headers: { Location: u.pathname + u.search, ...nostore } });
  }
  if (inLine) {
    const href = String(joinUrl).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    return page('ブラウザで開いてください',
      'LINEの中では、Zoomが開けないことがあります。右上の「…」などから<b>「ブラウザで開く」</b>を選んで、もう一度開いてください。</p>' +
      '<p style="margin-top:16px"><a href="' + href + '" style="display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 20px;border-radius:10px;background:#2456d6;color:#fff;font-weight:700;text-decoration:none">このままZoomを開く</a>');
  }
  return new Response(null, { status: 302, headers: { Location: joinUrl, ...nostore } });
}
