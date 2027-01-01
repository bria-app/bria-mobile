import { useCallback, useEffect, useRef, useState } from "react";
import * as Haptics from "expo-haptics";
import { randomUUID } from "expo-crypto";
import { api } from "../lib/api";
import { seen, type Seen } from "./rules";
import type { Category, Draft, Heard, IntakeState, Item } from "./types";

const buzz = (kind: Haptics.NotificationFeedbackType) => void Haptics.notificationAsync(kind).catch(() => {});

/** What goes to the server of a garment. */
const body = (d: Omit<Draft, "template">, barcode: string | null) => ({
  name: d.name, quantity: d.quantity, unit_cost: d.unit_cost, unit_price: d.unit_price, category_id: d.category_id,
  attributes: d.attributes, group_id: d.group_id, barcode,
});

/** A kind of garment the shop has never had, waiting to know what to write down of it. */
export interface NewKind {
  drafts: Draft[];
  barcode: string | null;
}

export function useIntake(tell: (text: string) => void) {
  const [state, setState] = useState<IntakeState | null>(null);
  const [failed, setFailed] = useState(false);
  /** The garment on the card: what «son doce» talks about. */
  const [active, setActive] = useState<string | null>(null);
  /** A code nobody knows yet. */
  const [code, setCode] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [newKind, setNewKind] = useState<NewKind | null>(null);
  const [newField, setNewField] = useState<Heard["new_field"]>(null);
  const last = useRef<Seen | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const load = useCallback(async () => {
    try {
      const next = await api.get<IntakeState>("/intake");
      setState(next);
      setFailed(false);
      setActive((id) => id ?? next.mine?.items[0]?.id ?? null);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  /** One at a time and in order: scanning fast never mixes the answers up. */
  const inOrder = useCallback(
    <T,>(work: () => Promise<T>): Promise<T | undefined> => {
      const run = queue.current.then(work).catch((e: unknown) => {
        buzz(Haptics.NotificationFeedbackType.Error);
        tell((e as Error).message);
        return undefined;
      });
      queue.current = run;
      return run;
    },
    [tell],
  );

  const reload = useCallback(async (focus?: string) => {
    const next = await api.get<IntakeState>("/intake");
    setState(next);
    if (focus) setActive(focus);
  }, []);

  const scan = useCallback(
    (raw: string, typed = false) => {
      const now = seen(last.current, raw, Date.now());
      last.current = now.next;
      if (!now.counts && !typed) return;
      const scan_id = randomUUID();
      void inOrder(async () => {
        const { item } = await api.post<{ item: Item | null }>("/intake/scan", { scan_id, barcode: raw });
        if (item) {
          buzz(Haptics.NotificationFeedbackType.Success);
          setCode(null);
          await reload(item.id);
        } else {
          buzz(Haptics.NotificationFeedbackType.Warning);
          setCode(raw);
        }
      });
    },
    [inOrder, reload],
  );

  const put = useCallback(
    async (drafts: Draft[], barcode: string | null) => {
      // The code is of the first one: the other sizes carry their own.
      for (const [i, draft] of drafts.entries()) await api.put(`/intake/items/${draft.id}`, body(draft, i === 0 ? barcode : null));
      setCode(null);
      buzz(Haptics.NotificationFeedbackType.Success);
      await reload(drafts[0]?.id);
    },
    [reload],
  );

  const change = useCallback((item: Item) => inOrder(async () => {
    await api.put(`/intake/items/${item.id}`, body(item, item.barcode));
    await reload(item.id);
    return true;
  }), [inOrder, reload]);

  const remove = useCallback((id: string) => inOrder(async () => {
    await api.remove(`/intake/items/${id}`);
    setActive(null);
    await reload();
  }), [inOrder, reload]);

  const say = useCallback(
    async (said: { uri?: string; text?: string }) => {
      setThinking(true);
      await inOrder(async () => {
        // With a new code in hand, what she says is that garment, not the one before.
        const heard = await api.say<Heard>("/intake/dictation", said, active && !code ? { last_id: active } : {});
        if (heard.kind === "none") {
          tell(heard.transcript ? "Dime qué prenda es. Por ejemplo: «polo azul talla M, a 30»." : "No te escuché bien. Inténtalo otra vez.");
        } else if (heard.kind === "new_field") {
          setNewField(heard.new_field);
        } else if (heard.kind === "change") {
          const item = state?.mine?.items.find((i) => i.id === heard.items[0]?.id);
          await put(heard.items, item?.barcode ?? null);
        } else if (heard.items.some((d) => d.template) && state?.can_manage) {
          setNewKind({ drafts: heard.items, barcode: code });
        } else {
          await put(heard.items, code);
        }
        if (heard.doubts.length) tell(heard.doubts[0]);
      });
      setThinking(false);
    },
    [active, code, inOrder, put, state, tell],
  );

  /** With `fields`, the kind is created and the garments go in it; without, they go as they are. */
  const settleKind = useCallback(
    (name: string, fields: string[] | null) => inOrder(async () => {
      if (!newKind) return;
      const template = newKind.drafts.find((d) => d.template)?.template;
      const made = fields ? await api.post<Category>("/intake/categories", { name, fields }) : null;
      const kept = new Set(made?.fields.map((f) => f.key));
      const ready = newKind.drafts.map((d) => d.template !== template || !made ? d : {
        ...d, category_id: made.id, attributes: Object.fromEntries(Object.entries(d.attributes).filter(([key]) => kept.has(key))),
      });
      const others = ready.some((d) => d.template !== template && d.template);
      await put(ready, newKind.barcode);
      setNewKind(null);
      if (others) tell("Algunas prendas quedaron sin categoría. Tócalas para elegirla.");
    }),
    [inOrder, newKind, put, tell],
  );

  const addField = useCallback((categoryId: string, label: string) => inOrder(async () => {
    await api.post(`/intake/categories/${categoryId}/fields`, { label });
    setNewField(null);
    await reload();
    return true;
  }), [inOrder, reload]);

  const finish = useCallback((listId: string, how: "save" | "send") => inOrder(async () => {
    const done = await api.post<{ units: number }>(`/intake/lists/${listId}/${how}`);
    buzz(Haptics.NotificationFeedbackType.Success);
    setActive(null);
    setCode(null);
    await reload();
    return done.units;
  }), [inOrder, reload]);

  const discard = useCallback((listId: string) => inOrder(async () => {
    await api.remove(`/intake/lists/${listId}`);
    setActive(null);
    await reload();
    return true;
  }), [inOrder, reload]);

  const setSupplier = useCallback((listId: string, supplierId: string | null) => inOrder(async () => {
    await api.put("/intake/supplier", { list_id: listId, supplier_id: supplierId });
    await reload();
  }), [inOrder, reload]);

  return {
    state, failed, load, active, setActive, code, setCode, thinking, newKind, dropKind: () => setNewKind(null), newField,
    dropField: () => setNewField(null), scan, say, change, remove, settleKind, addField, finish, discard, setSupplier,
  };
}

export type IntakeHook = ReturnType<typeof useIntake>;
