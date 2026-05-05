import type { CategoryMap } from "../categories/categoryMap.js";

export function buildCategoriesText(categoryMap: CategoryMap): string {
  const lines = Object.entries(categoryMap).map(([tag, category]) => `${tag} → ${category.displayName}`);
  return ["Доступные категории:", "", ...lines].join("\n");
}
