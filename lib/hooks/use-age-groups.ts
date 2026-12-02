"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { listAgeGroups, type AgeGroup } from "@/lib/api/age-groups";

// Same key the Age Groups screen uses, so adding/renaming a group there
// refreshes every dropdown that uses this hook.
export const AGE_GROUPS_QUERY_KEY = ["age-groups"] as const;

/** All age groups as Select options, an id -> name lookup, and the default "Open" group's id. */
export const useAgeGroups = ({ enabled = true }: { enabled?: boolean } = {}) => {
  const query = useQuery({
    queryKey: AGE_GROUPS_QUERY_KEY,
    queryFn: listAgeGroups,
    enabled,
    staleTime: 60_000,
  });

  return useMemo(() => {
    const ageGroups: AgeGroup[] = query.data ?? [];
    const byId = new Map(ageGroups.map((g) => [g.id, g.name]));
    return {
      ...query,
      ageGroups,
      options: ageGroups.map((g) => ({ label: g.name, value: g.id })),
      defaultAgeGroupId: ageGroups.find((g) => g.isDefault)?.id,
      ageGroupName: (id: string | null | undefined) =>
        (id ? byId.get(id) : undefined) ?? "—",
    };
  }, [query]);
};
