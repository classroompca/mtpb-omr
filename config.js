// ====== Settings: fill these after creating the free accounts ======
window.OMR_CONFIG = {
  // Firebase web config (Firebase console → Project settings → Your apps → Web app). Leave apiKey empty = demo mode (no login, nothing saved).
  firebase: { apiKey: 'AIzaSyB4m8ysZSBqpZAGFBjMiuSbpnIAPIdKFX0', authDomain: 'mtpb-omr.firebaseapp.com', projectId: 'mtpb-omr', appId: '1:878302230856:web:a7ca21d8f2c2c8a93a1b7d' },
  // Apps Script web-app URL (ends with /exec). Empty = results are not saved.
  sheetUrl: 'https://script.google.com/macros/s/AKfycbwXXHmQDTfBGzDzXkMlxaN4DaWPSBcUJ_WwBuIyC280ClPYVYy1rOL_gTlpLTxl29133g/exec',
  // Which tests can be checked now. Test numbers as in the book's সূচিপত্র.
  enabled: { C: [1, 2, 3], P: [] },
  keepDays: 30
};
