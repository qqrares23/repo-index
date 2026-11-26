/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the API server. Empty means same origin. */
  readonly VITE_API_URL?: string;
}
