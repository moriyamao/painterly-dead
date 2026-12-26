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
    meet: () => ['Hey, you made it! I\'m Nena, from the radio. Sorry about the driving, there was a guy on the windshield for half of it.', 'He didn\'t even pay.'],
    startled: 'Hey! Warn me before you do that!',
    remarks: [
      { id: 'fuse', when: (g) => g.items.has('fuse') && !from(g, 'hold'), say: 'You found one? Great. The panel\'s in the control room, that\'s the door next to the gate that\'s stuck.' },
      { id: 'water', when: (g) => from(g, 'harbour'), say: 'So this is as far as the bus goes. The bridge is blocked, I can see it from here.' },
    ],
    hello: ['Hey, are you guys okay?', 'Nobody gets left behind on my bus, that\'s the one rule I\'ve got.', 'Yeah, what\'s up?'],
    asides: [],
    topics: [
      { text: 'What do we do now?', to: 'gate' },
      { text: 'Who are these people?', to: 'who' },
      { text: 'How long have you been driving?', to: 'self' },
    ],
    bye: 'Okay.',
    nodes: {
      gate: { say: (g) => from(g, 'harbour')
        ? ['There\'s one ferry still running and my cousin works on it, but he only comes in if somebody gives him a signal.', 'We need a flare. They keep them in the customs shed, straight up through the containers.']
        : ['We came in the back because the front gate won\'t open. The fuse is gone, so there\'s no power to it.', 'There should be spare ones in the workshop. That\'s the last door, by the gate we came in. I\'d go, but I heard something in there.'] },
      who: { say: (g) => from(g, 'gate') ? ['Ben fixed the buses and Carlo sold the tickets.', 'I drank Carlo\'s terrible coffee for six years. Can you ask me something else?']
        : ['This is my depot. Ben fixes the buses, Carlo does tickets, and Joy cleans. They\'ve been hiding here since Monday.', 'Ben\'s acting weird, though. He says he\'s just tired.'] },
      self: { say: ['I\'ve been driving a bus for eleven years. I used to hate the traffic, and now I\'d kill for some.', 'I was on my route when it all started, so I stopped at the transit office and stayed on the radio. You\'re the first people who actually made it to me.'] },
    },
  },
  mechanic: {
    name: 'Ben',
    meet: () => ['Oh. Hey. I\'m Ben, I fix the buses.', 'Don\'t mind me, I\'m just tired.'],
    remarks: [],
    hello: ['Hey.', 'Sorry, what?', 'It\'s hot in here, right? No? Okay.'],
    startled: 'Easy. Easy.',
    asides: [],
    topics: [
      { text: 'What happened to your arm?', to: 'arm' },
      { text: 'Where can I find a fuse?', to: 'fuse' },
      { text: 'You don\'t look good.', to: 'sick' },
      { text: 'How long have you worked here?', to: 'work' },
    ],
    bye: 'Get some rest.',
    nodes: {
      arm: { say: ['This? Cut it on a fan belt. It\'s nothing.', 'Don\'t tell Joy, she\'ll make a big deal out of it.'] },
      fuse: { say: ['Workshop, at the back. On the bench by the wall.', 'Careful in there. I locked a couple of them in. That\'s how I, uh... never mind.'] },
      sick: { say: ['I\'m fine. I just need to sit down for a minute.'] },
      work: { say: ['Nine years. I\'ve had my hands in every bus in here.', 'Nena\'s is the best one, but don\'t tell her I said that.'] },
    },
  },
  conductor: {
    name: 'Carlo',
    meet: () => ['Hey, you\'re from the bus! I\'m Carlo.', 'Is it true you guys came from Marrow Court? We heard shooting from there for two days.'],
    remarks: [],
    hello: ['Hey!', 'Are we leaving? Are we close to leaving?', 'I packed already. One bag. It\'s mostly phone chargers.'],
    startled: 'Whoa! Okay! Heart attack. I\'m fine.',
    asides: [],
    topics: [
      { text: 'Is Ben okay?', to: 'ben' },
      { text: 'Anything useful in here?', to: 'loot' },
      { text: 'How did you end up here?', to: 'self' },
    ],
    bye: 'See you on the bus.',
    nodes: {
      ben: { say: ['I don\'t know. He\'s sweating a lot and he won\'t let anyone look at his arm.', 'I\'ll keep an eye on him.'] },
      loot: { say: ['There\'s an axe in the locker room, on the wall. And there are some bottles on the counter here. They burn really well.'] },
      self: { say: ['I was just covering a shift for somebody. One day!', 'Want to see my dog? That\'s Biscuit. My mom has him. She texted me on Monday that he\'s fine.'] },
    },
  },
  cleaner: {
    name: 'Joy',
    meet: (g) => [...(from(g, 'gate') ? ['I\'m Joy. Sorry, I can\'t... just give me a minute.'] : ['Hello, dear. I\'m Joy. You look awful. Do you want some tea?', 'It\'s cold. Everything\'s cold now.'])],
    remarks: [{ id: 'after', when: (g) => from(g, 'gate') && !from(g, 'harbour'), say: 'I\'ve mopped that bit of floor twice now. It keeps coming up pink.' }],
    hello: ['Hello, dear.', 'Careful, the floor\'s wet. Force of habit.', 'Have you eaten anything today?'],
    startled: 'Oh! You gave me a fright, dear.',
    asides: [],
    topics: [
      { text: 'Are you alright?', to: 'ok' },
      { text: 'What\'s it like out there?', to: 'out' },
      { text: 'Do you have family?', to: 'self' },
    ],
    bye: 'Take care, Joy.',
    nodes: {
      ok: { say: (g) => from(g, 'harbour') ? ['No. Just keep me in sight, will you?'] : from(g, 'gate') ? ['No. But I\'ll get on the bus, don\'t worry about me.'] : ['Me, I\'m fine. I\'m worried about Ben. He won\'t eat, and he keeps holding that arm.'] },
      out: { say: ['There\'s a thin one that screams. When she screams, all of them come running.', 'If you see her, get her first.'] },
      self: { say: ['Two boys. They\'re both on the island already, thank God.', 'So this ferry has to be real. It has to be.'] },
    },
  },
};

/** The three from 3B, from the depot on. Their first meeting is behind them, except in a run that skipped it. */
export const LATER: Partial<Record<PersonId, Script>> = {
  nurse: {
    name: 'Ines',
    meet: () => ['Hey. I\'m Ines, I\'m a nurse. If you get hurt, come to me.'],
    remarks: [
      { id: 'ben', when: (g) => step(g) === 'gate', say: 'He kept his sleeves down the whole time. It was boiling in there. I should have looked.' },
      { id: 'okafor', when: (g) => from(g, 'leave') && !from(g, 'goodbye'), say: 'Mr. Okafor got bitten. I cleaned it. I don\'t know what else to do, nobody knows how this works.' },
      { id: 'gone', when: (g) => from(g, 'beacon'), say: 'Don\'t say anything nice to me. If I stop walking I won\'t start again.' },
    ],
    hello: ['You okay?', 'Hey. Hold still, let me look at you. Okay, good.', 'Stay where I can see you.'],
    startled: 'Warn me before you fire that thing!',
    asides: [{ text: 'Can you look at this?', to: 'treat', when: (g) => hurt(g) && !g.said.has(treated(g)) }],
    topics: [
      { text: 'What do you think of this place?', to: 'place' },
      { text: 'Can anybody get better from a bite?', to: 'bite' },
      { text: 'What will you do after this?', to: 'after' },
    ],
    bye: 'Let\'s keep moving.',
    nodes: {
      treat: { say: ['Come here. Yeah, that needs a bandage.', 'There. Better?'], run: (g) => { g.said.add(treated(g)); g.treat(); } },
      place: { say: (g) => from(g, 'harbour') ? ['It\'s too open. I don\'t like it. Stay close to me.']
        : from(g, 'gate') ? ['I keep looking over at that door. That\'s where Ben was standing.'] : ['It\'s warm, at least. But that mechanic\'s not well. I asked to see his arm and he walked off.'] },
      bite: { say: ['I\'ve seen four people get bitten. The fastest took an hour. The slowest took a day.', 'None of them got better.'] },
      after: { say: ['Sleep. Shower. Sleep. Then I\'ll find out if my stove burned the building down.'] },
    },
  },
  student: {
    name: 'Theo',
    meet: () => ['Hi, I\'m Theo. I do the radio. And the slingshot, now.'],
    remarks: [
      { id: 'ben', when: (g) => step(g) === 'gate', say: 'Carlo was showing me pictures of his dog like ten minutes ago. Biscuit. The dog\'s called Biscuit.' },
      { id: 'gone', when: (g) => from(g, 'beacon'), say: 'He was going to teach me how to fish. He said that like an hour ago.' },
    ],
    hello: ['Hey!', 'I\'m almost out of rocks. I\'m kidding. There\'s rocks everywhere.', 'You good? Say yes.'],
    startled: 'Ow, my ears. Okay. I\'m good.',
    asides: [],
    topics: [
      { text: 'Anything on the radio?', to: 'radio' },
      { text: 'What are those thin ones that scream?', to: 'scream' },
      { text: 'Where did you learn to shoot like that?', to: 'sling' },
    ],
    bye: 'Okay, let\'s go.',
    nodes: {
      radio: { say: (g) => from(g, 'harbour') ? ['Yeah! Somebody\'s reading out names. People who got to the island. It\'s a long list.', 'I keep listening for names I know.'] : ['There\'s a guy who keeps saying "ferry". Just that, and then it cuts out. Nena thinks it\'s her cousin.'] },
      scream: { say: ['I don\'t know, but when they do it, everything runs at you.', 'If you shoot them before they finish, it stops. I think.'] },
      sling: { say: ['My grandpa. We used to shoot cans off his fence. I broke his window once and he was so proud he told the whole street.'] },
    },
  },
  groundskeeper: {
    name: 'Mr. Okafor',
    meet: () => ['Good evening. I\'m Okafor. I was the gardener at Marrow Court.'],
    remarks: [{ id: 'bite', when: (g) => from(g, 'leave') && !from(g, 'goodbye'), say: 'Walk ahead of me tonight. I\'m slow. It\'s just the cold.' }],
    hello: ['Yes, my friend?', 'I\'m right behind you.', 'You go first. I\'ll watch the back.'],
    startled: 'Steady. I\'m here.',
    asides: [{ text: 'Mr. Okafor, what\'s wrong?', to: 'goodbye', when: (g) => step(g) === 'goodbye' }],
    topics: [
      { text: 'How\'s your arm?', to: 'arm' },
      { text: 'Do you think your wife got to the island?', to: 'wife' },
      { text: 'Any tips with an axe?', to: 'axe' },
    ],
    bye: 'Stay close.',
    nodes: {
      goodbye: {
        say: ['It\'s the bite. I can\'t feel my hand anymore. I\'m cold all over.', 'My wife\'s name is Grace. If she\'s on the island, tell her I was thinking of her. Can you do that?', 'Now take the others and go. Don\'t let Theo see. And don\'t let me hurt anybody. Please.'],
        replies: [{ text: 'I\'ll tell her. I promise.', to: 'promise' }, { text: 'I\'m so sorry.', to: 'sorry' }],
      },
      promise: { say: ['Thank you. Thank you, my friend.'], replies: [] },
      sorry: { say: ['No, no. It\'s not your fault. Go on.'], replies: [] },
      arm: { say: (g) => from(g, 'leave') ? ['It hurts a little. Ines put a bandage on it. Don\'t worry about me.'] : ['My arm is fine. It\'s my knees that are seventy.'] },
      wife: { say: ['Her sister lives close to the water. So maybe.', 'I think about it when it\'s quiet. It\'s quiet a lot.'] },
      axe: { say: ['Don\'t swing it when you\'re tired. One good hit is better than three bad ones.'] },
    },
  },
};
