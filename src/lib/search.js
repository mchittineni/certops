/** Split once per search. A blank query skips filtering altogether. */
export function searchMatcher(query) {
  const words = query.toLowerCase().match(/\S+/g);
  if (!words) return null;
  return text => {
    const lower = text.toLowerCase();
    return words.every(word => lower.includes(word));
  };
}
