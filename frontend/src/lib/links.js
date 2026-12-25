import { toast } from "@/components/motion/animated-toast-stack/toast-store";
import { apiFetch } from "@/lib/api-client";

export const siteUrl = () => (import.meta.env.VITE_APP_URL || window.location.origin).replace(/\/$/, "");

export const cleanRoomCode = (code = "") => code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

/** Opens a room of your own and gives its code, or null after saying what went wrong. */
export async function openRoom(user, device) {
  try {
    const { data } = await apiFetch(user, { path: "/api/rooms", method: "POST", body: { device } });
    return data.code;
  } catch {
    toast.error("We could not open a room. Try again.");
    return null;
  }
}
