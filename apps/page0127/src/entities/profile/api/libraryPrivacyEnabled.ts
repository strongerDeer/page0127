import 'server-only';

/** Enable after confirming legacy public room-snapshot URLs no longer serve cached photos. */
export const isLibraryPrivacyEnabled = () => process.env.LIBRARY_PRIVACY_ENABLED === '1';
