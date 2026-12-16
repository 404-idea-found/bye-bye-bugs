// Count recent, intentional attempts only. Motion and camera frames alone
// are not evidence that a player is struggling.
export function createAssistance(show) {
  const suggested = new Set();
  let next = 10, until = 0, attempts = [], successes = [];
  function dismiss() {
    if (until) show(null);
    until = 0;
  }
  function attempt(age) {
    if (age - (attempts.at(-1) ?? -1) > .2) attempts.push(age);
    attempts = attempts.filter(t => age - t <= 16);
  }
  function caught(age) {
    successes.push(age);
    successes = successes.filter(t => age - t <= 16);
    dismiss();
  }
  function tick(age, stats, powers, bugs, width, height, goal, duration) {
    if (until && age >= until) dismiss();
    if (age < next || suggested.size >= 3 || age >= duration-3 ||
        stats.score >= goal || powers.net || powers.freeze > age || powers.swarm > age ||
        !attempts.length || age - attempts.at(-1) > 2.5) return;
    const recent = attempts.filter(t => age-t <= 16);
    if (recent.length < 3 || age-recent[0] < 3) return;
    const hits = successes.filter(t => age-t <= 16).length;
    const available = key => powers[key] === null && !suggested.has(key);
    let choice;
    if (!stats.caught && available('freeze')) choice = 'freeze';
    else if (duration-age <= 20 && stats.score < goal * .7) {
      const clustered = bugs.some(center => bugs.filter(b =>
        Math.abs(b.x-center.x) <= width/4 && Math.abs(b.y-center.y) <= height/4).length >= 3);
      const options = clustered ? ['net','freeze'] : ['freeze','net'];
      if (hits >= 4 && stats.mosquito >= 2 && hits >= recent.length/2) options.push('swarm');
      choice = options.find(available);
    } else if (age >= 16 && age-recent[0] >= 8 && hits <= 2 && recent.length >= 5 && available('net')) {
      choice = 'net';
    }
    if (!choice) return;
    suggested.add(choice);
    show(choice);
    next = age + 12;
    until = age + 4;
  }
  function interrupt() { attempts = []; successes = []; dismiss(); }
  return {attempt, caught, tick, dismiss, interrupt};
}
