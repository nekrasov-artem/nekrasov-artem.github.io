/* Add only existing, publication-approved files. See docs/VIDEO_GUIDE.md.
   Example schema (not active media):
   { id, title, description, poster, sources: [{src, type}], captions: [{src, srclang, label}] }
   No src is requested until the visitor presses Play. */
window.PORTFOLIO_VIDEOS = {
  ktm: { title: 'Keys To Moscow', videos: [] },
  colife: { title: 'Colife', videos: [] },
  production: { title: 'Продакшн', videos: [] }
};
