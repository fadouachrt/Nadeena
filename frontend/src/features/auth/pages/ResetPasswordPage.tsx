import { useResetPasswordController } from "../controllers/useResetPasswordController";
import { ResetPasswordView } from "../views/ResetPasswordView";

/**
 * Reset-password page container.
 *
 * It connects the controller to the view. The view stays free of business
 * logic, so token handling and the API call can change without touching the
 * layout.
 */
export function ResetPasswordPage() {
  const controller = useResetPasswordController();

  return (
    <ResetPasswordView
      values={controller.values}
      errors={controller.errors}
      formError={controller.formError}
      isSubmitting={controller.isSubmitting}
      status={controller.status}
      onFieldChange={controller.handleFieldChange}
      onSubmit={controller.handleSubmit}
      onRequestNewLink={controller.handleRequestNewLink}
      onBackToSignIn={controller.handleBackToSignIn}
    />
  );
}

export default ResetPasswordPage;
