import type { Game } from './game';
import type { PersonId } from './people';
import { STEPS } from './story';
import type { Script } from './talk';

/** What people say after the bus: the four from the depot, and the three from 3B once they are on the road. */
const step = (g: Game) => STEPS[g.step].id;
const from = (g: Game, id: string) => g.step >= STEPS.findIndex((k) => k.id === id);
const hurt = (g: Game) => g.player.health < g.player.maxHealth;
const treated = (g: Game) => `nurse:treated:${step(g)}`;

export const NEWCOMERS: Record<'driver' | 'mechanic' | 'conductor' | 'cleaner', Script> = {
  driver: {
    name: 'Nena',
    meet: () => ['Hi. Nena. Sorry about the driving, there was a guy on the windshield for half of it.'],
    remarks: [
      { id: 'fuse', when: (g) => g.items.has('fuse') && !from(g, 'hold'), say: 'You found one? Great. The panel\'s in the control room, that\'s the door next to the gate that\'s stuck.' },
      { id: 'water', when: (g) => from(g, 'harbour'), say: 'So this is as far as the bus goes. The bridge is blocked, I can see it from here.' },
    ],
    hello: ['Hey. We good?', 'I\'m not leaving anybody behind, don\'t worry.', 'Yeah, what\'s up?'],
    asides: [],
    topics: [
      { text: 'What do we do now?', to: 'gate', again: 'gateAgain' },
      { text: 'Who are these people?', to: 'who', again: 'whoAgain' },
      { text: 'How long have you been driving?', to: 'self', again: 'selfAgain' },
    ],
    bye: 'Okay.',
    nodes: {
      gate: { say: (g) => from(g, 'harbour')
        ? ['There\'s a ferry that still runs. My cousin works on it. He only comes in if somebody gives him a signal.', 'We need a flare. They keep them in the customs shed, straight up through the containers.']
        : ['We drove in the back, and the front gate won\'t open. No power on it, the fuse is gone.', 'There should be spare ones in the workshop. That\'s the last door, by the gate we came in. I\'d go, but I heard something in there.'] },
      gateAgain: { say: (g) => [from(g, 'harbour') ? 'Get a flare from the customs shed, then fire it from the tower on the jetty.'
        : g.items.has('fuse') ? 'Put the fuse in the panel. It\'s in the control room.' : 'Fuse from the workshop, then the panel in the control room. Then we\'re out of here.'] },
      who: { say: (g) => from(g, 'gate') ? ['Ben was the mechanic. Carlo sold the tickets. I worked with them for six years.', 'I don\'t want to talk about it right now.']
        : ['They all work here. Ben fixes the buses, Carlo does tickets, and Joy cleans.', 'Ben\'s been acting weird since this morning. He says he\'s just tired.'] },
      whoAgain: { say: (g) => [from(g, 'gate') ? 'Please. Not now.' : 'Ben, Carlo and Joy. They\'re in the canteen.'] },
      self: { say: ['Eleven years on the number 9. I used to complain about the traffic.'] },
      selfAgain: { say: ['Eleven years. I\'m going to be so bad at having a day off.'] },
    },
  },
  mechanic: {
    name: 'Ben',
    meet: () => ['Oh. Hey. I\'m Ben, I fix the buses.', 'Don\'t mind me, I\'m just tired.'],
    remarks: [],
    hello: ['Hey.', 'Sorry, what?', 'It\'s hot in here, right? No? Okay.'],
    asides: [],
    topics: [
      { text: 'What happened to your arm?', to: 'arm', again: 'armAgain' },
      { text: 'Where can I find a fuse?', to: 'fuse', again: 'fuseAgain' },
      { text: 'You don\'t look good.', to: 'sick', again: 'sickAgain' },
    ],
    bye: 'Get some rest.',
    nodes: {
      arm: { say: ['This? Cut it on a fan belt. It\'s nothing.', 'Don\'t tell Joy, she\'ll make a big deal out of it.'] },
      armAgain: { say: ['I said it\'s nothing, okay?'] },
      fuse: { say: ['Workshop, at the back. On the bench by the wall.', 'Careful in there. I locked a couple of them in. That\'s how I, uh... never mind.'] },
      fuseAgain: { say: ['On the bench at the back of the workshop.'] },
      sick: { say: ['I\'m fine. I just need to sit down for a minute.'] },
      sickAgain: { say: ['I\'m fine.'] },
    },
  },
  conductor: {
    name: 'Carlo',
    meet: () => ['Hey, you\'re from the bus! I\'m Carlo.', 'Is it true you guys came from Marrow Court? We heard shooting from there for two days.'],
    remarks: [],
    hello: ['Hey!', 'Are we leaving yet?', 'I packed already. It\'s one bag.'],
    asides: [],
    topics: [
      { text: 'Is Ben okay?', to: 'ben', again: 'benAgain' },
      { text: 'Anything useful in here?', to: 'loot', again: 'lootAgain' },
      { text: 'How did you end up here?', to: 'self', again: 'selfAgain' },
    ],
    bye: 'See you on the bus.',
    nodes: {
      ben: { say: ['I don\'t know. He\'s sweating a lot and he won\'t let anyone look at his arm.', 'I\'ll keep an eye on him.'] },
      benAgain: { say: ['I\'ll stay with him, don\'t worry.'] },
      loot: { say: ['There\'s an axe in the locker room, on the wall. And there are some bottles on the counter here. They burn really well.'] },
      lootAgain: { say: ['The axe is in the locker room. The bottles are here on the counter.'] },
      self: { say: ['I was just covering a shift for somebody. One day! I\'m not even supposed to be here.'] },
      selfAgain: { say: ['Covering a shift. Never again.'] },
    },
  },
  cleaner: {
    name: 'Joy',
    meet: (g) => [...(from(g, 'gate') ? ['I\'m Joy. Sorry, I can\'t... just give me a minute.'] : ['Hello, dear. I\'m Joy. You look terrible, do you want some tea?', 'It\'s cold. We only have cold tea.'])],
    remarks: [{ id: 'after', when: (g) => from(g, 'gate'), say: 'I knew it was a bite. I knew it, and I didn\'t say anything.' }],
    hello: ['Hello, dear.', 'Careful, the floor\'s wet. Force of habit.', 'Are you eating enough?'],
    asides: [],
    topics: [
      { text: 'Are you alright?', to: 'ok', again: 'okAgain' },
      { text: 'What\'s it like out there?', to: 'out', again: 'outAgain' },
      { text: 'Do you have family?', to: 'self', again: 'selfAgain' },
    ],
    bye: 'Take care, Joy.',
    nodes: {
      ok: { say: (g) => from(g, 'gate') ? ['No. But I\'ll get on the bus, don\'t worry about me.'] : ['Me, I\'m fine. I\'m worried about Ben. He won\'t eat, and he keeps holding that arm.'] },
      okAgain: { say: ['I\'ll be fine, dear.'] },
      out: { say: ['There\'s a thin one that screams. When she screams, all of them come running.', 'If you see her, get her first.'] },
      outAgain: { say: ['Watch out for the one that screams.'] },
      self: { say: ['Two boys. They\'re both on the island already. That\'s why I need this ferry to be real.'] },
      selfAgain: { say: ['My two boys, yes. They\'re waiting for me.'] },
    },
  },
};

/** The three from 3B, from the depot on. Their first meeting is behind them, except in a run that skipped it. */
export const LATER: Partial<Record<PersonId, Script>> = {
  nurse: {
    name: 'Ines',
    meet: () => ['Hey. I\'m Ines, I\'m a nurse. If you get hurt, come to me.'],
    remarks: [
      { id: 'ben', when: (g) => step(g) === 'gate', say: 'He hid it from us. If he\'d just told me... I don\'t know. Maybe nothing.' },
      { id: 'okafor', when: (g) => from(g, 'leave') && !from(g, 'goodbye'), say: 'Mr. Okafor got bitten. I cleaned it. I don\'t know what else to do, nobody knows how this works.' },
      { id: 'gone', when: (g) => from(g, 'beacon'), say: 'Don\'t say anything, or I\'ll start crying. Let\'s just go.' },
    ],
    hello: ['You okay?', 'Hey. Hold still, let me look at you. Okay, good.', 'Stay close, alright?'],
    asides: [{ text: 'Can you look at this?', to: 'treat', when: (g) => hurt(g) && !g.said.has(treated(g)) }],
    topics: [
      { text: 'What do you think of this place?', to: 'place', again: 'placeAgain' },
      { text: 'Can anybody get better from a bite?', to: 'bite', again: 'biteAgain' },
      { text: 'What will you do after this?', to: 'after', again: 'afterAgain' },
    ],
    bye: 'Let\'s keep moving.',
    nodes: {
      treat: { say: ['Come here. Yeah, that needs a bandage.', 'There. Better?'], run: (g) => { g.said.add(treated(g)); g.treat(); } },
      place: { say: (g) => from(g, 'harbour') ? ['It\'s too open. I don\'t like it. Let\'s find the flare and get out.'] : ['It\'s warm, at least. But that mechanic\'s not well. I asked to see his arm and he walked off.'] },
      placeAgain: { say: ['I\'ll like it more when we\'re leaving.'] },
      bite: { say: ['I\'ve seen four people get bitten. It took between an hour and a day.', 'So no. I haven\'t seen anyone get better.'] },
      biteAgain: { say: ['No. I\'m sorry.'] },
      after: { say: ['Sleep. Then a shower. Then sleep again.'] },
      afterAgain: { say: ['Sleep. I\'m not joking.'] },
    },
  },
  student: {
    name: 'Theo',
    meet: () => ['Hi, I\'m Theo. I do the radio. And the slingshot, now.'],
    remarks: [
      { id: 'ben', when: (g) => step(g) === 'gate', say: 'I was talking to Carlo like ten minutes ago. He showed me pictures of his dog.' },
      { id: 'gone', when: (g) => from(g, 'beacon'), say: 'He was going to teach me how to fish. He said that like an hour ago.' },
    ],
    hello: ['Hey!', 'I\'m almost out of rocks. I\'m kidding. There\'s rocks everywhere.', 'You good?'],
    asides: [],
    topics: [
      { text: 'Anything on the radio?', to: 'radio', again: 'radioAgain' },
      { text: 'What are those thin ones that scream?', to: 'scream', again: 'screamAgain' },
      { text: 'Where did you learn to shoot like that?', to: 'sling', again: 'slingAgain' },
    ],
    bye: 'Okay, let\'s go.',
    nodes: {
      radio: { say: (g) => from(g, 'harbour') ? ['Yeah! Somebody\'s reading out names. People who got to the island. It\'s a long list.'] : ['There\'s a guy who keeps saying "ferry". Just that, and then it cuts out. Nena thinks it\'s her cousin.'] },
      radioAgain: { say: ['Same as before. I\'ll tell you if I hear something.'] },
      scream: { say: ['I don\'t know, but when they do it, everything runs at you.', 'If you shoot them before they finish, it stops. I think.'] },
      screamAgain: { say: ['Shoot them before they scream. That\'s all I\'ve got.'] },
      sling: { say: ['My grandpa. We used to shoot cans off his fence. I broke his window once and he was actually proud.'] },
      slingAgain: { say: ['My grandpa taught me. I hope he\'s okay.'] },
    },
  },
  groundskeeper: {
    name: 'Mr. Okafor',
    meet: () => ['Good evening. I\'m Okafor. I was the gardener at Marrow Court.'],
    remarks: [{ id: 'bite', when: (g) => from(g, 'leave') && !from(g, 'goodbye'), say: 'It\'s only a scratch. Don\'t look at me like that.' }],
    hello: ['Yes, my friend?', 'I\'m right behind you.', 'You go first. I\'ll watch the back.'],
    asides: [{ text: 'Mr. Okafor, what\'s wrong?', to: 'goodbye', when: (g) => step(g) === 'goodbye' }],
    topics: [
      { text: 'How\'s your arm?', to: 'arm', again: 'armAgain' },
      { text: 'Do you think your wife got to the island?', to: 'wife', again: 'wifeAgain' },
      { text: 'Any tips with an axe?', to: 'axe', again: 'axeAgain' },
    ],
    bye: 'Stay close.',
    nodes: {
      goodbye: {
        say: ['It\'s the bite. I can\'t feel my hand anymore. I\'m cold all over.', 'My wife\'s name is Grace. If she\'s on the island, tell her I was thinking of her. Can you do that?', 'Now take the kids and go. And don\'t let me hurt anybody. Please.'],
        replies: [{ text: 'I\'ll tell her. I promise.', to: 'promise' }, { text: 'I\'m so sorry.', to: 'sorry' }],
      },
      promise: { say: ['Thank you. Thank you, my friend.'], replies: [] },
      sorry: { say: ['No, no. It\'s not your fault. Go on.'], replies: [] },
      arm: { say: (g) => from(g, 'leave') ? ['It hurts a little. Ines put a bandage on it. Don\'t worry about me.'] : ['My arm? There\'s nothing wrong with my arm. Look at the mechanic\'s.'] },
      armAgain: { say: (g) => [from(g, 'leave') ? 'I said don\'t worry.' : 'My arm\'s fine.'] },
      wife: { say: ['Her sister lives close to the water. So maybe. I think about it all the time.'] },
      wifeAgain: { say: ['I hope so. I really do.'] },
      axe: { say: ['Don\'t swing it when you\'re tired. One good hit is better than three bad ones.'] },
      axeAgain: { say: ['One good hit. Then step back.'] },
    },
  },
};
