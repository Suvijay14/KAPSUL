/* Kapsul landing — bilingual content. No fake clients, no invented metrics. */
export const KAPSUL_I18N = {
  fr: {
    mockUser: "Résume le cours de droit et crée un QCM de 5 questions.",
    mockAi: "Voici la synthèse et le QCM. Je les ai écrits dans l'éditeur à droite — prêts à éditer et publier sur Moodle.",
    mockPh: "Demandez quelque chose, ou tapez / pour une commande…",
    mockDoc: "Synthèse — Droit des contrats",
    nav: { platform: "Plateforme", how: "Fonctionnement", integrations: "Intégrations", security: "Sécurité", roles: "Pour qui" },
    cta: { demo: "Demander une démo", how: "Voir le fonctionnement", talk: "Parler à l'équipe" },
    badge: { higherEd: "Pour l'enseignement supérieur", sovereign: "Hébergement souverain · France" },

    hero: {
      eyebrow: "Pour l'enseignement supérieur",
      title_pre: "L'espace de travail IA ",
      title_grad: "souverain",
      title_post: " de votre établissement.",
      sub: "Kapsul centralise votre LMS, Microsoft 365, Notion et Google Workspace autour d'un agent IA puissant — dans une interface unique, sécurisée et hébergée en France.",
      checks: ["SecNumCloud-aligné", "RGPD natif", "Zero-Training API", "Hébergement souverain"]
    },

    builtFor: {
      label: "Conçu pour",
      items: ["Universités", "Grandes Écoles", "IUT & BTS", "Écoles de commerce", "Centres de formation"]
    },

    how: {
      eyebrow: "Le fonctionnement",
      title: "Discutez à gauche. Créez à droite.",
      sub: "L'interface signature de Kapsul : un agent conversationnel à gauche, votre éditeur natif et vos documents à droite. Une seule action, et le résultat s'écrit là où vous travaillez.",
      steps: [
        { k: "01", t: "Demandez", d: "Posez votre question ou lancez une commande — en langage naturel ou via les commandes slash." },
        { k: "02", t: "L'agent orchestre", d: "Smart Routing choisit le bon modèle et puise dans le corpus souverain de votre établissement." },
        { k: "03", t: "Le résultat s'écrit", d: "Document, synthèse ou tableau apparaît directement dans l'éditeur, prêt à éditer et partager." }
      ]
    },

    features: {
      eyebrow: "La plateforme",
      title: "Une infrastructure, pas un simple chatbot.",
      sub: "Tous les outils de l'agent, gouvernés au niveau de l'établissement.",
      items: [
        { i: "sparkles", t: "Smart Routing", d: "Le bon modèle pour la bonne tâche, automatiquement — entre les modes Génératif et RAG Info." },
        { i: "database", t: "Hub RAG souverain", d: "Le corpus de votre établissement, jamais utilisé pour entraîner des modèles publics." },
        { i: "shield-check", t: "Privacy Firewall", d: "Anonymisation et contrôle des données à chaque requête." },
        { i: "layout-panel-left", t: "Éditeur Split-Screen", d: "Kapsul, Word et Notion réunis dans un même éditeur natif." },
        { i: "boxes", t: "Multi-LLM via API & MCP", d: "Centralisation de tous les LLM et outils via API et Model Context Protocol." },
        { i: "users-round", t: "Espace collaboratif", d: "Étudiants et professeurs co-éditent documents et supports en temps réel." }
      ]
    },

    integrations: {
      eyebrow: "Intégrations",
      title: "Connecté à votre écosystème.",
      sub: "Kapsul s'orchestre autour de vos outils existants via API et MCP — sans migration forcée.",
      note: "Connexion via API & Model Context Protocol",
      tiles: ["Moodle", "Microsoft 365", "Notion", "Google Workspace", "Microsoft Teams", "Canvas LMS", "Slack", "Google Classroom"]
    },

    security: {
      eyebrow: "Sécurité & souveraineté",
      title: "Souverain par conception.",
      sub: "La donnée académique reste la donnée de l'établissement. À chaque requête, à chaque modèle.",
      points: [
        { i: "server", t: "Hébergement souverain", d: "Infrastructure hébergée en France." },
        { i: "badge-check", t: "SecNumCloud-aligné", d: "Aligné sur le référentiel ANSSI." },
        { i: "lock", t: "RGPD natif", d: "Conformité intégrée, pas ajoutée après coup." },
        { i: "shield-off", t: "Zero-Training API", d: "Aucune donnée utilisée pour entraîner les modèles publics." }
      ]
    },

    roles: {
      eyebrow: "Pour qui",
      title: "Une plateforme, trois espaces.",
      tabs: [
        {
          key: "Étudiants",
          t: "Étudiants",
          d: "Un hub centralisé pour toute la vie académique.",
          items: ["Hub : calendrier, activité, à-faire", "Tuteur IA et commandes slash", "Éditeur natif & espace collaboratif", "Tous les outils créatifs réunis"]
        },
        {
          key: "Professeurs",
          t: "Professeurs",
          d: "Le studio qui prépare, corrige et analyse.",
          items: ["Studio de Cours : chat + éditeur live", "Auto-Grader & QCM", "Radar de Classe : compétences & lacunes", "Sync Moodle (LTI 1.3)"]
        },
        {
          key: "Administration",
          t: "Administration",
          d: "Le pilotage de l'adoption et de la conformité.",
          items: ["Learning Pulse : KPIs & heatmaps", "Kapsul Store : intégrations", "Brain Sync : corpus & ETL", "Cockpit Licences : usage en direct"]
        }
      ]
    },

    finalCta: {
      eyebrow: "Démarrer",
      title: "Prêt à centraliser votre établissement ?",
      sub: "Voyons ensemble comment Kapsul s'intègre à votre infrastructure. Échangez directement avec l'équipe.",
      contactLabel: "Parlez à l'équipe",
      linkedin: "Se connecter sur LinkedIn"
    },

    footer: {
      tagline: "L'espace de travail IA souverain pour l'enseignement supérieur.",
      cols: [
        {
          h: "Produit",
          links: [
            { label: "Plateforme", href: "#platform" },
            { label: "Fonctionnement", href: "#how" },
            { label: "Intégrations", href: "#integrations" },
            { label: "Sécurité", href: "#security" },
          ],
        },
        {
          h: "Espaces",
          links: [
            { label: "Étudiants", href: "#roles" },
            { label: "Professeurs", href: "#roles" },
            { label: "Administration", href: "#roles" },
          ],
        },
        {
          h: "Établissement",
          links: [
            { label: "Souveraineté", href: "#security" },
            { label: "RGPD", href: "#security" },
            { label: "SecNumCloud", href: "#security" },
            { label: "Contact", href: "#contact" },
          ],
        },
      ],
      rights: "Kapsul — Tous droits réservés."
    },

    contacts: [
      { name: "Victor Haquin", linkedin: "https://www.linkedin.com/in/victor-haquin-hv2/" },
      { name: "Suvijay Mahendru", linkedin: "https://www.linkedin.com/in/suvijay-mahendru-a96932230/" },
    ]
  },

  en: {
    mockUser: "Summarize the law lecture and create a 5-question quiz.",
    mockAi: "Here's the summary and quiz. I've written them into the editor on the right — ready to edit and publish to Moodle.",
    mockPh: "Ask something, or type / for a command…",
    mockDoc: "Summary — Contract Law",
    nav: { platform: "Platform", how: "How it works", integrations: "Integrations", security: "Security", roles: "Who it's for" },
    cta: { demo: "Request a demo", how: "See how it works", talk: "Talk to the team" },
    badge: { higherEd: "For higher education", sovereign: "Sovereign hosting · France" },

    hero: {
      eyebrow: "For higher education",
      title_pre: "Your institution's ",
      title_grad: "sovereign",
      title_post: " AI workspace.",
      sub: "Kapsul unifies your LMS, Microsoft 365, Notion and Google Workspace around a powerful AI agent — in a single, secure interface hosted in France.",
      checks: ["SecNumCloud-aligned", "GDPR-native", "Zero-Training API", "Sovereign hosting"]
    },

    builtFor: {
      label: "Built for",
      items: ["Universities", "Grandes Écoles", "Vocational institutes", "Business schools", "Training centers"]
    },

    how: {
      eyebrow: "How it works",
      title: "Chat on the left. Create on the right.",
      sub: "Kapsul's signature interface: a conversational agent on the left, your native editor and documents on the right. One action, and the result writes itself where you work.",
      steps: [
        { k: "01", t: "Ask", d: "Ask a question or run a command — in natural language or via slash commands." },
        { k: "02", t: "The agent orchestrates", d: "Smart Routing picks the right model and draws on your institution's sovereign corpus." },
        { k: "03", t: "The result appears", d: "Document, summary or table lands directly in the editor — ready to edit and share." }
      ]
    },

    features: {
      eyebrow: "The platform",
      title: "Infrastructure, not just another chatbot.",
      sub: "Every agent tool, governed at the institution level.",
      items: [
        { i: "sparkles", t: "Smart Routing", d: "The right model for the right task, automatically — across Generative and RAG Info modes." },
        { i: "database", t: "Sovereign RAG Hub", d: "Your institution's corpus, never used to train public models." },
        { i: "shield-check", t: "Privacy Firewall", d: "Anonymization and data control on every single request." },
        { i: "layout-panel-left", t: "Split-Screen editor", d: "Kapsul, Word and Notion together in one native editor." },
        { i: "boxes", t: "Multi-LLM via API & MCP", d: "Every LLM and tool centralized through API and the Model Context Protocol." },
        { i: "users-round", t: "Collaborative space", d: "Students and professors co-edit documents and materials in real time." }
      ]
    },

    integrations: {
      eyebrow: "Integrations",
      title: "Connected to your ecosystem.",
      sub: "Kapsul orchestrates around your existing tools via API and MCP — no forced migration.",
      note: "Connected via API & Model Context Protocol",
      tiles: ["Moodle", "Microsoft 365", "Notion", "Google Workspace", "Microsoft Teams", "Canvas LMS", "Slack", "Google Classroom"]
    },

    security: {
      eyebrow: "Security & sovereignty",
      title: "Sovereign by design.",
      sub: "Academic data stays the institution's data. On every request, with every model.",
      points: [
        { i: "server", t: "Sovereign hosting", d: "Infrastructure hosted in France." },
        { i: "badge-check", t: "SecNumCloud-aligned", d: "Aligned with the ANSSI framework." },
        { i: "lock", t: "GDPR-native", d: "Compliance built in, not bolted on." },
        { i: "shield-off", t: "Zero-Training API", d: "No data used to train public models." }
      ]
    },

    roles: {
      eyebrow: "Who it's for",
      title: "One platform, three spaces.",
      tabs: [
        {
          key: "Students",
          t: "Students",
          d: "A central hub for the whole academic life.",
          items: ["Hub: calendar, activity, to-dos", "AI tutor and slash commands", "Native editor & collaborative space", "Every creative tool in one place"]
        },
        {
          key: "Professors",
          t: "Professors",
          d: "The studio that prepares, grades and analyzes.",
          items: ["Course Studio: chat + live editor", "Auto-Grader & quizzes", "Class Radar: skills & gaps", "Moodle sync (LTI 1.3)"]
        },
        {
          key: "Administration",
          t: "Administration",
          d: "Steering adoption and compliance.",
          items: ["Learning Pulse: KPIs & heatmaps", "Kapsul Store: integrations", "Brain Sync: corpus & ETL", "Licence Cockpit: live usage"]
        }
      ]
    },

    finalCta: {
      eyebrow: "Get started",
      title: "Ready to unify your institution?",
      sub: "Let's look at how Kapsul fits your infrastructure. Talk directly with the team.",
      contactLabel: "Talk to the team",
      linkedin: "Connect on LinkedIn"
    },

    footer: {
      tagline: "The sovereign AI workspace for higher education.",
      cols: [
        {
          h: "Product",
          links: [
            { label: "Platform", href: "#platform" },
            { label: "How it works", href: "#how" },
            { label: "Integrations", href: "#integrations" },
            { label: "Security", href: "#security" },
          ],
        },
        {
          h: "Spaces",
          links: [
            { label: "Students", href: "#roles" },
            { label: "Professors", href: "#roles" },
            { label: "Administration", href: "#roles" },
          ],
        },
        {
          h: "Institution",
          links: [
            { label: "Sovereignty", href: "#security" },
            { label: "GDPR", href: "#security" },
            { label: "SecNumCloud", href: "#security" },
            { label: "Contact", href: "#contact" },
          ],
        },
      ],
      rights: "Kapsul — All rights reserved."
    },

    contacts: [
      { name: "Victor Haquin", linkedin: "https://www.linkedin.com/in/victor-haquin-hv2/" },
      { name: "Suvijay Mahendru", linkedin: "https://www.linkedin.com/in/suvijay-mahendru-a96932230/" },
    ]
  }
};
