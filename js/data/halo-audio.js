/* Original score assets for the fan prototype, played by the upstream Web Audio
   scheduler. Written from scratch: no Halo/Pokémon melodies or recordings. */
G.MUSIC['halo-command']={
 bpm:86,chords:['Dm','Bb','Gm','C','Dm','F','Eb','A'],
 melody:[{inst:'bell',vel:.6,bars:[
  'D5:2 -:6 F5:2 -:6','A4:4 -:4 Bb4:4 -:4','G4:2 -:6 D5:4 -:4','E5:3 G5:3 -:10',
  'D5:2 -:2 A4:2 -:2 F5:4 -:4','C5:3 A4:3 -:10','Bb4:4 -:4 G4:4 -:4','C#5:2 E5:2 -:12']}],
 parts:[{inst:'pad',octave:3,vel:.9,pattern:'C---------------'},{inst:'bass',octave:2,vel:.48,pattern:'R-------F-------'},{inst:'pluck',octave:4,vel:.35,pattern:'0...2...1...3...'}],
 drums:{kick:'o.......o.......',hat:'....o.......o...'}
};
G.MUSIC['halo-field']={
 bpm:128,chords:['Em','Em','C','D','Am','Em','F','B'],
 melody:[{inst:'lead',vel:.55,bars:[
 'E4:2 -:2 B4:2 E5:2 -:4 G4:2 -:2','B4:2 -:2 G4:2 -:2 F#4:4 E4:4','G4:2 -:2 E4:2 C4:2 E4:4 -:4','A4:4 D5:2 -:2 F#4:4 -:4',
 'A4:2 E5:2 -:4 C5:2 B4:2 A4:4','G4:4 B4:2 E5:2 -:8','F4:3 A4:3 C5:2 -:8','F#4:2 B4:2 D#5:2 -:10']}],
 parts:[{inst:'bass',octave:2,vel:.92,pattern:'R.R..R.F.R.R.F.O'},{inst:'pad',octave:3,vel:.53,pattern:'C-------C-------'},{inst:'pluck',octave:3,vel:.52,pattern:'0.2.0.1.0.2.3.1.'}],
 drums:{kick:'X.....x.X..x....',snare:'....X.......X...',hat:'x.o.x.o.x.o.x.o.'}
};
G.MUSIC.boss=G.MUSIC['halo-field'];
G.BIOME_MUSIC=['halo-field','halo-field','halo-field'];
