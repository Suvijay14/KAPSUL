/** Survives StudentLibrary unmount when switching sidebar screens. */
export const chatPersist = {
  sessionId: null,
  mode: 'explain',
  hasDemo: true,
  selected: [],
  editorOpen: typeof window !== 'undefined' && window.innerWidth >= 768,
  documentsLoaded: false,
};
