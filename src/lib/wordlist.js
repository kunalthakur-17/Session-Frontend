// 256 distinct, easy-to-type words (1 byte of entropy per word).
// 16 random words encode a full 128-bit secret seed for deterministic account recovery.
export const WORDLIST = [
  'able', 'acid', 'acorn', 'actor', 'aged', 'alarm', 'album', 'alert',
  'amber', 'angel', 'angle', 'ankle', 'apple', 'apron', 'arch', 'arena',
  'arrow', 'atlas', 'atom', 'attic', 'audio', 'avoid', 'awake', 'badge',
  'baker', 'basic', 'basin', 'beach', 'beard', 'beast', 'bench', 'berry',
  'bike', 'birch', 'blade', 'blank', 'blast', 'blaze', 'blink', 'block',
  'bloom', 'board', 'bonus', 'booth', 'bound', 'brain', 'brand', 'brass',
  'brave', 'bread', 'brick', 'brief', 'brink', 'broad', 'brook', 'brush',
  'build', 'burst', 'cabin', 'cable', 'cactus', 'camel', 'canal', 'candy',
  'cargo', 'carve', 'cause', 'cedar', 'chain', 'chair', 'chalk', 'charm',
  'chart', 'chase', 'cheap', 'chess', 'chief', 'child', 'chill', 'choir',
  'cider', 'cigar', 'civic', 'claim', 'clamp', 'class', 'clean', 'clear',
  'clerk', 'click', 'cliff', 'climb', 'clock', 'cloud', 'clover', 'coach',
  'coast', 'cobra', 'cocoa', 'comet', 'comic', 'coral', 'couch', 'count',
  'court', 'craft', 'crane', 'crisp', 'cross', 'crown', 'crush', 'crust',
  'curve', 'cycle', 'daily', 'dance', 'delta', 'depth', 'derby', 'desk',
  'dial', 'diary', 'digit', 'diner', 'disco', 'ditch', 'diver', 'dodge',
  'donut', 'draft', 'drain', 'drama', 'drawn', 'dream', 'drift', 'drill',
  'drive', 'drone', 'drops', 'drum', 'dusk', 'eager', 'eagle', 'earth',
  'easel', 'echo', 'edge', 'ember', 'empty', 'entry', 'epoch', 'equal',
  'equip', 'exact', 'extra', 'fable', 'facet', 'faint', 'faith', 'fancy',
  'feast', 'fence', 'ferry', 'fetch', 'fever', 'fiber', 'field', 'final',
  'finch', 'flame', 'flash', 'flask', 'fleet', 'float', 'flock', 'floor',
  'flour', 'fluid', 'flute', 'focus', 'forge', 'fort', 'forum', 'fossil',
  'frame', 'fresh', 'frost', 'fruit', 'fungi', 'giant', 'given', 'glade',
  'glare', 'glass', 'glide', 'globe', 'gloom', 'gloss', 'glove', 'gold',
  'grace', 'grade', 'grain', 'grand', 'grape', 'graph', 'grass', 'gravel',
  'green', 'grief', 'grill', 'grind', 'groan', 'groom', 'group', 'grove',
  'guard', 'guess', 'guest', 'guide', 'guild', 'habit', 'harbor', 'harvest',
  'haven', 'hazel', 'heart', 'heavy', 'hedge', 'helix', 'heron', 'hinge',
  'hobby', 'honey', 'honor', 'horse', 'hotel', 'hound', 'house', 'hover',
  'humid', 'humor', 'hurry', 'icicle', 'ideal', 'image', 'index', 'indigo',
  'inner', 'input', 'irony', 'island', 'ivory', 'jacket', 'jester', 'jewel',
];

if (WORDLIST.length !== 256) {
  throw new Error(`WORDLIST must have 256 words, got ${WORDLIST.length}`);
}

export const WORD_INDEX = new Map(WORDLIST.map((word, idx) => [word, idx]));
