import { useEffect, useState } from "react";
import { useNavigate } from "../../../app/router/useRouter";
import { useToast } from "../../../shared/ui";
import { AuthApiError, forgotPassword } from "../api";
import type {
  PasswordRecoveryField,
  PasswordRecoveryFormValues,
} from "../views/PasswordRecoveryView";

/** Values of an empty recovery form. */
const INITIAL_VALUES: PasswordRecoveryFormValues = {
  email: "",
};

/** Same basic email shape check as the backend. */
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Seconds before the reset link can be requested again. */
const RESEND_DELAY_SECONDS = 48;

/** Which part of the page is shown. */
export type PasswordRecoveryStatus = "form" | "sent";

/** Everything the recovery view needs from the controller. */
export interface PasswordRecoveryController {
  /** Current field values. */
  values: PasswordRecoveryFormValues;
  /** Validation messages per field. */
  errors: Partial<Record<PasswordRecoveryField, string>>;
  /** Error from the server that applies to the whole form. */
  formError: string;
  /** True while the reset request is running. */
  isSubmitting: boolean;
  /** "form" asks for the email; "sent" shows the confirmation. */
  status: PasswordRecoveryStatus;
  /** Seconds left before the reset link can be resent. */
  secondsLeft: number;
  /** Update one field. */
  handleFieldChange: (field: PasswordRecoveryField, value: string) => void;
  /** Submit the email and request a reset link. */
  handleSubmit: () => void;
  /** Send the link again after the countdown. */
  handleResend: () => void;
  /** Go back to the login page. */
  handleBackToSignIn: () => void;
}

/** Validate the email before asking the backend to send a link. */
function validateEmail(email: string): string | null {
  if (!email) return "Enter the email linked to your account.";
  if (!EMAIL_PATTERN.test(email)) return "Enter a valid email address.";
  if (email.length > 255) return "Email must be 255 characters or fewer.";
  return null;
}

/**
 * Password recovery controller.
 *
 * It validates the email, asks the backend to email a Supabase reset link, and
 * shows the confirmation state with a resend countdown. The backend always
 * returns a generic success message so the screen cannot reveal which emails
 * are registered.
 */
export function usePasswordRecoveryController(): PasswordRecoveryController {
  const [values, setValues] =
    useState<PasswordRecoveryFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<
    Partial<Record<PasswordRecoveryField, string>>
  >({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<PasswordRecoveryStatus>("form");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const navigate = useNavigate();
  const toast = useToast();

  // Countdown shown on the confirmation screen ("Resend in 00:48").
  useEffect(() => {
    if (status !== "sent") return;

    const timer = window.setInterval(() => {
      setSecondsLeft((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [status]);

  /** Update the email and clear its old error. */
  function handleFieldChange(field: PasswordRecoveryField, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors({});
    setFormError("");
  }

  /** Ask the backend for a reset link and show the confirmation on success. */
  async function requestResetLink() {
    setFormError("");
    setIsSubmitting(true);
    try {
      await forgotPassword({ email: values.email.trim() });
      setSecondsLeft(RESEND_DELAY_SECONDS);
      setStatus("sent");
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 422) {
        setErrors({ email: error.message });
      } else if (error instanceof AuthApiError && error.status === 429) {
        setFormError(error.message);
      } else {
        toast.error(
          error instanceof Error
            ? error.message
            : "Could not send the reset link.",
          { title: "Reset request failed" },
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleSubmit() {
    if (isSubmitting) return;

    const emailError = validateEmail(values.email.trim());
    if (emailError) {
      setErrors({ email: emailError });
      return;
    }

    void requestResetLink();
  }

  function handleResend() {
    if (isSubmitting || secondsLeft > 0) return;
    void requestResetLink();
  }

  function handleBackToSignIn() {
    navigate("/login");
  }

  return {
    values,
    errors,
    formError,
    isSubmitting,
    status,
    secondsLeft,
    handleFieldChange,
    handleSubmit,
    handleResend,
    handleBackToSignIn,
  };
}

export default usePasswordRecoveryController;
