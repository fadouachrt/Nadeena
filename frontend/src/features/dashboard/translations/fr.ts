/** Dashboard translations — French. Feature-owned (P3-06). */

export const dashboardFr = {
  title: "Tableau de bord",
  adminTitle: "Tableau de bord du club",
  leaderTitle: "Tableau de bord du département",

  // KPI cards
  kpiMembers: "Membres",
  kpiEvents: "Événements",
  kpiPendingEvents: "Événements en attente",
  kpiActiveEvents: "Événements actifs",
  kpiTasks: "Tâches",
  kpiPendingTasks: "Tâches en attente",
  kpiCompletedTasks: "Tâches terminées",

  // Action queues
  queueNeedsReview: "À réviser",
  queueNeedsReviewDesc: "Événements en attente de votre approbation",
  queueMyTasks: "Mes tâches",
  queueMyTasksDesc: "Tâches assignées à vous ou à votre département",
  queueUpcomingEvents: "Événements à venir",
  queueUpcomingEventsDesc: "Événements qui commencent bientôt",
  queueRecentActivity: "Activité récente",
  queueRecentActivityDesc: "Dernières mises à jour dans votre club",

  // Empty states
  emptyMembers: "Aucun membre pour le moment.",
  emptyEvents: "Aucun événement pour le moment.",
  emptyTasks: "Aucune tâche pour le moment.",
  emptyPendingEvents: "Aucun événement en attente de révision.",
  emptyPendingTasks: "Aucune tâche en attente.",
  emptyUpcomingEvents: "Aucun événement à venir.",

  // Actions
  actionViewAll: "Voir tout",
  actionSuggestEvent: "Proposer un événement",
  actionReviewEvents: "Réviser les événements",
  actionViewTasks: "Voir les tâches",

  // Errors
  errorLoading: "Impossible de charger les données du tableau de bord.",
  errorLoadingDetail: "Vérifiez votre connexion et réessayez.",
  errorNoAccess: "Vous n'avez pas accès à ce tableau de bord.",
} as const;
