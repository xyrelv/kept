// Popular subscriptions with typical US list prices (approximate; users can edit).
// Last reviewed: 2026-12. Keep this list current — prices change often.
export const SUBS_DB = [
  ['Netflix Standard with ads', 7.99, 'monthly', 'Video'], ['Netflix Standard', 17.99, 'monthly', 'Video'], ['Netflix Premium', 24.99, 'monthly', 'Video'],
  ['Disney+ (with ads)', 9.99, 'monthly', 'Video'], ['Disney+ Premium', 15.99, 'monthly', 'Video'],
  ['Max Basic with ads', 9.99, 'monthly', 'Video'], ['Max Standard', 16.99, 'monthly', 'Video'],
  ['Hulu (with ads)', 9.99, 'monthly', 'Video'], ['Prime Video', 8.99, 'monthly', 'Video'], ['Amazon Prime', 14.99, 'monthly', 'Shopping'],
  ['Apple TV+', 12.99, 'monthly', 'Video'], ['Paramount+ Essential', 7.99, 'monthly', 'Video'], ['Peacock Premium', 10.99, 'monthly', 'Video'],
  ['YouTube Premium', 13.99, 'monthly', 'Video'], ['YouTube Premium Student', 7.99, 'monthly', 'Video'], ['Crunchyroll Fan', 7.99, 'monthly', 'Video'],
  ['Twitch Turbo', 11.99, 'monthly', 'Video'],
  ['Spotify Premium Individual', 11.99, 'monthly', 'Music'], ['Spotify Premium Student', 5.99, 'monthly', 'Music'], ['Spotify Premium Duo', 16.99, 'monthly', 'Music'],
  ['Apple Music', 10.99, 'monthly', 'Music'], ['Apple Music Student', 5.99, 'monthly', 'Music'], ['Amazon Music Unlimited', 10.99, 'monthly', 'Music'],
  ['Tidal', 10.99, 'monthly', 'Music'], ['Deezer Premium', 11.99, 'monthly', 'Music'], ['SoundCloud Go+', 10.99, 'monthly', 'Music'],
  ['Audible Premium Plus', 14.95, 'monthly', 'Books'], ['Kindle Unlimited', 11.99, 'monthly', 'Books'],
  ['Apple One Individual', 19.95, 'monthly', 'Bundle'], ['iCloud+ 50 GB', 0.99, 'monthly', 'Storage'], ['iCloud+ 200 GB', 2.99, 'monthly', 'Storage'],
  ['iCloud+ 2 TB', 9.99, 'monthly', 'Storage'], ['Google One 100 GB', 1.99, 'monthly', 'Storage'], ['Google One 2 TB', 9.99, 'monthly', 'Storage'],
  ['Dropbox Plus', 11.99, 'monthly', 'Storage'], ['Microsoft 365 Personal', 9.99, 'monthly', 'Productivity'], ['Microsoft 365 Family', 12.99, 'monthly', 'Productivity'],
  ['Notion Plus', 12, 'monthly', 'Productivity'], ['Canva Pro', 14.99, 'monthly', 'Productivity'], ['Adobe Creative Cloud All Apps', 69.99, 'monthly', 'Productivity'],
  ['Adobe Photoshop', 22.99, 'monthly', 'Productivity'], ['Grammarly Premium', 30, 'monthly', 'Productivity'],
  ['ChatGPT Plus', 20, 'monthly', 'AI'], ['Claude Pro', 20, 'monthly', 'AI'], ['Gemini (Google AI Pro)', 19.99, 'monthly', 'AI'], ['Perplexity Pro', 20, 'monthly', 'AI'],
  ['GitHub Copilot Pro', 10, 'monthly', 'AI'],
  ['Xbox Game Pass Ultimate', 29.99, 'monthly', 'Gaming'], ['PlayStation Plus Essential', 9.99, 'monthly', 'Gaming'], ['Nintendo Switch Online', 19.99, 'yearly', 'Gaming'],
  ['Discord Nitro', 9.99, 'monthly', 'Gaming'], ['EA Play', 5.99, 'monthly', 'Gaming'],
  ['Duolingo Super', 12.99, 'monthly', 'Learning'], ['Babbel', 17.95, 'monthly', 'Learning'], ['Coursera Plus', 59, 'monthly', 'Learning'],
  ['Headspace', 12.99, 'monthly', 'Health'], ['Calm', 69.99, 'yearly', 'Health'], ['Strava', 11.99, 'monthly', 'Health'],
  ['Peloton App One', 15.99, 'monthly', 'Health'], ['Gym membership', 35, 'monthly', 'Health'],
  ['NordVPN', 12.99, 'monthly', 'Security'], ['ExpressVPN', 12.95, 'monthly', 'Security'], ['1Password', 2.99, 'monthly', 'Security'], ['Bitwarden Premium', 10, 'yearly', 'Security'],
  ['LinkedIn Premium Career', 39.99, 'monthly', 'Career'], ['Tinder Plus', 24.99, 'monthly', 'Dating'], ['Bumble Premium', 39.99, 'monthly', 'Dating'], ['Hinge+', 32.99, 'monthly', 'Dating'],
  ['Uber One', 9.99, 'monthly', 'Delivery'], ['DoorDash DashPass', 9.99, 'monthly', 'Delivery'], ['Instacart+', 9.99, 'monthly', 'Delivery'],
  ['New York Times', 25, 'monthly', 'News'], ['Medium', 5, 'monthly', 'News'], ['Patreon (creator)', 5, 'monthly', 'Creators'],
  ['X Premium', 8, 'monthly', 'Social'], ['Snapchat+', 3.99, 'monthly', 'Social'], ['Phone plan', 40, 'monthly', 'Bills'], ['Internet', 50, 'monthly', 'Bills'],
].map(([name, price, cycle, cat]) => ({ name, price, cycle, cat }));

export function searchSubs(q, limit = 5) {
  const n = q.trim().toLowerCase();
  if (!n) return [];
  const starts = SUBS_DB.filter((s) => s.name.toLowerCase().startsWith(n));
  const words = SUBS_DB.filter((s) => !starts.includes(s) && s.name.toLowerCase().split(/[\s(+]+/).some((w) => w.startsWith(n)));
  const any = SUBS_DB.filter((s) => !starts.includes(s) && !words.includes(s) && s.name.toLowerCase().includes(n));
  return [...starts, ...words, ...any].slice(0, limit);
}
