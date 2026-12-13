/** Error page translations — English. Owned by P3-04/P3-05. */
export const errorsEn = {
  forbidden: {
    code: "403",
    title: "Access denied",
    message: "You don't have permission to view this page.",
  },
  notFound: {
    code: "404",
    title: "Page not found",
    message: "We couldn't find the page you were looking for.",
  },
  serverError: {
    code: "Error",
    title: "Something went wrong",
    message: "An unexpected error occurred. You can try again or go back to your dashboard.",
    retry: "Try again",
  },
  signIn: {
    code: "401",
    title: "Sign in required",
    message: "Please sign in to continue.",
    action: "Go to sign in",
  },
  actions: {
    home: "Go to my dashboard",
    back: "Go back",
  },
} as const;
