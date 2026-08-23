"use client";

import {
  CircleAlert,
  Eye,
  EyeOff,
  LoaderCircle,
  TriangleAlert,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useRouter } from "next/navigation";

type FieldErrors = {
  email?: string;
  password?: string;
};

type RequestError = {
  message: string;
  retryable: boolean;
};

type LoginStatus = "idle" | "loading" | "success";

type LoginApiPayload = {
  user?: {
    id: number;
    name: string;
    email: string;
  };
  error?: {
    code?: string;
    message?: string;
  };
};

const RETRYABLE_ERROR_CODES = new Set([
  "RATE_LIMITED",
  "TRACCAR_TIMEOUT",
  "TRACCAR_UNAVAILABLE",
  "SESSION_ERROR",
]);

const inputBaseClass =
  "h-10 w-full rounded-control border bg-surface px-3 text-sm text-foreground transition-[border-color,background-color] duration-150 ease-out disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-disabled";

export function LoginForm() {
  const router = useRouter();

  const formRef = useRef<HTMLFormElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const requestErrorRef = useRef<HTMLDivElement>(null);

  const [showPassword, setShowPassword] = useState(false);

  const [capsLockActive, setCapsLockActive] = useState(false);

  const [status, setStatus] = useState<LoginStatus>("idle");

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const [requestError, setRequestError] = useState<RequestError | null>(null);

  const isSubmitting = status === "loading" || status === "success";

  useEffect(() => {
    if (requestError) {
      requestErrorRef.current?.focus();
    }
  }, [requestError]);

  function clearFieldError(field: keyof FieldErrors) {
    setFieldErrors((currentErrors) => {
      if (!currentErrors[field]) {
        return currentErrors;
      }

      return {
        ...currentErrors,
        [field]: undefined,
      };
    });

    if (requestError) {
      setRequestError(null);
    }
  }

  function updateCapsLockState(event: KeyboardEvent<HTMLInputElement>) {
    setCapsLockActive(event.getModifierState("CapsLock"));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    const formData = new FormData(event.currentTarget);

    const email = String(formData.get("email") ?? "").trim();

    const password = String(formData.get("password") ?? "");

    const nextFieldErrors: FieldErrors = {};

    if (!email) {
      nextFieldErrors.email = "Ingresa tu usuario o correo.";
    }

    if (!password) {
      nextFieldErrors.password = "Ingresa tu contraseña.";
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setRequestError(null);

      requestAnimationFrame(() => {
        if (nextFieldErrors.email) {
          emailRef.current?.focus();
          return;
        }

        passwordRef.current?.focus();
      });

      return;
    }

    setFieldErrors({});
    setRequestError(null);
    setStatus("loading");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          email,
          password,
        }),
      });

      const payload = (await response
        .json()
        .catch(() => null)) as LoginApiPayload | null;

      if (!response.ok) {
        const errorCode = payload?.error?.code ?? "UNKNOWN_ERROR";

        setRequestError({
          message:
            payload?.error?.message ??
            "No fue posible iniciar sesión. Vuelve a intentarlo.",
          retryable: RETRYABLE_ERROR_CODES.has(errorCode),
        });

        setStatus("idle");
        return;
      }

      setStatus("success");

      router.replace("/monitor");
      router.refresh();
    } catch {
      setRequestError({
        message:
          "No pudimos comunicarnos con el sistema. Revisa tu conexión y vuelve a intentarlo.",
        retryable: true,
      });

      setStatus("idle");
    }
  }

  return (
    <form
      ref={formRef}
      id="login-form"
      noValidate
      aria-busy={isSubmitting}
      onSubmit={handleSubmit}
      className="space-y-4"
      tabIndex={-1}
      data-focus-target
      aria-labelledby="login-heading"
    >
      <div className="space-y-1.5">
        <label
          htmlFor="email"
          className="block text-sm font-medium text-foreground"
        >
          Usuario o correo
        </label>

        <input
          ref={emailRef}
          id="email"
          name="email"
          type="text"
          required
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          disabled={isSubmitting}
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? "email-error" : undefined}
          onChange={() => clearFieldError("email")}
          className={`${inputBaseClass} ${
            fieldErrors.email
              ? "border-critical-border hover:border-critical"
              : "border-control hover:border-control-hover"
          }`}
        />

        {fieldErrors.email && (
          <p
            id="email-error"
            className="flex items-start gap-1.5 text-xs font-medium leading-5 text-critical"
          >
            <CircleAlert
              aria-hidden="true"
              size={14}
              className="mt-0.5 shrink-0"
            />

            <span>{fieldErrors.email}</span>
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="password"
          className="block text-sm font-medium text-foreground"
        >
          Contraseña
        </label>

        <div className="relative">
          <input
            ref={passwordRef}
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            autoComplete="current-password"
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              [
                fieldErrors.password ? "password-error" : "",
                capsLockActive ? "caps-lock-warning" : "",
              ]
                .filter(Boolean)
                .join(" ") || undefined
            }
            onChange={() => clearFieldError("password")}
            onKeyDown={updateCapsLockState}
            onKeyUp={updateCapsLockState}
            onBlur={() => setCapsLockActive(false)}
            className={`${inputBaseClass} pr-11 ${
              fieldErrors.password
                ? "border-critical-border hover:border-critical"
                : "border-control hover:border-control-hover"
            }`}
          />

          <button
            type="button"
            aria-controls="password"
            aria-pressed={showPassword}
            aria-label={
              showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
            }
            title={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            disabled={isSubmitting}
            onClick={() => setShowPassword((currentValue) => !currentValue)}
            className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-control text-muted transition-colors duration-150 ease-out hover:bg-surface-subtle hover:text-foreground disabled:cursor-not-allowed disabled:text-disabled"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" size={18} strokeWidth={1.8} />
            ) : (
              <Eye aria-hidden="true" size={18} strokeWidth={1.8} />
            )}
          </button>
        </div>

        {capsLockActive && (
          <p
            id="caps-lock-warning"
            aria-live="polite"
            className="flex items-start gap-1.5 text-xs font-medium leading-5 text-warning"
          >
            <TriangleAlert
              aria-hidden="true"
              size={14}
              className="mt-0.5 shrink-0"
            />

            <span>Bloq Mayús está activado.</span>
          </p>
        )}

        {fieldErrors.password && (
          <p
            id="password-error"
            className="flex items-start gap-1.5 text-xs font-medium leading-5 text-critical"
          >
            <CircleAlert
              aria-hidden="true"
              size={14}
              className="mt-0.5 shrink-0"
            />

            <span>{fieldErrors.password}</span>
          </p>
        )}
      </div>

      {requestError && (
        <div
          ref={requestErrorRef}
          role="alert"
          tabIndex={-1}
          data-focus-target
          className="rounded-control border border-critical-border bg-critical-surface p-3 text-critical"
        >
          <div className="flex items-start gap-2.5">
            <CircleAlert
              aria-hidden="true"
              size={18}
              strokeWidth={1.8}
              className="mt-0.5 shrink-0"
            />

            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">No pudimos iniciar sesión</p>

              <p className="mt-1 text-xs leading-5">{requestError.message}</p>

              {requestError.retryable && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => formRef.current?.requestSubmit()}
                  className="mt-3 h-9 rounded-control border border-critical-border px-3 text-xs font-semibold text-critical transition-colors duration-150 ease-out hover:bg-surface disabled:cursor-wait disabled:opacity-60"
                >
                  Reintentar
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-control border border-transparent bg-accent px-4 text-sm font-semibold text-accent-contrast transition-colors duration-150 ease-out hover:bg-accent-hover active:bg-accent-hover disabled:cursor-wait disabled:opacity-60"
      >
        {status === "loading" && (
          <LoaderCircle
            aria-hidden="true"
            size={17}
            strokeWidth={2}
            className="animate-spin motion-reduce:animate-none"
          />
        )}

        <span aria-live="polite">
          {status === "idle" && "Ingresar al monitor"}

          {status === "loading" && "Verificando acceso…"}

          {status === "success" && "Acceso confirmado"}
        </span>
      </button>
    </form>
  );
}
