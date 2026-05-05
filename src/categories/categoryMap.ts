export type CategoryDefinition = {
  fireflyCategoryId: string;
  displayName: string;
};

export type CategoryMap = Record<string, CategoryDefinition>;

export const CATEGORY_MAP = {
  "#еда": {
    fireflyCategoryId: "12",
    displayName: "Еда"
  },
  "#транспорт": {
    fireflyCategoryId: "15",
    displayName: "Транспорт"
  },
  "#дом": {
    fireflyCategoryId: "18",
    displayName: "Дом"
  },
  "#кофе": {
    fireflyCategoryId: "21",
    displayName: "Кофе"
  },
  "#развлечения": {
    fireflyCategoryId: "24",
    displayName: "Развлечения"
  },
  "#подписки": {
    fireflyCategoryId: "27",
    displayName: "Подписки"
  }
} as const satisfies CategoryMap;
