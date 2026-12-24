/* 過去問カルテの保存先（塾生ポータル版）。
   ログインはしない：塾生ポータル（/app/）が端末に置いた通行証（tp.sess）を使う。無い・切れた時はポータルで入り直してから戻る（/app/?to=kakomon）。
   読める範囲はデータベースの行の守り（0085_kakomon.sql）で決まる。生徒は自分の分だけ、スタッフは全員分を見るだけ。 */
const PortalStore = (() => {
  const SB = 'https://kfjewvmwflpusoofigsj.supabase.co';
  const KEY = 'sb_publishable_-B9fRdTiZcPUVBWXAorIXA_YCEPIvxR';   // 公開してよい鍵
  const sess = () => { try { const v = JSON.parse(localStorage.getItem('tp.sess') || 'null'); return v && v.token && v.exp > Date.now() + 60e3 ? v : null; } catch (e) { return null; } };
  const relogin = () => { location.replace('/app/?to=kakomon'); return new Promise(() => {}); };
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
  const up = (t, conflict, rows) => req(t + '?on_conflict=' + conflict, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows) });
  return () => ({
    async me() {
      if (!sess()) return relogin();
      const d = await req('rpc/kakomon_me', { method: 'POST', body: '{}' });
      return d && d.role ? { id: d.student_id, role: d.role, name: d.name } : { id: '', role: 'unlinked', code: null };
    },
    async loadData() { return (await one('kakomon_data?select=body&id=eq.1'))?.body ?? null; },
    async loadStudent(s) {
      const [p, rows, st] = await Promise.all([one('kakomon_profiles?select=wishes,eiken,templates&student_id=eq.' + q(s)), all('kakomon_records?select=' + COL + '&student_id=eq.' + q(s) + '&order=id'), settings()]);
      return { profile: p, rows, settings: st };
    },
    async loadAll() {
      const [p, n, rows, st] = await Promise.all([all('kakomon_profiles?select=student_id,wishes,eiken&order=student_id'), req('rpc/kakomon_students', { method: 'POST', body: '{}' }), all('kakomon_records?select=student_id,' + COL + '&status=eq.final&order=student_id,id'), settings()]);
      const m = new Map(p.map(x => [x.student_id, x])); for (const x of n || []) m.set(x.student_id, { ...m.get(x.student_id), student_id: x.student_id, name: x.name });
      return { students: [...m.values()], rows, settings: st };
    },
    async saveProfile(s, p) { await up('kakomon_profiles', 'student_id', [{ student_id: s, ...p }]); },
    async upsert(s, rows) { if (rows.length) await up('kakomon_records', 'student_id,id', rows.map(r => ({ student_id: s, ...r }))); },
    async remove(s, ids) { if (ids.length) await req('kakomon_records?student_id=eq.' + q(s) + '&id=in.(' + ids.map(Number).join(',') + ')', { method: 'DELETE' }); },
    async saveSettings(body) { await up('kakomon_settings', 'id', [{ id: 1, body }]); }
  });
})();
