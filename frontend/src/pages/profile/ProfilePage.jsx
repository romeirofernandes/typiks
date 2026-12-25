import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { signOut } from "firebase/auth";
import { useNavigate } from "react-router-dom";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Page } from "@/components/layout/page";
import { auth } from "@/firebase";
import { useAuth } from "@/hooks/useAuth";
import { useDevice } from "@/hooks/useDevice";
import { useMe } from "@/hooks/useMe";
import { tierOf } from "@/lib/tiers";
import { History } from "./History";
import { KeepProgress } from "./KeepProgress";
import { Settings } from "./Settings";
import "@/race/button.css";

const dash = "–";

function Numbers({ me, device }) {
  const { name, next, progress } = tierOf(me.rating);
  const stats = [
    ["Best", me.best ? `${Math.round(me.best)} wpm` : dash],
    ["Lately", me.speed ? `${Math.round(me.speed)} wpm` : dash],
    ["Accuracy", me.accuracy ? `${Math.round(me.accuracy)}%` : dash],
    ["Won", me.races ? `${me.wins} of ${me.races}` : dash],
  ];
  return (
    <section className="mb-8 rounded-3xl bg-card/95 p-6">
      <h2 className="text-foreground/75">{device === "keys" ? "On a keyboard" : "On a phone"}</h2>
      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-6">
        <p className="text-5xl font-medium tracking-tight tabular-nums">{me.rating}<span className="ml-3 text-xl tracking-normal">{name}</span></p>
        <p className="text-foreground/75 tabular-nums">{next ? `${next.min - me.rating} to ${next.name}` : "Nothing above this"}</p>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-foreground/10" aria-hidden="true">
        <div className="h-full origin-left rounded-full bg-primary transition-transform duration-300 ease-out" style={{ transform: `scaleX(${progress})` }} />
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt className="text-foreground/75">{label}</dt>
            <dd className="text-xl font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function SignOut({ guest }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const leave = async () => {
    setLeaving(true);
    navigate("/", { replace: true });
    await signOut(auth);
    queryClient.clear(); // the next person on this computer starts with nothing of yours
  };
  if (!guest) return <Button variant="outline" disabled={leaving} onClick={leave}>Sign out</Button>;
  return (
    <ConfirmButton
      variant="outline"
      title="Leave for good?"
      about="You are a guest, so there is no way back to this rating and these races. Keep your progress first if you want them."
      confirm="Leave"
      cancel="Stay"
      onConfirm={leave}
    >
      Sign out
    </ConfirmButton>
  );
}

export default function ProfilePage() {
  const { state: { guest } } = useAuth();
  const device = useDevice();
  const { data: me } = useMe();
  return (
    <Page
      name="Profile"
      title={<span className="flex min-w-0 items-center gap-3"><UserAvatar username={me?.username} className="size-10" /><span className="min-w-0 break-all">{me?.username ?? "You"}</span></span>}
      side={<SignOut guest={guest} />}
    >
      {guest ? <KeepProgress /> : null}
      {me ? <Numbers me={me} device={device} /> : <div className="mb-8 h-64 rounded-3xl bg-card/95" />}
      <History key={device} device={device} />
      <Settings username={me?.username} />
    </Page>
  );
}
