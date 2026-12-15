import type { SQLiteDatabase } from 'expo-sqlite';

export type Sex = 'F' | 'M';
export type Status = 'active' | 'sold' | 'dead';

export type Animal = {
  id: number;
  tag: string;
  sex: Sex;
  breed: string | null;
  birth_date: string | null;
  mother_tag: string | null;
  mating_date: string | null;
  status: Status;
  notes: string | null;
  created_at: string;
};

export type Vaccine = {
  id: number;
  animal_id: number;
  name: string;
  date: string;
  next_due: string | null;
  done_next: number;
};

export type Birth = {
  id: number;
  animal_id: number;
  date: string;
  count: number;
  notes: string | null;
};

const SCHEMA_VERSION = 1;

export async function migrate(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((row?.user_version ?? 0) >= SCHEMA_VERSION) return;
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS animals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tag TEXT NOT NULL UNIQUE,
      sex TEXT NOT NULL DEFAULT 'F',
      breed TEXT,
      birth_date TEXT,
      mother_tag TEXT,
      mating_date TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (date('now'))
    );
    CREATE TABLE IF NOT EXISTS vaccines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      animal_id INTEGER NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      date TEXT NOT NULL,
      next_due TEXT,
      done_next INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS births (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      animal_id INTEGER NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 1,
      notes TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_vacc_due ON vaccines(next_due) WHERE done_next = 0;
    CREATE INDEX IF NOT EXISTS idx_vacc_animal ON vaccines(animal_id);
    CREATE INDEX IF NOT EXISTS idx_births_animal ON births(animal_id);
    PRAGMA user_version = ${SCHEMA_VERSION};
  `);
}

// ---------- Animals ----------

export function getAnimalByTag(db: SQLiteDatabase, tag: string) {
  return db.getFirstAsync<Animal>('SELECT * FROM animals WHERE tag = ?', tag);
}

export function getAnimalById(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Animal>('SELECT * FROM animals WHERE id = ?', id);
}

export async function breedNames(db: SQLiteDatabase) {
  const rows = await db.getAllAsync<{ breed: string }>(
    'SELECT breed FROM animals WHERE breed IS NOT NULL GROUP BY breed ORDER BY COUNT(*) DESC LIMIT 8',
  );
  return rows.map((r) => r.breed);
}

export async function getAllTags(db: SQLiteDatabase) {
  const rows = await db.getAllAsync<{ tag: string }>('SELECT tag FROM animals');
  return rows.map((r) => r.tag);
}

export type AnimalInput = Omit<Animal, 'id' | 'created_at'>;

export async function saveAnimal(db: SQLiteDatabase, a: AnimalInput, id?: number) {
  const params = [
    a.tag,
    a.sex,
    a.breed,
    a.birth_date,
    a.mother_tag,
    a.mating_date,
    a.status,
    a.notes,
  ];
  if (id) {
    await db.runAsync(
      `UPDATE animals SET tag=?, sex=?, breed=?, birth_date=?, mother_tag=?, mating_date=?, status=?, notes=? WHERE id=?`,
      ...params,
      id,
    );
    return id;
  }
  const r = await db.runAsync(
    `INSERT INTO animals (tag, sex, breed, birth_date, mother_tag, mating_date, status, notes) VALUES (?,?,?,?,?,?,?,?)`,
    ...params,
  );
  return r.lastInsertRowId;
}

export function deleteAnimal(db: SQLiteDatabase, id: number) {
  return db.runAsync('DELETE FROM animals WHERE id = ?', id);
}

export type AnimalRow = Animal & { next_due: string | null; next_vaccine: string | null; births: number };

export function listAnimals(db: SQLiteDatabase) {
  return db.getAllAsync<AnimalRow>(`
    SELECT a.*,
      (SELECT v.next_due FROM vaccines v WHERE v.animal_id = a.id AND v.done_next = 0 AND v.next_due IS NOT NULL ORDER BY v.next_due LIMIT 1) AS next_due,
      (SELECT v.name FROM vaccines v WHERE v.animal_id = a.id AND v.done_next = 0 AND v.next_due IS NOT NULL ORDER BY v.next_due LIMIT 1) AS next_vaccine,
      (SELECT COALESCE(SUM(b.count), 0) FROM births b WHERE b.animal_id = a.id) AS births
    FROM animals a
    ORDER BY a.status = 'active' DESC, CAST(a.tag AS INTEGER), a.tag
  `);
}

// ---------- Vaccines ----------

export function listVaccines(db: SQLiteDatabase, animalId: number) {
  return db.getAllAsync<Vaccine>(
    'SELECT * FROM vaccines WHERE animal_id = ? ORDER BY date DESC, id DESC',
    animalId,
  );
}

export function addVaccine(
  db: SQLiteDatabase,
  v: { animal_id: number; name: string; date: string; next_due: string | null },
) {
  return db.runAsync(
    'INSERT INTO vaccines (animal_id, name, date, next_due) VALUES (?,?,?,?)',
    v.animal_id,
    v.name,
    v.date,
    v.next_due,
  );
}

export function deleteVaccine(db: SQLiteDatabase, id: number) {
  return db.runAsync('DELETE FROM vaccines WHERE id = ?', id);
}

/** Marks a due vaccine as given today and schedules the next one with the same interval. */
export async function completeVaccine(db: SQLiteDatabase, v: Vaccine, today: string) {
  let next: string | null = null;
  if (v.next_due) {
    const interval = daysBetween(v.date, v.next_due);
    if (interval > 0) next = addDays(today, interval);
  }
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE vaccines SET done_next = 1 WHERE id = ?', v.id);
    await addVaccine(db, { animal_id: v.animal_id, name: v.name, date: today, next_due: next });
  });
}

export function vaccineNames(db: SQLiteDatabase) {
  return db.getAllAsync<{ name: string }>(
    'SELECT name FROM vaccines GROUP BY name ORDER BY COUNT(*) DESC LIMIT 12',
  );
}

// ---------- Births ----------

export function listBirths(db: SQLiteDatabase, animalId: number) {
  return db.getAllAsync<Birth>(
    'SELECT * FROM births WHERE animal_id = ? ORDER BY date DESC, id DESC',
    animalId,
  );
}

export function addBirth(
  db: SQLiteDatabase,
  b: { animal_id: number; date: string; count: number; notes: string | null },
) {
  return db.runAsync(
    'INSERT INTO births (animal_id, date, count, notes) VALUES (?,?,?,?)',
    b.animal_id,
    b.date,
    b.count,
    b.notes,
  );
}

export function deleteBirth(db: SQLiteDatabase, id: number) {
  return db.runAsync('DELETE FROM births WHERE id = ?', id);
}

// ---------- Upcoming ----------

export type DueItem = {
  kind: 'vaccine' | 'lambing';
  id: number;
  animal_id: number;
  tag: string;
  title: string;
  due: string;
  vaccine?: Vaccine;
};

export const GESTATION_DAYS = 150;

export async function listUpcoming(db: SQLiteDatabase): Promise<DueItem[]> {
  const vacc = await db.getAllAsync<Vaccine & { tag: string }>(`
    SELECT v.*, a.tag FROM vaccines v JOIN animals a ON a.id = v.animal_id
    WHERE v.done_next = 0 AND v.next_due IS NOT NULL AND a.status = 'active'
  `);
  const lamb = await db.getAllAsync<{ id: number; tag: string; mating_date: string }>(`
    SELECT id, tag, mating_date FROM animals
    WHERE status = 'active' AND sex = 'F' AND mating_date IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM births b WHERE b.animal_id = animals.id AND b.date >= animals.mating_date)
  `);
  const items: DueItem[] = [
    ...vacc.map(({ tag, ...v }) => ({
      kind: 'vaccine' as const,
      id: v.id,
      animal_id: v.animal_id,
      tag,
      title: v.name,
      due: v.next_due!,
      vaccine: v,
    })),
    ...lamb.map((a) => ({
      kind: 'lambing' as const,
      id: a.id,
      animal_id: a.id,
      tag: a.tag,
      title: 'Tahmini doğum',
      due: addDays(a.mating_date, GESTATION_DAYS),
    })),
  ];
  items.sort((a, b) => a.due.localeCompare(b.due));
  return items;
}

// ---------- Date helpers (ISO yyyy-mm-dd, local) ----------

export function todayISO() {
  return toISO(new Date());
}

export function toISO(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function fromISO(s: string) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number) {
  const d = fromISO(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

export function daysBetween(a: string, b: string) {
  return Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86400000);
}
