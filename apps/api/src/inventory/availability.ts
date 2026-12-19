export function availableQuantity(totalQuantity: number, reservedQuantity: number): number {
  return Math.max(0, totalQuantity - reservedQuantity);
}

export function isLowStock(
  totalQuantity: number,
  reservedQuantity: number,
  lowStockThreshold: number,
): boolean {
  return availableQuantity(totalQuantity, reservedQuantity) <= lowStockThreshold;
}
