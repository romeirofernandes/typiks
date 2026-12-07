import { SharedLayoutBg } from "@/components/motion/shared-layout-bg";
import { ThemeToggleButton } from "@/components/theme-toggle-button";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";
import { ArrowLeft01Icon, UserIcon } from "hugeicons-react";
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

function SidebarThemeItem({ expanded, isAvatarPreviewOpen }) {
  return (
    <div className={cn("group relative flex", !expanded && "justify-center")}>
      <ThemeToggleButton
        variant={isAvatarPreviewOpen ? "outline" : "secondary"}
        title="Toggle theme"
        className={cn(expanded ? "h-11 w-full justify-center" : "size-11")}
      />

      <SidebarHoverLabel expanded={expanded} label="Toggle theme" />
    </div>
  );
}

function SidebarProfileItem({
  expanded,
  isAvatarPreviewOpen,
  username,
  profileActive,
  onNavigateProfile,
}) {
  if (!expanded) {
    return (
      <SidebarNavButton
        icon={UserIcon}
        label="Profile"
        active={profileActive}
        expanded={expanded}
        onClick={onNavigateProfile}
        muted={isAvatarPreviewOpen}
        highlight={!isAvatarPreviewOpen}
      />
    );
  }

  return (
    <Button
      type="button"
      variant="ghost"
      onClick={onNavigateProfile}
      className={cn(
        "h-11 w-full justify-start px-2.5",
        !isAvatarPreviewOpen && "bg-primary/40 text-foreground hover:bg-primary/50 dark:bg-primary/30 dark:hover:bg-primary/40"
      )}
    >
      <UserAvatar
        username={username}
        size="md"
        plain
        className="transition-transform duration-200 hover:scale-105"
      />
        <span className="ml-1 truncate text-sm font-medium" title={username}>{username}</span>
    </Button>
  );
}

function SidebarLogoutItem({ expanded, isAvatarPreviewOpen, onSignOut }) {
  return (
    <div className={cn("group relative flex", !expanded && "justify-center")}>
      <Button
        type="button"
        variant="destructive"
        onClick={onSignOut}
        aria-label="Logout"
        className={cn(
          expanded ? "w-full justify-start px-3" : "size-11 justify-center",
          isAvatarPreviewOpen && "bg-muted text-muted-foreground hover:bg-muted"
        )}
      >
        <ArrowLeft01Icon size={18} className="rotate-180" />
        {expanded ? <span>Logout</span> : null}
      </Button>

      <SidebarHoverLabel expanded={expanded} label="Logout" />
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
          "flex flex-col gap-2 border-t border-border/80 px-2 pt-3 transition-opacity",
          isAvatarPreviewOpen && "pointer-events-none opacity-55 saturate-0"
        )}
      >
        <SidebarThemeItem expanded={expanded} isAvatarPreviewOpen={isAvatarPreviewOpen} />
        <SidebarProfileItem
          expanded={expanded}
          isAvatarPreviewOpen={isAvatarPreviewOpen}
          username={username}
          profileActive={profileActive}
          onNavigateProfile={onNavigateProfile}
        />
        <SidebarLogoutItem
          expanded={expanded}
          isAvatarPreviewOpen={isAvatarPreviewOpen}
          onSignOut={onSignOut}
        />
      </div>
    </aside>
  );
}
