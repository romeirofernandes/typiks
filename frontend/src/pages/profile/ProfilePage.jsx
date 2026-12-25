import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Button } from "@/components/ui/button";
import { Key } from "@/components/ui/key";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Column, Page, Panel } from "@/components/layout/page";
import { useAuth } from "@/hooks/useAuth";
import { useDevice } from "@/hooks/useDevice";
import { useMe } from "@/hooks/useMe";
import { firebase } from "@/lib/session";
import { historyQuery } from "@/lib/queries";
import { tierOf } from "@/lib/tiers";
import { cn } from "@/lib/utils";
import { History } from "./History";
import { KeepProgress } from "./KeepProgress";
import { Settings } from "./Settings";
import { Share } from "./Share";
import "@/race/button.css";

const dash = "–";

function Numbers({ me, best, device }) {
  const { name, next, progress } = tierOf(me.rating);
  const stats = [
    ["Best", best ? `${Math.round(best)} wpm` : dash],
    ["Lately", me.speed ? `${Math.round(me.speed)} wpm` : dash],
    ["Accuracy", me.accuracy ? `${Math.round(me.accuracy)}%` : dash],
    ["Won", me.races ? `${me.wins} of ${me.races}` : dash],
  ];
  return (
    <Panel className="shrink-0">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <div>
          <h2 className="text-foreground/75">{device === "keys" ? "Rating on a keyboard" : "Rating on a phone"}</h2>
          <p className="mt-2 text-7xl font-medium leading-none tracking-[-0.04em] text-primary tabular-nums lg:text-8xl">{me.rating}</p>
        </div>
        <div className="min-w-52 flex-1 pb-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6">
            <p className="text-xl font-medium">{name}</p>
            <p className="text-foreground/75 tabular-nums">{next ? `${next.min - me.rating} to ${next.name}` : "Nothing above this"}</p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-foreground/10" aria-hidden="true">
            <div className="h-full origin-left rounded-full bg-primary transition-transform duration-300 ease-out" style={{ transform: `scaleX(${progress})` }} />
          </div>
        </div>
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt className="text-foreground/75">{label}</dt>
            <dd className="text-xl font-medium whitespace-nowrap tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

function SignOut({ guest, className }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const leave = async () => {
    setLeaving(true);
    navigate("/", { replace: true });
    const { auth, signOut } = await firebase();
    await signOut(auth);
    queryClient.clear(); // the next person on this computer starts with nothing of yours
  };
  if (!guest) return <Button variant="destructive" className={className} disabled={leaving} onClick={leave}>Sign out <Key k="Q" /></Button>;
  return (
    <ConfirmButton
      variant="destructive"
      className={className}
      title="Leave for good?"
      about="You are a guest, so there is no way back to this rating and these races. Keep your progress first if you want them."
      confirm="Leave"
      cancel="Stay"
      onConfirm={leave}
    >
      Sign out <Key k="Q" />
    </ConfirmButton>
  );
}

const VIEWS = [{ value: "stats", label: "Stats" }, { value: "settings", label: "Settings" }];

/** How you are doing. Until a ranked race sets a best, it is the fastest of your last races. */
function Stats({ me, device }) {
  const { state: { currentUser } } = useAuth();
  const { data } = useQuery(historyQuery(currentUser, device));
  const best = me.best ?? Math.max(0, ...(data?.speeds.map(({ value }) => value) ?? []));
  return (
    <div className={cn("flex flex-col gap-4 lg:grid lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1fr)]", best && "lg:grid-cols-[minmax(0,1fr)_auto]")}>
      <Column>
        <Numbers me={me} best={best} device={device} />
        <History key={device} device={device} />
      </Column>
      {best ? <Share me={me} best={best} /> : null}
    </div>
  );
}

export default function ProfilePage() {
  const { state: { guest } } = useAuth();
  const device = useDevice();
  const { data: me } = useMe();
  const [view, setView] = useState("stats");
  const stats = view === "stats";
  return (
    <Page
      title={(
        <span className="flex min-w-0 items-center gap-3">
          <UserAvatar username={me?.username} className="size-11" />
          <span className="min-w-0 break-all">{me?.username ?? "You"}</span>
          {guest ? <span className="text-base font-normal tracking-normal text-foreground/75">Guest</span> : null}
        </span>
      )}
      side={(
        <div className="flex flex-wrap items-center gap-3 max-sm:w-full">
          {stats ? (guest ? <KeepProgress /> : null) : <SignOut guest={guest} className="max-sm:hidden" />}
          <SegmentedControl k="S" aria-label="Page" value={view} onChange={setView} options={VIEWS} className="w-full max-sm:-order-1 sm:w-72" />
        </div>
      )}
    >
      {stats && me ? <Stats me={me} device={device} /> : null}
      {stats ? null : <Settings username={me?.username} />}
      {/* on a phone it is the last thing on the page, not the first */}
      {stats ? null : <SignOut guest={guest} className="mt-4 w-full sm:hidden" />}
    </Page>
  );
}
