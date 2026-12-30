import { useEffect, useState } from "react";
import { useNavigate } from "../../../app/router/useRouter";
import { useToast } from "../../../shared/ui";
import { validatePassword } from "../passwordRules";
import type {
  JoinClubField,
  JoinClubFormValues,
  JoinClubPreview,
  JoinClubStatus,
} from "../views/JoinClubView";

/** Values of an empty join form. */
const INITIAL_VALUES: JoinClubFormValues = {
  fullName: "",
  email: "",
  password: "",
  confirmPassword: "",
};

/** Same basic email shape check as the backend (see useRegisterController). */
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Validation messages keyed by join-club field. */
type JoinClubErrors = Partial<Record<JoinClubField, string>>;

/** Everything the join-club view needs from the controller. */
export interface JoinClubController {
  /** Invite preview data, or null while loading / when unavailable. */
  preview: JoinClubPreview | null;
  /** Current field values. */
  values: JoinClubFormValues;
  /** Validation messages per field. */
  errors: JoinClubErrors;
  /** Error from the server that applies to the whole form. */
  formError: string;
  /** True while the join request is being sent. */
  isSubmitting: boolean;
  /** Which part of the page is shown. */
  status: JoinClubStatus;
  /** Update one field. */
  handleFieldChange: <K extends JoinClubField>(
    field: K,
    value: JoinClubFormValues[K],
  ) => void;
  /** Validate and redeem the invite. */
  handleSubmit: () => void;
  /** Go back to the login page. */
  handleBackToSignIn: () => void;
}

/**
 * Read the invite token from the link.
 *
 * Invite links look like `/join?token=…`, produced by the backend
 * create-invite endpoint. There is no fragment variant.
 */
function readInviteToken(): string | null {
  const queryParams = new URLSearchParams(window.location.search);
  return queryParams.get("token");
}

/** Validate the join form before calling the backend. */
function validateJoinForm(values: JoinClubFormValues): JoinClubErrors {
  const errors: JoinClubErrors = {};
  const fullName = values.fullName.trim();
  const email = values.email.trim();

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

  const passwordError = validatePassword(values.password);
  if (passwordError) {
    errors.password = passwordError;
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = "Confirm your password.";
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}

/**
 * Join-club controller.
 *
 * FRONTEND-ONLY STAGE: preview and redeem are stubs. The preview logs the
 * call and shows a mock active invite so the screen can be reviewed; the
 * submit logs the payload and shows the success state. The linking stage
 * replaces both `console.log("called functionality: …")` sites with the
 * real `/auth/invites/preview` and `/auth/invites/redeem` calls and the
 * auto sign-in flow.
 */
export function useJoinClubController(): JoinClubController {
  const [token] = useState<string | null>(() => readInviteToken());
  const [preview, setPreview] = useState<JoinClubPreview | null>(null);
  const [values, setValues] = useState<JoinClubFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<JoinClubErrors>({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<JoinClubStatus>(() =>
    token ? "loading" : "invalid",
  );
  const navigate = useNavigate();
  const toast = useToast();

  // Load the invite preview (stubbed until linking).
  useEffect(() => {
    if (!token) return;
    console.log("called functionality: preview invite", token);
    setPreview({
      clubName: "Atlas University Club",
      targetRole: "admin",
      targetPosition: "general_secretary",
      departmentName: null,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    });
    setStatus("form");
  }, [token]);

  // Remove the token from the visible URL after it has been captured,
  // so the link does not linger in history or get shared by accident.
  useEffect(() => {
    if (!window.location.search) return;
    navigate("/join", { replace: true });
  }, [navigate]);

  /** Update one field and clear its old error. */
  function handleFieldChange<K extends JoinClubField>(
    field: K,
    value: JoinClubFormValues[K],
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

  /** Validate and redeem the invite (stubbed until linking). */
  function handleSubmit() {
    if (isSubmitting || !token) return;

    const nextErrors = validateJoinForm(values);
    setErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    console.log("called functionality: redeem invite", {
      invite_token: token,
      full_name: values.fullName.trim(),
      email: values.email.trim(),
      password: values.password,
    });
    setIsSubmitting(false);
    setStatus("success");
    toast.success("Your club account is ready. Continue to sign in.", {
      title: "Invitation accepted",
    });
  }

  function handleBackToSignIn() {
    navigate("/login");
  }

  return {
    preview,
    values,
    errors,
    formError,
    isSubmitting,
    status,
    handleFieldChange,
    handleSubmit,
    handleBackToSignIn,
  };
}

export default useJoinClubController;
