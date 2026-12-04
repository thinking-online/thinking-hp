// 共通テスト英語R 可視化リーディング ポータル — 合言葉ゲート（Netlify Edge Function）
// 運用手順は同じフォルダの portal-gate.README.md を読むこと。
//
// 守る範囲：/lesson/kashika/ 配下すべて（note 購入者用の入口）
//   /lesson/kashika/                  購入者用ポータル
//   /lesson/kashika/thinking_kyotsu_* 解説（netlify.toml の rewrite で元の /lesson/ のファイルを返す）
//   /lesson/kashika/pdf/*             問題PDF・スライドPDF（同上）
// 塾生用の /lesson/kyotsu-reading と、解説・PDF の元URLは守らない（今までどおり公開）
//
// 仕組み
//   1. 合言葉を知らない人には、THINKING デザインの入力ページを返す（HTTP 401）
//   2. 合言葉が合えば、署名付きクッキー（180日）を発行して元のURLへ戻す
//   3. 以後180日は、PDFを直接開いても解説ページを開いても、入力なしで通る
//   4. 合言葉を差し替えると、古い合言葉で入った端末は全部締め出され、
//      「合言葉が更新されました。noteの記事を読み直してください」と案内が出る
//   5. 合言葉が通るたびに、スプレッドシート（GAS）へ1行記録する（任意。又貸しの検知用）
//
// Netlify の環境変数（Site configuration → Environment variables）
//   PORTAL_PASSCODES  合言葉。複数ある場合はカンマ区切り（例: iwmAEbi4Zjut,次の合言葉）
//   PORTAL_SECRET     クッキーの署名用の秘密文字列（32文字以上のランダム。公開しない）
//   PORTAL_LOG_URL    （任意）アクティベーション記録を送る GAS ウェブアプリのURL
//   PORTAL_LOG_TOKEN  （任意）その GAS と合わせる合図の文字列
//   ※ PORTAL_PASSCODES と PORTAL_SECRET が揃うまで、ゲートは動かず今までどおり公開される
//
// 合言葉の照合ルール（購入者がつまずかないため）
//   前後の空白を除く／全角英数字は半角に直す／大文字小文字は区別しない

const PROTECTED = /^\/lesson\/kashika(\/|$)/;
const COOKIE = "kashika_pass";
const DAYS = 180;

export default async (request, context) => {
  const url = new URL(request.url);
  if (!PROTECTED.test(url.pathname)) return context.next();

  const codes = (Netlify.env.get("PORTAL_PASSCODES") || Netlify.env.get("BASIC_AUTH_PASSWORD") || "")
    .split(",").map(normalize).filter(Boolean);
  const secret = Netlify.env.get("PORTAL_SECRET") || "";
  if (codes.length === 0 || !secret) return context.next(); // 未設定 → ゲートなし

  const keyMaterial = secret + "|" + codes.join(",");

  // 1) 合言葉の送信
  if (request.method === "POST") {
    let code = "";
    try {
      const form = await request.formData();
      code = normalize(String(form.get("code") || ""));
    } catch (_) { code = ""; }
    if (code && codes.includes(code)) {
      const exp = Date.now() + DAYS * 86400 * 1000;
      const token = exp + "." + (await sign(keyMaterial, String(exp)));
      await logActivation(request, url, codes.indexOf(code) + 1);
      const headers = new Headers({
        "Location": url.pathname + url.search,
        "Cache-Control": "private, no-store",
        "Set-Cookie": `${COOKIE}=${token}; Path=/lesson/kashika; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`,
      });
      return new Response(null, { status: 303, headers });
    }
    return page(url, "wrong");
  }

  // 2) クッキー検証
  const state = await cookieState(request, keyMaterial);
  if (state === "ok") {
    const res = await serve(url, context);
    const h = new Headers(res.headers);
    h.set("Cache-Control", "private, no-store");
    h.set("X-Robots-Tag", "noindex, nofollow");
    return new Response(res.body, { status: res.status, headers: h });
  }

  // 3) 未認証 → 入力ページ（"stale" = 以前は入れていたが合言葉が更新された）
  return page(url, state === "stale" ? "stale" : "");
};

// /lesson/kashika/<rest> を実ファイルに対応させる
//   ""・index.html            → そのまま（購入者用ポータル lesson/kashika/index.html）
//   kyotsu-reading(.html)     → /lesson/kashika/index.html
//   それ以外                   → /lesson/<rest>（解説・PDF・画像の元ファイル。複製しない）
async function serve(url, context) {
  const m = url.pathname.match(/^\/lesson\/kashika\/?(.*)$/);
  const rest = m ? m[1] : "";
  if (rest === "" || rest === "index.html") return context.next();
  if (/^kyotsu-reading(\.html)?$/.test(rest)) return context.rewrite("/lesson/kashika/index.html");
  return context.rewrite("/lesson/" + rest + url.search);
}

// 合言葉の正規化：空白除去・全角→半角（NFKC）・小文字化
function normalize(s) {
  return String(s).normalize("NFKC").replace(/\s+/g, "").toLowerCase();
}

// 戻り値: "ok"（有効）／"stale"（形式は正しいが署名が合わない＝合言葉の差し替え後）／"none"
async function cookieState(request, keyMaterial) {
  const raw = request.headers.get("cookie") || "";
  const m = raw.match(new RegExp("(?:^|;\\s*)" + COOKIE + "=([^;]+)"));
  if (!m) return "none";
  const [expStr, sig] = m[1].split(".");
  const exp = Number(expStr);
  if (!exp || !sig) return "none";
  if (exp < Date.now()) return "none";
  const expect = await sign(keyMaterial, expStr);
  return timingSafeEqual(expect, sig) ? "ok" : "stale";
}

async function sign(keyMaterial, msg) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(keyMaterial), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// アクティベーション記録（任意）。失敗しても購入者の体験には影響させない。
async function logActivation(request, url, codeNo) {
  const logUrl = Netlify.env.get("PORTAL_LOG_URL") || "";
  const ua = request.headers.get("user-agent") || "";
  const device = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "その他";
  const app = /Line\//.test(ua) ? "LINE内ブラウザ" : /note/i.test(ua) && /Mobile/.test(ua) && !/Safari/.test(ua) ? "noteアプリ" : "ブラウザ";
  const ipHash = (await sign("ip|" + (Netlify.env.get("PORTAL_SECRET") || ""), context_ip(request))).slice(0, 12);
  const body = JSON.stringify({
    token: Netlify.env.get("PORTAL_LOG_TOKEN") || "",
    time: new Date().toISOString(),
    path: url.pathname,
    codeNo,
    device,
    app,
    ipHash,
    country: request.headers.get("x-country") || "",
  });
  console.log("[portal-gate] activation " + body); // Netlify のログにも残す
  if (!logUrl) return;
  try {
    await fetch(logUrl, { method: "POST", body, redirect: "follow", signal: AbortSignal.timeout(2500) });
  } catch (_) { /* 記録の失敗は無視 */ }
}

function context_ip(request) {
  return request.headers.get("x-nf-client-connection-ip") || request.headers.get("x-forwarded-for") || "";
}

function page(url, mode) {
  const action = escapeHtml(url.pathname + url.search);
  const notice =
    mode === "wrong" ? '<div class="err">合言葉が違います。前後の空白や、似た文字（l と 1、O と 0）を確認してください。</div>' :
    mode === "stale" ? '<div class="info">合言葉が更新されました。ご購入いただいた note の記事を読み直して、新しい合言葉を入力してください。</div>' : "";
  const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<title>共通テスト英語R 可視化リーディング｜合言葉の入力</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700;900&display=swap" rel="stylesheet">
<style>
:root{--navy:#16315f;--blue:#2457d6;--yellow:#ffe56a;--ink:#1a2744;--muted:#5c6b82;--line:#e3eaf3;--paper:#fff;--bg:#eef3f9;--soft:#f6f8fc;--ng:#c0392b}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px 16px;font-family:"Noto Sans JP",sans-serif;background:var(--bg);color:var(--ink);line-height:1.65}
.card{width:100%;max-width:420px;background:var(--paper);border:1px solid var(--line);border-radius:22px;padding:26px 20px 22px}
.tag{font-size:12px;font-weight:700;letter-spacing:.08em;color:var(--blue)}
h1{font-size:22px;line-height:1.3;margin:4px 0 6px;color:var(--navy)}
p{margin:0 0 14px;font-size:14px;color:var(--muted)}
label{display:block;font-size:13px;font-weight:700;margin:6px 0 6px}
input{width:100%;font:inherit;font-size:18px;letter-spacing:.06em;padding:13px 14px;border:1.5px solid var(--line);border-radius:14px;background:var(--soft);color:var(--ink);outline:none}
input:focus{border-color:var(--blue);background:#fff}
button{width:100%;margin-top:14px;padding:15px;border:0;border-radius:14px;background:var(--navy);color:#fff;font:inherit;font-size:16px;font-weight:900;letter-spacing:.04em;cursor:pointer}
button:active{transform:translateY(1px)}
.err{margin:0 0 10px;padding:10px 12px;border-radius:12px;background:#fdecea;color:var(--ng);font-size:13px;font-weight:700}
.info{margin:0 0 10px;padding:10px 12px;border-radius:12px;background:#fff7cc;color:var(--ink);font-size:13px;font-weight:700}
.pol{margin-top:14px;padding:11px 13px;border:1px solid var(--line);border-left:3px solid var(--navy);border-radius:10px;font-size:12.5px;color:var(--ink);line-height:1.6}
.pol b{display:block;font-size:11.5px;letter-spacing:.06em;color:var(--navy);margin-bottom:2px}
.hint{margin-top:12px;padding:12px 14px;background:var(--soft);border-radius:14px;font-size:12.5px;color:var(--muted)}
.hint b{color:var(--ink)}
.foot{margin-top:18px;text-align:center;font-size:11.5px;color:var(--muted)}
</style>
</head>
<body>
<form class="card" method="post" action="${action}" autocomplete="off">
  <div class="tag">共通テスト英語R 可視化リーディング</div>
  <h1>合言葉を入力してください</h1>
  <p>このページは購入者専用です。合言葉を入力すると、以後この端末では180日間、入力なしで開けます。</p>
  ${notice}
  <label for="code">合言葉</label>
  <input id="code" name="code" type="text" inputmode="text" autocapitalize="off" autocorrect="off" spellcheck="false" autofocus required>
  <button type="submit">開く</button>
  <div class="pol"><b>転用防止のために</b>合言葉が入力された日時と端末の種類を記録しています。購入者以外の方の利用や、SNS・グループでの共有が確認された場合は、その合言葉を無効にし、新しい合言葉を購入者の方だけに再案内します。ご自身の学習のためにお使いください。</div>
  <div class="hint"><b>合言葉はどこに？</b><br>ご購入いただいた note 記事の有料部分に記載しています。合言葉は不定期に変わります。開けなくなったら記事を読み直してください。</div>
  <div class="foot">学部別・逆転合格設計塾 THINKING ― 受験は根性じゃなく、設計。</div>
</form>
</body>
</html>`;
  return new Response(html, {
    status: 401,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export const config = { path: ["/lesson/kashika", "/lesson/kashika/*"] };
