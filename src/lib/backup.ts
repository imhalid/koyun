import type { SQLiteDatabase } from 'expo-sqlite';
import { fromISO, toISO, type Animal, type Birth, type Vaccine } from './db';

/**
 * The whole herd as one JSON file, so records can move to another phone or to
 * a build signed with a different key. Rows are nested under their animal, so
 * the file does not depend on database ids.
 */
type BackupAnimal = Omit<Animal, 'id'> & {
  vaccines: Omit<Vaccine, 'id' | 'animal_id'>[];
  births: Omit<Birth, 'id' | 'animal_id'>[];
};

export type Backup = { app: 'koyun'; format: number; created: string; animals: BackupAnimal[] };

/** Raise when a change makes older app versions misread the file. */
const FORMAT = 1;

/** invalid: not our file, or damaged; newer: made by a later version of the app. */
export class BackupError extends Error {
  reason: 'invalid' | 'newer';

  constructor(reason: 'invalid' | 'newer', detail: string = reason) {
    super(detail);
    this.reason = reason;
  }
}

// ---------- write ----------

export async function createBackup(db: SQLiteDatabase): Promise<Backup> {
  const animals = await db.getAllAsync<Animal>('SELECT * FROM animals ORDER BY id');
  const vaccines = groupByAnimal(await db.getAllAsync<Vaccine>('SELECT * FROM vaccines ORDER BY id'));
  const births = groupByAnimal(await db.getAllAsync<Birth>('SELECT * FROM births ORDER BY id'));
  return {
    app: 'koyun',
    format: FORMAT,
    created: new Date().toISOString(),
    animals: animals.map(({ id, ...a }) => ({
      ...a,
      vaccines: (vaccines.get(id) ?? []).map(({ id: _i, animal_id: _a, ...v }) => v),
      births: (births.get(id) ?? []).map(({ id: _i, animal_id: _a, ...b }) => b),
    })),
  };
}

function groupByAnimal<R extends { animal_id: number }>(rows: R[]) {
  const map = new Map<number, R[]>();
  for (const r of rows) {
    const own = map.get(r.animal_id);
    if (own) own.push(r);
    else map.set(r.animal_id, [r]);
  }
  return map;
}

// ---------- read ----------

/** Checks every field, so a damaged file is refused before any record is touched. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('invalid', 'not JSON');
  }
  const file = obj(raw, 'file');
  if (file.app !== 'koyun' || typeof file.format !== 'number') throw new BackupError('invalid', 'not a Koyun backup');
  if (file.format > FORMAT) throw new BackupError('newer');

  const tags = new Set<string>();
  const animals = arr(file.animals, 'animals').map((x, i): BackupAnimal => {
    const a = obj(x, `animals[${i}]`);
    const tag = str(a.tag, 'tag');
    if (tags.has(tag)) throw new BackupError('invalid', `duplicate tag ${tag}`);
    tags.add(tag);
    return {
      tag,
      sex: oneOf(a.sex, ['F', 'M'], 'sex'),
      breed: textOrNull(a.breed, 'breed'),
      birth_date: dateOrNull(a.birth_date, 'birth_date'),
      mother_tag: textOrNull(a.mother_tag, 'mother_tag'),
      mating_date: dateOrNull(a.mating_date, 'mating_date'),
      status: oneOf(a.status, ['active', 'sold', 'dead'], 'status'),
      notes: textOrNull(a.notes, 'notes'),
      created_at: date(a.created_at, 'created_at'),
      vaccines: arr(a.vaccines, 'vaccines').map((y) => {
        const v = obj(y, 'vaccine');
        return {
          name: str(v.name, 'name'),
          date: date(v.date, 'date'),
          next_due: dateOrNull(v.next_due, 'next_due'),
          done_next: v.done_next ? 1 : 0,
        };
      }),
      births: arr(a.births, 'births').map((y) => {
        const b = obj(y, 'birth');
        if (!Number.isInteger(b.count) || (b.count as number) < 1) throw new BackupError('invalid', 'count');
        return { date: date(b.date, 'date'), count: b.count as number, notes: textOrNull(b.notes, 'notes') };
      }),
    };
  });
  return { app: 'koyun', format: file.format, created: String(file.created ?? ''), animals };
}

/** Replaces every record with the backup; all or nothing. */
export function restoreBackup(db: SQLiteDatabase, backup: Backup) {
  return db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM vaccines');
    await db.runAsync('DELETE FROM births');
    await db.runAsync('DELETE FROM animals');
    for (const a of backup.animals) {
      const { lastInsertRowId: id } = await db.runAsync(
        `INSERT INTO animals (tag, sex, breed, birth_date, mother_tag, mating_date, status, notes, created_at)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        a.tag,
        a.sex,
        a.breed,
        a.birth_date,
        a.mother_tag,
        a.mating_date,
        a.status,
        a.notes,
        a.created_at,
      );
      for (const v of a.vaccines) {
        await db.runAsync(
          'INSERT INTO vaccines (animal_id, name, date, next_due, done_next) VALUES (?,?,?,?,?)',
          id,
          v.name,
          v.date,
          v.next_due,
          v.done_next,
        );
      }
      for (const b of a.births) {
        await db.runAsync('INSERT INTO births (animal_id, date, count, notes) VALUES (?,?,?,?)', id, b.date, b.count, b.notes);
      }
    }
  });
}

// ---------- field checks ----------

function obj(x: unknown, what: string) {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) throw new BackupError('invalid', what);
  return x as Record<string, unknown>;
}

function arr(x: unknown, what: string): unknown[] {
  if (!Array.isArray(x)) throw new BackupError('invalid', what);
  return x;
}

function str(x: unknown, what: string) {
  if (typeof x !== 'string' || !x.trim()) throw new BackupError('invalid', what);
  return x;
}

function textOrNull(x: unknown, what: string) {
  if (x === null || x === undefined) return null;
  if (typeof x !== 'string') throw new BackupError('invalid', what);
  return x;
}

/** A real calendar day, yyyy-mm-dd. */
function date(x: unknown, what: string) {
  if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x) || toISO(fromISO(x)) !== x) {
    throw new BackupError('invalid', what);
  }
  return x;
}

function dateOrNull(x: unknown, what: string) {
  return x === null || x === undefined ? null : date(x, what);
}

function oneOf<const V extends string>(x: unknown, values: readonly V[], what: string): V {
  if (!(values as readonly unknown[]).includes(x)) throw new BackupError('invalid', what);
  return x as V;
}
