/**
 * ポータルの中だけで読む本（冬休みテキスト）。2026/12/22 塾長：リンクが広まらないように、ポータルでしか見られない形に
 *
 * 読める人：合宿に申し込んだ人と、確かめる人（ippan_members.tester）。受け口（ippan.mjs の op yomu）で確かめてから呼ぶ
 * 中身：非公開バケット kouza の _yomu/本の名前/001.webp …（1ページ1枚の絵）。PDF は置かない・渡さない。中身もリンクも、このリポジトリ（公開）に書かない
 * 渡すのは30分だけのリンク。切れたら、画面（app/ippan/yomu.js）がもう一度取りに来る（その時も、読める人かを確かめる）
 */
import { sign } from './kouza-room.mjs';

export const BOOKS = { 'fuyu-text-2026': { pages: 112 } };
const SECS = 1800;

export async function pages(id) {
  const b = Object.hasOwn(BOOKS, id) ? BOOKS[id] : null;
  if (!b) throw Object.assign(new Error('bad_input'), { code: 'bad_input' });
  const paths = Array.from({ length: b.pages }, (_, i) => '_yomu/' + id + '/' + String(i + 1).padStart(3, '0') + '.webp');
  const m = await sign(paths, SECS);
  if (paths.some(p => !m[p])) throw Object.assign(new Error('not_ready'), { code: 'not_ready' });
  return { pages: paths.map(p => m[p]), secs: SECS };
}
