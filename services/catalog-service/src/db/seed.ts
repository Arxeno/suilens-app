import { db } from "./index";
import { lenses } from "./schema";

const seedLenses = [
  {
    modelName: "Summilux-M 35mm f/1.4 ASPH.",
    manufacturerName: "Leica",
    minFocalLength: 35,
    maxFocalLength: 35,
    maxAperture: "1.4",
    mountType: "Leica M",
    dayPrice: "450000.00",
    weekendPrice: "750000.00",
    description:
      "Lensa 35mm legendaris yang terkenal akan rendering dan karakternya.",
  },
  {
    modelName: "Art 24-70mm f/2.8 DG DN",
    manufacturerName: "Sigma",
    minFocalLength: 24,
    maxFocalLength: 70,
    maxAperture: "2.8",
    mountType: "Sony E",
    dayPrice: "200000.00",
    weekendPrice: "350000.00",
    description: "Zoom standar kelas profesional untuk sistem mirrorless.",
  },
  {
    modelName: "Nikkor Z 70-200mm f/2.8 VR S",
    manufacturerName: "Nikon",
    minFocalLength: 70,
    maxFocalLength: 200,
    maxAperture: "2.8",
    mountType: "Nikon Z",
    dayPrice: "350000.00",
    weekendPrice: "600000.00",
    description:
      "Telefoto zoom profesional dengan stabilisasi gambar superior.",
  },
  {
    modelName: "RF 50mm f/1.2L USM",
    manufacturerName: "Canon",
    minFocalLength: 50,
    maxFocalLength: 50,
    maxAperture: "1.2",
    mountType: "Canon RF",
    dayPrice: "500000.00",
    weekendPrice: "850000.00",
    description: "Lensa portrait tercepat Canon dengan bokeh yang luar biasa.",
  },
  {
    modelName: "XF 16-55mm f/2.8 R LM WR",
    manufacturerName: "Fujifilm",
    minFocalLength: 16,
    maxFocalLength: 55,
    maxAperture: "2.8",
    mountType: "Fujifilm X",
    dayPrice: "175000.00",
    weekendPrice: "300000.00",
    description: "Zoom standar weather-resistant untuk sistem APS-C Fujifilm.",
  },
];

async function seed() {
  // Check if data already exists (idempotent)
  const existing = await db.select().from(lenses);
  if (existing.length > 0) {
    console.log("Lenses already seeded, skipping.");
    process.exit(0);
  }

  console.log("Seeding lenses...");
  await db.insert(lenses).values(seedLenses);
  console.log(`Seeded ${seedLenses.length} lenses.`);
  process.exit(0);
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
