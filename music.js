// Keep a single audio element through the guide and consecutive rounds.
export function makeMusic(track, onBlocked) {
  track.loop = true;
  track.preload = 'none';
  let started = false, paused = false, wanted = false, revision = 0;
  function sync(settings, hidden = document.hidden) {
    track.volume = Math.min(1,settings.volume * settings.musicVolume);
    const next = started && !hidden && !paused && settings.bgm && !settings.mute && track.volume > 0;
    if(next===wanted) return;
    wanted=next;
    const request=++revision;
    if (!wanted) {track.pause();return;}
    track.play().catch(()=>{
      if (revision!==request) return;
      wanted=false;
      onBlocked();
    });
  }
  return {
    sync,
    enter(settings) {started=true;paused=false;sync(settings);},
    leave(settings) {started=false;sync(settings);},
    pause(settings) {paused=true;sync(settings);},
    resume(settings) {paused=false;sync(settings);}
  };
}
