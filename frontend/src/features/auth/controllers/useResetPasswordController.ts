import { useEffect, useState } from "react";
import { useNavigate } from "../../../app/router/useRouter";
import { useToast } from "../../../shared/ui";
import { AuthApiError, resetPassword } from "../api";
import { validatePassword } from "../passwordRules";
import type {
  ResetPasswordField,
  ResetPasswordFormValues,
  ResetPasswordStatus,
} from "../views/ResetPasswordView";

/** Values of an empty new-password form. */
const INITIAL_VALUES: ResetPasswordFormValues = {
  password: "",
  confirmPassword: "",
};

/** Validation messages keyed by reset-password field. */
type ResetPasswordErrors = Partial<Record<ResetPasswordField, string>>;

/** Everything the reset-password view needs from the controller. */
export interface ResetPasswordController {
  /** Current field values. */
  values: ResetPasswordFormValues;
  /** Validation messages per field. */
  errors: ResetPasswordErrors;
  /** Error from the server that applies to the whole form. */
  formError: string;
  /** True while the new password is being saved. */
  isSubmitting: boolean;
  /** "form", "success", or "invalid" when the link cannot be used. */
  status: ResetPasswordStatus;
  /** Update one field. */
  handleFieldChange: <K extends ResetPasswordField>(
    field: K,
    value: ResetPasswordFormValues[K],
  ) => void;
  /** Validate and save the new password. */
  handleSubmit: () => void;
  /** Go back to the forgot-password form for a fresh link. */
  handleRequestNewLink: () => void;
  /** Go back to the login page. */
  handleBackToSignIn: () => void;
}

/**
 * Read the Supabase recovery access token from the link.
 *
 * The email link redirects to `/reset-password#access_token=...&type=recovery`.
 * A query-string token is accepted too, so both redirect styles work.
 */
function readRecoveryToken(): string | null {
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const hashToken = hashParams.get("access_token");
  if (hashToken) return hashToken;

  const queryParams = new URLSearchParams(window.location.search);
  return queryParams.get("access_token");
}

/** Validate the new password and its confirmation. */
function validateResetForm(
  values: ResetPasswordFormValues,
): ResetPasswordErrors {
  const errors: ResetPasswordErrors = {};

  const passwordError = validatePassword(values.password);
  if (passwordError) {
    errors.password = passwordError;
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = "Confirm your new password.";
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}

/**
 * Reset-password controller.
 *
 * It captures the one-time token from the recovery link, removes it from the
 * address bar, validates the new password, and sends it to the backend. Success
 * and invalid-link states are shown by the view.
 */
export function useResetPasswordController(): ResetPasswordController {
  const [token] = useState<string | null>(() => readRecoveryToken());
  const [values, setValues] =
    useState<ResetPasswordFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<ResetPasswordErrors>({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<ResetPasswordStatus>(() =>
    token ? "form" : "invalid",
  );
  const navigate = useNavigate();
  const toast = useToast();

  // Remove the token from the visible URL after it has been captured.
  useEffect(() => {
    if (!window.location.hash && !window.location.search) return;
    navigate("/reset-password", { replace: true });
  }, [navigate]);

  /** Update one field and clear its old error. */
  function handleFieldChange<K extends ResetPasswordField>(
    field: K,
    value: ResetPasswordFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setFormError("");
  }

  /** Validate, send the new password to the backend, then show the result. */
  async function submitNewPassword() {
    if (!token) {
      setStatus("invalid");
      return;
    }

    const nextErrors = validateResetForm(values);
    setErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      await resetPassword({
        access_token: token,
        password: values.password,
      });
      setStatus("success");
      toast.success("Use your new password to sign in.", {
        title: "Password updated",
      });
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 400) {
        setStatus("invalid");
      } else if (error instanceof AuthApiError && error.status === 422) {
        setFormError(error.message);
      } else {
        toast.error(
          error instanceof Error
            ? error.message
            : "Could not update the password.",
          { title: "Password reset failed" },
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleSubmit() {
    if (isSubmitting) return;
    void submitNewPassword();
  }

  function handleRequestNewLink() {
    navigate("/forgot-password");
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
    handleFieldChange,
    handleSubmit,
    handleRequestNewLink,
    handleBackToSignIn,
  };
}

export default useResetPasswordController;
