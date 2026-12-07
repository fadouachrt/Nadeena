import { useEffect, useState } from "react";
import { useNavigate } from "../../../app/router/useRouter";
import type {
  PasswordRecoveryField,
  PasswordRecoveryFormValues,
} from "../views/PasswordRecoveryView";

/** Values of an empty recovery form. */
const INITIAL_VALUES: PasswordRecoveryFormValues = {
  email: "",
};

/** Which part of the page is shown. */
export type PasswordRecoveryStatus = "form" | "sent";

/** Everything the recovery view needs from the controller. */
export interface PasswordRecoveryController {
  /** Current field values. */
  values: PasswordRecoveryFormValues;
  /** Validation messages per field. */
  errors: Partial<Record<PasswordRecoveryField, string>>;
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

/**
 * Password recovery controller (temporary).
 *
 * It keeps the typed email, switches to the confirmation state and runs the
 * resend countdown so the page can be previewed. The real reset request is
 * added here later, without changing the view.
 */
export function usePasswordRecoveryController(): PasswordRecoveryController {
  const [values, setValues] =
    useState<PasswordRecoveryFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<
    Partial<Record<PasswordRecoveryField, string>>
  >({});
  const [status, setStatus] = useState<PasswordRecoveryStatus>("form");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const navigate = useNavigate();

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
  }

  function handleSubmit() {
    if (!values.email.trim()) {
      setErrors({ email: "Enter the email linked to your account." });
      return;
    }

    setErrors({});
    setSecondsLeft(48);
    setStatus("sent");
    console.log("Password reset requested for", values.email);
  }

  function handleResend() {
    if (secondsLeft > 0) return;
    setSecondsLeft(48);
    console.log("Clicked on Resend link");
  }

  function handleBackToSignIn() {
    console.log("Clicked on Back to sign in");
    navigate("/login");
  }

  return {
    values,
    errors,
    isSubmitting: false,
    status,
    secondsLeft,
    handleFieldChange,
    handleSubmit,
    handleResend,
    handleBackToSignIn,
  };
}

export default usePasswordRecoveryController;
