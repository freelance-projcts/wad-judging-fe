"use client";

import { useSyncExternalStore } from "react";

import {
  DEFAULT_GROUPING_MODE,
  GROUPING_MODE,
  getStoredGroupingMode,
  isClubGroupingMode,
  subscribeGroupingMode,
  type GroupingMode,
} from "@/lib/api/grouping-mode";

/** The tournament type picked on the login screen (School = "1", Club = "2", Age Group = "3"). */
export const useGroupingMode = (): GroupingMode =>
  useSyncExternalStore(
    subscribeGroupingMode,
    () => getStoredGroupingMode() ?? DEFAULT_GROUPING_MODE,
    () => DEFAULT_GROUPING_MODE,
  );

/** True for both Club and Age Group tournaments - both use club students. */
export const useIsClubMode = (): boolean => isClubGroupingMode(useGroupingMode());

export const useIsAgeGroupMode = (): boolean =>
  useGroupingMode() === GROUPING_MODE.AGE_GROUP;
