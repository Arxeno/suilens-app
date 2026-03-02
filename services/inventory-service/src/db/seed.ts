import { db } from "./index";
import { branches, inventory } from "./schema";

// Lens IDs will be fetched from catalog service seed
// We use a placeholder approach: seed inventory after catalog is seeded
// The CATALOG_SERVICE_URL env var is used to fetch lens IDs

const CATALOG_SERVICE_URL =
  process.env.CATALOG_SERVICE_URL || "http://localhost:3001";

const branchSeedData = [
  {
    code: "KB-JKT-S",
    name: "Kebayoran Baru, Jakarta Selatan",
    address: "Jl. Senopati No. 10, Kebayoran Baru, Jakarta Selatan 12190",
  },
  {
    code: "KB-JKT-E",
    name: "Jatinegara, Jakarta Timur",
    address: "Jl. Matraman Raya No. 25, Jatinegara, Jakarta Timur 13150",
  },
  {
    code: "KB-JKT-N",
    name: "Kelapa Gading, Jakarta Utara",
    address:
      "Jl. Boulevard Raya Blok A No. 5, Kelapa Gading, Jakarta Utara 14240",
  },
];

// Stock distribution per lens per branch
// Format: [KB-JKT-S quantity, KB-JKT-E quantity, KB-JKT-N quantity]
const stockDistribution = [
  [5, 3, 2], // Lens 1: Leica Summilux
  [4, 4, 1], // Lens 2: Sigma Art
  [3, 2, 2], // Lens 3: Nikkor Z
  [2, 1, 0], // Lens 4: Canon RF (not available at KB-JKT-N)
  [4, 3, 3], // Lens 5: Fujifilm XF
];

async function seed() {
  // Check if branches already seeded
  const existingBranches = await db.select().from(branches);
  if (existingBranches.length > 0) {
    console.log("Inventory already seeded, skipping.");
    process.exit(0);
  }

  // Seed branches
  console.log("Seeding branches...");
  await db.insert(branches).values(branchSeedData);
  console.log(`Seeded ${branchSeedData.length} branches.`);

  // Fetch lens IDs from Catalog Service
  console.log("Fetching lenses from Catalog Service...");
  let lensIds: string[] = [];
  let retries = 0;
  while (retries < 15) {
    try {
      const res = await fetch(`${CATALOG_SERVICE_URL}/api/lenses`);
      if (res.ok) {
        const lensesData = (await res.json()) as any[];
        lensIds = lensesData.map((l) => l.id);
        break;
      }
    } catch (e) {
      // Catalog not ready yet
    }
    retries++;
    console.log(`Waiting for Catalog Service (attempt ${retries}/15)...`);
    await new Promise((r) => setTimeout(r, 3000));
  }

  if (lensIds.length === 0) {
    console.error("Failed to fetch lenses from Catalog Service. Exiting.");
    process.exit(1);
  }

  console.log(`Found ${lensIds.length} lenses, seeding inventory...`);

  const inventoryRows: Array<{
    lensId: string;
    branchCode: string;
    totalQuantity: number;
    availableQuantity: number;
  }> = [];

  for (let i = 0; i < lensIds.length; i++) {
    const distribution = stockDistribution[i] || [2, 1, 1];
    for (let j = 0; j < branchSeedData.length; j++) {
      inventoryRows.push({
        lensId: lensIds[i],
        branchCode: branchSeedData[j].code,
        totalQuantity: distribution[j],
        availableQuantity: distribution[j],
      });
    }
  }

  await db.insert(inventory).values(inventoryRows);
  console.log(`Seeded ${inventoryRows.length} inventory records.`);
  process.exit(0);
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
