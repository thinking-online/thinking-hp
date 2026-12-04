// 共通テスト英語R 可視化リーディング ポータル — 合言葉ゲート（Netlify Edge Function）
//
// 守る範囲（これ以外の /lesson/ はこれまでどおり公開）
//   /lesson/kyotsu-reading            /lesson/kyotsu-reading.html
//   /lesson/thinking_kyotsu_*.html    （第1問〜第8問の解説）
//   /lesson/pdf/*.pdf                 （問題PDF・講義スライドPDF）
//
// 仕組み
//   1. 合言葉を知らない人には、THINKING デザインの入力ページを返す（HTTP 401）
//   2. 合言葉が合えば、サイン付きクッキー（180日）を発行して元のURLへ戻す
//   3. 以後180日は、PDFを直接開いても解説ページを開いても、入力なしで通る
//
// Netlify の環境変数（Site configuration → Environment variables）
//   PORTAL_PASSCODES  合言葉。複数ある場合はカンマ区切り（例: iwmAEbi4Zjut,次の合言葉）
//   PORTAL_SECRET     クッキーの署名用の秘密文字列（32文字以上のランダム文字列。公開しない）
//   ※ 2つとも未設定のあいだは、ゲートは動かず今までどおり公開される（安全に先行デプロイできる）
//   ※ PORTAL_PASSCODES を変更すると、古い合言葉で作られたクッキーはすべて無効になる

const PROTECTED = /^\/lesson\/(kyotsu-reading(\.html)?|thinking_kyotsu_[^/]+\.html|pdf\/[^/]+\.pdf)$/;
const COOKIE = "kashika_pass";
const DAYS = 180;

export default async (request, context) => {
  const url = new URL(request.url);
  if (!PROTECTED.test(url.pathname)) return context.next();

  const codes = (Netlify.env.get("PORTAL_PASSCODES") || Netlify.env.get("BASIC_AUTH_PASSWORD") || "")
    .split(",").map((s) => s.trim()).filter(Boolean);
  const secret = Netlify.env.get("PORTAL_SECRET") || "";
  if (codes.length === 0 || !secret) return context.next(); // 未設定 → ゲートなし

  const keyMaterial = secret + "|" + codes.join(",");

  // 1) 合言葉の送信
  if (request.method === "POST") {
    let code = "";
    try {
      const form = await request.formData();
      code = String(form.get("code") || "").trim();
    } catch (_) { code = ""; }
    if (code && codes.includes(code)) {
      const exp = Date.now() + DAYS * 86400 * 1000;
      const token = exp + "." + (await sign(keyMaterial, String(exp)));
      const headers = new Headers({
        "Location": url.pathname + url.search,
        "Cache-Control": "private, no-store",
        "Set-Cookie": `${COOKIE}=${token}; Path=/lesson; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`,
      });
      return new Response(null, { status: 303, headers });
    }
    return page(url, true);
  }

  // 2) クッキー検証
  if (await hasValidCookie(request, keyMaterial)) {
    const res = await context.next();
    const h = new Headers(res.headers);
    h.set("Cache-Control", "private, no-store");
    h.set("X-Robots-Tag", "noindex, nofollow");
    return new Response(res.body, { status: res.status, headers: h });
  }

  // 3) 未認証 → 入力ページ
  return page(url, false);
};

async function hasValidCookie(request, keyMaterial) {
  const raw = request.headers.get("cookie") || "";
  const m = raw.match(new RegExp("(?:^|;\\s*)" + COOKIE + "=([^;]+)"));
  if (!m) return false;
  const [expStr, sig] = m[1].split(".");
  const exp = Number(expStr);
  if (!exp || !sig || exp < Date.now()) return false;
  const expect = await sign(keyMaterial, expStr);
  return timingSafeEqual(expect, sig);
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

function page(url, wrong) {
  const action = escapeHtml(url.pathname + url.search);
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
.hint{margin-top:16px;padding:12px 14px;background:var(--soft);border-radius:14px;font-size:12.5px;color:var(--muted)}
.hint b{color:var(--ink)}
.foot{margin-top:18px;text-align:center;font-size:11.5px;color:var(--muted)}
</style>
</head>
<body>
<form class="card" method="post" action="${action}" autocomplete="off">
  <div class="tag">共通テスト英語R 可視化リーディング</div>
  <h1>合言葉を入力してください</h1>
  <p>このページは購入者専用です。ご購入時に案内した合言葉を入力すると、以後この端末では入力なしで開けます。</p>
  ${wrong ? '<div class="err">合言葉が違います。大文字・小文字と、前後の空白を確認してください。</div>' : ""}
  <label for="code">合言葉</label>
  <input id="code" name="code" type="text" inputmode="text" autocapitalize="off" autocorrect="off" spellcheck="false" autofocus required>
  <button type="submit">開く</button>
  <div class="hint"><b>合言葉はどこに？</b><br>ご購入いただいた note 記事の有料部分に記載しています。学部別・逆転合格設計塾 THINKING の塾生の方は、公式LINEで案内しています。</div>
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

export const config = { path: "/lesson/*" };
