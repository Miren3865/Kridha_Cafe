/**
 * Copies the old Firebase project into the new one:
 *   1. Firestore data (every collection and sub-collection, same document ids)
 *   2. Login accounts (same UID and password)
 *   3. Firestore security rules
 * The old project is only read. Nothing is deleted in either project.
 *
 *   node scripts/migrateFirebase.mjs          check only, writes nothing
 *   node scripts/migrateFirebase.mjs --run    copy, then verify
 *
 * Needs, in the git-ignored folder migration-keys/:
 *   old.json   service account key of the old project
 *   new.json   service account key of the new project
 *   hash.json  password hash parameters of the old project
 */
import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, DocumentReference } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { getSecurityRules } from 'firebase-admin/security-rules';

const OLD_PROJECT = 'airbnb-7fbf9';
const NEW_PROJECT = 'kridha-cafe-katargam';
const RUN = process.argv.includes('--run');

function readJson(name) {
  const path = new URL(`../migration-keys/${name}`, import.meta.url);
  if (!fs.existsSync(path)) throw new Error(`Missing file: migration-keys/${name}`);
  return JSON.parse(fs.readFileSync(path, 'utf8'));
}

function connect(file, expected) {
  const key = readJson(file);
  if (key.project_id !== expected) {
    throw new Error(`migration-keys/${file} is for "${key.project_id}", expected "${expected}"`);
  }
  const app = initializeApp({ credential: cert(key), projectId: expected }, expected);
  return { app, db: getFirestore(app), auth: getAuth(app) };
}

/* ── Firestore ─────────────────────────────────────────── */

// Walks every collection, including sub-collections under documents that have no fields.
async function readAll(db, collections, out = new Map()) {
  for (const col of collections ?? (await db.listCollections())) {
    const refs = await col.listDocuments();
    for (let i = 0; i < refs.length; i += 100) {
      const chunk = refs.slice(i, i + 100);
      for (const snap of await db.getAll(...chunk)) {
        if (snap.exists) out.set(snap.ref.path, snap.data());
      }
    }
    for (const ref of refs) await readAll(db, await ref.listCollections(), out);
  }
  return out;
}

// References must point into the new database, not back into the old one.
function convert(value, db) {
  if (value instanceof DocumentReference) return db.doc(value.path);
  if (Array.isArray(value)) return value.map((v) => convert(v, db));
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, convert(v, db)]));
  }
  return value; // string, number, boolean, null, Timestamp, GeoPoint, Buffer
}

// For comparing: a reference is compared by its path.
function plain(value) {
  if (value instanceof DocumentReference) return `ref:${value.path}`;
  if (Array.isArray(value)) return value.map(plain);
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
  }
  return value;
}

function countByCollection(docs) {
  const counts = {};
  for (const path of docs.keys()) {
    const col = path.split('/').filter((_, i) => i % 2 === 0).join('/');
    counts[col] = (counts[col] ?? 0) + 1;
  }
  return counts;
}

async function writeDocs(db, docs) {
  const writer = db.bulkWriter();
  const failed = [];
  for (const [path, data] of docs) {
    writer.set(db.doc(path), convert(data, db)).catch((err) => failed.push(`${path}: ${err.message}`));
  }
  await writer.close();
  return failed;
}

/* ── Login accounts ────────────────────────────────────── */

async function readUsers(auth) {
  const users = [];
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    users.push(...page.users);
    pageToken = page.pageToken;
  } while (pageToken);
  return users;
}

function hashOptions() {
  const h = readJson('hash.json');
  return {
    hash: {
      algorithm: 'SCRYPT',
      key: Buffer.from(h.base64_signer_key, 'base64'),
      saltSeparator: Buffer.from(h.base64_salt_separator, 'base64'),
      rounds: h.rounds,
      memoryCost: h.mem_cost,
    },
  };
}

const REDACTED = Buffer.from('REDACTED').toString('base64');

function toImport(u) {
  const record = {
    uid: u.uid,
    email: u.email,
    emailVerified: u.emailVerified,
    displayName: u.displayName,
    photoURL: u.photoURL,
    phoneNumber: u.phoneNumber,
    disabled: u.disabled,
    customClaims: u.customClaims,
    metadata: {
      creationTime: u.metadata.creationTime,
      lastSignInTime: u.metadata.lastSignInTime ?? undefined,
    },
    providerData: u.providerData.filter((p) => !['password', 'phone'].includes(p.providerId)),
  };
  if (u.passwordHash) {
    record.passwordHash = Buffer.from(u.passwordHash, 'base64');
    record.passwordSalt = Buffer.from(u.passwordSalt ?? '', 'base64');
  }
  return record;
}

/* ── Main ──────────────────────────────────────────────── */

const source = connect('old.json', OLD_PROJECT);
const target = connect('new.json', NEW_PROJECT);
const problems = [];

console.log(`\n${OLD_PROJECT}  ->  ${NEW_PROJECT}   (${RUN ? 'COPY' : 'CHECK ONLY'})\n`);

console.log('Reading old database...');
const docs = await readAll(source.db);
console.table(countByCollection(docs));
console.log(`Documents: ${docs.size}`);

const users = await readUsers(source.auth);
console.log(`Login accounts: ${users.length}`);

// Check everything about accounts before writing anything.
const withPassword = users.filter((u) => u.providerData.some((p) => p.providerId === 'password'));
const unreadable = withPassword.filter((u) => !u.passwordHash || u.passwordHash === REDACTED);
if (unreadable.length) {
  throw new Error(
    `Cannot read the password hash of ${unreadable.length} account(s). In Google Cloud IAM of ${OLD_PROJECT}, ` +
      'give the service account the "Firebase Authentication Admin" role, then run again.'
  );
}
const hash = withPassword.length ? hashOptions() : undefined;

await target.db.listCollections(); // fails early if the new database is not created yet
const targetUsers = await readUsers(target.auth);
const clashes = users.filter((u) => targetUsers.some((t) => t.email && t.email === u.email && t.uid !== u.uid));
if (clashes.length) {
  throw new Error(
    `These emails already exist in the new project with a different UID, delete them there first: ${clashes
      .map((u) => u.email)
      .join(', ')}`
  );
}

if (!RUN) {
  console.log('\nCheck passed. Nothing was written. Run again with --run to copy.');
  process.exit(0);
}

console.log('\nCopying database...');
problems.push(...(await writeDocs(target.db, docs)));

console.log('Copying login accounts...');
for (let i = 0; i < users.length; i += 1000) {
  const result = await target.auth.importUsers(users.slice(i, i + 1000).map(toImport), hash);
  result.errors.forEach((e) => problems.push(`account ${users[i + e.index].email}: ${e.error.message}`));
}

console.log('Copying security rules...');
try {
  const rules = await getSecurityRules(source.app).getFirestoreRuleset();
  await getSecurityRules(target.app).releaseFirestoreRulesetFromSource(rules.source[0].content);
} catch (err) {
  problems.push(`security rules were not copied (${err.message}). Paste them by hand in the Firebase console.`);
}

console.log('Verifying...');
const copied = await readAll(target.db);
const wrong = [...docs].filter(([path, data]) => !copied.has(path) || !isDeepStrictEqual(plain(copied.get(path)), plain(data)));
wrong.forEach(([path]) => problems.push(`document differs or is missing: ${path}`));

const copiedUsers = new Map((await readUsers(target.auth)).map((u) => [u.uid, u]));
const wrongUsers = users.filter((u) => copiedUsers.get(u.uid)?.email !== u.email);
wrongUsers.forEach((u) => problems.push(`account missing or different: ${u.email}`));

console.log(`\nDocuments verified: ${docs.size - wrong.length} of ${docs.size}`);
console.log(`Accounts verified:  ${users.length - wrongUsers.length} of ${users.length}`);
const extra = [...copied.keys()].filter((path) => !docs.has(path));
if (extra.length) console.log(`Only in the new database (left as they are): ${extra.join(', ')}`);

if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log('\nMigration finished with no problems.');
process.exit(0);
