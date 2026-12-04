import { existsSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { loadStore, saveStore, storePath } from "./store.js";

describe("store", () => {
  beforeEach(() => {
    process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "ec-inventory-store-"));
  });

  it("初回は seed から保存データを作る", () => {
    const data = loadStore();
    expect(data.products.length).toBeGreaterThan(0);
    expect(data.malls.length).toBe(2);
    expect(existsSync(storePath())).toBe(true);
  });

  it("保存のたびに直前の内容が .bak に残る", () => {
    const data = loadStore();
    data.products[0].stock = 99;
    saveStore(data);
    expect(existsSync(`${storePath()}.bak`)).toBe(true);
    expect(loadStore().products[0].stock).toBe(99);
  });

  it("壊れたJSONは空データを返さず、退避してエラーにする", () => {
    loadStore();
    writeFileSync(storePath(), "{壊れたjson", "utf8");
    expect(() => loadStore()).toThrow();
    const files = readdirSync(process.env.DATA_DIR as string);
    expect(files.some((f) => f.startsWith("store.corrupt-"))).toBe(true);
    expect(existsSync(storePath())).toBe(false);
  });
});
