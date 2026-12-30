import { useState } from "react";
import { classesFor } from "../data/categories";
import type { ParticipantType } from "../types";

// Read-only list of the competition categories, per participant type. Nothing here can be selected or submitted.
const TABS: { type: ParticipantType; label: string }[] = [
  { type: "INDIVIDUAL", label: "Participants" },
  { type: "INSTITUTION", label: "Organizations" },
];

const plain = (s: string) => s.replace(/[–—]/g, "-").replace(/\s+/g, " ").trim().toLowerCase();

export default function CategoriesShowcase() {
  const [type, setType] = useState<ParticipantType>("INDIVIDUAL");
  const classes = classesFor(type);

  return (
    <section className="section cat-show" id="categories">
      <div className="wrap">
        <div className="heading">
          <span className="eyebrow">WHAT YOU CAN ENTER</span>
          <h2>Categories at the <em>Flower Show.</em></h2>
          <p>Choose a list to see the classes open to participants or to organizations.</p>
        </div>
        <div className="cat-show-tabs" role="group" aria-label="Show categories for">
          {TABS.map((t) => (
            <button key={t.type} type="button" aria-pressed={type === t.type}
              className={type === t.type ? "on" : ""} onClick={() => setType(t.type)}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="cat-show-grid">
          {classes.map((c) => {
            const showItems = !(c.items.length === 1 && plain(c.items[0].label) === plain(c.title));
            return (
              <article className="cat-show-card" key={c.letter}>
                <h3><span>{c.letter}</span> {c.title}</h3>
                {showItems && (
                  <ul>
                    {c.items.map((i) => <li key={i.code + i.label}>{i.label}</li>)}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
