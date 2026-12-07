import { useEffect, useMemo, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useStats } from "@/hooks/useStats";
import { useVisualViewportHeight } from "@/hooks/useVisualViewportHeight";
import { usePresenceSocket } from "@/hooks/usePresenceSocket";

import BackgroundGrid from "@/components/landing/BackgroundGrid";
import { SharedLayoutBg } from "@/components/motion/shared-layout-bg";
import { ThemeToggleButton } from "@/components/theme-toggle-button";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { auth } from "@/firebase";
import { UserAvatar } from "@/components/ui/user-avatar";
import {
  ArrowLeft01Icon,
  GlobeIcon,
  PlayIcon,
  Menu01Icon,
  RankingIcon,
  DashboardSquare01Icon,
  BotIcon,
  Login01Icon,
  UserMultipleIcon,
  GameController01Icon
} from "hugeicons-react";
import { apiFetch } from "@/lib/api-client";
import { meKeys } from "@/lib/query-keys";
import { DesktopSidebar } from "./desktop-sidebar";
import { SidebarNavButton } from "./sidebar-nav-button";
import { Logo } from "@/components/brand/logo";

function usePresenceConnection({ currentUser, onAvatarPreviewOpenChange }) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const handleAvatarPreviewState = (event) => {
      onAvatarPreviewOpenChange(Boolean(event?.detail?.open));
    };

    window.addEventListener("typiks:avatar-preview-state", handleAvatarPreviewState);
    return () => {
      window.removeEventListener("typiks:avatar-preview-state", handleAvatarPreviewState);
    };
  }, [onAvatarPreviewOpenChange]);

  usePresenceSocket({
    currentUser,
    onNotificationPoke: () =>
      queryClient.invalidateQueries({ queryKey: meKeys.notifications() }),
  });
}

function MobileTopBar({
  mobileOpen,
  setMobileOpen,
  username,
  activeNavKey,
  navItems,
  onNavigateProfile,
  onSignOut,
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border/80 bg-background/90 p-2 lg:hidden">
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetTrigger asChild>
          <Button type="button" variant="outline" size="icon" className="size-10" aria-label="Open sidebar">
            <Menu01Icon size={18} />
          </Button>
        </SheetTrigger>

        <SheetContent side="left" className="w-[18rem] border-r border-border p-0 pl-[env(safe-area-inset-left)]">
          <SheetHeader className="border-b border-border px-4 py-4 pt-[max(1rem,env(safe-area-inset-top))]">
            <SheetTitle className="text-2xl font-sans leading-none"><Logo markClassName="size-6" /></SheetTitle>
          </SheetHeader>

          <div className="flex min-h-0 flex-1 flex-col justify-between gap-3 overflow-y-auto overscroll-contain p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <nav className="flex flex-col" aria-label="Mobile sidebar actions">
              <SharedLayoutBg
                activeKey={activeNavKey}
                inset={0}
                className="flex flex-col gap-2"
                pillClassName="rounded-md"
                pillContainerClassName="bg-secondary"
              >
                {navItems.map((item) => (
                  <SidebarNavButton
                    key={item.key}
                    icon={item.icon}
                    label={item.label}
                    active={item.active}
                    expanded
                    onClick={() => {
                      item.onClick();
                      setMobileOpen(false);
                    }}
                    badgeCount={item.badgeCount}
                  />
                ))}
              </SharedLayoutBg>
            </nav>

            <div className="flex flex-col gap-2 border-t border-border/80 pt-3">
              <ThemeToggleButton variant="secondary" title="Toggle theme" className="w-full justify-center" />

              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onNavigateProfile();
                  setMobileOpen(false);
                }}
                className="h-11 w-full justify-start px-3"
              >
                <UserAvatar
                  username={username}
                  size="md"
                  plain
                  className="transition-transform duration-200 hover:scale-105"
                />
                <span className="ml-2 truncate text-sm font-medium" title={username}>{username}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onSignOut();
                  setMobileOpen(false);
                }}
                className="h-11 w-full justify-start border-destructive/40 px-3 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <ArrowLeft01Icon size={18} />
                <span>Logout</span>
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <Logo className="text-base font-sans" markClassName="size-5" />
    </div>
  );
}

export default function AppShell() {
  const { state: { currentUser } } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const visualViewportHeight = useVisualViewportHeight();

  // the shell is sized to the visual viewport, so when the phone keyboard opens
  // the page shrinks under a focused field instead of the browser scrolling to
  // it. bring the field (the typing input mid-race) back into the visible area.
  useEffect(() => {
    const field = document.activeElement;
    if (!field?.matches?.("input, textarea") || !field.closest("main")) return;
    if (!window.matchMedia("(pointer: coarse)").matches) return;
    field.scrollIntoView({ block: "center" });
  }, [visualViewportHeight]);

  const [expanded, setExpanded] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isAvatarPreviewOpen, setIsAvatarPreviewOpen] = useState(false);

  const notificationsQuery = useQuery({
    queryKey: meKeys.notifications(),
    queryFn: () =>
      apiFetch(currentUser, "/api/users/me/notifications").then(({ data }) => ({
        pendingFriendRequests: Number(data?.pendingFriendRequests || 0),
        pendingRoomInvites: Number(data?.pendingRoomInvites || 0),
        total: Number(data?.total || 0),
      })),
    enabled: Boolean(currentUser),
    staleTime: 30 * 1000,
    refetchInterval: 25000,
    refetchOnWindowFocus: false,
  });

  const notificationCounts = notificationsQuery.data ?? {
    pendingFriendRequests: 0,
    pendingRoomInvites: 0,
    total: 0,
  };

  const { stats: sidebarStats } = useStats();

  usePresenceConnection({
    currentUser,
    onAvatarPreviewOpenChange: setIsAvatarPreviewOpen,
  });

  const username =
    sidebarStats?.username ||
    currentUser?.displayName ||
    currentUser?.email?.split("@")[0] ||
    "username";

  const navItems = useMemo(
    () => [
      {
        key: "dashboard",
        label: "Dashboard",
        icon: DashboardSquare01Icon,
        active: location.pathname === "/dashboard",
        onClick: () => navigate("/dashboard"),
      },
      {
        key: "start-game",
        label: "Ranked Match",
        icon: PlayIcon,
        active:
          location.pathname === "/start-game" ||
          location.pathname === "/game" ||
          location.pathname === "/game/waiting",
        onClick: () => navigate("/start-game"),
      },
      {
        key: "create-room",
        label: "Unranked Match",
        icon: Login01Icon,
        active: location.pathname === "/create-room",
        onClick: () => navigate("/create-room"),
      },
      {
        key: "bot-mode",
        label: "Bot Mode",
        icon: BotIcon,
        active: location.pathname === "/bot-mode",
        onClick: () => navigate("/bot-mode"),
      },
      {
        key: "freeplay",
        label: "Free Play",
        icon: GameController01Icon,
        active: location.pathname === "/freeplay",
        onClick: () => navigate("/freeplay"),
      },
      {
        key: "friends",
        label: "Friends",
        icon: UserMultipleIcon,
        active: location.pathname === "/friends",
        onClick: () => navigate("/friends"),
        badgeCount: notificationCounts.pendingFriendRequests + notificationCounts.pendingRoomInvites,
      },
      {
        key: "the-globe",
        label: "The Globe",
        icon: GlobeIcon,
        active: location.pathname === "/the-globe",
        onClick: () => navigate("/the-globe"),
      },
      {
        key: "leaderboard",
        label: "Leaderboard",
        icon: RankingIcon,
        active: location.pathname === "/leaderboard",
        onClick: () => navigate("/leaderboard"),
      },
    ],
    [location.pathname, navigate, notificationCounts.pendingFriendRequests, notificationCounts.pendingRoomInvites]
  );

  const activeNavKey = useMemo(
    () => navItems.find((item) => item.active)?.key ?? "",
    [navItems]
  );

  const handleProfile = () => {
    navigate("/profile");
  };

  const handleSignOut = async () => {
    try {
      await auth.signOut();
      navigate("/");
    } catch (error) {
      console.error("Sign out error:", error);
    }
  };

  return (
    <BackgroundGrid>
      <div className="min-h-svh text-foreground font-mono antialiased">
        <div className="h-svh w-full p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]" style={{ height: visualViewportHeight }}>
          <div className="flex h-full w-full flex-col gap-3 lg:flex-row">
            <DesktopSidebar
              expanded={expanded}
              onToggleExpanded={() => setExpanded((prev) => !prev)}
              isAvatarPreviewOpen={isAvatarPreviewOpen}
              username={username}
              activeNavKey={activeNavKey}
              navItems={navItems}
              profileActive={location.pathname === "/profile"}
              onNavigateProfile={handleProfile}
              onSignOut={handleSignOut}
            />

            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
              <MobileTopBar
                mobileOpen={mobileOpen}
                setMobileOpen={setMobileOpen}
                username={username}
                activeNavKey={activeNavKey}
                navItems={navItems}
                onNavigateProfile={handleProfile}
                onSignOut={handleSignOut}
              />

              <main
                className="relative z-10 min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border border-border/80 bg-background/95 shadow-xl p-4 sm:p-6"
              >
                {/* stable gutter: with classic scrollbars (windows, "always show" on mac)
                    content doesn't reflow sideways when a page grows tall enough to scroll */}
                <div className="h-full min-w-0 overflow-y-auto overscroll-y-contain pr-1 [scrollbar-gutter:stable]">
                  <Outlet />
                </div>
              </main>
            </div>
          </div>
        </div>
      </div>
    </BackgroundGrid>
  );
}