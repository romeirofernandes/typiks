import { useMediaQuery } from "@/hooks/useMediaQuery";

/** What you race with: "thumbs" on a phone, "keys" on anything with a real keyboard. The two never meet. */
export function useDevice() {
  return useMediaQuery("(pointer: coarse)") ? "thumbs" : "keys";
}
