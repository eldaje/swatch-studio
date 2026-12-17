import { validate, type Design } from "./model";
import { prepare } from "./art";
import { projectID } from "./storage";
type Entry = { id: string; title: string; when: number; design: Design };
async function store<T>(operation: (s: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const db = indexedDB.open("swatch-uploads", 1);
    db.onupgradeneeded = () =>
      db.result.createObjectStore("designs", { keyPath: "id" });
    db.onerror = () => reject(db.error);
    db.onsuccess = () => {
      const tx = db.result.transaction("designs", "readwrite");
      const request = operation(tx.objectStore("designs"));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
      db.result.close();
    };
  });
}
export const remember = (design: Design) =>
  store((s) =>
    s.put({
      id: projectID(design),
      title: design.title,
      when: Date.now(),
      design,
    }),
  );
export const recent = async () =>
  ((await store((s) => s.getAll())) as Entry[]).sort((a, b) => b.when - a.when);
export const reopen = (entry: Entry) => prepare(validate(entry.design));
export const forget = (id: string) => store((s) => s.delete(id));
