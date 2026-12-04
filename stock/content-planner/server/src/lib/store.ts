import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { storeSchema, type Store } from "@content-planner/shared";

const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../data");
const storePath = path.join(dataDir, "store.json");

export const emptyStore = (): Store => ({
  profile: {
    businessName: "",
    ownerName: "",
    services: [],
    tone: "polite",
    signature: "",
    hashtags: [],
  },
  achievements: [],
  knowhows: [],
  voices: [],
  drafts: [],
});

export async function loadStore(): Promise<Store> {
  try {
    const raw = await fs.readFile(storePath, "utf-8");
    return storeSchema.parse(JSON.parse(raw));
  } catch {
    return emptyStore();
  }
}

export async function saveStore(store: Store): Promise<void> {
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(storePath, JSON.stringify(store, null, 2), "utf-8");
}

let counter = 0;
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}`;
}
