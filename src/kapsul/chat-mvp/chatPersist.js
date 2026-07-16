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
  /** One-shot launch from dashboard / search: { mode, draftPrompt, conceptLabel } */
  pendingLaunch: null,
};
