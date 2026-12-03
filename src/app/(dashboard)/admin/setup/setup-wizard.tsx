"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { TIMEZONE_OPTIONS } from "@/lib/timezone";
import {
  INTAKE_SECTION_OPTIONS,
  normalizeIntakeSections,
  type IntakeSectionId,
} from "@/lib/intake-config";
import { Check, ChevronLeft, ChevronRight, Copy, Plus, Sparkles, Trash2 } from "lucide-react";
import {
  updateWorkspaceSettings,
  updateWorkspaceName,
  updatePaymentConfig,
  getWorkspaceInviteLink,
} from "../workspace/actions";
import { createHouseInSetup } from "./actions";
import type { PaymentFrequencyOption, PaymentMethod, WorkspaceSettings } from "@/lib/types";

/**
 * Guided workspace setup assistant. Walks a new operator through
 * everything a workspace needs — one question at a time, in plain
 * language — and writes each step as it's answered. Everything here
 * can be changed later in Workspace Settings; this is the fast,
 * friendly path to a working setup.
 */

interface WizardProps {
  workspaceId: string;
  workspaceName: string;
  settings: WorkspaceSettings | null;
  paymentConfig: {
    default_rent_amount: number;
    default_weekly_rent_amount: number;
    payment_frequency: PaymentFrequencyOption;
    payment_due_day: string | null;
    accepted_methods: PaymentMethod[];
    late_fee_amount: number;
    grace_period_days: number;
  } | null;
  existingHouses: { id: string; name: string }[];
}

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "zelle", label: "Zelle" },
  { value: "venmo", label: "Venmo" },
  { value: "money_order", label: "Money Order" },
  { value: "check", label: "Check" },
  { value: "other", label: "Other" },
];

const STEPS = [
  "welcome",
  "houses",
  "program",
  "intake",
  "rules",
  "agreement",
  "checkins",
  "payments",
  "invite",
  "done",
] as const;

type StepId = (typeof STEPS)[number];

export function SetupWizard({
  workspaceId,
  workspaceName: initialName,
  settings,
  paymentConfig,
  existingHouses,
}: WizardProps) {
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(0);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  // Step state
  const [name, setName] = useState(initialName);
  const [timezone, setTimezone] = useState(settings?.timezone ?? "America/New_York");
  const [houses, setHouses] = useState(existingHouses.map((h) => h.name));
  const [newHouse, setNewHouse] = useState("");
  const [housesCreated, setHousesCreated] = useState(existingHouses.length > 0);
  const [houseIds, setHouseIds] = useState<string[]>(existingHouses.map((h) => h.id));

  const [chargesRent, setChargesRent] = useState(settings?.enable_payments !== false);
  const [usesChores, setUsesChores] = useState(
    settings?.enabled_modules ? settings.enabled_modules.includes("chores") : true
  );
  const [usesMeetings, setUsesMeetings] = useState(
    settings?.enabled_modules ? settings.enabled_modules.includes("meetings") : true
  );
  const [usesUa, setUsesUa] = useState(
    settings?.enabled_modules ? settings.enabled_modules.includes("ua") : false
  );

  const [fullApplication, setFullApplication] = useState(settings?.require_application ?? true);
  const [intakeSections, setIntakeSections] = useState(() =>
    normalizeIntakeSections(settings?.intake_sections)
  );

  const [rulesChoice, setRulesChoice] = useState<"generic" | "custom">(settings?.rules_text ? "custom" : "generic");
  const [rulesText, setRulesText] = useState(settings?.rules_text ?? "");

  const [useAgreement, setUseAgreement] = useState(settings?.require_commitment ?? true);
  const [directorName, setDirectorName] = useState(settings?.director_name ?? "");
  const [durationDays, setDurationDays] = useState<number>(
    (settings?.commitment_terms as { duration_days?: number } | null)?.duration_days ?? 180
  );

  const [meetingCount, setMeetingCount] = useState<string>(() => {
    const raw = settings?.check_in_config as { weekly_meeting_requirement?: unknown } | null | undefined;
    return typeof raw?.weekly_meeting_requirement === "number" ? String(raw.weekly_meeting_requirement) : "";
  });
  const [checkinDay, setCheckinDay] = useState<number>(() => {
    const scheds = settings?.check_in_schedules as { day_of_month?: number }[] | undefined;
    return scheds?.[0]?.day_of_month ?? 1;
  });

  const [frequency, setFrequency] = useState<PaymentFrequencyOption>(
    paymentConfig?.payment_frequency ?? "weekly"
  );
  const [rentAmount, setRentAmount] = useState<string>(
    paymentConfig ? String(paymentConfig.default_weekly_rent_amount || paymentConfig.default_rent_amount || "") : ""
  );
  const [methods, setMethods] = useState<PaymentMethod[]>(
    paymentConfig?.accepted_methods ?? ["cash", "zelle"]
  );

  const [inviteLink, setInviteLink] = useState("");
  const [copied, setCopied] = useState(false);

  const step: StepId = STEPS[stepIndex];

  // Whether the payments step is part of the flow at all
  const paymentsInFlow = chargesRent;

  function stepVisible(s: StepId): boolean {
    if (s === "payments") return paymentsInFlow;
    return true;
  }

  function nextIndex(from: number, dir: 1 | -1): number {
    let i = from + dir;
    while (i >= 0 && i < STEPS.length && !stepVisible(STEPS[i])) i += dir;
    return Math.max(0, Math.min(STEPS.length - 1, i));
  }

  function saveStep(fields: Record<string, unknown>, advance: () => void) {
    setError("");
    startTransition(async () => {
      const result = await updateWorkspaceSettings(
        workspaceId,
        fields as Parameters<typeof updateWorkspaceSettings>[1]
      );
      if (result?.error) setError(result.error);
      else advance();
    });
  }

  function advance() {
    setStepIndex((i) => nextIndex(i, 1));
  }
  function back() {
    setError("");
    setStepIndex((i) => nextIndex(i, -1));
  }

  // ---- per-step submit handlers ----

  function submitWelcome() {
    setError("");
    startTransition(async () => {
      if (name.trim() && name.trim() !== initialName) {
        const r = await updateWorkspaceName(workspaceId, name.trim());
        if (r?.error) {
          setError(r.error);
          return;
        }
      }
      const r2 = await updateWorkspaceSettings(workspaceId, { timezone });
      if (r2?.error) setError(r2.error);
      else advance();
    });
  }

  function addHouseToList() {
    const h = newHouse.trim();
    if (!h) return;
    setHouses((prev) => [...prev, h]);
    setNewHouse("");
  }

  function submitHouses() {
    setError("");
    const toCreate = houses.slice(existingHouses.length);
    if (toCreate.length === 0) {
      advance();
      return;
    }
    startTransition(async () => {
      const newIds: string[] = [];
      for (const houseName of toCreate) {
        const r = await createHouseInSetup(houseName);
        if (!r.ok) {
          setError(`Couldn't add ${houseName}: ${r.error}`);
          return;
        }
        newIds.push(r.id);
      }
      setHouseIds((prev) => [...prev, ...newIds]);
      setHousesCreated(true);
      advance();
    });
  }

  function submitProgram() {
    const modules = ["attendance", "bulletin", "documents", "discipline"];
    if (usesChores) modules.push("chores");
    if (usesMeetings) modules.push("meetings");
    if (usesUa) modules.push("ua");
    saveStep(
      {
        enable_payments: chargesRent,
        enabled_modules: modules,
        resident_modules: modules.filter((m) => m !== "ua"),
      },
      advance
    );
  }

  function submitIntake() {
    saveStep(
      {
        require_application: fullApplication,
        intake_sections: intakeSections,
      },
      advance
    );
  }

  function submitRules() {
    saveStep(
      {
        rules_text: rulesChoice === "custom" && rulesText.trim() ? rulesText : null,
        rules_slides: null,
      },
      advance
    );
  }

  function submitAgreement() {
    saveStep(
      {
        require_commitment: useAgreement,
        director_name: directorName.trim() || null,
        commitment_terms: {
          duration_days: durationDays,
          termination_notice:
            (settings?.commitment_terms as { termination_notice?: string } | null)?.termination_notice ??
            "A 30-day written notice is required prior to terminating services.",
          termination_timing:
            (settings?.commitment_terms as { termination_timing?: string } | null)?.termination_timing ??
            "Notice must be given at the beginning of the final month of the commitment period.",
          termination_cleaning:
            (settings?.commitment_terms as { termination_cleaning?: string } | null)?.termination_cleaning ??
            "Upon leaving, the resident's bedroom should be thoroughly cleaned.",
          early_move_out:
            (settings?.commitment_terms as { early_move_out?: string } | null)?.early_move_out ??
            "Leaving prior to the end of the commitment period requires 48 hours' notice and no refunds will be issued.",
        },
      },
      advance
    );
  }

  function submitCheckins() {
    const count = meetingCount.trim() ? Number(meetingCount) : null;
    const existing = (settings?.check_in_schedules as unknown[] | undefined) ?? [];
    if (existing.length > 0) {
      // Workspace already has schedules — the wizard never rewrites
      // operator-customized cadences; it only fills the meeting count.
      saveStep(
        { check_in_config: { weekly_meeting_requirement: count } },
        advance
      );
      return;
    }
    saveStep(
      {
        check_in_config: { weekly_meeting_requirement: count },
        check_in_schedules: [
          {
            id: `sched-${Date.now()}`,
            label: "Monthly check-in",
            house_ids: houseIds,
            frequency: "monthly",
            day_of_month: checkinDay,
            enabled: true,
          },
        ],
        // note: wizard owns the whole schedules list; re-entry rebuilds
        // a single all-houses schedule from current state
      },
      advance
    );
  }

  function submitPayments() {
    setError("");
    startTransition(async () => {
      const amount = Number(rentAmount) || 0;
      const result = await updatePaymentConfig(workspaceId, {
        default_rent_amount: frequency === "monthly" ? amount : amount * 4,
        default_weekly_rent_amount: frequency === "weekly" ? amount : Math.round(amount / 4),
        payment_frequency: frequency,
        payment_due_day: paymentConfig?.payment_due_day ?? null,
        accepted_methods: methods,
        late_fee_amount: paymentConfig?.late_fee_amount ?? 0,
        grace_period_days: paymentConfig?.grace_period_days ?? 0,
      });
      if (result?.error) setError(result.error);
      else advance();
    });
  }

  function loadInviteLink() {
    startTransition(async () => {
      const r = await getWorkspaceInviteLink();
      if (r && r.ok && "inviteUrl" in r && typeof r.inviteUrl === "string") {
        setInviteLink(r.inviteUrl);
      }
    });
  }

  const progress = ((stepIndex + 1) / STEPS.length) * 100;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <h1 className="text-2xl font-bold">Setup Assistant</h1>
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {error && (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {step === "welcome" && (
        <Card>
          <CardHeader>
            <CardTitle>Welcome — let&apos;s get your house running</CardTitle>
            <CardDescription>
              I&apos;ll walk you through the essentials in about two minutes.
              Everything can be changed later in Workspace Settings.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ws-name">What&apos;s your organization called?</Label>
              <Input id="ws-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ws-tz">What timezone are you in?</Label>
              <select
                id="ws-tz"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                Used for curfews, due dates, reminders, and check-ins.
              </p>
            </div>
            <WizardNav
              pending={pending}
              onNext={submitWelcome}
              nextLabel="Let's go"
              showBack={false}
            />
          </CardContent>
        </Card>
      )}

      {step === "houses" && (
        <Card>
          <CardHeader>
            <CardTitle>Add your houses</CardTitle>
            <CardDescription>
              A house is a physical property your residents live in. You can
              add capacity, rooms, and beds on each house&apos;s page later.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {houses.length > 0 && (
              <ul className="space-y-2">
                {houses.map((h, i) => (
                  <li key={i} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                    <span>{h}</span>
                    {i >= existingHouses.length && (
                      <button
                        type="button"
                        onClick={() => setHouses((prev) => prev.filter((_, j) => j !== i))}
                        className="text-muted-foreground hover:text-destructive"
                        aria-label={`Remove ${h}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex gap-2">
              <Input
                value={newHouse}
                onChange={(e) => setNewHouse(e.target.value)}
                placeholder="e.g. Main House"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addHouseToList();
                  }
                }}
              />
              <Button type="button" variant="outline" onClick={addHouseToList}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <WizardNav
              pending={pending}
              onBack={back}
              onNext={submitHouses}
              nextLabel={houses.length === 0 && !housesCreated ? "Skip for now" : "Continue"}
            />
          </CardContent>
        </Card>
      )}

      {step === "program" && (
        <Card>
          <CardHeader>
            <CardTitle>How does your program run?</CardTitle>
            <CardDescription>
              A few quick questions — your answers turn the right features on
              and hide the ones you don&apos;t need.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <YesNo
              label="Do residents pay rent or program fees?"
              value={chargesRent}
              onChange={setChargesRent}
            />
            <YesNo
              label="Do you use chore rotations?"
              value={usesChores}
              onChange={setUsesChores}
            />
            <YesNo
              label="Do residents attend recovery meetings?"
              value={usesMeetings}
              onChange={setUsesMeetings}
            />
            <YesNo
              label="Do you run drug testing (UA)?"
              value={usesUa}
              onChange={setUsesUa}
            />
            <WizardNav pending={pending} onBack={back} onNext={submitProgram} />
          </CardContent>
        </Card>
      )}

      {step === "intake" && (
        <Card>
          <CardHeader>
            <CardTitle>New resident intake</CardTitle>
            <CardDescription>
              How much should new residents fill out when they join?
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {(
                [
                  {
                    value: true,
                    label: "Full application",
                    desc: "A complete intake packet — background, recovery history, emergency contacts, signature forms. Best when you screen residents carefully.",
                  },
                  {
                    value: false,
                    label: "Quick signup",
                    desc: "Just the basics — name, phone, move-in date. Fastest way to get residents into the app.",
                  },
                ] as const
              ).map((opt) => (
                <label
                  key={String(opt.value)}
                  className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition ${
                    fullApplication === opt.value ? "border-primary bg-primary/5" : "border-border"
                  }`}
                >
                  <input
                    type="radio"
                    name="intake-style"
                    className="mt-0.5"
                    checked={fullApplication === opt.value}
                    onChange={() => setFullApplication(opt.value)}
                  />
                  <span>
                    <span className="block text-sm font-medium">{opt.label}</span>
                    <span className="block text-sm text-muted-foreground">{opt.desc}</span>
                  </span>
                </label>
              ))}
            </div>
            {fullApplication && (
              <div className="space-y-2 rounded-md border p-3">
                <Label>Optional sections to include</Label>
                {INTAKE_SECTION_OPTIONS.map((s) => (
                  <label key={s.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={intakeSections[s.id]}
                      onChange={(e) =>
                        setIntakeSections((prev) => ({
                          ...prev,
                          [s.id as IntakeSectionId]: e.target.checked,
                        }))
                      }
                    />
                    {s.label}
                  </label>
                ))}
              </div>
            )}
            <WizardNav pending={pending} onBack={back} onNext={submitIntake} />
          </CardContent>
        </Card>
      )}

      {step === "rules" && (
        <Card>
          <CardHeader>
            <CardTitle>House rules</CardTitle>
            <CardDescription>
              Residents read and sign your rules before they finish onboarding.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="flex items-start gap-3 rounded-md border p-3 cursor-pointer">
                <input
                  type="radio"
                  name="rules-choice"
                  className="mt-0.5"
                  checked={rulesChoice === "generic"}
                  onChange={() => setRulesChoice("generic")}
                />
                <span>
                  <span className="block text-sm font-medium">Use the built-in generic rules</span>
                  <span className="block text-sm text-muted-foreground">
                    A solid, program-neutral starting point covering what most
                    sober-living houses expect. You can customize every slide
                    later in Settings → Rules &amp; Agreement.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-3 rounded-md border p-3 cursor-pointer">
                <input
                  type="radio"
                  name="rules-choice"
                  className="mt-0.5"
                  checked={rulesChoice === "custom"}
                  onChange={() => setRulesChoice("custom")}
                />
                <span>
                  <span className="block text-sm font-medium">Write my own</span>
                  <span className="block text-sm text-muted-foreground">
                    One rule per line — simple and quick.
                  </span>
                </span>
              </label>
            </div>
            {rulesChoice === "custom" && (
              <textarea
                value={rulesText}
                onChange={(e) => setRulesText(e.target.value)}
                rows={7}
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                placeholder="One rule per line…"
              />
            )}
            <WizardNav pending={pending} onBack={back} onNext={submitRules} />
          </CardContent>
        </Card>
      )}

      {step === "agreement" && (
        <Card>
          <CardHeader>
            <CardTitle>Commitment agreement</CardTitle>
            <CardDescription>
              A stay-commitment contract residents sign — common in sober
              living to set expectations up front.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <YesNo
              label="Require residents to sign a commitment agreement?"
              value={useAgreement}
              onChange={setUseAgreement}
            />
            {useAgreement && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="w-duration">How long is the initial commitment? (days)</Label>
                  <input
                    id="w-duration"
                    type="number"
                    min={1}
                    max={5000}
                    value={durationDays}
                    onChange={(e) => setDurationDays(Number(e.target.value) || 180)}
                    className="flex w-32 rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="w-director">Who signs on behalf of the house?</Label>
                  <Input
                    id="w-director"
                    value={directorName}
                    onChange={(e) => setDirectorName(e.target.value)}
                    placeholder="Executive Director name"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  The exact contract clauses (notice period, move-out terms)
                  can be edited in Settings → Rules &amp; Agreement.
                </p>
              </>
            )}
            <WizardNav pending={pending} onBack={back} onNext={submitAgreement} />
          </CardContent>
        </Card>
      )}

      {step === "checkins" && (
        <Card>
          <CardHeader>
            <CardTitle>Resident check-ins</CardTitle>
            <CardDescription>
              Periodic check-ins keep a pulse on how residents are doing —
              work, recovery, house life.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="w-meetings">
                How many recovery meetings per week do you require? (optional)
              </Label>
              <input
                id="w-meetings"
                type="number"
                min={1}
                max={100}
                value={meetingCount}
                onChange={(e) => setMeetingCount(e.target.value)}
                className="flex w-32 rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                placeholder="e.g. 3"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="w-checkin-day">
                Send a monthly check-in on which day?
              </Label>
              <select
                id="w-checkin-day"
                value={checkinDay}
                onChange={(e) => setCheckinDay(Number(e.target.value))}
                className="h-9 w-full max-w-xs rounded-md border border-input bg-transparent px-2 text-sm"
              >
                {Array.from({ length: 28 }, (_, d) => (
                  <option key={d + 1} value={d + 1}>{`Day ${d + 1} of the month`}</option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                Applies to all houses — refine per house later in Settings → Check-ins.
              </p>
            </div>
            <WizardNav pending={pending} onBack={back} onNext={submitCheckins} />
          </CardContent>
        </Card>
      )}

      {step === "payments" && paymentsInFlow && (
        <Card>
          <CardHeader>
            <CardTitle>Rent &amp; payments</CardTitle>
            <CardDescription>
              How residents pay — the ledger tracks charges and receipts automatically.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="w-freq">How often is rent due?</Label>
              <select
                id="w-freq"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as PaymentFrequencyOption)}
                className="h-9 w-full max-w-xs rounded-md border border-input bg-transparent px-2 text-sm"
              >
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="w-amount">
                Default {frequency} rent amount ($)
              </Label>
              <input
                id="w-amount"
                type="number"
                min={0}
                value={rentAmount}
                onChange={(e) => setRentAmount(e.target.value)}
                className="flex w-32 rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                placeholder="e.g. 180"
              />
              <p className="text-xs text-muted-foreground">
                Per-resident amounts can differ — this is the default.
              </p>
            </div>
            <div className="space-y-2">
              <Label>How do residents pay?</Label>
              <div className="flex flex-wrap gap-3">
                {PAYMENT_METHODS.map((m) => (
                  <label key={m.value} className="flex items-center gap-1.5 text-sm">
                    <input
                      type="checkbox"
                      checked={methods.includes(m.value)}
                      onChange={(e) =>
                        setMethods((prev) =>
                          e.target.checked
                            ? [...prev, m.value]
                            : prev.filter((x) => x !== m.value)
                        )
                      }
                    />
                    {m.label}
                  </label>
                ))}
              </div>
            </div>
            <WizardNav pending={pending} onBack={back} onNext={submitPayments} />
          </CardContent>
        </Card>
      )}

      {step === "invite" && (
        <Card>
          <CardHeader>
            <CardTitle>Invite your team and residents</CardTitle>
            <CardDescription>
              Anyone with this link can join your workspace — you approve who
              gets in.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!inviteLink ? (
              <Button variant="outline" onClick={loadInviteLink} disabled={pending}>
                Show my invite link
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Input readOnly value={inviteLink} onFocus={(e) => e.target.select()} />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard.writeText(inviteLink);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                >
                  {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            )}
            <WizardNav pending={pending} onBack={back} onNext={advance} />
          </CardContent>
        </Card>
      )}

      {step === "done" && (
        <Card>
          <CardHeader>
            <CardTitle>You&apos;re all set 🎉</CardTitle>
            <CardDescription>
              Your workspace is ready. Here&apos;s what happens next:
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
              <li>Share your invite link with residents and staff.</li>
              <li>Set up rooms and beds on each house&apos;s page.</li>
              <li>Upload your own forms in the Document Vault if you have paperwork residents must sign.</li>
              <li>Fine-tune anything in Workspace Settings — every choice you made here is editable.</li>
            </ul>
            <div className="flex justify-end pt-2">
              <Button onClick={() => router.push("/admin")}>Go to my dashboard</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function YesNo({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border p-3">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex gap-1">
        <button
          type="button"
          onClick={() => onChange(true)}
          className={`rounded-md px-3 py-1 text-sm font-medium transition ${
            value ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
          }`}
        >
          Yes
        </button>
        <button
          type="button"
          onClick={() => onChange(false)}
          className={`rounded-md px-3 py-1 text-sm font-medium transition ${
            !value ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
          }`}
        >
          No
        </button>
      </div>
    </div>
  );
}

function WizardNav({
  pending,
  onBack,
  onNext,
  nextLabel = "Continue",
  showBack = true,
}: {
  pending: boolean;
  onBack?: () => void;
  onNext: () => void;
  nextLabel?: string;
  showBack?: boolean;
}) {
  return (
    <div className="flex items-center justify-between pt-2">
      {showBack && onBack ? (
        <Button type="button" variant="ghost" onClick={onBack} disabled={pending}>
          <ChevronLeft className="mr-1 h-4 w-4" /> Back
        </Button>
      ) : (
        <span />
      )}
      <Button onClick={onNext} disabled={pending}>
        {pending ? "Saving…" : nextLabel} <ChevronRight className="ml-1 h-4 w-4" />
      </Button>
    </div>
  );
}
