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
    startled: 'Hey! Warn a person. I nearly put you through the windshield too.',
    meet: () => ['Nena. Sorry about the ride. I had a passenger on the windshield for most of it.', 'He didn\'t pay either.'],
    remarks: [
      { id: 'fuse', when: (g) => g.items.has('fuse') && !from(g, 'hold'), say: 'You got one. Panel\'s in the control room, the door beside the dead gate. Go, go.' },
      { id: 'water', when: (g) => from(g, 'harbour'), say: 'Bridge is blocked. I can see it from here. The 9 stops here, then.' },
    ],
    hello: ['We good?', 'Nobody gets left. That\'s the only rule on my bus.', 'Yeah? Talk fast.'],
    asides: [],
    topics: [
      { text: 'What do we do now?', to: 'gate' },
      { text: 'Who are these people?', to: 'who' },
      { text: 'How long have you been driving?', to: 'self' },
    ],
    bye: 'Okay.',
    nodes: {
      gate: { say: (g) => from(g, 'harbour')
        ? ['My cousin runs a ferry out of here. He only comes in if somebody gives him a signal.', 'Flares are in the customs shed. Up through the containers. Don\'t take the scenic route.']
        : ['Gate\'s dead. Somebody pulled the fuse to keep them out. Smart, right up until now.', 'Spares are in the workshop. I\'m not going in there. Ben shut something in.'] },
      who: { say: (g) => from(g, 'gate')
        ? ['Ben fixed the buses. Carlo sold the tickets.', 'Six years I drank Carlo\'s terrible coffee. Ask me something else.']
        : ['Ben keeps the buses alive. Carlo does tickets and talks. Joy cleans, and runs the whole place. Don\'t tell the boss.'] },
      self: { say: ['Eleven years on the number 9. I used to hate the traffic.', 'I would kill for traffic right now. Bumper to bumper. Horns. Lovely.'] },
    },
  },
  mechanic: {
    name: 'Ben',
    startled: 'Easy.',
    meet: () => ['Ben.', 'You came in on Nena\'s bus. She\'s hard on the clutch.'],
    remarks: [],
    hello: ['Yeah.', 'Hm.', 'Need something?'],
    asides: [],
    topics: [
      { text: 'Need a hand with anything?', to: 'arm' },
      { text: 'Where can I find a fuse?', to: 'fuse' },
      { text: 'How long have you worked here?', to: 'sick' },
    ],
    bye: 'Thanks, Ben.',
    nodes: {
      arm: { say: ['No. Go sit with the others. They\'re scared, they like a crowd.'] },
      fuse: { say: ['Workshop. Bench by the wall. Take the whole box.', 'I won\'t be needing them.'] },
      sick: { say: ['Nine years. Every bus in here, I\'ve had my hands in.', 'The 9 is the best one. Don\'t tell Nena I said so. She\'d be unbearable.'] },
    },
  },
  conductor: {
    name: 'Carlo',
    startled: 'Whoa! Okay! Hi! Heart attack. Fine. Hi.',
    meet: () => ['You\'re off the bus! Carlo. Tickets. Well, not now. Now nothing.', 'Marrow Court, right? We heard shooting from over there for two days. Was that you? That was you.'],
    remarks: [],
    hello: ['Hey!', 'Are we leaving? Are we close to leaving?', 'I packed already. One bag. It\'s mostly phone chargers.'],
    asides: [],
    topics: [
      { text: 'What\'s Ben\'s story?', to: 'ben' },
      { text: 'Anything useful in here?', to: 'loot' },
      { text: 'How did you end up here?', to: 'self' },
    ],
    bye: 'See you on the bus.',
    nodes: {
      ben: { say: ['Ben? Quiet guy. Fixed my scooter for free once and wouldn\'t take a coffee for it.', 'He showed me how to change a fuse, too. I forgot straight away.'] },
      loot: { say: ['Fire axe on the wall in the locker room. And the bottles on the counter. They go up fast. Don\'t ask how I know.'] },
      self: { say: ['I was covering for somebody. One shift! One!', 'Look. That\'s Biscuit. My mom has him. She texted that he\'s fine. Monday. She texted Monday.'] },
    },
  },
  cleaner: {
    name: 'Joy',
    startled: 'Oh! Oh, you gave me a fright, dear. Sit, sit.',
    meet: (g) => [...(from(g, 'gate') ? ['Joy. Give me a minute, dear. Just one minute.'] : ['Hello, dear. I\'m Joy. You look awful. Tea?', 'It\'s cold. Everything\'s cold now. Still tea, though.'])],
    remarks: [{ id: 'after', when: (g) => from(g, 'gate'), say: 'I\'ve done that bit of floor twice now. It keeps coming up pink.' }],
    hello: ['Hello, dear.', 'Mind the floor, it\'s wet. Force of habit.', 'Have you eaten anything today? Anything at all?'],
    asides: [],
    topics: [
      { text: 'Are you alright?', to: 'ok' },
      { text: 'What\'s it like out there?', to: 'out' },
      { text: 'Do you have family?', to: 'self' },
    ],
    bye: 'Take care, Joy.',
    nodes: {
      ok: { say: (g) => from(g, 'gate') ? ['No, dear. But I\'ll get on the bus. That\'s what I can do, so I\'ll do it.'] : ['Me? I\'m fine. My hands want something to do, that\'s all. Lift your feet.'] },
      out: { say: ['There\'s a thin one that screams. When she screams, all the rest come running.', 'Get her first, dear. Before she finds her breath.'] },
      self: { say: ['Two boys. Both on the island already, thank God.', 'That\'s why this ferry has to be real. It has to be.'] },
    },
  },
};

/** The three from 3B, from the depot on. Their first meeting is behind them, except in a run that skipped it. */
export const LATER: Partial<Record<PersonId, Script>> = {
  nurse: {
    name: 'Ines',
    meet: () => ['Ines. Nurse. If you\'re bleeding, you come to me first. Not after. First.'],
    remarks: [
      { id: 'ben', when: (g) => step(g) === 'gate', say: 'He wore long sleeves all day. It was thirty degrees in there. I should have looked.' },
      { id: 'okafor', when: (g) => from(g, 'leave') && !from(g, 'goodbye'), say: 'I cleaned it. I wrapped it. That\'s everything I know how to do for a bite. Everything.' },
      { id: 'gone', when: (g) => from(g, 'beacon'), say: 'Don\'t. If you say something kind I\'ll stop walking, and I can\'t stop walking.' },
    ],
    hello: ['You okay?', 'Hold still. Okay. Good.', 'Stay where I can see you.'],
    asides: [{ text: 'Can you look at this?', to: 'treat', when: (g) => hurt(g) && !g.said.has(treated(g)) }],
    topics: [
      { text: 'What do you think of this place?', to: 'place' },
      { text: 'Can anybody get better from a bite?', to: 'bite' },
      { text: 'What will you do after this?', to: 'after' },
    ],
    bye: 'Let\'s keep moving.',
    startled: 'Warn me before you fire that thing.',
    nodes: {
      treat: { say: ['Arm out. That wants a proper bandage.', 'There. Don\'t flex it. I said don\'t.'], run: (g) => { g.said.add(treated(g)); g.treat(); } },
      place: { say: (g) => from(g, 'harbour') ? ['Too open. The wind\'s wrong. Find the flare and let\'s go.'] : ['Warm. Dry. Locked. I\'ll take it.'] },
      bite: { say: ['I\'ve seen four people bitten. An hour for the fastest, a day for the slowest.', 'None of them got better. I\'m telling you so you don\'t ask me again.'] },
      after: { say: ['Sleep. Shower. Sleep. Then I\'ll find out if my stove burned the building down.'] },
    },
  },
  student: {
    name: 'Theo',
    meet: () => ['Theo. Radio. And slingshot, apparently. I contain multitudes.'],
    remarks: [
      { id: 'ben', when: (g) => step(g) === 'gate', say: 'Carlo was showing me pictures of his dog. Like ten minutes ago. Biscuit. The dog\'s called Biscuit.' },
      { id: 'gone', when: (g) => from(g, 'beacon'), say: 'He said he\'d teach me to fish. On the island. He said it like an hour ago.' },
    ],
    hello: ['Hey.', 'Almost out of rocks. Kidding. It\'s literally all rocks out here.', 'You good? Say yes.'],
    asides: [],
    topics: [
      { text: 'Anything on the radio?', to: 'radio' },
      { text: 'What are those thin ones that scream?', to: 'scream' },
      { text: 'Where did you learn to shoot like that?', to: 'sling' },
    ],
    bye: 'Okay, let\'s go.',
    startled: 'Ow. Ears. Okay. Okay, I\'m good.',
    nodes: {
      radio: { say: (g) => from(g, 'harbour') ? ['Somebody\'s reading names. People who made it to the island. It\'s a really long list.', 'I keep listening for ones I know.'] : ['One guy, one word: "ferry". Then static. Then "ferry" again. Nena thinks it\'s her cousin.'] },
      scream: { say: ['The thin ones? When they scream, everything in earshot turns your way. Earshot\'s big.', 'Hit them mid-scream and it just cuts out. I think. I hope. Mostly I hope.'] },
      sling: { say: ['My grandpa. Cans on his fence. I broke his window once and he was so proud he told the whole street.'] },
    },
  },
  groundskeeper: {
    name: 'Mr. Okafor',
    meet: () => ['Good evening. Okafor. I kept the gardens at Marrow Court.'],
    remarks: [{ id: 'bite', when: (g) => from(g, 'leave') && !from(g, 'goodbye'), say: 'Walk ahead of me tonight. I\'m slow. It\'s the cold.' }],
    hello: ['Yes?', 'I\'m behind you.', 'Go first. I\'ll watch the back.'],
    asides: [{ text: 'Mr. Okafor, what\'s wrong?', to: 'goodbye', when: (g) => step(g) === 'goodbye' }],
    topics: [
      { text: 'How\'s your arm?', to: 'arm' },
      { text: 'Do you think Grace got to the island?', to: 'wife' },
      { text: 'Any tips with an axe?', to: 'axe' },
    ],
    bye: 'Keep up.',
    startled: 'Steady. I\'m here.',
    nodes: {
      goodbye: {
        say: ['I can\'t feel my hand. It\'s gone cold all the way to the shoulder.', 'Grace. She\'ll be the one asking everybody on that island if they\'ve eaten.', 'Don\'t let the boy see. Please.'],
        replies: [{ text: 'I\'ll find her.', to: 'promise' }, { text: '(Say nothing.)', to: 'sorry' }],
      },
      promise: { say: ['Good. Good. Go on now.'], replies: [] },
      sorry: { say: ['It\'s alright. Some things there\'s nothing to say to. Go on now.'], replies: [] },
      arm: { say: (g) => from(g, 'leave') ? ['Ines wrapped it. It\'s wrapped.'] : ['My arm is fine. It\'s my knees that are seventy.'] },
      wife: { say: ['Her sister lives near the water. So maybe.', 'I think about it whenever it\'s quiet. It\'s quiet a lot.'] },
      axe: { say: ['Don\'t swing when you\'re tired. One good stroke beats three bad ones. Same as pruning.'] },
    },
  },
};
