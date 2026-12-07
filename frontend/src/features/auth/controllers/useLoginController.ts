import { useState } from "react";
import { useNavigate } from "../../../app/router/useRouter";
import type { LoginField, LoginFormValues } from "../views/LoginView";

/** Values of an empty login form. */
const INITIAL_VALUES: LoginFormValues = {
  email: "",
  password: "",
  rememberMe: false,
};

/** Everything the login view needs from the controller. */
export interface LoginController {
  /** Current field values. */
  values: LoginFormValues;
  /** Validation messages per field. */
  errors: Partial<Record<LoginField, string>>;
  /** True while the sign-in request is running. */
  isSubmitting: boolean;
  /** Update one field. */
  handleFieldChange: <K extends LoginField>(field: K, value: LoginFormValues[K]) => void;
  /** Submit the form. */
  handleSubmit: () => void;
  /** Go to the registration page. */
  handleCreateAccount: () => void;
  /** Start the forgot-password flow. */
  handleForgotPassword: () => void;
}

/**
 * Login controller (temporary).
 *
 * It keeps the typed values and handles navigation between the auth screens.
 * The real sign-in call (API, session storage, redirect) is added here later,
 * without changing the view.
 */
export function useLoginController(): LoginController {
  const [values, setValues] = useState<LoginFormValues>(INITIAL_VALUES);
  const navigate = useNavigate();

  /** Update one field without losing the others. */
  function handleFieldChange<K extends LoginField>(field: K, value: LoginFormValues[K]) {
    setValues((previous) => ({ ...previous, [field]: value }));
  }

  function handleSubmit() {
    console.log("Logged in with payload", values);
  }

  function handleCreateAccount() {
    console.log("Clicked on Create an account");
    navigate("/register");
  }

  function handleForgotPassword() {
    console.log("Clicked on Forgot password");
    navigate("/forgot-password");
  }

  return {
    values,
    errors: {},
    isSubmitting: false,
    handleFieldChange,
    handleSubmit,
    handleCreateAccount,
    handleForgotPassword,
  };
}

export default useLoginController;
