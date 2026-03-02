import { useQuery } from "@tanstack/vue-query";

export interface BranchInventory {
  id: string;
  lensId: string;
  branchCode: string;
  totalQuantity: number;
  availableQuantity: number;
  branch: {
    id: string;
    code: string;
    name: string;
    address: string;
  } | null;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  address: string;
}

const API_BASE = "/api";

async function fetchInventoryByLens(
  lensId: string,
): Promise<BranchInventory[]> {
  const res = await fetch(`${API_BASE}/inventory/lenses/${lensId}`);
  if (!res.ok) throw new Error("Failed to fetch inventory");
  return res.json();
}

async function fetchBranches(): Promise<Branch[]> {
  const res = await fetch(`${API_BASE}/branches`);
  if (!res.ok) throw new Error("Failed to fetch branches");
  return res.json();
}

export function useInventory(lensId: () => string) {
  return useQuery({
    queryKey: ["inventory", lensId()],
    queryFn: () => fetchInventoryByLens(lensId()),
    enabled: !!lensId(),
  });
}

export function useBranches() {
  return useQuery({
    queryKey: ["branches"],
    queryFn: fetchBranches,
  });
}
