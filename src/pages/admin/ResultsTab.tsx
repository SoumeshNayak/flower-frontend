import { useEffect, useMemo, useState } from "react";
import { Download, FileText, Trophy } from "lucide-react";
import { api } from "../../services";
import { CATEGORY_CLASSES, classByLetter } from "../../data/categories";
import type { ResultRow } from "../../types";
import { downloadWinnersPdf } from "../../winnersPdf";

interface Group {
  code: string;
  label: string;
  classLetter: string;
  rows: ResultRow[]; // already ranked
  scored: number;
}

const names = (rows: ResultRow[]) => rows.map((r) => `${r.tokenNumber} · ${r.contestantName} (${r.average})`).join(", ");
const place = (g: Group, rank: number) => g.rows.filter((r) => r.rank === rank);
const shared = (rows: ResultRow[]) => (rows.length > 1 ? "Joint: " : "") + names(rows);

export default function ResultsTab() {
  const [rows, setRows] = useState<ResultRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"IND_WIN" | "ORG_WIN" | "IND_RANK" | "ORG_RANK">("IND_WIN");
  const type = tab.startsWith("IND") ? "INDIVIDUAL" : "INSTITUTION"; // which participants this tab shows
  const ranking = tab.endsWith("RANK"); // detailed ranking instead of the winners table
  const [classFilter, setClassFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  useEffect(() => {
    api.getResults().then(setRows).catch((e) => setError(e instanceof Error ? e.message : "Could not load results.")).finally(() => setLoading(false));
  }, []);

  // one group per sub-class; winners are decided inside each group
  const groups = useMemo<Group[]>(() => {
    const q = search.trim().toLowerCase();
    const map = new Map<string, Group>();
    rows
      .filter((r) => r.participantType === type)
      .filter((r) => classFilter === "ALL" || r.classLetter === classFilter)
      .filter((r) => !q || r.contestantName.toLowerCase().includes(q) || r.tokenNumber.toLowerCase().includes(q) || r.categoryLabel.toLowerCase().includes(q) || r.code.toLowerCase().includes(q))
      .forEach((r) => {
        const g = map.get(r.code) ?? { code: r.code, label: r.categoryLabel, classLetter: r.classLetter, rows: [], scored: 0 };
        g.rows.push(r);
        if (r.average !== null) g.scored += 1;
        map.set(r.code, g);
      });
    return [...map.values()]; // rows arrive ordered by sub-class then rank
  }, [rows, type, classFilter, search]);

  const statusOf = (g: Group) =>
    g.scored === 0 ? { text: "Not judged", cls: "" }
    : g.scored < g.rows.length ? { text: `In progress · ${g.scored}/${g.rows.length} scored`, cls: "warn" }
    : { text: "Complete", cls: "ok" };

  // every entry of this tab's type (search and class filter are ignored), one row per token per sub-class,
  // with the registration details and one column per judge
  const exportCsv = () => {
    const esc = (v: string | number | null) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const all = rows
      .filter((r) => r.participantType === type)
      .sort((a, b) => a.code.localeCompare(b.code) || (a.rank ?? 999) - (b.rank ?? 999) || a.tokenNumber.localeCompare(b.tokenNumber));
    const judges = [...new Set(all.flatMap((r) => r.scores.map((s) => s.judgeName)))].sort();
    const lines = [
      ["Class", "Sub-class", "Category", "Token no.", "Type", "Name", "Contact person", "Email", "WhatsApp number", "Mobile", "Telephone", "Address", "Registered on", ...judges.flatMap((j) => [`${j} (score)`, `${j} (remark)`]), "Average", "Rank"].map(esc).join(","),
      ...all.map((r) =>
        [
          r.classLetter, r.code, r.categoryLabel, r.tokenNumber, r.participantType === "INSTITUTION" ? "Organization" : "Individual",
          r.contestantName, r.contactPerson, r.email, r.whatsapp, r.mobile, r.telephone, r.address, r.registeredOn,
          ...judges.flatMap((j) => {
            const sc = r.scores.find((s) => s.judgeName === j);
            return [sc?.marks ?? "", sc?.remark ?? ""];
          }),
          r.average, r.rank,
        ].map(esc).join(",")
      ),
    ];
    const url = URL.createObjectURL(new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = type === "INDIVIDUAL" ? "flower-show-individual-results.csv" : "flower-show-organization-results.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="pl-toolbar">
        <div className="pl-seg" role="tablist" aria-label="Results view">
          <button role="tab" aria-selected={tab === "IND_WIN"} className={tab === "IND_WIN" ? "active" : ""} onClick={() => setTab("IND_WIN")}>Individual winners</button>
          <button role="tab" aria-selected={tab === "ORG_WIN"} className={tab === "ORG_WIN" ? "active" : ""} onClick={() => setTab("ORG_WIN")}>Organization winners</button>
          <button role="tab" aria-selected={tab === "IND_RANK"} className={tab === "IND_RANK" ? "active" : ""} onClick={() => setTab("IND_RANK")}>Individual ranking</button>
          <button role="tab" aria-selected={tab === "ORG_RANK"} className={tab === "ORG_RANK" ? "active" : ""} onClick={() => setTab("ORG_RANK")}>Organization ranking</button>
        </div>
        <input className="grow" placeholder="Search token, contestant or category" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} aria-label="Filter by class">
          <option value="ALL">All classes</option>
          {CATEGORY_CLASSES.map((c) => <option key={c.letter} value={c.letter}>Class {c.letter} · {c.title}</option>)}
        </select>
        <button className="pl-btn ghost" onClick={exportCsv} disabled={!rows.some((r) => r.participantType === type)}><Download size={15} /> Export CSV</button>
        <button className="pl-btn ghost" onClick={() => downloadWinnersPdf(rows, type)} disabled={!rows.some((r) => r.participantType === type)}><FileText size={15} /> Download PDF</button>
      </div>
      <p className="pl-muted">Individuals and organizations are ranked separately in every sub-class, and the top 3 places are shown. Ties share a rank (joint places). A sub-class is marked in progress until every entry in it has been scored.</p>

      {error && <p className="pl-error pl-banner">{error}</p>}
      {loading ? <p className="pl-muted">Loading results…</p> : groups.length === 0 ? (
        <p className="pl-empty">No results to show.</p>
      ) : ranking ? (
        <div className="pl-groups">
          {groups.map((g) => {
            const st = statusOf(g);
            const top = g.rows.filter((r) => r.rank !== null && r.rank <= 3);
            const w = place(g, 1);
            return (
              <section className="pl-group" key={g.code}>
                <header>
                  <div>
                    <h3><span className="code">{g.code.replace("/", " / ")}</span> {g.label}</h3>
                    <small>Class {g.classLetter} · {classByLetter(g.classLetter)?.title} · {g.rows.length} {g.rows.length === 1 ? "entry" : "entries"}</small>
                  </div>
                  <span className={`pl-chip ${st.cls}`}>{st.text}</span>
                </header>
                {w.length > 0 && (
                  <p className="pl-winner-banner"><Trophy size={16} /> {w.length > 1 ? "Joint winners" : "Winner"}: <b>{w.map((r) => `${r.tokenNumber} · ${r.contestantName}`).join(", ")}</b> · {w[0].average}</p>
                )}
                <div className="pl-table-wrap">
                  <table className="pl-table">
                    <thead><tr><th>Rank</th><th>Token no.</th><th>Contestant</th><th>Judge marks</th><th>Average</th></tr></thead>
                    <tbody>
                      {top.length === 0 ? (
                        <tr><td colSpan={5} className="pl-muted">Not judged</td></tr>
                      ) : top.map((r) => (
                        <tr key={r.entryId} className={r.rank === 1 ? "winner" : ""}>
                          <td data-label="Rank"><span className={`pl-rank r${Math.min(r.rank ?? 4, 4)}`}>{r.rank}</span></td>
                          <td data-label="Token no."><span className="pl-token small">{r.tokenNumber}</span></td>
                          <td data-label="Contestant">{r.contestantName}</td>
                          <td data-label="Judge marks">
                            {r.scores.map((sc) => <div key={sc.judgeName}>{sc.judgeName}: <b>{sc.marks}</b>{sc.remark && <> · “{sc.remark}”</>}</div>)}
                            {r.scores.length > 0 && r.scores.length < r.judgesAssigned && <small className="pl-sub">{r.scores.length} of {r.judgesAssigned} judges</small>}
                          </td>
                          <td data-label="Average">{r.average ?? "–"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="pl-table-wrap">
          <table className="pl-table">
            <thead><tr><th>Sub-class</th><th>1st</th><th>2nd</th><th>3rd</th><th>Status</th></tr></thead>
            <tbody>
              {groups.map((g) => {
                const st = statusOf(g);
                const w = place(g, 1);
                return (
                  <tr key={g.code}>
                    <td data-label="Sub-class">
                      <span className="code">{g.code.replace("/", " / ")}</span> <b>{g.label}</b>
                      <small className="pl-sub">Class {g.classLetter} · {classByLetter(g.classLetter)?.title}</small>
                    </td>
                    <td data-label="1st">{w.length ? <span className="pl-winner"><Trophy size={14} />{w.length > 1 ? "Joint: " : ""}{names(w)}</span> : <span className="pl-muted">–</span>}</td>
                    <td data-label="2nd">{place(g, 2).length ? shared(place(g, 2)) : "–"}</td>
                    <td data-label="3rd">{place(g, 3).length ? shared(place(g, 3)) : "–"}</td>
                    <td data-label="Status"><span className={`pl-chip ${st.cls}`}>{st.text}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
