// The one place the version lives. Bump it to ship an update: the app shows it and
// sw.js names its offline cache after it. Plain script (no export) because the
// service worker loads it with importScripts and the app with import.
self.TENFOLD_VERSION = '1.0.0';
