import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { userStore } from "./auth.js";

const dir = fileURLToPath(new URL("./data/", import.meta.url));
mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(dir + "timebridge.db");
db.exec(`
  CREATE TABLE IF NOT EXISTS user_capsules (owner TEXT, id TEXT PRIMARY KEY, body TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS user_chat (id INTEGER PRIMARY KEY AUTOINCREMENT, owner TEXT, role TEXT, content TEXT, meta TEXT, created_at TEXT);
`);
const me = () => {
  const id = userStore.getStore();
  if (!id) throw new Error("No signed-in user");
  return id;
};

export const all = () =>
  db.prepare("SELECT body FROM user_capsules WHERE owner = ? ORDER BY rowid DESC").all(me()).map(r => JSON.parse(r.body));
export const get = id => {
  const row = db.prepare("SELECT body FROM user_capsules WHERE owner = ? AND id = ?").get(me(), id);
  return row ? JSON.parse(row.body) : null;
};
export const put = c =>
  db.prepare("INSERT INTO user_capsules VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET body = excluded.body")
    .run(me(), c.id, JSON.stringify(c));
export const remove = id =>
  db.prepare("DELETE FROM user_capsules WHERE owner = ? AND id = ?").run(me(), id).changes > 0;
export const getChatHistory = (limit = 30) =>
  db.prepare("SELECT * FROM user_chat WHERE owner = ? ORDER BY id DESC LIMIT ?").all(me(), limit).reverse()
    .map(r => ({ id: r.id, role: r.role, content: r.content, meta: r.meta ? JSON.parse(r.meta) : null, createdAt: r.created_at }));
export const addChatMessage = (role, content, meta = null) =>
  db.prepare("INSERT INTO user_chat (owner, role, content, meta, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(me(), role, String(content), meta ? JSON.stringify(meta) : null, new Date().toISOString());
export const clearChatHistory = () => db.prepare("DELETE FROM user_chat WHERE owner = ?").run(me());
