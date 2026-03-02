import { useQuery } from "@tanstack/vue-query";

export interface Lens {
  id: string;
  modelName: string;
  manufacturerName: string;
  minFocalLength: number;
  maxFocalLength: number;
  maxAperture: string;
  mountType: string;
  dayPrice: string;
  weekendPrice: string;
  description: string | null;
}

const API_BASE = "/api";

async function fetchLenses(): Promise<Lens[]> {
  const res = await fetch(`${API_BASE}/lenses`);
  if (!res.ok) throw new Error("Failed to fetch lenses");
  return res.json();
}

async function fetchLensById(id: string): Promise<Lens> {
  const res = await fetch(`${API_BASE}/lenses/${id}`);
  if (!res.ok) throw new Error("Failed to fetch lens");
  return res.json();
}

export function useLenses() {
  return useQuery({
    queryKey: ["lenses"],
    queryFn: fetchLenses,
  });
}

export function useLens(id: string) {
  return useQuery({
    queryKey: ["lens", id],
    queryFn: () => fetchLensById(id),
    enabled: !!id,
  });
}
