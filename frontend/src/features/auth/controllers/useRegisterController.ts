import { useState } from "react";
import { getHomePath } from "../../../app/session";
import { useNavigate } from "../../../app/router/useRouter";
import { useToast } from "../../../shared/ui";
import { useAuth } from "../AuthProvider";
import { AuthApiError, loginAccount, registerAccount } from "../api";
import { validatePassword } from "../passwordRules";
import type { RegisterField, RegisterFormValues } from "../views/RegisterView";

/** Values of an empty registration form. The first Admin is a President by default. */
const INITIAL_VALUES: RegisterFormValues = {
  clubName: "",
  clubDescription: "",
  position: "president",
  fullName: "",
  email: "",
  password: "",
  confirmPassword: "",
  acceptedTerms: false,
};

/** Same basic email shape check as the backend. */
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Validation messages keyed by registration field. */
type RegisterErrors = Partial<Record<RegisterField, string>>;

/** Everything the registration view needs from the controller. */
export interface RegisterController {
  /** Current field values. */
  values: RegisterFormValues;
  /** Validation messages per field. */
  errors: RegisterErrors;
  /** True while the account is being created. */
  isSubmitting: boolean;
  /** Update one field. */
  handleFieldChange: <K extends RegisterField>(
    field: K,
    value: RegisterFormValues[K],
  ) => void;
  /** Submit the form. */
  handleSubmit: () => void;
  /** Go to the login page. */
  handleSignIn: () => void;
}

/**
 * Validate the registration form before calling the backend.
 *
 * Example:
 * ```
 *   const errors = validateRegisterForm(values);
 *   if (Object.keys(errors).length > 0) return;
 * ```
 */
function validateRegisterForm(values: RegisterFormValues): RegisterErrors {
  const errors: RegisterErrors = {};
  const clubName = values.clubName.trim();
  const description = values.clubDescription.trim();
  const fullName = values.fullName.trim();
  const email = values.email.trim();
  const password = values.password;

  if (!clubName) {
    errors.clubName = "Enter your club name.";
  } else if (clubName.length > 150) {
    errors.clubName = "Club name must be 150 characters or fewer.";
  }

  if (description.length > 2000) {
    errors.clubDescription =
      "Club description must be 2000 characters or fewer.";
  }

  if (!fullName) {
    errors.fullName = "Enter your full name.";
  } else if (fullName.length > 150) {
    errors.fullName = "Full name must be 150 characters or fewer.";
  }

  if (!email) {
    errors.email = "Enter your email address.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  } else if (email.length > 255) {
    errors.email = "Email must be 255 characters or fewer.";
  }

  const passwordError = validatePassword(password);
  if (passwordError) {
    errors.password = passwordError;
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = "Confirm your password.";
  } else if (values.confirmPassword !== password) {
    errors.confirmPassword = "Passwords do not match.";
  }

  if (!values.acceptedTerms) {
    errors.acceptedTerms =
      "Accept the Terms of Service and Privacy Policy to continue.";
  }

  return errors;
}

/**
 * Registration controller.
 *
 * It validates the form, creates the club through the backend, shows success
 * or failure feedback, and sends the new Admin to the login screen.
 */
export function useRegisterController(): RegisterController {
  const [values, setValues] = useState<RegisterFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();
  const { signIn } = useAuth();

  /** Update one field and clear its old error. */
  function handleFieldChange<K extends RegisterField>(
    field: K,
    value: RegisterFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  /** Validate, create the club, then sign the new Admin in automatically. */
  async function handleSubmit() {
    if (isSubmitting) return;

    const nextErrors = validateRegisterForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const email = values.email.trim();
    const password = values.password;

    setIsSubmitting(true);
    try {
      await registerAccount({
        club_name: values.clubName.trim(),
        club_description: values.clubDescription.trim() || null,
        position: values.position,
        full_name: values.fullName.trim(),
        email,
        password,
      });
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 409) {
        setErrors({ email: error.message });
      } else {
        toast.error(
          error instanceof Error
            ? error.message
            : "Could not create the club account.",
          { title: "Registration failed" },
        );
      }
      setIsSubmitting(false);
      return;
    }

    // The register endpoint does not return tokens, so sign in with the same
    // credentials to open the dashboard instead of sending the user to /login.
    try {
      const result = await loginAccount({ email, password });
      signIn(result, false);
      toast.success(`Welcome, ${result.full_name}.`, { title: "Account created" });
      navigate(getHomePath(result), { replace: true });
    } catch {
      toast.success("Club created. Sign in with your new account.", {
        title: "Account created",
      });
      navigate("/login", { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  }

  /** Go to the login page. */
  function handleSignIn() {
    navigate("/login");
  }

  return {
    values,
    errors,
    isSubmitting,
    handleFieldChange,
    handleSubmit,
    handleSignIn,
  };
}

export default useRegisterController;
