"use client";

import { useSyncExternalStore } from "react";
import { ownerCodeRemembered, subscribeOwnerCode } from "@/lib/contentops-api";

/** Whether this tab already holds a working owner code in memory. */
export function useOwnerCodeRemembered() {
  return useSyncExternalStore(subscribeOwnerCode, ownerCodeRemembered, () => false);
}
