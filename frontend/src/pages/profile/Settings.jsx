import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Input } from "@/components/motion/input";
import { RangeSlider } from "@/components/motion/range-slider";
import { Switch } from "@/components/motion/switch";
import { useAuth } from "@/hooks/useAuth";
import { usePreferences } from "@/hooks/usePreferences";
import { apiFetch } from "@/lib/api-client";
import { setPreferences } from "@/lib/player-preferences";
import { leaderboardKeys, meKeys } from "@/lib/query-keys";
import { LOOKS } from "@/race/looks";

const LOOK_OPTIONS = Object.entries(LOOKS).map(([value, { name }]) => ({ value, label: name }));

function Row({ label, about, htmlFor, children }) {
  const Label = htmlFor ? "label" : "p";
  return (
    <div className="grid gap-x-8 gap-y-3 py-5 sm:grid-cols-[1fr_20rem] sm:items-center">
      <div>
        <Label htmlFor={htmlFor} className="font-medium">{label}</Label>
        {about ? <p className="text-pretty text-foreground/75">{about}</p> : null}
      </div>
      {children}
    </div>
  );
}

function Username({ username }) {
  const { state: { currentUser } } = useAuth();
  const queryClient = useQueryClient();
  const id = useId();
  const [draft, setDraft] = useState(null); // null while it is not being changed
  const { mutate, isPending, error, reset } = useMutation({
    mutationFn: (name) => apiFetch(currentUser, { path: "/api/me", method: "PATCH", body: { username: name } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: meKeys.all });
      queryClient.invalidateQueries({ queryKey: leaderboardKeys.all });
      setDraft(null);
    },
  });
  const value = draft ?? username ?? "";
  const changed = value.trim() && value.trim() !== username;
  const save = (event) => {
    event.preventDefault();
    if (changed) mutate(value);
  };
  let problem = null;
  if (error) problem = error.status ? error.message : "No connection. Try again.";
  return (
    <Row label="Username" about="What everyone else sees" htmlFor={id}>
      <form onSubmit={save} className="flex items-start gap-2">
        <Input
          id={id}
          value={value}
          onChange={(next) => { setDraft(next); if (error) reset(); }}
          error={problem}
          minLength={3}
          maxLength={24}
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1"
        />
        <Button type="submit" className="h-11" disabled={!changed || isPending}>{isPending ? "Saving" : "Save"}</Button>
      </form>
    </Row>
  );
}

export function Settings({ username }) {
  const { raceLook, sound, volume } = usePreferences();
  return (
    <section className="mb-8 divide-y divide-border rounded-3xl bg-card/95 px-6 py-1">
      <h2 className="sr-only">Settings</h2>
      <Username username={username} />
      <Row label="Race look" about={LOOKS[raceLook].about}>
        <SegmentedControl aria-label="Race look" value={raceLook} onChange={(look) => setPreferences({ raceLook: look })} options={LOOK_OPTIONS} />
      </Row>
      <Row label="Sounds" about="Keys, countdown and the notes for clean words">
        <div className="flex items-center gap-4">
          <Switch checked={sound} onCheckedChange={(on) => setPreferences({ sound: on })} ariaLabel="Sounds" sound />
          <RangeSlider aria-label="Volume" min={0} max={100} step={10} value={Math.round(volume * 100)} onValueChange={(percent) => setPreferences({ volume: percent / 100 })} formatValueText={(percent) => `${percent}%`} disabled={!sound} sound showTicks={false} />
        </div>
      </Row>
    </section>
  );
}
