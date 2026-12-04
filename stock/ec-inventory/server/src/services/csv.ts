import type { CsvField, MallSetting, Product } from "@ec-inventory/shared";
import { mallStock } from "./allocation.js";
import { mallPrice } from "./pricing.js";

// CSVインジェクション対策: 先頭が = + - @ のセルは ' を付ける。
export function csvCell(value: string): string {
  let v = value;
  if (/^[=+\-@]/.test(v)) {
    v = `'${v}`;
  }
  if (/[",\r\n]/.test(v)) {
    v = `"${v.replace(/"/g, '""')}"`;
  }
  return v;
}

function fieldValue(product: Product, mall: MallSetting, field: CsvField): string {
  switch (field) {
    case "sku":
      return product.sku;
    case "name":
      return product.name;
    case "stock":
      return String(mallStock(product, mall));
    case "price": {
      const price = mallPrice(product.basePrice, mall);
      return price === null ? "" : String(price);
    }
  }
}

// モールの列定義に沿って、換算済みの在庫・価格で更新用CSVを作る。
export function buildMallCsv(products: Product[], mall: MallSetting): string {
  const lines: string[] = [];
  lines.push(mall.columns.map((c) => csvCell(c.header)).join(","));
  for (const product of products) {
    lines.push(mall.columns.map((c) => csvCell(fieldValue(product, mall, c.field))).join(","));
  }
  return lines.join("\r\n") + "\r\n";
}
