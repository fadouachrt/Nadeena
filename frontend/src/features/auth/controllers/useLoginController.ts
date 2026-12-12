import { useState } from "react";
import { getHomePath } from "../../../app/session";
import { useNavigate } from "../../../app/router/useRouter";
import { useToast } from "../../../shared/ui";
import { useAuth } from "../AuthProvider";
import { AuthApiError, loginAccount } from "../api";
import type { LoginField, LoginFormValues } from "../views/LoginView";

/** Values of an empty login form. */
const INITIAL_VALUES: LoginFormValues = {
  email: "",
  password: "",
  rememberMe: false,
};

/** Same basic email shape check as the backend. */
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Validation messages keyed by login field. */
type LoginErrors = Partial<Record<LoginField, string>>;

/** Everything the login view needs from the controller. */
export interface LoginController {
  /** Current field values. */
  values: LoginFormValues;
  /** Validation messages per field. */
  errors: LoginErrors;
  /** Error from the server that belongs to the form as a whole. */
  formError: string;
  /** True while the sign-in request is running. */
  isSubmitting: boolean;
  /** Update one field. */
  handleFieldChange: <K extends LoginField>(
    field: K,
    value: LoginFormValues[K],
  ) => void;
  /** Submit the form. */
  handleSubmit: () => void;
  /** Go to the registration page. */
  handleCreateAccount: () => void;
  /** Start the forgot-password flow. */
  handleForgotPassword: () => void;
}

/**
 * Validate the login form before calling the backend.
 *
 * Example:
 * ```
 *   const errors = validateLoginForm(values);
 *   if (Object.keys(errors).length > 0) return;
 * ```
 */
function validateLoginForm(values: LoginFormValues): LoginErrors {
  const errors: LoginErrors = {};
  const email = values.email.trim();

  if (!email) {
    errors.email = "Enter your email address.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  } else if (email.length > 255) {
    errors.email = "Email must be 255 characters or fewer.";
  }

  if (!values.password) {
    errors.password = "Enter your password.";
  } else if (values.password.length > 72) {
    errors.password = "Password must be 72 characters or fewer.";
  }

  return errors;
}

/**
 * Login controller.
 *
 * It validates the form, signs in through the backend, stores the session, and
 * sends the user to the dashboard of their role.
 */
export function useLoginController(): LoginController {
  const [values, setValues] = useState<LoginFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();
  const { signIn } = useAuth();

  /** Update one field and clear its old error. */
  function handleFieldChange<K extends LoginField>(
    field: K,
    value: LoginFormValues[K],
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

  /** Validate, sign in, store the session, then open the dashboard. */
  async function handleSubmit() {
    if (isSubmitting) return;

    const nextErrors = validateLoginForm(values);
    setErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const result = await loginAccount({
        email: values.email.trim(),
        password: values.password,
      });
      signIn(result, values.rememberMe);
      toast.success(`Welcome back, ${result.full_name}.`, { title: "Signed in" });
      navigate(getHomePath(result), { replace: true });
    } catch (error) {
      if (
        error instanceof AuthApiError &&
        [401, 403, 409, 422].includes(error.status)
      ) {
        setFormError(error.message);
      } else {
        toast.error(
          error instanceof Error ? error.message : "Could not sign in.",
          { title: "Sign in failed" },
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  /** Go to the registration page. */
  function handleCreateAccount() {
    navigate("/register");
  }

  /** Start the forgot-password flow. */
  function handleForgotPassword() {
    navigate("/forgot-password");
  }

  return {
    values,
    errors,
    formError,
    isSubmitting,
    handleFieldChange,
    handleSubmit,
    handleCreateAccount,
    handleForgotPassword,
  };
}

export default useLoginController;
