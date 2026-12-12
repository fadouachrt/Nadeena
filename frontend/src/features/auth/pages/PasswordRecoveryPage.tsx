import { usePasswordRecoveryController } from "../controllers/usePasswordRecoveryController";
import { PasswordRecoveryView } from "../views/PasswordRecoveryView";

/**
 * Password recovery page container.
 *
 * It connects the controller to the view. The view stays free of business
 * logic, so the controller can grow (validation, API call) without changing
 * the layout.
 */
export function PasswordRecoveryPage() {
  const controller = usePasswordRecoveryController();

  return (
    <PasswordRecoveryView
      values={controller.values}
      errors={controller.errors}
      formError={controller.formError}
      isSubmitting={controller.isSubmitting}
      status={controller.status}
      secondsLeft={controller.secondsLeft}
      onFieldChange={controller.handleFieldChange}
      onSubmit={controller.handleSubmit}
      onResend={controller.handleResend}
      onBackToSignIn={controller.handleBackToSignIn}
    />
  );
}

export default PasswordRecoveryPage;
