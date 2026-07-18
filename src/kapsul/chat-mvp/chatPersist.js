/** Survives StudentLibrary unmount when switching sidebar screens. */
export const chatPersist = {
  sessionId: null,
  chatActive: false,
  masterMD: '',
  editorContent: '',
  mode: 'explain',
  hasDemo: false,
  selected: [],
  editorOpen: typeof window !== 'undefined' && window.innerWidth >= 768,
  documents: [],
  documentsLoaded: false,
  courseId: null,
  subjectLabel: null,
  /** One-shot launch from dashboard / search: { mode, draftPrompt, conceptLabel, conceptId } */
  pendingLaunch: null,
  /** Draft prompt survives StudentLibrary remount until composer applies it (GuidedActionCard-style seed). */
  pendingDraftPrompt: '',
  /** Concept metadata kept until first send after a concept launch (practice targeting). */
  pendingLaunchMeta: null,
};
