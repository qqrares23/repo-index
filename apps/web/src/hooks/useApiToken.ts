import { useSyncExternalStore } from "react";
import { authToken } from "../lib/auth-token";

/** The API token saved in this browser; writes need it. */
export function useApiToken() {
  const token = useSyncExternalStore(authToken.subscribe, authToken.get, () => "");
  return { token, hasToken: token.length > 0, setToken: authToken.set };
}
