import { useEffect, useState } from "react";
import { api, message } from "@/lib/api";
import type { Profile } from "../model";

export function usePersonalProfile() {
  const [profile, setProfile] = useState<Profile>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    const abort = new AbortController();
    api<Profile>("/account/profile", { signal: abort.signal }).then(setProfile).catch(error => {
      if (!abort.signal.aborted) setError(message(error));
    });
    return () => abort.abort();
  }, []);

  return { profile, setProfile, error };
}
