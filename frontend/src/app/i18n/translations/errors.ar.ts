/** Error page translations — Arabic. Owned by P3-04/P3-05. */
export const errorsAr = {
  forbidden: {
    code: "403",
    title: "تم رفض الوصول",
    message: "ليس لديك إذن بعرض هذه الصفحة.",
  },
  notFound: {
    code: "404",
    title: "الصفحة غير موجودة",
    message: "لم نتمكن من العثور على الصفحة التي تبحث عنها.",
  },
  serverError: {
    code: "خطأ",
    title: "لقد حدث خطأ ما",
    message: "حدث خطأ غير متوقع. يمكنك المحاولة مرة أخرى أو العودة إلى لوحة المعلومات الخاصة بك.",
    retry: "المحاولة مرة أخرى",
  },
  signIn: {
    code: "401",
    title: "تسجيل الدخول مطلوب",
    message: "يرجى تسجيل الدخول للمتابعة.",
    action: "انتقل إلى تسجيل الدخول",
  },
  actions: {
    home: "اذهب إلى لوحة المعلومات الخاصة بي",
    back: "العودة",
  },
} as const;
