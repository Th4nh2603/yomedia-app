export type Draft = {
  owner: string; key: string; files: File[]; created: number; failure?: string;
};

function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open("yomedia-banner-outbox", 1);
    open.onupgradeneeded = () => {
      const store = open.result.createObjectStore("drafts", { keyPath: ["owner", "key"] });
      store.createIndex("owner", "owner");
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
}

async function transaction<T>(action: (store: IDBObjectStore) => IDBRequest<T>, mode: IDBTransactionMode) {
  const db = await database();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("drafts", mode);
      const request = action(tx.objectStore("drafts"));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export const outbox = {
  list: (owner: string): Promise<Draft[]> => transaction(s => s.index("owner").getAll(owner), "readonly"),
  put: (draft: Draft) => transaction(s => s.put(draft), "readwrite"),
  remove: (draft: Draft) => transaction(s => s.delete([draft.owner, draft.key]), "readwrite")
};
