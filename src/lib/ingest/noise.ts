import { fold } from "../text";

const TITLE_PATTERNS: RegExp[] = [
  /^(live|na zywo|relacja live|relacja na zywo)(\s*[:|]|\s+[–—-]\s)/,
  /\b(live updates?|live blog|as it happened|minute[- ]by[- ]minute|relacja na zywo|minuta po minucie|transmisja na zywo|ogladaj na zywo)\b/,
  /[[(]\s*(na zywo|live|relacja)\s*[\])]/,
  /\bquiz\b(?!\s+(shows?|hosts?|programmes?|programs?)\b)|\btest wiedzy\b|\bsprawdz (sie|swoja wiedze)\b/,
  /\bhoroscopes?\b|\bhoroskop\w*\b|\bznaki zodiaku\b/,
  /\b(wordle|crossword|krzyzowka|connections hints?)\b/,
  /^(in pictures|in photos|photos|gallery|galeria|zdjecia|fotorelacja|foto)(\s*[:|]|\s+[–—-]\s)/,
  /[[(]\s*(zdjecia|galeria|foto|fotorelacja|photos|gallery|wideo|video)\s*[\])]/,
  /(\s[–—-]|\|)\s*(zdjecia|galeria|fotorelacja|in pictures)\s*$/,
  /\b(photo gallery|in pictures)\b/,
  /^sponsored(\s*[:|]|\s+[–—-]\s)|\b(sponsored (content|post|article|story)|advertorial|partner content|paid post)\b/,
  /\b(artykul sponsorowany|material sponsorowany|material partnera|material promocyjny|tekst sponsorowany)\b/,
  /[[(]\s*(reklama|ad|sponsored)\s*[\])]/,
  /^(deal|deals|today'?s deals|best deals)(\s*[:|]|\s+[–—-]\s)/,
  /^(the )?best\b.{0,50}\bdeals\b|\bdeals (of the day|right now|we'?ve found)\b/,
  /\b(up to|save|get|take|extra|now)\s+\d{1,2}% off\b|\b\d{1,2}% off (sitewide|everything|select|all|with code)\b|\b(promo|discount|coupon) codes?\b|\bkod(y)? rabatow\w*\b/,
  /^(podcast|watch|video|listen|wideo|posluchaj|obejrzyj)(\s*[:|]|\s+[–—-]\s)/,
  /(\s[–—-]|\|)\s*podcast\b/,
  /\bpodcast\b.{0,40}\b(episode|ep\.?|odcinek|odc\.?)\s*#?\d+/,
  /\b(episode|ep\.?|odcinek|odc\.?)\s*#?\d+\b.{0,40}\bpodcast\b/,
  /\btyp(y|u)? bukmacherski\w*\b|\bkursy bukmacherskie\b|\btyp dnia\b/,
  /\b(betting tips?|best bets?|player props)\b/,
  /\bstock price,? (news,? )?(quote|and history)\b/,
  /\b(odds|picks?|predictions?)\s*(,|and|&)\s*(odds|picks?|predictions?|best bets?)\b/,
];

const URL_PATTERNS: RegExp[] = [/\/(live|liveblog|live-blog|relacja-live|na-zywo)\//, /\/(galeria|gallery|galleries|zdjecia)\//, /\/(sponsored|advertorial)\//];

export function isNoise(item: { title: string; url: string }): boolean {
  const title = fold(item.title);
  if (TITLE_PATTERNS.some((p) => p.test(title))) return true;
  let path: string;
  try {
    path = new URL(item.url).pathname.toLowerCase() + "/";
  } catch {
    return false;
  }
  return URL_PATTERNS.some((p) => p.test(path));
}
