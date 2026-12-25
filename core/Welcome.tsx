import React, { useState } from "react";
import { ArrowRight, Check, ShieldCheck, Pin } from "lucide-react";
const papers = [
  ["Mint", "#8af2cd"],
  ["Peach", "#ffab87"],
  ["Lavender", "#c5aaff"],
  ["Lemon", "#f6e88e"],
];
const tips = [
  [
    "Choose a website",
    "Pin WebSticky in your browser’s Extensions menu. On a page you want to remember, click the smiling note, choose Enable on this site and select Allow.",
  ],
  [
    "Write in the margin",
    "Choose Floating note and click anywhere to write. Drag the top edge to move it, or pin it to keep it in view while you scroll. Your notes save automatically.",
  ],
  [
    "Mark the exact passage",
    "Select text and choose Highlight or Add note. Click a highlight to change its color or remove it. For an image or heading, choose Attach and click the object.",
  ],
  [
    "Find your place again",
    "Search by phrase, tag or site in the dashboard. In Websites, use the arrow on a note to jump back. If the page has changed, use Reattach to pick a new spot.",
  ],
  [
    "Come back at the right time",
    "Open the note’s more menu to set a reminder for a date or your next visit. Keep a checklist in the side panel while you browse.",
  ],
];
export function Welcome({ brand }: { brand: React.ReactNode }) {
  const [paper, pick] = useState(0);
  return (
    <div className="tour">
      <header>
        {brand}
        <button onClick={() => (location.href = "dashboard.html")}>
          Skip to dashboard <ArrowRight />
        </button>
      </header>
      <section className="tourHero">
        <div>
          <h1>
            Leave a note
            <br />
            right <em>here.</em>
          </h1>
          <p>
            Keep a thought beside the sentence, image or page that sparked it.
            WebSticky brings it back when you return.
          </p>
          <button
            className="primary"
            onClick={() => (location.href = "demo.html")}
          >
            Try the practice page <ArrowRight />
          </button>
          <small>No website access needed to practice.</small>
        </div>
        <div className="tourScene">
          <div className="tourArticle">
            <span>FIELD NOTES　 /　 01</span>
            <h2>The night garden</h2>At dusk, <mark>moonflowers open</mark> to
            welcome moths.
          </div>
          <div
            className="tourPaper"
            style={{ backgroundColor: papers[paper]?.[1] }}
          >
            <Pin size={20} />
            <b>Saturday evening</b>Bring my camera.
            <br />
            Get there before dusk!
            <div role="group" aria-label="Preview a note color">
              {papers.map(([name, color], i) => (
                <button
                  key={name}
                  aria-label={name}
                  title={name}
                  aria-pressed={paper === i}
                  style={{ background: color }}
                  onClick={() => pick(i)}
                >
                  {i === paper && <Check />}
                </button>
              ))}
            </div>
          </div>
          <span className="tourHint">Try a color ↗</span>
        </div>
      </section>
      <section className="tourGuide">
        <div>
          <h2>Your first note</h2>
          <p>From a browser tab to a searchable notebook.</p>
        </div>
        <div>
          {tips.map(([title, text], i) => (
            <details key={title} open={i === 0}>
              <summary>
                <span>0{i + 1}</span>
                {title}
              </summary>
              <p>{text}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="tourGuide">
        <div>
          <ShieldCheck />
          <h2>What stays private?</h2>
        </div>
        <div>
          <h3>Your browser holds your notes</h3>
          <p>
            WebSticky saves notes locally in this browser profile. There’s no
            account or cloud sync. Before uninstalling or switching browsers,
            export a JSON backup from Settings and keep the file somewhere safe.
          </p>
          <h3>You choose which sites get access</h3>
          <p>
            Enable websites individually and switch them off in the popup. A
            website may be able to read notes displayed over it. For sensitive
            writing, turn on private mode in Settings to keep notes in the side
            panel.
          </p>
          <button
            className="primary"
            onClick={() => (location.href = "dashboard.html#Settings")}
          >
            Review settings <ArrowRight />
          </button>
        </div>
      </section>
    </div>
  );
}
