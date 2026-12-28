/** Dashboard translations — English. Feature-owned (P3-06). */

export const dashboardEn = {
  title: "Dashboard",
  adminTitle: "Club dashboard",
  leaderTitle: "Department dashboard",

  // KPI cards
  kpiMembers: "Members",
  kpiEvents: "Events",
  kpiPendingEvents: "Pending events",
  kpiActiveEvents: "Active events",
  kpiTasks: "Tasks",
  kpiPendingTasks: "Pending tasks",
  kpiCompletedTasks: "Completed tasks",

  // Action queues
  queueNeedsReview: "Needs review",
  queueNeedsReviewDesc: "Events waiting for your approval",
  queueMyTasks: "My tasks",
  queueMyTasksDesc: "Tasks assigned to you or your department",
  queueUpcomingEvents: "Upcoming events",
  queueUpcomingEventsDesc: "Events starting soon",
  queueRecentActivity: "Recent activity",
  queueRecentActivityDesc: "Latest updates in your club",

  // Empty states
  emptyMembers: "No members yet.",
  emptyEvents: "No events yet.",
  emptyTasks: "No tasks yet.",
  emptyPendingEvents: "No events waiting for review.",
  emptyPendingTasks: "No pending tasks.",
  emptyUpcomingEvents: "No upcoming events.",

  // Actions
  actionViewAll: "View all",
  actionSuggestEvent: "Suggest an event",
  actionReviewEvents: "Review events",
  actionViewTasks: "View tasks",

  // Errors
  errorLoading: "Could not load dashboard data.",
  errorLoadingDetail: "Check your connection and try again.",
  errorNoAccess: "You do not have access to this dashboard.",
} as const;
