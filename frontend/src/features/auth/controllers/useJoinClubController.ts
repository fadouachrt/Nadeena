import { useEffect, useState } from "react";
import { useNavigate } from "../../../app/router/useRouter";
import { getHomePath } from "../../../app/session";
import { useToast } from "../../../shared/ui";
import { useAuth } from "../AuthProvider";
import {
  AuthApiError,
  loginAccount,
  previewInvite,
  redeemInvite,
  type InvitePreviewResponse,
} from "../api";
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

/** Map the backend preview response to the view's preview shape. */
function toPreview(response: InvitePreviewResponse): JoinClubPreview {
  return {
    clubName: response.club_name,
    targetRole: response.target_role,
    targetPosition: response.target_position,
    departmentName: response.department_name,
    expiresAt: response.expires_at,
  };
}

/** The page state for a preview: active invites show the form. */
function statusFromPreview(response: InvitePreviewResponse): JoinClubStatus {
  return response.status === "active" ? "form" : response.status;
}

/**
 * Join-club controller.
 *
 * It captures the one-time token from the invite link, removes it from the
 * address bar, loads the invite preview, and redeems it on submit. The
 * redeem endpoint returns no session tokens (like registration), so a
 * successful join signs in with the same credentials — the
 * `useRegisterController` precedent — and lands on the club home page.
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
  const { signIn } = useAuth();

  // Load the invite preview; it never consumes the invite.
  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    previewInvite(token)
      .then((response) => {
        if (cancelled) return;
        setPreview(toPreview(response));
        setStatus(statusFromPreview(response));
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setStatus("invalid");
        if (!(error instanceof AuthApiError && error.status === 404)) {
          toast.error(
            error instanceof Error ? error.message : "Could not load the invitation.",
            { title: "Invitation unavailable" },
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, toast]);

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

  /** Redeem the invite, then sign in with the same credentials. */
  async function submitInvite() {
    if (!token) return;

    const email = values.email.trim();
    const password = values.password;

    setIsSubmitting(true);
    setFormError("");
    try {
      await redeemInvite({
        invite_token: token,
        full_name: values.fullName.trim(),
        email,
        password,
      });
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 410) {
        // Expired or just used elsewhere: refresh the preview so the
        // end state shown is the authoritative one.
        try {
          const fresh = await previewInvite(token);
          setPreview(toPreview(fresh));
          setStatus(statusFromPreview(fresh));
        } catch {
          setStatus(
            error.message.toLowerCase().includes("expired") ? "expired" : "used",
          );
        }
      } else if (error instanceof AuthApiError && error.status === 404) {
        setStatus("invalid");
      } else if (error instanceof AuthApiError && error.status === 401) {
        setErrors({ password: error.message });
      } else if (
        error instanceof AuthApiError &&
        (error.status === 409 || error.status === 422)
      ) {
        setFormError(error.message);
      } else {
        toast.error(
          error instanceof Error ? error.message : "Could not accept the invitation.",
          { title: "Invitation failed" },
        );
      }
      setIsSubmitting(false);
      return;
    }

    // The redeem endpoint returns no tokens, so sign in with the same
    // credentials to land on the dashboard instead of the login screen
    // (the register controller does the same). The account and club
    // membership now exist, so this login succeeds in the normal flow.
    try {
      const result = await loginAccount({ email, password });
      signIn(result, false);
      toast.success(`Welcome, ${result.full_name}.`, { title: "Invitation accepted" });
      navigate(getHomePath(result), { replace: true });
    } catch {
      toast.success("Your account is ready. Sign in with the email and password you just used.", {
        title: "Invitation accepted",
      });
      setStatus("success");
    }
    setIsSubmitting(false);
  }

  /** Validate, then redeem the invite. */
  function handleSubmit() {
    if (isSubmitting) return;

    const nextErrors = validateJoinForm(values);
    setErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    void submitInvite();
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
