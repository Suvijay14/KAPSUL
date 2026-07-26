export const LOGIN_COPY = {
  fr: {
    eyebrow: "Pour l'enseignement supérieur",
    hero1: "L'infrastructure",
    heroHighlight: 'ambitieuse',
    hero2: 'pour l\'IA.',
    sub: "L'espace de travail unifié et souverain dédié à l'enseignement supérieur. Centralisez LMS, Microsoft 365, Notion et plus, autour d'un agent IA puissant.",
    trust: ['SecNumCloud · ANSSI', 'RGPD natif', 'Zero-Training API', 'Hébergement souverain'],
    deployed: 'Déployé dans',
    matrix: 'La matrice connective',
    signInTitle: 'Connexion',
    signUpTitle: 'Inscription',
    platform: 'Plateforme Kapsul',
    roles: { student: 'Étudiant', professor: 'Professeur', admin: 'Admin' },
    email: 'Email institutionnel',
    password: 'Mot de passe',
    confirmPassword: 'Confirmer le mot de passe',
    fullName: 'Nom complet',
    signIn: 'Se connecter',
    signUp: 'Créer mon compte',
    signingIn: 'Connexion…',
    signingUp: 'Création du compte…',
    noAccount: 'Pas encore de compte ?',
    registerLink: "S'inscrire",
    hasAccount: 'Déjà un compte ?',
    loginLink: 'Se connecter',
    charter: 'En continuant, tu acceptes la charte numérique de ton établissement.',
    coldStart: 'Le serveur peut mettre jusqu\'à 30 s à démarrer la première fois.',
    loading: 'Chargement…',
    redirecting: 'Redirection…',
    errors: {
      wrongPassword: 'Email ou mot de passe incorrect',
      notFound: 'Aucun compte trouvé avec cet email',
      network: 'Erreur de connexion au serveur. Réessayez.',
      rateLimit: 'Trop de tentatives. Attendez quelques minutes.',
      passwordMismatch: 'Les mots de passe ne correspondent pas',
      passwordShort: 'Le mot de passe doit contenir au moins 6 caractères',
      emailInUse: 'Cet email est déjà utilisé',
      generic: 'Connexion échouée',
      registerGeneric: 'Inscription échouée',
      accountCreated: 'Compte créé ! Vérifiez votre email pour confirmer.',
    },
    universities: ['Sciences Po', 'Sorbonne Université', 'HEC Paris', 'EPF', 'Université Lyon 1', 'INSA'],
  },
  en: {
    eyebrow: 'For higher education',
    hero1: 'The ambitious',
    heroHighlight: 'infrastructure',
    hero2: 'for AI.',
    sub: 'The unified, sovereign workspace built for higher education. Centralise LMS, Microsoft 365, Notion and more around a powerful AI agent.',
    trust: ['SecNumCloud · ANSSI', 'Native GDPR', 'Zero-Training API', 'Sovereign hosting'],
    deployed: 'Deployed at',
    matrix: 'The connective matrix',
    signInTitle: 'Sign in',
    signUpTitle: 'Sign up',
    platform: 'Kapsul Platform',
    roles: { student: 'Student', professor: 'Professor', admin: 'Administrator' },
    email: 'Institutional email',
    password: 'Password',
    confirmPassword: 'Confirm password',
    fullName: 'Full name',
    signIn: 'Sign in',
    signUp: 'Create account',
    signingIn: 'Signing in…',
    signingUp: 'Creating account…',
    noAccount: 'No account yet?',
    registerLink: 'Sign up',
    hasAccount: 'Already have an account?',
    loginLink: 'Sign in',
    charter: 'By continuing, you accept your institution\'s digital charter.',
    coldStart: 'The server may take up to 30 s to start the first time.',
    loading: 'Loading…',
    redirecting: 'Redirecting…',
    errors: {
      wrongPassword: 'Incorrect email or password',
      notFound: 'No account found with this email',
      network: 'Could not reach the server. Please try again.',
      rateLimit: 'Too many attempts. Wait a few minutes.',
      passwordMismatch: 'Passwords don\'t match',
      passwordShort: 'Password must be at least 6 characters',
      emailInUse: 'Email already in use',
      generic: 'Sign in failed',
      registerGeneric: 'Registration failed',
      accountCreated: 'Account created! Check your email to verify.',
    },
    universities: ['Sciences Po', 'Sorbonne University', 'HEC Paris', 'EPF', 'University of Lyon 1', 'INSA'],
  },
};

export function mapAuthError(message, lang = 'fr') {
  const copy = LOGIN_COPY[lang]?.errors || LOGIN_COPY.fr.errors;
  const msg = (message || '').toLowerCase();

  if (/password.*match|mismatch|ne correspond/.test(msg)) return copy.passwordMismatch;
  if (/already.*(registered|exists|use)|déjà|already registered/i.test(msg)) return copy.emailInUse;
  if (/at least 6|6 character|6 caract/.test(msg)) return copy.passwordShort;
  if (/rate.?limit|too many|trop de tentatives/i.test(msg)) return copy.rateLimit;
  if (/not found|aucun compte|user not found/i.test(msg)) return copy.notFound;
  if (/incorrect|invalid credentials|wrong password|mot de passe incorrect/i.test(msg)) return copy.wrongPassword;
  if (/network|fetch|failed to fetch|connexion|server|serveur/i.test(msg)) return copy.network;

  return message || copy.generic;
}

export function readLoginLang() {
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('lang');
    if (q === 'en' || q === 'fr') return q;
    if (localStorage.getItem('kapsul-lang') === 'en') return 'en';
    if (localStorage.getItem('kapsul_admin_lang') === 'en') return 'en';
  } catch { /* ignore */ }
  const nav = (typeof navigator !== 'undefined' ? navigator.language : '') || '';
  return nav.toLowerCase().startsWith('en') ? 'en' : 'fr';
}

export function persistLoginLang(lang) {
  try {
    localStorage.setItem('kapsul-lang', lang);
  } catch { /* ignore */ }
}
