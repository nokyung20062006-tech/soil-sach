import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { RichText } from '../components/ui.jsx';
import { TERMS_CLOSING, TERMS_INTRO, TERMS_SECTIONS } from '../content/terms.js';

// Điều khoản và Điều kiện – docs/pa.md mục 5.
export default function Terms() {
  const { hash } = useLocation();

  // Link dạng /dieu-khoan#doi-tra cuộn tới đúng mục.
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  }, [hash]);

  return (
    <div className="container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Trang chủ</Link><span>›</span><span>Điều khoản và Điều kiện</span>
      </nav>
      <h1>Điều khoản và Điều kiện</h1>

      <div className="doc-layout">
        <nav className="toc" aria-label="Mục lục">
          <details open>
            <summary>Mục lục</summary>
            <ol>
              {TERMS_SECTIONS.map((s) => (
                <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>
              ))}
            </ol>
          </details>
        </nav>

        <article className="prose">
          {TERMS_INTRO.map((p, i) => <p key={i} className="lead"><RichText text={p} /></p>)}
          {TERMS_SECTIONS.map((s, n) => (
            <section key={s.id} id={s.id}>
              <h2>{n + 1}. {s.title}</h2>
              {s.paragraphs.map((p, i) => <p key={i}><RichText text={p} /></p>)}
            </section>
          ))}
          <p className="closing">{TERMS_CLOSING}</p>
        </article>
      </div>
    </div>
  );
}
