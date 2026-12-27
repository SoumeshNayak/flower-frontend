import type { ParticipantType } from "../types";

export interface CategoryItem {
  code: string; // "B/a" or "A/-" when a class has a single item
  label: string;
  for?: ParticipantType; // set when only that type may enter it (as on the two entry forms); otherwise both
}
export interface CategoryClass {
  letter: string;
  title: string;
  items: CategoryItem[];
}

const make = (letter: string, title: string, labels: string | string[]): CategoryClass => ({
  letter,
  title,
  items:
    typeof labels === "string"
      ? [{ code: `${letter}/-`, label: labels }]
      : labels.map((label, i) => ({
          code: `${letter}/${String.fromCharCode(97 + i)}`,
          label,
        })),
});

export const CATEGORY_CLASSES: CategoryClass[] = [
  {
    letter: "A",
    title: "Special Titles",
    items: [
      { code: "A/-", label: "Queen of the Show", for: "INDIVIDUAL" },
      { code: "A/-", label: "King of the Show", for: "INSTITUTION" },
    ],
  },
  make("B", "Cut Rose – Hybrid Tea", [
    "Red and near Red Colours",
    "White and near White colours",
    "Yellow and near Yellow colours",
    "Any 3 different Striped Roses",
    "1 each of different colours",
    "1 each of different varieties with name tags",
  ]),
  make("C", "Cut Rose – Floribunda", "Cut Rose - Floribunda"),
  make("D", "Cut Rose – Miniature", "Cut Rose - Miniature"),
  make("E", "Cut Polyhouse Rose", ["Jumelia", "Soliere", "Top Secret", "Revival", "Naranga", "Hot Shot"]),
  make("F", "Potted Hybrid Tea Rose", "Potted Hybrid Tea Rose"),
  make("G", "Potted Floribunda Rose", "Potted Floribunda Rose"),
  make("H", "Potted Miniature / Polyantha Rose", "Potted Miniature / Polyantha Rose"),
  make("I", "Cut Flowers", [
    "Chrysanthemum Large", "Chrysanthemum Small", "Dahlia Large", "Dahlia Small",
    "Marigold Large", "Marigold Small", "Gerbera", "Zinnia", "Aster", "Lilium",
    "Gladioli", "Anthurium", "Salvia", "Antirrhinum",
  ]),
  make("J", "Potted Flowers", [
    "Gerbera", "Zinnia", "Aster", "Impatiens", "Calendula", "Petunia", "Dianthus",
    "Gladioli", "Anthurium", "Lilium", "Chrysanthemum – Large", "Chrysanthemum – Small",
    "Dahlia – Large", "Dahlia – Small", "Marigold – Large", "Marigold – Small",
    "Poinsettia", "Bougainvillea", "Adenium",
  ]),
  make("K", "Foliage Plants", [
    "Ferns", "Dieffenbachia / Aglaonema", "Palms", "Philodendron / Monstera",
    "Dracaena", "Mixed varieties other than a–e",
  ]),
  make("L", "Display of Potted Plants", ["Flowering Plants only", "Foliage Plants only"]),
  {
    letter: "M",
    title: "Display of Mixed Potted Plants",
    items: [
      { code: "M/-", label: "Display of Mixed Potted Plants", for: "INDIVIDUAL" },
      { code: "M/a", label: "Minimum 100 pots", for: "INSTITUTION" },
      { code: "M/b", label: "Minimum 200 pots", for: "INSTITUTION" },
    ],
  },
  make("N", "Special Plant Collections", ["Bonsai", "Orchids", "Succulents"]),
  {
    letter: "O",
    title: "Flower Arrangement",
    items: [
      { code: "O/a", label: "Flower Arrangement – Junior", for: "INDIVIDUAL" },
      { code: "O/b", label: "Flower Arrangement – Open" },
    ],
  },
  make("P", "Miniature Garden", "Miniature Garden"),
];

// One entry per code (A/- exists twice: Queen for individuals, King for institutions)
const seenCodes = new Set<string>();
export const ALL_ITEMS = CATEGORY_CLASSES.flatMap((c) =>
  c.items.map((i) => ({ ...i, classLetter: c.letter, classTitle: c.title }))
).filter((i) => {
  if (seenCodes.has(i.code)) return false;
  seenCodes.add(i.code);
  return true;
});

const allows = (i: CategoryItem, type: ParticipantType) => !i.for || i.for === type;

/** The classes and items a participant of this type may enter. */
export const classesFor = (type: ParticipantType): CategoryClass[] =>
  CATEGORY_CLASSES
    .map((c) => ({ ...c, items: c.items.filter((i) => allows(i, type)) }))
    .filter((c) => c.items.length > 0);

export const itemsFor = (type: ParticipantType): CategoryItem[] => classesFor(type).flatMap((c) => c.items);

/** Name of a category as the given type sees it (A/- is Queen for individuals, King for institutions). */
export const labelOf = (code: string, type: ParticipantType): string =>
  itemsFor(type).find((i) => i.code === code)?.label ?? ITEM_BY_CODE.get(code)?.label ?? code;

// For the judge assignment screen: one line per code, A/- shows both names, type-specific lines get a tag
const typeTag = (t?: ParticipantType) => (t === "INDIVIDUAL" ? " (Individual)" : t === "INSTITUTION" ? " (Organization)" : "");
export const ASSIGN_CLASSES: CategoryClass[] = CATEGORY_CLASSES.map((c) => {
  const byCode = new Map<string, CategoryItem[]>();
  c.items.forEach((i) => byCode.set(i.code, [...(byCode.get(i.code) ?? []), i]));
  return {
    ...c,
    items: [...byCode.entries()].map(([code, list]) => ({
      code,
      label: list.length > 1 ? list.map((i) => i.label).join(" / ") : list[0].label + typeTag(list[0].for),
    })),
  };
});

export const ITEM_BY_CODE = new Map(ALL_ITEMS.map((i) => [i.code, i]));

export const classLetterOf = (code: string) => code.split("/")[0];
export const classByLetter = (letter: string) =>
  CATEGORY_CLASSES.find((c) => c.letter === letter);

/** All item codes belonging to the given class letters. */
export const codesOfClasses = (letters: string[]) =>
  CATEGORY_CLASSES.filter((c) => letters.includes(c.letter)).flatMap((c) => c.items.map((i) => i.code));

/** Class letters that have at least one of the given codes. */
export const classLettersOf = (codes: string[]) =>
  CATEGORY_CLASSES.filter((c) => c.items.some((i) => codes.includes(i.code))).map((c) => c.letter);

/** Short labels for chips: "Class B" when the whole class is assigned, otherwise "Class B: a, b". */
export function summarizeAssignment(codes: string[]): { key: string; label: string; full: boolean }[] {
  return CATEGORY_CLASSES.flatMap((c) => {
    const mine = c.items.filter((i) => codes.includes(i.code));
    if (mine.length === 0) return [];
    const full = mine.length === c.items.length;
    return [{
      key: c.letter,
      full,
      label: full ? `Class ${c.letter}` : `Class ${c.letter}: ${mine.map((i) => i.code.split("/")[1]).join(", ")}`,
    }];
  });
}
