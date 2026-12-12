import { useLoginController } from "../controllers/useLoginController";
import { LoginView } from "../views/LoginView";

/**
 * Login page container.
 *
 * It connects the controller to the view. The view stays free of business
 * logic, so the controller can grow (validation, API call) without changing
 * the layout.
 */
export function LoginPage() {
  const controller = useLoginController();

  return (
    <LoginView
      values={controller.values}
      errors={controller.errors}
      formError={controller.formError}
      isSubmitting={controller.isSubmitting}
      onFieldChange={controller.handleFieldChange}
      onSubmit={controller.handleSubmit}
      onCreateAccount={controller.handleCreateAccount}
      onForgotPassword={controller.handleForgotPassword}
    />
  );
}

export default LoginPage;
