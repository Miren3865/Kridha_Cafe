import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc } from 'firebase/firestore';
import * as dotenv from 'dotenv';
dotenv.config();

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

export const FIXED_TABLES = [
  { number: '1', seats: 2 },
  { number: '2', seats: 2 },
  { number: '3', seats: 2 },
  { number: '4', seats: 4 },
  { number: '5', seats: 4 },
  { number: '6', seats: 4 },
  { number: '7', seats: 4 },
  { number: '8', seats: 4 },
  { number: '9', seats: 4 },
  { number: '10', seats: 4 },
  { number: '11', seats: 2 },
  { number: '12', seats: 4 },
  { number: '13', seats: 4 },
  { number: '14', seats: 4 },
];

async function seed() {
  console.log(`Starting to seed ${FIXED_TABLES.length} fixed tables to Firestore...`);

  // Insert all fixed tables
  for (const t of FIXED_TABLES) {
    const docId = `tbl-${t.number}`;
    const tableData = {
      id: docId,
      number: t.number,
      name: `Table ${t.number}`,
      seats: t.seats || 4,
      status: 'available',
    };
    await setDoc(doc(db, 'tables', docId), tableData);
    console.log(`Seeded table: ${docId} -> ${tableData.name}`);
  }

  console.log('Seeding completed successfully!');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Error seeding tables:', err);
  process.exit(1);
});
