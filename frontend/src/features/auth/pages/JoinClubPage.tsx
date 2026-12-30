import { useJoinClubController } from "../controllers/useJoinClubController";
import { JoinClubView } from "../views/JoinClubView";

/**
 * Join-club page container.
 *
 * It connects the controller to the view. The view stays free of business
 * logic, so the controller can grow (preview loading, redeem, auto sign-in)
 * without changing the layout. The route is registered at linking time.
 */
export function JoinClubPage() {
  const controller = useJoinClubController();

  return (
    <JoinClubView
      preview={controller.preview}
      values={controller.values}
      errors={controller.errors}
      formError={controller.formError}
      isSubmitting={controller.isSubmitting}
      status={controller.status}
      onFieldChange={controller.handleFieldChange}
      onSubmit={controller.handleSubmit}
      onBackToSignIn={controller.handleBackToSignIn}
    />
  );
}

export default JoinClubPage;
