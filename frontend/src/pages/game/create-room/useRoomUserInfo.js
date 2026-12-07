import { useEffect, useRef, useState } from "react";
import { useStats } from "@/hooks/useStats";
import { resolveUserInfo } from "./room-utils";

// Username + rating sent with ROOM_JOIN; the ref lets the socket read the latest value
export function useRoomUserInfo(currentUser) {
  const userInfoRef = useRef({ username: "Player", rating: 800 });
  const [userInfo, setUserInfo] = useState({ username: "Player", rating: 800 });

  const { stats: statsPayload, loading: statsLoading } = useStats();

  useEffect(() => {
    if (statsLoading) return;
    setUserInfo(resolveUserInfo(statsPayload, currentUser));
  }, [statsPayload, statsLoading, currentUser]);

  useEffect(() => {
    userInfoRef.current = userInfo;
  }, [userInfo]);

  return { userInfo, userInfoRef, isLoading: statsLoading };
}
