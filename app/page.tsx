import Link from "next/link";

export default function Home() {
  return (
    <main id="content" className="shell home">
      <div className="home-copy">
        <span className="eyebrow"><span className="signal" /> A DAILY WIKIPEDIA GAME</span>
        <h1>Get a little<br /><em>otterwise.</em></h1>
        <p>Guess the Wikipedia article from its categories. Ten questions a day about software, AI, math, and the weird history of tech.</p>
        <div className="button-row"><Link className="button primary" href="/game/today">Play today <span aria-hidden="true">→</span></Link><Link className="button" href="/help">How to play</Link></div>
        <span className="mono muted home-note">10 ARTICLES <b>✦</b> NEW EVERY DAY</span>
      </div>
      <div className="home-preview" aria-hidden="true">
        <div className="preview-header mono"><span><i /> SAMPLE QUESTION</span><span>01 / 10</span></div>
        <div className="preview-content">
          <span className="eyebrow">GUESS THE ARTICLE FROM ITS CATEGORIES</span>
          <p>Computer chess <b>✦</b> IBM supercomputers <b>✦</b> History of artificial intelligence <b>✦</b> 1997 in computing</p>
          <div className="preview-input">Type the article title<span className="cursor" /> <span>↵</span></div>
        </div>
        <div className="preview-footer mono"><span>SOFTWARE</span><span>AI</span><span>MATH</span><span>TECH HISTORY</span></div>
      </div>
    </main>
  );
}
