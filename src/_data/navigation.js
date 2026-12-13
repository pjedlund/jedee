export default {
  // The main menu, in the order it shows. Each entry:
  //   text       — visible name
  //   url        — section archive URL
  //   icon       — Phosphor fill glyph in src/assets/svg/posts/
  //   collection — collection key, for the per-type count (jams: URL /jams/, key `jam`)
  postTypes: [
    {text: 'Articles', url: '/articles/', icon: 'newspaper', collection: 'article'},
    {text: 'Notes', url: '/notes/', icon: 'pencil', collection: 'note'},
    {text: 'Reading', url: '/reading/', icon: 'book-open', collection: 'reading'},
    {text: 'Watching', url: '/watching/', icon: 'film', collection: 'watching'},
    {text: 'Jams', url: '/jams/', icon: 'music', collection: 'jam'},
    {text: 'Photos', url: '/photos/', icon: 'camera', collection: 'photo'},
    {text: 'Recipes', url: '/recipes/', icon: 'chef-hat', collection: 'recipe'},
    {text: 'Events', url: '/events/', icon: 'ticket', collection: 'event'},
    {text: 'Bookmarks', url: '/bookmarks/', icon: 'bookmark', collection: 'bookmark'},
    {text: 'Replies', url: '/replies/', icon: 'reply', collection: 'reply'},
    {text: 'Reposts', url: '/reposts/', icon: 'repeat-2', collection: 'repost'},
    {text: 'Likes', url: '/likes/', icon: 'heart', collection: 'like'},
    {text: 'RSVPs', url: '/rsvps/', icon: 'calendar-check', collection: 'rsvp'},
    {text: 'Audio', url: '/audio/', icon: 'mic', collection: 'audio'},
    {text: 'Videos', url: '/videos/', icon: 'video', collection: 'video'},
    {text: 'Activities', url: '/activities/', icon: 'activity', collection: 'activity'}
  ],
  // Footer nav. Now joins it once the page exists.
  bottom: [
    {
      text: 'Design System',
      url: '/design-system/'
    },
    {
      text: 'Imprint',
      url: '/imprint/'
    },
    {
      text: 'Privacy',
      url: '/privacy/'
    },
    {
      text: 'Accessibility',
      url: '/accessibility/'
    }
  ]
};
