export type Value = string | number | boolean | null;

export interface Item {
  id: string;
  product_id: string | null;
  barcode: string | null;
  name: string;
  full_name: string;
  quantity: number;
  unit_cost: string | null;
  unit_price: string | null;
  category_id: string | null;
  attributes: Record<string, Value>;
  group_id: string | null;
  missing: string[];
}

export interface List {
  id: string;
  status: "open" | "waiting" | "saved";
  by: string;
  supplier_id: string | null;
  units: number;
  items: Item[];
}

export interface KindField {
  key: string;
  label: string;
  type: string;
  options: string[];
  required: boolean;
  /** Of every garment: it is not taken out of one kind alone. */
  everywhere?: boolean;
}

export interface Category {
  id: string;
  name: string;
  fields: KindField[];
}

export interface Template {
  id: string;
  name: string;
  fields: string[];
}

export interface IntakeState {
  mine: List | null;
  waiting: List[];
  categories: Category[];
  fields: KindField[];
  templates: Template[];
  can_save: boolean;
  can_see_costs: boolean;
  can_see_suppliers: boolean;
  can_manage: boolean;
}

export type Draft = Pick<Item, "id" | "name" | "quantity" | "unit_cost" | "unit_price" | "category_id" | "attributes" | "group_id"> & { template: string | null };

export interface Heard {
  kind: "items" | "change" | "new_field" | "none";
  transcript: string;
  items: Draft[];
  new_field: { category_id: string; category: string; label: string } | null;
  doubts: string[];
}

export interface Supplier {
  id: string;
  business_name: string;
}
