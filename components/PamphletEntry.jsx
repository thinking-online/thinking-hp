// トップページの「紹介パンフレット」の場面。押すと /pamphlet/ が開き、表紙がそのままめくれる（#open）
// an="a"：表紙が少し開いた1冊 ／ an="b"：表紙の後ろに中の見開きがのぞく。絵は assets/pamphlet/（pamphlet/p/ を小さくした物。後から読みこむ）
const PamphletEntry = ({ an = "a" }) => {
  const ref = React.useRef(null);
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.35 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const D = "/assets/pamphlet/", go = "/pamphlet/#open";
  const text = (
    <div className="pe-text">
      <span className="eyebrow"><i>Pamphlet 2027</i></span>
      <h2 className="pe-title">
        <span>THINKINGの1年を、</span>
        <span>めくってみる。</span>
      </h2>
      <p className="pe-body">今日やることは、どう決まるのか。つまずいた日は、どうするのか。先輩は、どこから始めたのか。</p>
      <a href={go} className="pe-link">
        <span>パンフレットをひらく</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7" /></svg>
      </a>
      <p className="pe-note">全44ページ・登録なしで読めます</p>
    </div>
  );
  return (
    <section className={`section pe pe-${an} ${on ? "in" : ""}`} id="pamphlet" ref={ref}>
      <div className="section-inner pe-inner">
        {text}
        {an === "a" ? (
          <a href={go} className="pe-book" aria-label="紹介パンフレットをひらく">
            <img className="pe-p3" src={D + "03.webp"} alt="" loading="lazy" width="720" height="1018" />
            <i className="pe-leaf pe-l2" /><i className="pe-leaf pe-l1" />
            <span className="pe-cover"><img src={D + "01.webp"} alt="THINKING 紹介パンフレット2027の表紙" loading="lazy" width="720" height="1018" /></span>
          </a>
        ) : (
          <div className="pe-row">
            <a href={go} className="pe-front" aria-label="紹介パンフレットをひらく"><img src={D + "01.webp"} alt="THINKING 紹介パンフレット2027の表紙" loading="lazy" width="720" height="1018" /></a>
            {[["08", "今日やること"], ["14", "学部別の問題集"], ["28", "合格者10人"], ["42", "志望校への道"]].map(([n, t]) => (
              <a key={n} href={`/pamphlet/#p${+n}`} className="pe-sp"><img src={`${D}s${n}.webp`} alt="" loading="lazy" width="1100" height="778" /><span>{t}</span></a>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
window.PamphletEntry = PamphletEntry;
