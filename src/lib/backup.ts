import type { SQLiteDatabase } from 'expo-sqlite';
import { closeOldDoses, fromISO, toISO, type Animal, type Birth, type Vaccine } from './db';

/**
 * The whole herd as one JSON file, so records can move to another phone or to
 * a build signed with a different key. Rows are nested under their animal, so
 * the file does not depend on database ids. The same JSON travels between two
 * phones as QR codes (see `transfer.ts`).
 */
type BackupAnimal = Omit<Animal, 'id'> & {
  vaccines: BackupVaccine[];
  births: BackupBirth[];
};
type BackupVaccine = Omit<Vaccine, 'id' | 'animal_id'>;
type BackupBirth = Omit<Birth, 'id' | 'animal_id'>;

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
      updated_at: timeOrNull(a.updated_at, 'updated_at'),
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
    for (const a of backup.animals) await insertAnimal(db, a);
  });
}

async function insertAnimal(db: SQLiteDatabase, a: BackupAnimal) {
  const { lastInsertRowId: id } = await db.runAsync(
    `INSERT INTO animals (tag, sex, breed, birth_date, mother_tag, mating_date, status, notes, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    a.tag,
    a.sex,
    a.breed,
    a.birth_date,
    a.mother_tag,
    a.mating_date,
    a.status,
    a.notes,
    a.created_at,
    a.updated_at,
  );
  for (const v of a.vaccines) await insertVaccine(db, id, v);
  for (const b of a.births) await insertBirth(db, id, b);
}

function insertVaccine(db: SQLiteDatabase, animalId: number, v: BackupVaccine) {
  return db.runAsync(
    'INSERT INTO vaccines (animal_id, name, date, next_due, done_next) VALUES (?,?,?,?,?)',
    animalId,
    v.name,
    v.date,
    v.next_due,
    v.done_next,
  );
}

function insertBirth(db: SQLiteDatabase, animalId: number, b: BackupBirth) {
  return db.runAsync('INSERT INTO births (animal_id, date, count, notes) VALUES (?,?,?,?)', animalId, b.date, b.count, b.notes);
}

// ---------- merge ----------

/**
 * Adds the records of another phone to this one. Nothing is deleted: unknown
 * animals, vaccines and births are added; when both phones know an animal, the
 * version edited last wins and its empty fields are filled from the other one.
 * Running it again with the same records changes nothing.
 *
 * Deletions are not known to the other phone, so a record deleted here comes
 * back if the other phone still has it.
 */
export async function mergeBackup(db: SQLiteDatabase, backup: Backup) {
  let added = 0;
  let updated = 0;
  await db.withTransactionAsync(async () => {
    const own = new Map((await db.getAllAsync<Animal>('SELECT * FROM animals')).map((a) => [a.tag, a]));
    const vaccines = groupByAnimal(await db.getAllAsync<Vaccine>('SELECT * FROM vaccines'));
    const births = groupByAnimal(await db.getAllAsync<Birth>('SELECT * FROM births'));

    for (const theirs of backup.animals) {
      const ours = own.get(theirs.tag);
      if (!ours) {
        await insertAnimal(db, theirs);
        added++;
        continue;
      }
      const newVaccines = missingFrom(vaccines.get(ours.id), theirs.vaccines, (v) => `${v.date} ${v.name}`);
      const newBirths = missingFrom(births.get(ours.id), theirs.births, (b) => b.date);
      const changed = await mergeAnimal(db, ours, theirs);
      for (const v of newVaccines) await insertVaccine(db, ours.id, v);
      for (const b of newBirths) await insertBirth(db, ours.id, b);
      if (newVaccines.length) await closeOldDoses(db, ours.id);
      if (changed || newVaccines.length || newBirths.length) updated++;
    }
  });
  return { added, updated };
}

const MERGED = ['sex', 'breed', 'birth_date', 'mother_tag', 'mating_date', 'status', 'notes'] as const;

/** Returns whether anything on this phone changed. */
async function mergeAnimal(db: SQLiteDatabase, ours: Animal, theirs: BackupAnimal) {
  const edited = (a: Omit<Animal, 'id'>) => a.updated_at ?? a.created_at;
  const [newer, older] = edited(theirs) > edited(ours) ? [theirs, ours] : [ours, theirs];
  const values = MERGED.map((k) => newer[k] ?? older[k]);
  if (MERGED.every((k, i) => values[i] === ours[k])) return false;
  await db.runAsync(
    `UPDATE animals SET ${MERGED.map((k) => `${k}=?`).join(', ')}, updated_at=? WHERE id=?`,
    ...values,
    newer.updated_at,
    ours.id,
  );
  return true;
}

/** Items of `theirs` that `ours` lacks. Two with the same key (twins entered one by one) count as two. */
function missingFrom<T>(ours: T[] = [], theirs: T[], key: (x: T) => string) {
  const have = new Map<string, number>();
  for (const x of ours) have.set(key(x), (have.get(key(x)) ?? 0) + 1);
  return theirs.filter((x) => {
    const left = have.get(key(x)) ?? 0;
    if (left) have.set(key(x), left - 1);
    return !left;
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

/** What `Date.toISOString` writes, so two of them can be compared as text. */
function timeOrNull(x: unknown, what: string) {
  if (x === null || x === undefined) return null;
  if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)) throw new BackupError('invalid', what);
  return x;
}

function dateOrNull(x: unknown, what: string) {
  return x === null || x === undefined ? null : date(x, what);
}

function oneOf<const V extends string>(x: unknown, values: readonly V[], what: string): V {
  if (!(values as readonly unknown[]).includes(x)) throw new BackupError('invalid', what);
  return x as V;
}
