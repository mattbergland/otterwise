import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Help" };

export default function Help() {
  return (
    <main id="content" className="shell standard-page help">
      <div className="page-intro"><div className="eyebrow"><span className="signal" /> FIELD GUIDE</div><h1>How to play</h1>
        <p>Ten Wikipedia articles. Ten guesses. The categories are your only clues.</p></div>
      <section className="panel padded">
        <h2>How does a round work?</h2>
        <p>Each question shows the categories from one Wikipedia article. Type the article’s title or skip to reveal it. A correct guess is worth one point. If you had the right idea but didn’t land the title, you can give yourself half a point with <strong>Close enough</strong>.</p>
        <p>A new set arrives at midnight in your time zone. You can play any past puzzle in the <Link href="/archive">archive</Link>, but only completing a puzzle on its day counts toward a streak.</p>
      </section>
      <section className="panel padded">
        <h2>Articles and categories</h2>
        <p>The catalog covers software, algorithms, programming languages, AI, hardware, math, startup history, and tech culture. Hidden and housekeeping categories are left out, as are clues that share a distinctive word with the title. Expand similar categories to see all of them.</p>
        <p>Once an answer is revealed, you can follow its category links or read the full article on Wikipedia.</p>
      </section>
      <section className="panel padded">
        <h2>Guesses and answers</h2>
        <p>Capitalization, accents, and bracketed qualifiers don’t matter. Common aliases and Wikipedia redirects count, and an unambiguous surname is enough for a person. If a guess looks like a typo, we’ll ask what you meant. Numbers in a near match must agree exactly.</p>
      </section>
      <section className="panel padded">
        <h2>Keyboard shortcuts</h2>
        <dl className="shortcuts">
          <div><dt><kbd>Enter</kbd></dt><dd>Submit guess or continue</dd></div>
          <div><dt><kbd>Ctrl + Enter</kbd></dt><dd>Skip question</dd></div>
          <div><dt><kbd>C</kbd></dt><dd>Mark close enough; copy on the results page</dd></div>
          <div><dt><kbd>W</kbd></dt><dd>Open the revealed article on Wikipedia</dd></div>
        </dl>
      </section>
      <section className="panel padded">
        <h2>Why is it called Otterwise?</h2>
        <p>It sounds like “otherwise”: what a program does when it takes the other branch. The otter is here to fish for clues. The format is inspired by <a href="https://catfishing.net/" target="_blank" rel="noreferrer">Catfishing</a>, the original Wikipedia category quiz.</p>
        <p>Article text and categories come from <a href="https://en.wikipedia.org/" target="_blank" rel="noreferrer">English Wikipedia</a> and its contributors, under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>. Extracts may be shortened. Image credits and licensing are shown with each thumbnail. Some answer aliases come from <a href="https://www.wikidata.org/" target="_blank" rel="noreferrer">Wikidata</a>.</p>
      </section>
      <Link href="/game/today" className="button primary">Play today →</Link>
    </main>
  );
}
