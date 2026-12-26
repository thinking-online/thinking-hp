#!/usr/bin/env python3
"""note 記事の画像（F01〜・P01〜）を、決まった見た目（NOTE_TEMPLATE「画像の見た目」）で PNG にする。

使い方:
  python3 noteimg.py <cards.json> <出力フォルダ> [--font-dir DIR]

cards.json は [{"file": "F01_この記事で手に入るもの.png", "kind": "checklist", ...}, ...]。
kind ごとの中身は下の RENDER の関数を見る。数字・答えは mknote.py がデータから入れる（手で打たない）。
フォントは M PLUS Rounded 1c（Medium・Bold・ExtraBold の ttf）を --font-dir に置く（リポジトリには入れない）。
書き出したあと、短い言葉の途中改行・はみ出しを数え、0件でなければ止まる（CLAUDE.md の見た目の決まり）。
"""
import json, sys, os, html, pathlib

W = 1280  # CSS px。2倍で書き出す（2560px）

CSS = """
@font-face{font-family:R;src:url('FONTDIR/MPLUSRounded1c-Medium.ttf');font-weight:500}
@font-face{font-family:R;src:url('FONTDIR/MPLUSRounded1c-Bold.ttf');font-weight:700}
@font-face{font-family:R;src:url('FONTDIR/MPLUSRounded1c-ExtraBold.ttf');font-weight:800}
*{box-sizing:border-box;margin:0;padding:0}
body{width:%dpx;background:#fff;font-family:R,sans-serif;color:#222;font-weight:500;line-break:strict;word-break:auto-phrase;text-wrap:pretty}
.page{padding:28px 56px 40px;position:relative}
.tag{display:inline-flex;align-items:center;border:3px solid #222;border-radius:12px;padding:6px 22px;opacity:.38;font-weight:800;font-size:30px;white-space:nowrap}
.wm{text-align:right;opacity:.38;font-weight:800;font-size:30px;margin-top:36px;white-space:nowrap}
h1{font-weight:800;font-size:58px;margin:40px 0 10px;line-height:1.3}
.sub{font-weight:700;font-size:32px;color:#444;margin-bottom:34px;line-height:1.5}
.box{border:3.5px solid #222;border-radius:22px;padding:28px 34px;margin-bottom:28px}
.label{display:inline-flex;align-items:center;justify-content:center;border:3px solid #222;border-radius:14px;padding:8px 26px;font-weight:800;font-size:32px;margin-bottom:14px;white-space:nowrap}
.y{background:#f9e4a2}.p{background:#f4c6bb}.b{background:#d3e4ef}.g{background:#d1e8d3}.v{background:#e4dcf2}
.row{display:flex;align-items:center;gap:22px;padding:16px 0;border-bottom:2px dashed #ccc;font-size:32px;line-height:1.5}
.row:last-child{border-bottom:none}
.chk{flex:none;width:50px;height:50px;border:3px solid #222;border-radius:10px;background:#f9e4a2;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:34px}
.steps{display:grid;grid-template-columns:max-content 1fr;gap:22px 24px}
.stepk{flex:none;min-width:190px;padding:14px 18px;border:3.5px solid #222;border-radius:20px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;font-size:36px;text-align:center;line-height:1.35;white-space:nowrap}
.stepv{flex:1;display:flex;align-items:center;border:3.5px solid #222;border-radius:20px;padding:22px 28px;font-size:31px;line-height:1.65}
table{width:100%%;border-collapse:separate;border-spacing:0;font-size:28px;line-height:1.5}
th{background:#f9e4a2;font-weight:800;padding:14px 16px;border-bottom:3px solid #222;text-align:left;white-space:nowrap}
td{padding:14px 16px;border-bottom:2px dashed #ccc;vertical-align:top}
table.mid td{vertical-align:middle}
th.n{text-align:center}td.n{white-space:nowrap;text-align:center;vertical-align:middle;font-weight:800}
.grade{display:flex;gap:20px;align-items:center;margin-bottom:10px}
.pts{display:inline-flex;align-items:baseline;justify-content:center;white-space:nowrap}
.pts b{font-size:46px;font-weight:800}.pts span{font-size:28px;font-weight:700;margin-left:4px}
.ans{font-size:29px;line-height:1.7;margin:6px 0 10px}
.why{font-size:27px;line-height:1.6;color:#333}
.para{font-size:31px;line-height:1.7;margin-bottom:14px}
.bar{display:flex;border:3.5px solid #222;height:150px;margin:10px 0 6px}
.seg{display:flex;flex-direction:column;align-items:center;justify-content:center;border-right:3px solid #222;font-weight:800;font-size:34px;line-height:1.25;overflow:hidden;white-space:nowrap;text-align:center}
.seg:last-child{border-right:none}
.ends{display:flex;justify-content:space-between;gap:16px;font-size:28px;margin-bottom:30px}
.circ{flex:none;width:64px;height:64px;border:3px solid #222;border-radius:50%%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:32px}
.tl{display:flex;align-items:center;gap:24px;padding:16px 0;border-bottom:2px dashed #ccc}
.tl .nm{flex:none;min-width:330px;font-weight:800;font-size:36px;white-space:nowrap}
.tl .ds{flex:1;font-size:29px;line-height:1.45}
.tl .mn{flex:none;font-weight:800;font-size:40px;white-space:nowrap}
.shot{border:3.5px solid #222;border-radius:18px;overflow:hidden}
.shot img{display:block;width:100%%}
.cap{font-size:27px;color:#333;margin-top:14px;line-height:1.5}
.nw{white-space:nowrap}
.qas{display:flex;flex-wrap:wrap;gap:14px 34px;align-items:center}
.qa{display:inline-flex;align-items:center;gap:12px;white-space:nowrap}
.qa .qn{display:inline-flex;align-items:center;justify-content:center;min-width:54px;padding:2px 12px;border-radius:10px;background:#e6e6e6;color:#222;font-size:26px;font-weight:700;line-height:1.5}
.qa b{font-weight:800;font-size:33px;line-height:1.5}
"""
COLORS = ['y', 'b', 'g', 'p', 'v', 'y', 'b', 'g', 'p', 'v']


def e(s):
    """エスケープ。**太字** と {{ 改行させない }} を使える。"""
    s = html.escape(str(s))
    import re
    s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
    s = re.sub(r'\{\{(.+?)\}\}', r'<span class="nw">\1</span>', s)
    return s


def head(c):
    out = '<div class="tag">THINKING 徹底解説 @king_of_juken</div>'
    out += f'<h1>{e(c["title"])}</h1>'
    if c.get('sub'):
        out += f'<div class="sub">{e(c["sub"])}</div>'
    return out


def checklist(c):
    out = head(c)
    for g in c['groups']:
        out += f'<div class="box"><div class="label {g.get("color", "y")}">{e(g["label"])}</div>'
        out += ''.join(f'<div class="row"><div class="chk">✓</div><div>{e(t)}</div></div>' for t in g['items'])
        out += '</div>'
    return out


def steps(c):
    out = head(c)
    n = len(c['steps'])
    out += '<div class="steps">'  # 左の箱の幅を全部の段でそろえる
    for i, (k, v) in enumerate(c['steps']):
        hl = ' y' if i == n - 1 else ''
        num = '' if c.get('nonum') else f'{i + 1}<br>'
        out += f'<div class="stepk{hl}">{num}{e(k)}</div><div class="stepv"><div>{e(v)}</div></div>'
    return out + '</div>'


def table(c):
    out = head(c)
    out += f'<div class="box"><table{" class=mid" if c.get("mid") else ""}><tr>' + ''.join(f'<th class="{"n" if j in c.get("num_cols", []) else ""}">{e(h)}</th>' for j, h in enumerate(c['head'])) + '</tr>'
    for r in c['rows']:
        out += '<tr>' + ''.join(f'<td class="{"n" if j in c.get("num_cols", []) else ""}"{" style=\"white-space:nowrap\"" if j in c.get("nowrap_cols", []) else ""}>{e(x)}</td>' for j, x in enumerate(r)) + '</tr>'
    out += '</table></div>'
    if c.get('note'):
        out += f'<div class="cap">{e(c["note"])}</div>'
    return out


def grades(c):
    out = head(c)
    for g in c['grades']:
        out += f'<div class="box"><div class="grade"><div class="label {g["color"]}" style="margin:0">{e(g["label"])}</div>'
        out += f'<div class="pts"><b>{e(g["score"])}</b><span>{e(g["unit"])}</span></div></div>'
        out += f'<div class="ans">{e(g["text"])}</div>' + ''.join(f'<div class="why">{e(w)}</div>' for w in g["why"].split('\n')) + '</div>'  # why を「訳：…（改行）採点：…」と書くと、別の行になる
    return out


def textbox(c):
    out = head(c)
    for b in c['boxes']:
        out += '<div class="box">'
        if b.get('label'):
            out += f'<div class="label {b.get("color", "y")}">{e(b["label"])}</div>'
        out += ''.join(f'<div class="para">{e(p)}</div>' for p in b['paras'])
        out += '</div>'
    return out


def answers(c):
    out = head(c)
    for i, (k, items) in enumerate(c['parts']):
        out += f'<div class="box"><div class="label {COLORS[i]}">{e(k)}</div><div class="para">'
        # [設問番号, 答え] の組は、番号を灰色の札・答えを太字にして見分けがつくようにする（「2 1」では番号と答えが分からない。2026-12-25）。文字だけの項目はそのまま
        if any(not isinstance(a, str) for a in items):
            out += '<div class="qas">' + ''.join(f'<span class="qa"><span class="qn">{e(a[0])}</span><b>{e(a[1])}</b></span>' if not isinstance(a, str) else f'<span class="nw">{e(a)}</span>' for a in items) + '</div></div></div>'
        else:
            out += '　'.join(f'<span class="nw">{e(a)}</span>' for a in items) + '</div></div>'
    return out


def timebar(c):
    out = head(c)
    total = sum(m for _, _, m in c['rows']); u = c.get('unit', '分')
    out += '<div class="bar">'
    for i, (k, _, m) in enumerate(c['rows']):
        w = m / total * 100
        txt = f'{e(c["short"][i])}<br>{m}{u}' if w >= 9 else ''  # 細すぎる区切り（見直しなど）は文字を入れない（下の一覧に書く）
        out += f'<div class="seg {COLORS[i] if k != "見直し" else ""}" style="width:{w:.3f}%">{txt}</div>'
    n = len(c['rows'])
    NW = lambda s: f'<span class="nw">{s}</span>'  # 「大問IV：5分」「右端の白い所＝見直し：7分」の途中で行を折らない
    small = [f'{k}：{m}{u}' for i, (k, _, m) in enumerate(c['rows']) if m / total * 100 < 9 and (i == n - 1 or k == '見直し')]
    thin = [f'{k}：{m}{u}' for i, (k, _, m) in enumerate(c['rows']) if m / total * 100 < 9 and not (i == n - 1 or k == '見直し')]  # 途中の細い帯（放送の先読みなど）
    mid = '<span>' + '　'.join(([f'細い帯＝{"・".join(NW(x) for x in thin)}'] if thin else []) + ([NW(f'右端の白い所＝{"・".join(small)}')] if small else [])) + '</span>' if small or thin else ''
    out += f'</div><div class="ends"><span class="nw">0{u}</span>{mid}<span class="nw">{total}{u}</span></div>'
    for i, (k, d, m) in enumerate(c['rows']):
        out += f'<div class="tl"><div class="circ {COLORS[i] if k != "見直し" else ""}">{i + 1}</div><div class="nm">{e(k)}</div><div class="ds">{e(d)}</div><div class="mn">{m}{u}</div></div>'
    return out


def stack(c):
    """年度ごとの積み上げの帯（まとめ記事用）。rows＝[[名前, [値, …]], …]・series＝[凡例, …]・unit・totals（右の合計を概算で書く時の文字）。"""
    out = head(c)
    top = max(sum(v) for _, v in c['rows']); u = c.get('unit', '')
    out += '<div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:26px">'
    out += ''.join(f'<div class="label {COLORS[i]}" style="margin:0;font-size:27px;padding:6px 18px">{e(k)}</div>' for i, k in enumerate(c['series'])) + '</div>'
    for n, (name, vals) in enumerate(c['rows']):
        tot = sum(vals)
        out += f'<div style="display:flex;align-items:center;gap:18px;margin-bottom:22px"><div class="nw" style="flex:none;width:180px;font-weight:800;font-size:34px">{e(name)}</div>'
        out += f'<div style="flex:1;min-width:0"><div class="bar" style="height:92px;margin:0;width:{tot / top * 100:.2f}%">'
        for i, v in enumerate(vals):
            if v:
                w = v / top * 100
                out += f'<div class="seg {COLORS[i]}" style="width:{v / tot * 100:.3f}%;font-size:29px">{f"{v:,}" if w >= c.get("min_w", 7) else ""}</div>'
        out += f'</div></div><div class="nw" style="flex:none;width:{c.get("total_w", 200)}px;text-align:right;font-weight:800;font-size:32px">{c.get("total_pre", "")}{e(c["totals"][n]) if c.get("totals") else f"{tot:,}"}{u}</div></div>'
    if c.get('note'):
        out += f'<div class="cap">{e(c["note"])}</div>'
    return out


def shot(c):
    out = head(c)
    for s in c['images']:
        out += f'<div class="shot" style="margin-bottom:22px"><img src="file://{s}"></div>'
    if c.get('note'):
        out += f'<div class="cap">{e(c["note"])}</div>'
    return out


def timebars(c):
    """年度ごとの帯を縦に並べる（まとめ記事用）。bars: [[年度, [分, …]], …]、short: 帯の中の短い名前。"""
    out = head(c)
    for name, mins, *sh in c['bars']:  # 3つ目に、その帯だけの短い名前を書ける
        short = sh[0] if sh else c['short']
        total = sum(mins)
        out += f'<div class="label y" style="margin:14px 0 6px">{e(name)}</div><div class="bar" style="height:120px">'
        for i, m in enumerate(mins):
            last = i == len(mins) - 1
            txt = f'{e(short[i])}<br>{m}分' if m / total * 100 >= 9 else ''
            out += f'<div class="seg {"" if last else COLORS[i]}" style="width:{m / total * 100:.3f}%">{txt}</div>'
        out += '</div>'
    if c.get('note'):
        out += f'<div class="cap">{e(c["note"])}</div>'
    return out


def cover(c):
    """仮の見出し画像（1280×670）。サムネが届くまで使う。"""
    return (f'<div style="height:480px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">'
            f'<div class="label y" style="font-size:40px">{e(c["label"])}</div><div class="nw" style="font-weight:800;font-size:84px;line-height:1.35">{e(c["title"])}</div>'
            f'<div class="nw" style="font-weight:800;font-size:52px;margin-top:14px">{e(c["sub"])}</div></div>')


RENDER = dict(timebars=timebars, cover=cover, checklist=checklist, steps=steps, table=table, grades=grades, textbox=textbox,
              answers=answers, timebar=timebar, stack=stack, shot=shot)

CHECK_JS = """() => {
  const bad = [];
  document.querySelectorAll('.nw,.label,.chk,.stepk,.pts,.seg,.tl .nm,.tl .mn,th,td.n,.tag,.wm').forEach(el => {
    if (el.scrollWidth > el.clientWidth + 1) bad.push('はみ出し: ' + el.textContent.slice(0, 20));
    const r = el.getClientRects(); if (el.matches('.nw,.label,.pts,th,td.n') && r.length > 1) bad.push('改行: ' + el.textContent.slice(0, 20));
  });
  if (document.body.scrollWidth > %d) bad.push('横にはみ出し');
  return bad;
}""" % W


def main():
    cards = json.load(open(sys.argv[1], encoding='utf-8'))
    outdir = pathlib.Path(sys.argv[2]); outdir.mkdir(parents=True, exist_ok=True)
    fontdir = sys.argv[sys.argv.index('--font-dir') + 1] if '--font-dir' in sys.argv else os.path.dirname(os.path.abspath(__file__))
    from playwright.sync_api import sync_playwright
    css = (CSS % W).replace('FONTDIR', 'file://' + os.path.abspath(fontdir))
    problems = 0
    with sync_playwright() as p:
        exe = os.environ.get('CHROMIUM_PATH', '/opt/pw-browsers/chromium')
        b = p.chromium.launch(executable_path=exe) if os.path.exists(exe) and os.path.isfile(exe) else p.chromium.launch()
        pg = b.new_page(viewport={'width': W, 'height': 800}, device_scale_factor=2)
        for c in cards:
            pg.set_viewport_size({'width': W, 'height': 670 if c['kind'] == 'cover' else 800})
            body = RENDER[c['kind']](c) + '<div class="wm">受験の王様 @king_of_juken｜THINKING</div>'
            tmp = pathlib.Path(fontdir) / f'_noteimg_tmp_{os.getpid()}.html'  # file:// で開く（set_content だとフォントが読めない）
            tmp.write_text(f'<html lang="ja"><head><meta charset="utf-8"><style>{css}</style></head><body><div class="page">{body}</div></body></html>', encoding='utf-8')
            pg.goto('file://' + str(tmp.resolve()))
            pg.wait_for_load_state('networkidle'); pg.evaluate('document.fonts.ready')
            bad = pg.evaluate(CHECK_JS)
            for x in bad:
                print('NG', c['file'], x); problems += 1
            pg.screenshot(path=str(outdir / c['file']), full_page=True)
            if (outdir / c['file']).stat().st_size < 40000 or c['title'] not in pg.inner_text('body'):  # 真っ白・別の記事の中身を止める
                print('NG', c['file'], '画像が白いか、題が違う'); problems += 1
            print('ok', c['file'])
        b.close()
    tmp.unlink(missing_ok=True)  # 同時に何冊も作れるよう、仮のファイルは番号つき
    if problems:
        print(f'見た目の問題 {problems} 件。直してから使う'); sys.exit(1)


if __name__ == '__main__':
    main()
