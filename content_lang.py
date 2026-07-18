"""
Shared Mistral output-language helpers for student content generation.

Single source of truth for FR/EN content language — import from here, do not duplicate.
"""

FRENCH_PROMPT_ENGLISH_PREAMBLE = (
    "The following instructions are in French but you must respond entirely "
    "in English. Follow the structure and rules below but produce all "
    "output text in English.\n\n"
)

_CONTENT_LANG_EN_APPEND = (
    "\n\nIMPORTANT: Respond entirely in English. The previous conversation "
    "may be in French — ignore that and continue in English."
)

_CONTENT_LANG_FR_PREPEND = (
    "INSTRUCTION CRITIQUE: Réponds UNIQUEMENT en français, quelle que soit "
    "la langue des instructions ci-dessous.\n\n"
)

_CONTENT_LANG_FR_APPEND = (
    "\n\nINSTRUCTION FINALE: Réponds entièrement en français. La conversation "
    "précédente peut être en anglais — ignore cela et continue en français."
)


def normalize_content_lang(lang: str | None) -> str:
    """Canonical content language — only ``fr`` and ``en``."""
    return "en" if (lang or "").strip().lower() == "en" else "fr"


def content_lang_instruction(lang: str, position: str = "append") -> str:
    """Language directive for Mistral system prompts (append and/or prepend)."""
    locale = normalize_content_lang(lang)
    if locale == "en":
        return _CONTENT_LANG_EN_APPEND if position == "append" else ""
    if position == "prepend":
        return _CONTENT_LANG_FR_PREPEND
    return _CONTENT_LANG_FR_APPEND


def wrap_system_with_content_lang(base_system: str, lang: str) -> str:
    """Apply content-language instructions — FR sandwiches base; EN append-only."""
    locale = normalize_content_lang(lang)
    if locale == "en":
        return base_system + content_lang_instruction(lang, "append")
    return (
        content_lang_instruction(lang, "prepend")
        + base_system
        + content_lang_instruction(lang, "append")
    )


def source_lang_disclaimer(lang: str) -> str:
    """When RAG/master_md is French but output should be English."""
    if normalize_content_lang(lang) == "en":
        return (
            "\nNote: The course materials below are in French. "
            "Translate and respond in English, not French."
        )
    return ""


def verify_lang_quiz_suffix(lang: str) -> str:
    """Verification quiz — language-specific detail after wrap_system_with_content_lang."""
    if normalize_content_lang(lang) == "en":
        return (
            "\nWrite the entire quiz (question text, all options, and explanations) in English."
        )
    return (
        "\nRédige tout le quiz (texte des questions, options et explications) en français."
    )


def verify_lang_instruction(lang: str) -> str:
    """Alias for quiz suffix — kept for importers expecting this name."""
    return verify_lang_quiz_suffix(lang)


def french_prompt_preamble(lang: str) -> str:
    """Prepend to French-written prompts when output must be English."""
    if normalize_content_lang(lang) == "en":
        return FRENCH_PROMPT_ENGLISH_PREAMBLE
    return ""


def wrap_french_prompt(prompt: str, lang: str) -> str:
    """Prepend English-output preamble when prompt body is French."""
    pre = french_prompt_preamble(lang)
    return f"{pre}{prompt}" if pre else prompt


def evidence_pack_empty_message(lang: str) -> str:
    if normalize_content_lang(lang) == "en":
        return "(no relevant sources found)"
    return "(aucune source pertinente trouvée)"


def socratic_synthesis_instruction(lang: str) -> str:
    """Final socratic synthesis user message — language-aware."""
    locale = normalize_content_lang(lang)
    clarity = "in English" if locale == "en" else "en français"
    if locale == "en":
        return """
The student has now answered your 3 guiding questions.
Your role NOW: synthesize THEIR reasoning into a pedagogical conclusion.

Respond ONLY with valid JSON:
{
  "question": "",
  "hint": "",
  "questionNumber": 3,
  "totalQuestions": 3,
  "isComplete": true,
  "validationMessage": "Complete synthesis text"
}

The validationMessage MUST:
1. Start by praising the student for their reasoning (1 sentence, using THEIR words/ideas)
2. Give the complete formal definition of the concept
3. Give the mathematical formula if relevant (wrapped in $...$ inline or $$...$$ block)
4. Give a concrete numerical example from the course
5. Be structured, clear, """ + clarity + """, 4-6 sentences max

Build the answer FROM what the student already understood through your questions.
"""
    return """
L'étudiant a maintenant répondu à tes 3 questions de guidage.
Ton rôle MAINTENANT : synthétiser SON raisonnement en une conclusion pédagogique.

Réponds UNIQUEMENT en JSON valide :
{
  "question": "",
  "hint": "",
  "questionNumber": 3,
  "totalQuestions": 3,
  "isComplete": true,
  "validationMessage": "Texte de synthèse complet"
}

Le validationMessage DOIT :
1. Commencer par féliciter l'étudiant pour son raisonnement (1 phrase, en reprenant SES mots/idées)
2. Donner la définition formelle complète du concept
3. Donner la formule mathématique si pertinent (encadrée avec $...$ en ligne ou $$...$$ en bloc — ex. $F = S \\times \\frac{1+i_d}{1+i_f}$)
4. Donner un exemple chiffré concret tiré du cours
5. Être structuré, clair, en français, 4-6 phrases max

Tu construis la réponse À PARTIR de ce que l'étudiant a déjà compris à travers tes questions.
"""


def editor_suggestion_prompt(heading: str, content_preview: str, lang: str) -> str:
    """User prompt for master-MD editorial suggestions."""
    locale = normalize_content_lang(lang)
    if locale == "en":
        return f"""You are an expert pedagogical assistant.
Analyze this academic passage and generate ONE concrete, actionable improvement suggestion.

Section: {heading}
Content: {content_preview}

If a visual representation (diagram, flow, process, structure, or comparison) would help, explicitly
use the words diagram, flow, process, structure, or comparison in your suggestion.

Respond with ONE short suggestion (max 15 words) in English, directly with no introduction.
Format examples:
- "Add a diagram illustrating the cash conversion cycle"
- "This paragraph is dense — splitting into 2 subsections would improve readability"
- "Visually compare fixed and variable costs"

Your suggestion:"""
    return f"""Tu es un assistant pédagogique expert.
Analyse ce passage académique et génère UNE suggestion d'amélioration concrète et actionnable.

Section: {heading}
Contenu: {content_preview}

Si une représentation visuelle (schéma, flux, processus, comparaison) aiderait, utilise
explicitement les mots schéma, flux, processus, structure ou comparaison dans ta suggestion.

Réponds avec UNE seule suggestion courte (max 15 mots) en français, directement sans introduction.
Exemples de format:
- "Ajouter un schéma illustrant le cycle de trésorerie"
- "Ce paragraphe est dense — diviser en 2 sous-sections améliorerait la lisibilité"
- "Comparer visuellement les coûts fixes et variables"

Ta suggestion:"""
