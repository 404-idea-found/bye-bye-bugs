// Codes are case-sensitive. Older automatically generated keys can still sign in.
export const validCode = s => typeof s==='string' && /^(?=.*[a-zA-Z])(?=.*[0-9])[a-zA-Z0-9]{8}$/.test(s);
export const legacyCode = s => typeof s==='string' && /^[a-f0-9]{32}$/.test(s);
export const validName = s => /^[\p{L}\p{N} _-]{1,12}$/u.test(s);

// Previous saves contain only the next playable level and the all-time best.
// Only before a second clear can we safely attribute that best to level one.
export function rankOf({rankLevel,rankScore,level,best}) {
  if(rankLevel!=null) return {rankLevel,rankScore};
  if(!best) return {rankLevel:0,rankScore:0};
  return {rankLevel:Math.max(1,level-1),rankScore:level<=2?best:0};
}
export function betterRank(a,b) {
  const left=rankOf(a),right=rankOf(b);
  return right.rankLevel>left.rankLevel ||
    (right.rankLevel===left.rankLevel && right.rankScore>left.rankScore) ? right : left;
}
