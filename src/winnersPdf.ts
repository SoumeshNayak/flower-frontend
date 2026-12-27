import { jsPDF } from "jspdf";
import { classByLetter } from "./data/categories";
import type { ResultRow } from "./types";

// PDF with the top 3 places of every sub-class for one participant type:
// Rank, Token no., Name and Average (joint places share a rank and each get a row).
export function downloadWinnersPdf(rows: ResultRow[], type: "INDIVIDUAL" | "INSTITUTION") {
  const label = type === "INDIVIDUAL" ? "Individual" : "Organization";
  const top = rows
    .filter((r) => r.participantType === type && r.rank !== null && r.rank <= 3)
    .sort((a, b) => a.code.localeCompare(b.code) || a.rank! - b.rank! || a.tokenNumber.localeCompare(b.tokenNumber));

  // sub-class code -> its rows (already in order)
  const bySub = new Map<string, ResultRow[]>();
  top.forEach((r) => bySub.set(r.code, [...(bySub.get(r.code) ?? []), r]));

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const left = 15, right = 195, bottom = 282;
  const xRank = left + 2, xToken = 38, xName = 70, nameWidth = 95;
  let y = 20;

  doc.setFont("helvetica", "bold").setFontSize(16);
  doc.text(`Flower Exhibition: ${label} winners`, 105, y, { align: "center" });
  y += 7;
  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(100);
  doc.text(`Generated on ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`, 105, y, { align: "center" });
  doc.setTextColor(0);
  y += 10;

  if (bySub.size === 0) {
    doc.setFontSize(11).text("No results to show yet.", left, y);
  }

  let currentClass = "";
  bySub.forEach((subRows, code) => {
    const first = subRows[0];
    const lines = subRows.map((r) => doc.setFontSize(10).splitTextToSize(r.contestantName, nameWidth) as string[]);
    const block = 6 + 6 + lines.reduce((t, l) => t + 5.5 * l.length + 1, 0) + 3; // heading + table header + rows + gap
    const classHeading = first.classLetter !== currentClass ? 9 : 0;
    if (y + classHeading + block > bottom) {
      doc.addPage();
      y = 20;
    }
    if (first.classLetter !== currentClass) {
      currentClass = first.classLetter;
      doc.setFillColor(232, 239, 233).rect(left, y - 4.5, right - left, 7, "F");
      doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(36, 90, 60);
      doc.text(`Class ${currentClass} · ${classByLetter(currentClass)?.title ?? ""}`, left + 2, y);
      doc.setTextColor(0);
      y += 9;
    }

    doc.setFont("helvetica", "bold").setFontSize(10.5);
    doc.text(`${code.replace("/", " / ")}  ${first.categoryLabel}`, left, y);
    y += 5;
    doc.setFontSize(9).setTextColor(90);
    doc.text("Rank", xRank, y);
    doc.text("Token no.", xToken, y);
    doc.text("Name", xName, y);
    doc.text("Average", right, y, { align: "right" });
    doc.setTextColor(0).setDrawColor(150).line(left, y + 1.5, right, y + 1.5);
    y += 6;

    doc.setFont("helvetica", "normal").setFontSize(10);
    subRows.forEach((r, i) => {
      doc.text(String(r.rank), xRank + 3, y, { align: "center" });
      doc.text(r.tokenNumber, xToken, y);
      doc.text(lines[i], xName, y);
      doc.text(r.average === null ? "-" : String(r.average), right, y, { align: "right" });
      const h = 5.5 * lines[i].length;
      doc.setDrawColor(220).line(left, y + h - 3.5, right, y + h - 3.5);
      y += h + 1;
    });
    y += 5;
  });

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p).setFont("helvetica", "normal").setFontSize(9).setTextColor(130);
    doc.text(`Page ${p} of ${pages}`, 105, 290, { align: "center" });
  }
  doc.save(`flower-show-${label.toLowerCase()}-winners.pdf`);
}
