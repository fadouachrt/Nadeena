/** Error page translations — French. Owned by P3-04/P3-05. */
export const errorsFr = {
  forbidden: {
    code: "403",
    title: "Accès refusé",
    message: "Vous n'avez pas la permission de voir cette page.",
  },
  notFound: {
    code: "404",
    title: "Page introuvable",
    message: "Nous n'avons pas trouvé la page que vous recherchiez.",
  },
  serverError: {
    code: "Erreur",
    title: "Quelque chose s'est mal passé",
    message: "Une erreur inattendue est survenue. Vous pouvez réessayer ou revenir à votre tableau de bord.",
    retry: "Réessayer",
  },
  signIn: {
    code: "401",
    title: "Connexion requise",
    message: "Veuillez vous connecter pour continuer.",
    action: "Aller à la connexion",
  },
  actions: {
    home: "Aller à mon tableau de bord",
    back: "Retour",
  },
} as const;
