export interface FilterField {
  id: string;
  label: string;
  value: string;
  items: Readonly<Record<string, string>>;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export interface SortValue<Field extends string = string> {
  sortBy: Field;
  sortOrder: 'ASC' | 'DESC';
}

export interface SortOption<Field extends string = string> extends SortValue<Field> {
  label: string;
}
