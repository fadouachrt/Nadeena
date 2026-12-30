import { useEffect, useState } from "react";
import { useToast } from "../../../shared/ui";
import { useAuth } from "../../auth/AuthProvider";
import { listPendingInvites, MemberApiError, revokeInvite } from "../api";
import type { Invitation } from "../types";

/** Everything the invitations tab needs from the controller. */
export interface InvitationsController {
  /** Pending invites, newest first. */
  invitations: Invitation[];
  loading: boolean;
  error: string;
  /** Invite awaiting revoke confirmation, or null. */
  revokingInvitation: Invitation | null;
  isRevoking: boolean;
  /** Refetch the pending list. */
  handleRetry: () => void;
  /** Ask to revoke an invite (opens the confirmation dialog). */
  handleRevoke: (invitation: Invitation) => void;
  handleCloseRevoke: () => void;
  handleConfirmRevoke: () => void;
}

/**
 * Invitations controller for the members page's Invitations tab.
 *
 * Loads the club's pending invites only while the tab is active, so a
 * newly created invite shows up on the next visit and the list does not
 * refetch behind the directory. Revoking asks the backend to expire the
 * invite immediately; the row then leaves the pending list.
 *
 * @param enabled - Whether the invitations tab is currently shown.
 */
export function useInvitationsController(enabled: boolean): InvitationsController {
  const { user } = useAuth();
  const toast = useToast();
  const clubId = user?.club_id ?? "";
  const isAdmin = user?.role === "admin";

  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [revokingInvitation, setRevokingInvitation] = useState<Invitation | null>(null);
  const [isRevoking, setIsRevoking] = useState(false);

  useEffect(() => {
    if (!enabled || !clubId || !isAdmin) return;

    let cancelled = false;
    setLoading(true);
    setError("");

    listPendingInvites(clubId)
      .then((rows) => {
        if (!cancelled) setInvitations(rows);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Could not load the invitations.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, clubId, isAdmin, reloadKey]);

  function handleRetry() {
    setReloadKey((key) => key + 1);
  }

  function handleRevoke(invitation: Invitation) {
    if (!isAdmin) return;
    setRevokingInvitation(invitation);
  }

  function handleCloseRevoke() {
    if (isRevoking) return;
    setRevokingInvitation(null);
  }

  async function handleConfirmRevoke() {
    const invitation = revokingInvitation;
    if (isRevoking || !isAdmin || !clubId || !invitation) return;
    setIsRevoking(true);

    try {
      await revokeInvite(clubId, invitation.id);
      setInvitations((previous) =>
        previous.filter((row) => row.id !== invitation.id),
      );
      setRevokingInvitation(null);
      toast.success("That invitation link no longer works.");
    } catch (err) {
      setRevokingInvitation(null);
      if (err instanceof MemberApiError && err.status === 409) {
        // Redeemed or expired elsewhere since the list loaded: refresh.
        toast.error("That invitation is no longer pending.", {
          title: "Revoke failed",
        });
        handleRetry();
      } else {
        toast.error(
          err instanceof Error ? err.message : "Could not revoke the invitation.",
          { title: "Revoke failed" },
        );
      }
    } finally {
      setIsRevoking(false);
    }
  }

  return {
    invitations,
    loading,
    error,
    revokingInvitation,
    isRevoking,
    handleRetry,
    handleRevoke,
    handleCloseRevoke,
    handleConfirmRevoke,
  };
}

export default useInvitationsController;
