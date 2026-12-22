/// <reference types="vite/client" />

declare module "*?snippet" {
  const snippet: { text: string; html: string };
  export default snippet;
}
