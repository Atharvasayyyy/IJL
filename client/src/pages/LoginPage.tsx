import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowRight,
  CircleAlert,
  CircleCheck,
  Eye,
  EyeOff,
  Gem,
  LoaderCircle,
  Lock,
  ScanQrCode,
  User,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { ADMIN_CONTACT, LOGIN_SNAPSHOT, WORKSHOP_LABEL, mockSignIn } from "@/mocks/login";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError, getDesk, login, setPreviewRole } from "@/api";
import { DESK_KEY } from "@/hooks/useDesk";
import { LIVE } from "@/data/mode";

/*
 * Sign In page — Stitch design "IJPL CRM — Sign In".
 * Live mode: signs in with the backend (POST /login). Mock mode: mockSignIn (src/mocks/login.ts).
 */

const schema = z.object({
  staffId: z.string().trim().min(1, "Enter your mobile number or Staff ID"),
  password: z.string().trim().min(1, "Enter your password or PIN"),
  remember: z.boolean(),
});
type LoginForm = z.infer<typeof schema>;

type Banner = { tone: "success" | "error" | "info"; icon: LucideIcon; text: string } | null;

const BANNER_TONE = {
  success: "bg-success-container text-on-success-container",
  error: "bg-error-container text-on-error-container",
  info: "bg-info-container text-on-info-container",
};

const inputClass = cn(
  "w-full min-h-[48px] rounded-lg border border-outline-variant bg-surface-container-low py-gutter-sm",
  "text-body-md text-on-surface placeholder:text-on-surface-variant/70",
  "focus:border-primary focus:bg-surface focus:ring-2 focus:ring-accent/40 focus:outline-none",
  "aria-[invalid=true]:border-error",
);

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const [showPassword, setShowPassword] = useState(false);
  const [banner, setBanner] = useState<Banner>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm<LoginForm>({
    resolver: zodResolver(schema),
    defaultValues: { staffId: "", password: "", remember: true },
  });

  const onSubmit = handleSubmit(
    async ({ staffId, password }) => {
      setBanner(null);
      try {
        let name: string;
        if (LIVE) {
          // Backend: POST /login (mobile + password), then load /desk to greet the user.
          await login({ mobile: staffId, pass: password });
          setPreviewRole(null);
          name = (await qc.fetchQuery({ queryKey: DESK_KEY, queryFn: getDesk, staleTime: 0 })).me.name;
        } else name = (await mockSignIn(staffId, password)).name;
        setBanner({ tone: "success", icon: CircleCheck, text: `Authenticated as ${name} • Opening Workshop Dashboard...` });
        const from = (location.state as { from?: string } | null)?.from;
        setTimeout(() => navigate(from && from !== "/login" ? from : "/dashboard", { replace: true }), 900);
      } catch (e) {
        const text =
          e instanceof ApiError && (e.status === 401 || e.status === 400)
            ? "Check your Staff ID (10-digit mobile) and Password / PIN."
            : e instanceof Error
              ? e.message
              : "Sign in failed.";
        setBanner({ tone: "error", icon: CircleAlert, text });
        throw e; // keeps isSubmitSuccessful false
      }
    },
    () =>
      setBanner({ tone: "error", icon: CircleAlert, text: "Please enter both your Staff ID and Password / PIN." }),
  );

  const busy = isSubmitting || isSubmitSuccessful;

  return (
    <div className="grid min-h-screen w-full grid-cols-1 bg-background font-sans text-on-background antialiased lg:grid-cols-12">
      {/* Left brand & workshop context panel */}
      <aside className="flex flex-col justify-between gap-gutter-xl bg-primary p-gutter-xl text-on-primary lg:col-span-5 lg:p-12">
        <header className="flex items-center gap-gutter-md">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-on-accent shadow-sm">
            <Gem className="size-[22px]" aria-hidden />
          </div>
          <div className="flex flex-col">
            <span className="text-title-lg tracking-tight text-on-primary">IJPL</span>
            <span className="text-label-md text-primary-container">Order Tracking CRM</span>
          </div>
        </header>

        <div className="flex max-w-md flex-col gap-gutter-xl">
          <div className="flex flex-col gap-gutter-md">
            <h1 className="text-display-lg-mobile text-balance text-on-primary sm:text-display-lg">
              Track every piece from CAD to delivery.
            </h1>
            <p className="text-body-lg text-pretty text-primary-container">
              Real-time stage visibility across CAD, CAM, Wax, Casting, and Factory for gold and silver jewellery orders.
            </p>
          </div>

          {/* Workshop snapshot card */}
          <div className="flex flex-col gap-gutter-md rounded-xl border border-outline/30 bg-on-accent/20 p-gutter-lg">
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <span className="font-mono text-mono-md text-accent tabular-nums">{LOGIN_SNAPSHOT.no}</span>
                <span className="text-label-md text-primary-container">
                  {LOGIN_SNAPSHOT.item} • {LOGIN_SNAPSHOT.weight}
                </span>
              </div>
              <span className="inline-flex shrink-0 items-center gap-gutter-xs rounded-full bg-success-container px-gutter-sm py-gutter-xs text-label-sm text-on-success-container">
                <CircleCheck className="size-3.5" aria-hidden />
                <span>{LOGIN_SNAPSHOT.status}</span>
              </span>
            </div>

            <ol className="grid grid-cols-6 gap-gutter-xs border-t border-outline/20 pt-gutter-sm" aria-label="Order stages">
              {LOGIN_SNAPSHOT.stages.map((stage, i) => {
                const done = i < LOGIN_SNAPSHOT.current;
                const now = i === LOGIN_SNAPSHOT.current;
                return (
                  <li key={stage} className="flex flex-col items-center gap-gutter-xs">
                    <span
                      className={cn("h-1.5 w-full rounded-full", done ? "bg-success" : now ? "bg-accent" : "bg-outline/30")}
                    />
                    <span
                      className={cn(
                        "text-center text-[10px] leading-[14px] font-semibold sm:text-label-sm",
                        done ? "text-primary-container" : now ? "text-accent" : "text-primary-container/80",
                      )}
                    >
                      {stage}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        <footer className="flex items-center justify-between gap-gutter-md border-t border-outline/20 pt-gutter-md">
          <span className="text-label-md text-primary-container">{WORKSHOP_LABEL}</span>
          <span className="text-label-md text-primary-container/85">Internal Staff Portal</span>
        </footer>
      </aside>

      {/* Right sign-in panel */}
      <main className="flex items-center justify-center bg-background p-gutter-xl lg:col-span-7 lg:p-12">
        <div className="flex w-full max-w-[440px] flex-col gap-gutter-xl">
          <section className="flex flex-col gap-gutter-xl rounded-xl border border-outline-variant bg-surface p-gutter-xl text-on-surface shadow-[0_2px_10px_rgba(30,42,68,0.06)] lg:p-8">
            <header className="flex flex-col gap-gutter-xs">
              <h2 className="text-headline-lg text-on-surface">Sign in to IJPL</h2>
              <p className="text-body-md text-on-surface-variant">
                Enter your workshop credentials or scan your staff badge.
              </p>
            </header>

            <form onSubmit={onSubmit} noValidate className="flex flex-col gap-gutter-lg">
              {/* Mobile / Staff ID */}
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="staff-id" className="text-label-lg text-on-surface">
                  Mobile Number or Staff ID
                </label>
                <div className="relative flex items-center">
                  <User className="pointer-events-none absolute left-3 size-5 text-on-surface-variant" aria-hidden />
                  <input
                    id="staff-id"
                    type="text"
                    autoComplete="username"
                    placeholder="e.g. +91 98204 51120 or Staff ID"
                    aria-invalid={!!errors.staffId}
                    className={cn(inputClass, "pr-gutter-md pl-10")}
                    {...register("staffId")}
                  />
                </div>
              </div>

              {/* Password / PIN */}
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <label htmlFor="staff-password" className="text-label-lg text-on-surface">
                    Password or Workshop PIN
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      // TODO: new backend — self-service PIN reset. Today only an admin can reset it.
                      setBanner({ tone: "info", icon: Lock, text: `To reset your PIN, contact ${ADMIN_CONTACT}.` })
                    }
                    className="rounded text-label-md text-primary hover:underline focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
                  >
                    Forgot PIN?
                  </button>
                </div>
                <div className="relative flex items-center">
                  <Lock className="pointer-events-none absolute left-3 size-5 text-on-surface-variant" aria-hidden />
                  <input
                    id="staff-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter password or 6-digit PIN"
                    aria-invalid={!!errors.password}
                    className={cn(inputClass, "pr-11 pl-10")}
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 flex size-9 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                  >
                    {showPassword ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
                  </button>
                </div>
              </div>

              {/* Remember terminal */}
              <label className="inline-flex cursor-pointer items-center gap-gutter-sm select-none">
                <input
                  type="checkbox"
                  className="size-4 rounded border-outline bg-surface-container-low accent-primary focus:ring-accent"
                  {...register("remember")}
                />
                {/* TODO: new backend — "keep me signed in". Old backend sessions always last 8 hours. */}
                <span className="text-body-md text-on-surface-variant">Keep me signed in on this terminal</span>
              </label>

              {/* Status banner */}
              {banner && (
                <div
                  role={banner.tone === "error" ? "alert" : "status"}
                  className={cn("flex items-center gap-gutter-sm rounded-lg px-gutter-md py-gutter-sm", BANNER_TONE[banner.tone])}
                >
                  <banner.icon className="size-[18px] shrink-0" aria-hidden />
                  <span className="text-label-md">{banner.text}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-gutter-sm rounded-lg bg-primary px-gutter-xl py-gutter-md text-on-primary shadow-sm transition-colors duration-100 ease-state-change hover:opacity-95 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none active:scale-95 disabled:cursor-wait disabled:opacity-80"
              >
                <span className="text-label-lg">{isSubmitting ? "Signing in…" : "Sign In to Workshop"}</span>
                {isSubmitting ? (
                  <LoaderCircle className="size-5 animate-spin" aria-hidden />
                ) : (
                  <ArrowRight className="size-5" aria-hidden />
                )}
              </button>
            </form>

            <div className="flex items-center gap-gutter-md">
              <span className="h-px flex-1 bg-outline-variant" />
              <span className="text-label-md text-on-surface-variant">or</span>
              <span className="h-px flex-1 bg-outline-variant" />
            </div>

            <button
              type="button"
              onClick={() =>
                // TODO: new backend — staff badge QR login (old backend: mobile + password only).
                setBanner({
                  tone: "info",
                  icon: ScanQrCode,
                  text: "Bench USB camera ready — hold your IJPL staff badge in front of the scanner.",
                })
              }
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-low px-gutter-lg py-gutter-md text-on-surface transition-colors duration-100 ease-state-change hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
            >
              <ScanQrCode className="size-5 text-accent" aria-hidden />
              <span className="text-label-lg">Scan Staff Badge QR</span>
            </button>
          </section>

          <p className="text-center text-label-md text-balance text-on-surface-variant">
            Need access? Contact <span className="text-on-surface">{ADMIN_CONTACT}</span> to provision your role.
          </p>
        </div>
      </main>
    </div>
  );
}
