import { useRegisterController } from "../controllers/useRegisterController";
import { RegisterView } from "../views/RegisterView";

/**
 * Registration page container.
 *
 * It connects the controller to the view. The view stays free of business
 * logic, so the controller can grow (validation, API call) without changing
 * the layout.
 */
export function RegisterPage() {
  const controller = useRegisterController();

  return (
    <RegisterView
      values={controller.values}
      errors={controller.errors}
      isSubmitting={controller.isSubmitting}
      onFieldChange={controller.handleFieldChange}
      onSubmit={controller.handleSubmit}
      onSignIn={controller.handleSignIn}
    />
  );
}

export default RegisterPage;
