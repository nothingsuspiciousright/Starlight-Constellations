// Public-domain original verse. Local display only; never part of the chat or API payload.
export const poems=Object.freeze([
  {
    "author": "W. B. Yeats",
    "title": "No Second Troy",
    "source": "https://poets.org/poem/no-second-troy",
    "lines": [
      "Why, what could she have done being what she is?",
      "Was there another Troy for her to burn?"
    ]
  },
  {
    "author": "W. B. Yeats",
    "title": "The Stolen Child",
    "source": "https://poets.org/poem/stolen-child",
    "lines": [
      "Come away, O human child!",
      "To the waters and the wild",
      "With a faery, hand in hand,",
      "For the world's more full of weeping than you can understand."
    ]
  },
  {
    "author": "W. B. Yeats",
    "title": "He Wishes for the Cloths of Heaven",
    "source": "https://yeats.ie/poems/he-wishes-for-the-cloths-of-heaven/",
    "lines": [
      "I have spread my dreams under your feet;",
      "Tread softly because you tread on my dreams."
    ]
  },
  {
    "author": "W. B. Yeats",
    "title": "The Song of Wandering Aengus",
    "source": "https://poets.org/poem/song-wandering-aengus/print",
    "lines": [
      "The silver apples of the moon,",
      "The golden apples of the sun."
    ]
  },
  {
    "author": "W. B. Yeats",
    "title": "The Lake Isle of Innisfree",
    "source": "https://www.poetryfoundation.org/poems/43281/the-lake-isle-of-innisfree",
    "lines": [
      "While I stand on the roadway, or on the pavements grey,",
      "I hear it in the deep heart’s core."
    ]
  },
  {
    "author": "W. B. Yeats",
    "title": "When You Are Old",
    "source": "https://poets.org/poem/when-you-are-old/print",
    "lines": [
      "When you are old and grey and full of sleep,",
      "And nodding by the fire, take down this book,"
    ]
  },
  {
    "author": "W. B. Yeats",
    "title": "The Wild Swans at Coole",
    "source": "https://www.poetryfoundation.org/poems/43288/the-wild-swans-at-coole",
    "lines": [
      "Their hearts have not grown old;",
      "Passion or conquest, wander where they will,",
      "Attend upon them still."
    ]
  },
  {
    "author": "W. B. Yeats",
    "title": "The Second Coming",
    "source": "https://www.poetryfoundation.org/poems/43290/the-second-coming",
    "lines": [
      "Turning and turning in the widening gyre",
      "The falcon cannot hear the falconer;",
      "Things fall apart; the centre cannot hold;"
    ]
  },
  {
    "author": "William Blake",
    "title": "The Tyger",
    "source": "https://poets.org/poem/tyger/print",
    "lines": [
      "Tyger Tyger, burning bright,",
      "In the forests of the night;",
      "What immortal hand or eye,",
      "Could frame thy fearful symmetry?"
    ]
  },
  {
    "author": "William Blake",
    "title": "The Lamb",
    "source": "https://poets.org/poem/lamb/print",
    "lines": [
      "Little Lamb who made thee",
      "Dost thou know who made thee"
    ]
  },
  {
    "author": "William Blake",
    "title": "Auguries of Innocence",
    "source": "https://www.poetryfoundation.org/poems/43650/auguries-of-innocence",
    "lines": [
      "To see a World in a Grain of Sand",
      "And a Heaven in a Wild Flower",
      "Hold Infinity in the palm of your hand",
      "And Eternity in an hour"
    ]
  },
  {
    "author": "William Blake",
    "title": "The Sick Rose",
    "source": "https://poets.org/poem/sick-rose",
    "lines": [
      "O Rose thou art sick.",
      "The invisible worm,",
      "That flies in the night",
      "In the howling storm:"
    ]
  },
  {
    "author": "William Blake",
    "title": "A Poison Tree",
    "source": "https://poets.org/poem/poison-tree",
    "lines": [
      "And it grew both day and night,",
      "Till it bore an apple bright."
    ]
  },
  {
    "author": "William Blake",
    "title": "The Garden of Love",
    "source": "https://blake.lib.asu.edu/html/sicontents.html",
    "lines": [
      "And the gates of this Chapel were shut,",
      "And ‘Thou shalt not’ writ over the door;"
    ]
  },
  {
    "author": "William Blake",
    "title": "London",
    "source": "https://poets.org/poem/london",
    "lines": [
      "In every cry of every Man,",
      "In every Infants cry of fear,",
      "In every voice: in every ban,",
      "The mind-forg’d manacles I hear"
    ]
  }
]);

let lastStart=-1;
export function createVerseSequence(random=Math.random){
 let start=Math.floor(random()*poems.length)%poems.length;
 if(start===lastStart)start=(start+1)%poems.length;
 lastStart=start;
 let poem=start,line=0;
 return {current(){const p=poems[poem];return {text:p.lines[line],author:p.author,title:p.title}},advance(){if(++line>=poems[poem].lines.length){line=0;poem=(poem+1)%poems.length}return this.current()}};
}
export function showPoeticWait(row){return row?.role==='assistant'&&row.poeticWaiting===true&&!row.failure}
export function mountPoeticWait(sequence,doc=document){
 const box=doc.createElement('div');box.className='poetic-wait';box.hidden=true;box.lang='en';box.setAttribute('aria-hidden','true');
 const verse=doc.createElement('div');verse.className='poetic-wait-verse';
 const line=doc.createElement('span');line.className='poetic-wait-line';
 const credit=doc.createElement('small');credit.className='poetic-wait-credit';
 verse.append(line,credit);
 // The invisible sizing layer reserves the largest wrapped quote + credit at
 // the actual available width. No resize or reflow of the chat on each verse.
 const reserve=doc.createElement('div');reserve.className='poetic-wait-reserve';
 for(const poem of poems)for(const text of poem.lines){
  const sample=doc.createElement('div');sample.className='poetic-wait-sample';
  const words=doc.createElement('span');words.className='poetic-wait-sample-line';words.textContent=text;
  const author=doc.createElement('small');author.className='poetic-wait-sample-credit';author.textContent=poem.author+' · '+poem.title;
  sample.append(words,author);reserve.append(sample);
 }
 box.append(reserve,verse);
 const paint=()=>{const v=sequence.current();line.textContent=v.text;credit.textContent=v.author+' · '+v.title};
 paint();verse.addEventListener('animationiteration',e=>{if(e.target!==verse||box.hidden||!box.isConnected)return;sequence.advance();paint()});
 return box;
}
