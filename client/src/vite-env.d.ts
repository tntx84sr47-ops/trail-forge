/// <reference types="vite/client" />

declare const __TF_BUILD_SHA__: string;
declare const __TF_VERSION__: string;

declare module '*.json' {
  const value: Record<string, unknown>;
  export default value;
}
