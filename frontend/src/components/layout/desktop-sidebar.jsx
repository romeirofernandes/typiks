import { SharedLayoutBg } from "@/components/motion/shared-layout-bg";
import { ThemeToggleButton } from "@/components/theme-toggle-button";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";
import { ArrowLeft01Icon, Logout01Icon } from "hugeicons-react";
import { SidebarHoverLabel, SidebarNavButton } from "./sidebar-nav-button";
import { Logo } from "@/components/brand/logo";

function SidebarHeader({ expanded, onToggleExpanded }) {
  return (
    <div className={cn("flex h-11 items-center", expanded ? "justify-between px-2" : "justify-center")}>
      {expanded ? (
        <Logo className="text-2xl font-sans leading-none" markClassName="size-6" />
      ) : null}

      <Button
        type="button"
        variant="ghost"
        onClick={onToggleExpanded}
        aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
        className="size-11 border border-transparent hover:border-border/70"
      >
        <ArrowLeft01Icon
          size={18}
          className={cn("transition-transform duration-200 ease-out", !expanded && "rotate-180")}
        />
      </Button>
    </div>
  );
}

function SidebarNav({ expanded, activeNavKey, navItems }) {
  return (
    <nav className="flex flex-col px-2" aria-label="Sidebar actions">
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
            expanded={expanded}
            onClick={item.onClick}
            badgeCount={item.badgeCount}
          />
        ))}
      </SharedLayoutBg>
    </nav>
  );
}

// Account block at the foot of the sidebar (and the mobile drawer): who you
// are, then two quiet utilities. Nothing here is loud; logout only turns red
// when you point at it, and the theme toggle is a row, not a slab.
export function SidebarAccount({
  expanded,
  username,
  profileActive,
  onNavigateProfile,
  onSignOut,
}) {
  if (!expanded) {
    return (
      <div className="flex flex-col items-center gap-1">
        <div className="group relative flex">
          <Button
            type="button"
            variant="ghost"
            onClick={onNavigateProfile}
            aria-label="Profile"
            aria-current={profileActive ? "page" : undefined}
            className={cn("size-11 p-0", profileActive && "bg-secondary")}
          >
            <UserAvatar username={username} size="md" plain />
          </Button>
          <SidebarHoverLabel expanded={false} label="Profile" />
        </div>
        <div className="group relative flex">
          <ThemeToggleButton variant="ghost" className="size-11 text-muted-foreground hover:text-foreground" />
          <SidebarHoverLabel expanded={false} label="Toggle theme" />
        </div>
        <div className="group relative flex">
          <Button
            type="button"
            variant="ghost"
            onClick={onSignOut}
            aria-label="Logout"
            className="size-11 text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/15"
          >
            <Logout01Icon size={18} />
          </Button>
          <SidebarHoverLabel expanded={false} label="Logout" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <Button
        type="button"
        variant="ghost"
        onClick={onNavigateProfile}
        aria-current={profileActive ? "page" : undefined}
        className={cn(
          "h-12 w-full justify-start gap-2.5 px-2 pointer-coarse:h-12",
          profileActive && "bg-secondary dark:bg-secondary"
        )}
      >
        <UserAvatar username={username} size="md" plain />
        <span className="flex min-w-0 flex-1 flex-col items-start text-left leading-tight">
          <span className="w-full truncate text-sm font-medium" title={username}>{username}</span>
          <span className="text-[11px] font-normal text-muted-foreground">View profile</span>
        </span>
      </Button>
      <div className="flex items-center gap-1">
        <ThemeToggleButton
          variant="ghost"
          showLabel
          className="h-10 flex-1 justify-start gap-2.5 px-3 text-muted-foreground hover:text-foreground pointer-coarse:h-11"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onSignOut}
          aria-label="Logout"
          title="Logout"
          className="size-10 text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/15 pointer-coarse:size-11"
        >
          <Logout01Icon size={18} />
        </Button>
      </div>
    </div>
  );
}

export function DesktopSidebar({
  expanded,
  onToggleExpanded,
  isAvatarPreviewOpen,
  username,
  activeNavKey,
  navItems,
  profileActive,
  onNavigateProfile,
  onSignOut,
}) {
  return (
    <aside
      className={cn(
        "relative z-30 hidden shrink-0 flex-col justify-between py-2 transition-[width] duration-200 ease-out lg:flex",
        expanded ? "w-60" : "w-[4.5rem]"
      )}
    >
      <div className="flex flex-col gap-3">
        <SidebarHeader expanded={expanded} onToggleExpanded={onToggleExpanded} />
        <SidebarNav expanded={expanded} activeNavKey={activeNavKey} navItems={navItems} />
      </div>

      <div
        className={cn(
          "mx-2 flex flex-col gap-2 rounded-lg border border-border/80 bg-background/95 p-1 transition-opacity",
          isAvatarPreviewOpen && "pointer-events-none opacity-55 saturate-0"
        )}
      >
        <SidebarAccount
          expanded={expanded}
          username={username}
          profileActive={profileActive}
          onNavigateProfile={onNavigateProfile}
          onSignOut={onSignOut}
        />
      </div>
    </aside>
  );
}
