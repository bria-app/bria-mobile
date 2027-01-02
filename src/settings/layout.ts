import type { Category, KindField, Template } from "../intake/types";

/** A field while it is being edited. `key` is null when it is new. */
export interface Plan {
  /** Only of this screen: tells two of them apart while they move. */
  id: string;
  key: string | null;
  label: string;
  type: string;
  options: string[];
  required: boolean;
  everywhere: boolean;
}

export const TYPES: { id: string; name: string }[] = [
  { id: "text", name: "Texto" },
  { id: "select", name: "Lista para elegir" },
  { id: "number", name: "Número" },
  { id: "boolean", name: "Sí o no" },
];
const OTHERS: Record<string, string> = { currency: "Monto en soles", date: "Fecha", url: "Enlace" };

/** «Lista para elegir: S, M, L · Obligatorio» */
export function described(p: Plan): string {
  const type = TYPES.find((t) => t.id === p.type)?.name ?? OTHERS[p.type] ?? "Texto";
  const parts = [p.options.length ? `${type}: ${p.options.join(", ")}` : type];
  if (p.required) parts.push("Obligatorio");
  if (p.everywhere) parts.push("En todas las prendas");
  return parts.join(" · ");
}

export const planOf = (f: KindField): Plan => ({
  id: f.key, key: f.key, label: f.label, type: f.type, options: f.options, required: f.required, everywhere: f.everywhere ?? false,
});

/** «Talla», «talla » and «TALLA» are the same one; the server compares them like this too. */
export const same = (a: string, b: string) => slug(a) === slug(b);
const slug = (text: string) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Every field the shop uses, once. */
export function known(categories: Category[], common: KindField[]): KindField[] {
  const found = new Map<string, KindField>();
  for (const f of [...common, ...categories.flatMap((c) => c.fields)]) if (!found.has(f.key)) found.set(f.key, f);
  return [...found.values()];
}

/** How many kinds ask for it: renaming it changes it in all of them. */
export const usedIn = (categories: Category[], key: string) => categories.filter((c) => c.fields.some((f) => f.key === key)).map((c) => c.name);

/** What a suggested kind starts with: the fields the shop already has are reused. */
export function fromTemplate(template: Template, categories: Category[], common: KindField[]): Plan[] {
  const all = known(categories, common);
  const first = common.map(planOf);
  return [...first, ...template.fields.filter((l) => !first.some((p) => same(p.label, l))).map((label) => {
    const has = all.find((f) => same(f.label, label));
    return has ? { ...planOf(has), everywhere: false } : { id: `new-${label}`, key: null, label, type: "text", options: [], required: false, everywhere: false };
  })];
}

export function moved<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** «S, M,, m, L» → S, M, L. */
export function optionsOf(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/[,;\n]/)) {
    const option = raw.trim().slice(0, 60);
    if (option && !out.some((o) => o.toLowerCase() === option.toLowerCase())) out.push(option);
  }
  return out;
}

export const layoutOf = (name: string, plans: Plan[]) => ({
  name: name.trim(),
  layout: plans.map((p) => ({ key: p.key, label: p.label.trim(), type: p.type, options: p.options, required: p.required })),
});

export type Permission = "issue_documents" | "take_stock" | "save_stock" | "see_costs" | "see_suppliers";

/** Who saves also counts: the server understands it that way, and the switches show it. */
export function toggled(now: Permission[], which: Permission): Permission[] {
  const next = new Set(now);
  if (next.has(which)) {
    next.delete(which);
    if (which === "take_stock") next.delete("save_stock");
  } else {
    next.add(which);
    if (which === "save_stock") next.add("take_stock");
  }
  return [...next];
}
