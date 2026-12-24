
const DB_NAME = "InternConnectCourseMedia";
const STORE_NAME = "media";
const DB_VERSION = 1;

function openMediaDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveCourseMedia(file) {
  const db = await openMediaDB();

  const id = crypto.randomUUID();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");

    transaction.objectStore(STORE_NAME).put({
      id,
      file,
      name: file.name,
      type: file.type,
      size: file.size,
    });

    transaction.oncomplete = () => {
      db.close();

      resolve({
        id,
        name: file.name,
        type: file.type,
        size: file.size,
      });
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

export async function getCourseMedia(id) {
  if (!id) return null;

  const db = await openMediaDB();

  return new Promise((resolve, reject) => {
    const request = db
      .transaction(STORE_NAME, "readonly")
      .objectStore(STORE_NAME)
      .get(id);

    request.onsuccess = () => {
      const record = request.result;
      db.close();

      resolve(record?.file || null);
    };

    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

export async function deleteCourseMedia(id) {
  if (!id) return;

  const db = await openMediaDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");

    transaction.objectStore(STORE_NAME).delete(id);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}
