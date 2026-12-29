/** Dashboard translations — Arabic. Feature-owned (P3-06). */

export const dashboardAr = {
  title: "لوحة المعلومات",
  adminTitle: "لوحة معلومات النادي",
  leaderTitle: "لوحة معلومات القسم",

  // KPI cards
  kpiMembers: "الأعضاء",
  kpiEvents: "الفعاليات",
  kpiPendingEvents: "الفعاليات المعلقة",
  kpiActiveEvents: "الفعاليات النشطة",
  kpiTasks: "المهام",
  kpiPendingTasks: "المهام المعلقة",
  kpiCompletedTasks: "المهام المكتملة",

  // Action queues
  queueNeedsReview: "يحتاج مراجعة",
  queueNeedsReviewDesc: "فعاليات تنتظر موافقتك",
  queueMyTasks: "مهماتي",
  queueMyTasksDesc: "مهام مخصصة لك أو لقسمك",
  queueUpcomingEvents: "الفعاليات القادمة",
  queueUpcomingEventsDesc: "فعاليات تبدأ قريباً",
  queueRecentActivity: "النشاط الأخير",
  queueRecentActivityDesc: "آخر التحديثات في ناديك",

  // Empty states
  emptyMembers: "لا توجد أعضاء بعد.",
  emptyEvents: "لا توجد فعاليات بعد.",
  emptyTasks: "لا توجد مهام بعد.",
  emptyPendingEvents: "لا توجد فعاليات في انتظار المراجعة.",
  emptyPendingTasks: "لا توجد مهام معلقة.",
  emptyUpcomingEvents: "لا توجد فعاليات قادمة.",

  // Actions
  actionViewAll: "عرض الكل",
  actionSuggestEvent: "اقتراح فعالية",
  actionReviewEvents: "مراجعة الفعاليات",
  actionViewTasks: "عرض المهام",

  // Errors
  errorLoading: "تعذر تحميل بيانات لوحة المعلومات.",
  errorLoadingDetail: "تحقق من اتصالك وحاول مرة أخرى.",
  errorNoAccess: "ليس لديك حق الوصول إلى لوحة المعلومات هذه.",
} as const;
