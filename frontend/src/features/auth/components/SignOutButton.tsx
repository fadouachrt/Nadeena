import { Button, useToast } from "../../../shared/ui";
import { useAuth } from "../AuthProvider";

/** Top-bar action that ends the current session. */
export function SignOutButton() {
  const { signOut } = useAuth();
  const toast = useToast();

  function handleSignOut() {
    signOut();
    toast.success("You have been signed out.");
  }

  return (
    <Button variant="ghost" size="sm" onClick={handleSignOut}>
      Sign out
    </Button>
  );
}

export default SignOutButton;
