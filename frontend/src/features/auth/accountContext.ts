/** Role in the club. */
export type Role = "admin" | "department_leader";

/** Info about the current user and their club. */
export interface AccountContext {
  /** User ID from the users table. */
  user_id: string;
  /** Account ID for this club. */
  account_id: string;
  /** Club ID. */
  club_id: string;
  /** Role in the club: admin or department_leader. */
  role: Role;
  /** Department ID from the linked roster member, or null. */
  department_id: string | null;
}

/** Any object that can return the current AccountContext. */
export interface ContextProvider {
  /** Get the current AccountContext. */
  getContext(): Promise<AccountContext>;
}

/** Fake context provider used for testing before real login works. */
export class StubContextProvider implements ContextProvider {
  private context: AccountContext;

  /** Set a custom context or use default fake data. */
  constructor(context?: Partial<AccountContext>) {
    this.context = {
      user_id: "user-1",
      account_id: "acc-1",
      club_id: "club-1",
      role: "department_leader",
      department_id: "dept-1",
      ...context,
    };
  }

  /** Return the fake context. */
  async getContext(): Promise<AccountContext> {
    return this.context;
  }
}
