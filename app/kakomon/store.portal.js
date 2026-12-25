/* 過去問カルテの保存先（塾生ポータル版）。
   ログインはしない：塾生ポータル（/app/）が端末に置いた通行証（tp.sess）を使う。無い・切れた時はポータルで入り直してから戻る（/app/?to=kakomon）。
   読める範囲はデータベースの行の守り（0085_kakomon.sql）で決まる。生徒は自分の分だけ、スタッフは全員分を見るだけ。 */
const PortalStore = (() => {
  const SB = 'https://kfjewvmwflpusoofigsj.supabase.co';
  const KEY = 'sb_publishable_-B9fRdTiZcPUVBWXAorIXA_YCEPIvxR';   // 公開してよい鍵
  const sess = () => { try { const v = JSON.parse(localStorage.getItem('tp.sess') || 'null'); return v && v.token && v.exp > Date.now() + 60e3 ? v : null; } catch (e) { return null; } };
  // 先生がポータルで生徒を選んで開いた時：?as=T番号。その生徒の画面をそのまま見せる（読むだけ。書きこみは store.js が止め、データベースも先生の書きこみを通さない）
  const AS = (new URLSearchParams(location.search).get('as') || '').match(/^T\d{4,6}$/)?.[0] || '';
  const relogin = () => { location.replace('/app/?to=kakomon' + (AS ? '&as=' + AS : '')); return new Promise(() => {}); };
  const req = async (path, opt = {}) => {
    const s = sess(); if (!s) return relogin();
    const r = await fetch(SB + '/rest/v1/' + path, { ...opt, headers: { apikey: KEY, Authorization: 'Bearer ' + s.token, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
    if (r.status === 401) { try { localStorage.removeItem('tp.sess'); } catch (e) {} return relogin(); }
    if (!r.ok) throw Error('kakomon ' + r.status + ' ' + (await r.text()).slice(0, 200));
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  const q = encodeURIComponent, COL = 'id,status,univ,form,year,solved_on,answers,layout';
  const all = async p => { const out = []; for (let i = 0; ; i += 1000) { const d = await req(p, { headers: { Range: i + '-' + (i + 999) } }); out.push(...d); if (d.length < 1000) return out; } };
  const one = async p => (await req(p))[0] || null;
  const settings = async () => (await one('kakomon_settings?select=body&id=eq.1'))?.body;
  // 新しい見せ方（karte.js）を出すか。features の karte2：all＝全員、beta＝見本の生徒とスタッフ。読めない時は今までの画面
  const look2 = async role => { try {
    const st = (await one('features?select=stage&key=eq.karte2'))?.stage; if (st === 'all') return true; if (st !== 'beta') return false;
    if (role === 'staff') return true;
    return !!(await one('students?select=beta&limit=1'))?.beta;
  } catch (e) { return false; } };
  const up = (t, conflict, rows) => req(t + '?on_conflict=' + conflict, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows) });
  return () => ({
    async me() {
      if (!sess()) return relogin();
      const d = await req('rpc/kakomon_me', { method: 'POST', body: '{}' });
      if (!d || !d.role) return { id: '', role: 'unlinked', code: null };
      if (d.role === 'staff' && AS) { const s = (await req('rpc/kakomon_students', { method: 'POST', body: '{}' }) || []).find(x => x.student_id === AS); if (s) return { id: AS, role: 'student', name: s.name, k2: await look2('staff'), view: true }; }
      return { id: d.student_id, role: d.role, name: d.name, k2: await look2(d.role), ro: !!sess()?.profile?.ro };
    },
    async loadData() { return (await one('kakomon_data?select=body&id=eq.1'))?.body ?? null; },
    async loadStudent(s) {
      const [p, rows, st] = await Promise.all([one('kakomon_profiles?select=wishes,eiken,templates&student_id=eq.' + q(s)), all('kakomon_records?select=' + COL + '&student_id=eq.' + q(s) + '&order=id'), settings()]);
      return { profile: p, rows, settings: st };
    },
    async loadAll() {
      const [p, n, rows, st] = await Promise.all([all('kakomon_profiles?select=student_id,wishes,eiken&order=student_id'), req('rpc/kakomon_students', { method: 'POST', body: '{}' }), all('kakomon_records?select=student_id,' + COL + '&status=eq.final&order=student_id,id'), settings()]);
      // 最初の試験の日（ポータルの志望校に入れた試験日）。読めなくても、一覧は出す
      const ex = {}; try { const t = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }), [ts, ss] = await Promise.all([all('targets?select=student_id,exam_date&exam_date=gte.' + t + '&order=exam_date'), all('students?select=person_id,code')]), c = new Map(ss.map(x => [x.person_id, x.code])); for (const x of ts) { const k = c.get(x.student_id); if (k) ex[k] ??= x.exam_date; } } catch (e) {}
      const m = new Map(p.map(x => [x.student_id, x])); for (const x of n || []) m.set(x.student_id, { ...m.get(x.student_id), student_id: x.student_id, name: x.name });
      return { students: [...m.values()].map(x => ({ ...x, exam: ex[x.student_id] })), rows, settings: st };
    },
    async saveProfile(s, p) { await up('kakomon_profiles', 'student_id', [{ student_id: s, ...p }]); },
    async upsert(s, rows) { if (rows.length) await up('kakomon_records', 'student_id,id', rows.map(r => ({ student_id: s, ...r }))); },
    async remove(s, ids) { if (ids.length) await req('kakomon_records?student_id=eq.' + q(s) + '&id=in.(' + ids.map(Number).join(',') + ')', { method: 'DELETE' }); },
    async saveSettings(body) { await up('kakomon_settings', 'id', [{ id: 1, body }]); }
  });
})();
