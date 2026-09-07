import { DatabaseSync } from "node:sqlite";

export function createLocalD1(filePath) {
  const sqlite = new DatabaseSync(filePath);
  sqlite.exec("PRAGMA journal_mode = WAL");
  sqlite.exec("PRAGMA foreign_keys = ON");

  return {
    prepare(sql) {
      return createStatement(sqlite, sql);
    },
    async batch(statements) {
      sqlite.exec("BEGIN IMMEDIATE");
      try {
        const results = statements.map((statement) => statement._run());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    }
  };
}

function createStatement(sqlite, sql, values = []) {
  return {
    bind(...nextValues) {
      return createStatement(sqlite, sql, nextValues);
    },
    async first() {
      return sqlite.prepare(sql).get(...values) || null;
    },
    async all() {
      return { results: sqlite.prepare(sql).all(...values) };
    },
    async run() {
      return this._run();
    },
    _run() {
      const result = sqlite.prepare(sql).run(...values);
      return {
        success: true,
        meta: {
          changes: Number(result.changes || 0),
          last_row_id: Number(result.lastInsertRowid || 0)
        }
      };
    }
  };
}

