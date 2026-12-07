import { useState } from "react";
import { useNavigate } from "../../../app/router/useRouter";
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

/** Everything the registration view needs from the controller. */
export interface RegisterController {
  /** Current field values. */
  values: RegisterFormValues;
  /** Validation messages per field. */
  errors: Partial<Record<RegisterField, string>>;
  /** True while the account is being created. */
  isSubmitting: boolean;
  /** Update one field. */
  handleFieldChange: <K extends RegisterField>(field: K, value: RegisterFormValues[K]) => void;
  /** Submit the form. */
  handleSubmit: () => void;
  /** Go to the login page. */
  handleSignIn: () => void;
}

/**
 * Registration controller (temporary).
 *
 * For now it only keeps the typed values in React state so the UI is usable.
 * Validation, the API call and the redirect will be added here later, without
 * changing the view.
 */
export function useRegisterController(): RegisterController {
  const [values, setValues] = useState<RegisterFormValues>(INITIAL_VALUES);
  const navigate = useNavigate();

  /** Update one field without losing the others. */
  function handleFieldChange<K extends RegisterField>(field: K, value: RegisterFormValues[K]) {
    setValues((previous) => ({ ...previous, [field]: value }));
  }

  function handleSubmit() {
    console.log("Registered with payload", values);
  }

  function handleSignIn() {
    console.log("Clicked on Sign in");
    navigate("/login");
  }

  return {
    values,
    errors: {},
    isSubmitting: false,
    handleFieldChange,
    handleSubmit,
    handleSignIn,
  };
}

export default useRegisterController;
