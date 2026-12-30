import { useState } from "react";
import { ChevronDown, List } from "lucide-react";
import { classesFor } from "../data/categories";
import type { ParticipantType } from "../types";

// A small closed bar that opens a read-only list of every class and sub class. Nothing here can be selected or submitted.
const TABS: { type: ParticipantType; label: string }[] = [
  { type: "INDIVIDUAL", label: "Participants" },
  { type: "INSTITUTION", label: "Organizations" },
];

const plain = (s: string) => s.replace(/[–—]/g, "-").replace(/\s+/g, " ").trim().toLowerCase();

export default function CategoriesShowcase() {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<ParticipantType>("INDIVIDUAL");
  const classes = classesFor(type);

  return (
    <section className="cat-show" id="categories">
      <div className="wrap">
        <button type="button" className={"cat-show-toggle" + (open ? " open" : "")}
          aria-expanded={open} aria-controls="cat-show-panel" onClick={() => setOpen(!open)}>
          <List size={16} aria-hidden="true" />
          <span>{open ? "Hide categories" : "View all categories"}</span>
          <ChevronDown size={16} className="cat-show-chevron" aria-hidden="true" />
        </button>

        {open && (
          <div className="cat-show-panel" id="cat-show-panel">
            <div className="cat-show-tabs" role="group" aria-label="Categories for">
              {TABS.map((t) => (
                <button key={t.type} type="button" aria-pressed={type === t.type}
                  className={type === t.type ? "on" : ""} onClick={() => setType(t.type)}>
                  {t.label}
                </button>
              ))}
            </div>
            <div className="cat-show-list">
              {classes.map((c) => {
                const showItems = !(c.items.length === 1 && plain(c.items[0].label) === plain(c.title));
                return (
                  <div className="cat-show-class" key={c.letter}>
                    <p><b>{c.letter}.</b> {c.title}</p>
                    {showItems && (
                      <ul>
                        {c.items.map((i) => <li key={i.code + i.label}>{i.label}</li>)}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
