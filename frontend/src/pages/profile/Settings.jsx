import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Panel } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { Key } from "@/components/ui/key";
import { Input } from "@/components/motion/input";
import { RangeSlider } from "@/components/motion/range-slider";
import { Switch } from "@/components/motion/switch";
import { useAuth } from "@/hooks/useAuth";
import { usePreferences } from "@/hooks/usePreferences";
import { apiFetch } from "@/lib/api-client";
import { setPreferences } from "@/lib/player-preferences";
import { leaderboardKeys, meKeys } from "@/lib/query-keys";
import { LookChoices } from "@/race/LookChoices";
import { RivalCursor } from "@/race/RivalCursor";

/** One thing you can change. `k` is the key for it, when it has one. */
function Row({ label, about, htmlFor, k, children }) {
  const Label = htmlFor ? "label" : "p";
  return (
    <div data-hot={k ? true : undefined} className="grid min-w-0 content-start gap-3">
      <div>
        <Label htmlFor={htmlFor} className="flex items-center gap-2.5 text-lg font-medium">{label}{k ? <Key k={k} /> : null}</Label>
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
    <Row label="Username" about="What everyone else sees" htmlFor={id} k="U">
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
        <Button type="submit" variant="quiet" disabled={!changed || isPending}>{isPending ? "Saving" : "Save"} <Key k="Enter" /></Button>
      </form>
    </Row>
  );
}

function Looks() {
  return (
    <Panel title={<span className="flex items-center gap-2.5">Race look <Key k="R" /></span>} about="How a race looks to you. The person you race can have another one." className="flex flex-col lg:min-h-0 lg:flex-1" hot>
      <LookChoices className="lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1fr)]" />
      <RivalCursor className="mt-5" />
    </Panel>
  );
}

export function Settings({ username }) {
  const { sound, volume } = usePreferences();
  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <Looks />
      <Panel className="grid shrink-0 gap-6 lg:grid-cols-3 lg:gap-8">
        <Row label="Your color" about="Orange is always the other one" k="A">
          <ColorPicker className="-ml-1.5 h-12 items-center [--dot:1.75rem]" />
        </Row>
        <Username username={username} />
        <Row label="Sounds" about="Keys, countdown, clean words">
          <div className="flex h-12 items-center gap-4">
            <span className="inline-flex items-center gap-2.5" data-hot><Switch checked={sound} onCheckedChange={(on) => setPreferences({ sound: on })} ariaLabel="Sounds" sound /><Key k="M" /></span>
            <span className="flex min-w-0 flex-1 items-center gap-2.5" data-hot><RangeSlider aria-label="Volume" min={0} max={100} step={10} value={Math.round(volume * 100)} onValueChange={(percent) => setPreferences({ volume: percent / 100 })} formatValueText={(percent) => `${percent}%`} disabled={!sound} sound showTicks={false} /><Key k="V" /></span>
          </div>
        </Row>
      </Panel>
    </div>
  );
}
