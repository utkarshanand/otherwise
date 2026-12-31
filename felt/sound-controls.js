/* Sound-shaping language follows the actual controls in synth.js. Audio and saved values are unchanged. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.FeltSoundControls=api;
})(globalThis,function(){
  'use strict';
  const control=(label,low,high,help)=>Object.freeze({label,low,high,help});
  const echo=control('Echo','Dry','Repeating','Add quieter, tempo-synced repeats after the original sound.');
  const voices={
    soft:{
      0:control('Tone character','Smooth','Gritty','Move from round sine tones through triangle waves to a rougher, buzzy saw sound.'),
      1:control('Tuning spread','Centered','Shimmering','Separate the two oscillator pitches slightly for a fuller, gently beating tone.'),
      2:control('Brightness','Muffled','Clear','Let more high frequencies through for a brighter, more defined sound.'),
      4:control('Tone movement','Still','Sweeping','Make the brightness sweep faster and more deeply while a note sounds.'),
      5:echo
    },
    harmonium:{
      0:control('Reed blend','Single reed','Two reeds','Blend the second reed into the first for a richer, more layered tone.'),
      1:control('Reed tuning','In tune','Shimmering','Slightly separate the two reeds in pitch for a living, beating sound.'),
      2:control('Reed brightness','Mellow','Buzzy','Open up the upper harmonics to hear more of the reed’s buzz.'),
      4:control('Bellows movement','Steady','Breathing','Let air pressure rise and fall as you hold a key.'),
      5:echo
    },
    ghost:{
      0:control('Strike character','Round','Metallic','Bring out the bell-like metallic tines heard when a note begins.'),
      1:control('Pitch wobble','Steady','Wavering','Let the pitch drift gently, as if the keys were slightly imperfect.'),
      2:control('Brightness','Soft','Bright','Reveal more of the higher harmonics for a clearer electric-key sound.'),
      4:control('Wobble speed','Slow','Fast','Change the speed of pitch movement. Increase Pitch wobble to hear this.'),
      5:echo
    },
    'piano-original':{
      0:control('Key strike','Soft','Defined','Make the upper string harmonics more pronounced at the start of a note.'),
      1:control('Tuning','Slightly low','Slightly high','Shift the string pitch a little below or above normal tuning; paired strings shift too.'),
      2:control('String brightness','Mellow','Bright','Change the balance of upper string harmonics to make the piano sparkle.'),
      4:control('Body & ring','Light, short','Full, long','Add low body and let the vibrating string harmonics linger longer.'),
      5:echo
    },
    piano:{
      0:control('Hammer edge','Rounded','Crisp','Let more of the high frequencies through during the initial strike.'),
      1:control('Tuning','Slightly low','Slightly high','Shift the sampled piano pitch a little below or above normal tuning.'),
      2:control('Brightness','Mellow','Bright','Open the filter to reveal more high frequencies in the recorded note.'),
      4:control('Body','Light','Full','Raise the low frequencies for a fuller piano tone.'),
      5:echo
    },
    atmosphere:{
      0:control('Texture strength','Faint','Present','Bring the environmental texture forward without changing the layer volume setting.'),
      1:control('Warmth','Crisp','Dark','Reduce high frequencies for a darker, softer atmosphere.'),
      4:control('Movement','Still','Swelling','Make the texture gently pulse, with faster and deeper movement as you turn it up.'),
      5:echo
    },
    sample:{5:echo}
  };
  const envelope={
    attack:control('Fade in','Immediate','Slow swell','How long the sound takes to reach its initial peak after you start a note.'),
    decay:control('Settle after peak','Quick','Gradual','How long the initial peak takes to settle toward the held loudness.'),
    sustain:control('Held loudness','Quiet','Full','The target loudness while you hold a note. Naturally fading sounds can still grow quieter.'),
    release:control('Fade after release','Short','Long','How long the envelope fades once a note ends.')
  };
  const forInstrument=kind=>voices[kind]||voices.soft;
  return Object.freeze({forInstrument,envelope});
});
