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
      { id: 'fuse', when: (g) => g.items.has('fuse') && !from(g, 'hold'), say: 'You found one? Great. It goes in the control room, that\'s the door next to the front gate, and then the gate should open.' },
      { id: 'water', when: (g) => from(g, 'harbour'), say: 'This is as far as the bus can go, the bridge is blocked. The ferry\'s our only way across now.' },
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
        ? ['There\'s one ferry still running and my cousin works on it, but he won\'t come in unless he sees a signal. It goes to the island, where it\'s safe.', 'So we need a flare gun. There\'s one in the customs shed, that\'s the building where they check the cargo. Go straight up past the big containers.']
        : ['We came in the back because the front gate won\'t open. The fuse is gone, so there\'s no power to it.', 'There should be a spare one in the workshop, that\'s the last door, by the gate we came in. I\'d go myself, but I heard something moving in there.'] },
      who: { say: (g) => from(g, 'gate') ? ['Ben fixed the buses and Carlo sold the tickets.', 'I drank Carlo\'s terrible coffee for six years. Can you ask me something else?']
        : ['This is where we keep the buses. Ben fixes them, Carlo sells the tickets and Joy cleans the place. They\'ve been hiding here since Monday.', 'Ben\'s acting weird, though. He says he\'s just tired.'] },
      self: { say: ['I\'ve been driving a bus for eleven years. I used to hate the traffic, and now I\'d kill for some.', 'I was on my route when it all started, so I stopped at the transit office and stayed on the radio. You\'re the first people who actually made it to me.'] },
    },
  },
  mechanic: {
    name: 'Ben',
    meet: () => ['Oh. Hey. I\'m Ben, I fix the buses.', 'Don\'t mind me, I\'m just tired.'],
    remarks: [],
    hello: ['Oh, hey.', 'Sorry, what did you say?', 'Is it hot in here, or is that just me?'],
    startled: 'Hey, easy with that thing.',
    asides: [],
    topics: [
      { text: 'What happened to your arm?', to: 'arm' },
      { text: 'Where can I find a fuse?', to: 'fuse' },
      { text: 'You don\'t look good.', to: 'sick' },
      { text: 'How long have you worked here?', to: 'work' },
    ],
    bye: 'Get some rest.',
    nodes: {
      arm: { say: ['Oh, this? I cut it on one of the engines, it\'s nothing.', 'Don\'t tell Joy, she\'ll make a big deal out of it.'] },
      fuse: { say: ['There\'s one in the workshop, on the bench by the back wall.', 'Be careful, though. I locked a couple of those things in there. That\'s how I, uh... never mind.'] },
      sick: { say: ['I\'m fine. I just need to sit down for a minute.'] },
      work: { say: ['I\'ve been here nine years. I\'ve fixed every bus in this place at least twice.', 'Nena\'s is the best one, but don\'t tell her I said that.'] },
    },
  },
  conductor: {
    name: 'Carlo',
    meet: () => ['Hey, you\'re from the bus! I\'m Carlo.', 'Is it true you guys were stuck in that apartment building past the park? We heard shooting from there for two days.'],
    remarks: [],
    hello: ['Hey!', 'Are we leaving soon? Please say we\'re leaving soon.', 'I already packed my bag. It\'s mostly phone chargers, I don\'t know what I was thinking.'],
    startled: 'Whoa! You nearly gave me a heart attack!',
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
      self: { say: ['I wasn\'t even supposed to work on Monday. I was just covering a shift for somebody.', 'Want to see a picture of my dog? His name\'s Biscuit. He\'s with my mom, she texted me on Monday that he\'s fine.'] },
    },
  },
  cleaner: {
    name: 'Joy',
    meet: (g) => [...(from(g, 'gate') ? ['I\'m Joy. Sorry, I can\'t really talk right now, just give me a minute.'] : ['Hello, dear, I\'m Joy. You look awful. Do you want some tea?', 'It\'s gone cold, I\'m afraid. We can\'t heat anything in here.'])],
    remarks: [{ id: 'after', when: (g) => from(g, 'gate') && !from(g, 'harbour'), say: 'I\'ve mopped that bit of floor twice now. It keeps coming up pink.' }],
    hello: ['Hello, dear.', 'Careful, the floor\'s wet. I know, I know, but I can\'t help mopping it.', 'Have you eaten anything today?'],
    startled: 'Oh! You gave me a fright, dear.',
    asides: [],
    topics: [
      { text: 'Are you alright?', to: 'ok' },
      { text: 'What\'s it like out there?', to: 'out' },
      { text: 'Do you have family?', to: 'self' },
    ],
    bye: 'Take care, Joy.',
    nodes: {
      ok: { say: (g) => from(g, 'harbour') ? ['Not really, dear. Just don\'t let me out of your sight, will you?'] : from(g, 'gate') ? ['No, I\'m not. But I\'ll get on that bus, so don\'t you worry about me.'] : ['I\'m fine, it\'s Ben I\'m worried about. He won\'t eat, and he keeps holding that arm.'] },
      out: { say: ['There\'s a really thin one out there that screams, and when she does, all the others come running.', 'If you see her, get her first.'] },
      self: { say: ['I\'ve got two boys. They took the ferry over to the island on Monday, and they told me it\'s safe there, thank God.', 'So I really need this ferry to still be running.'] },
    },
  },
};

/** The three from 3B, from the depot on. Their first meeting is behind them, except in a run that skipped it. */
export const LATER: Partial<Record<PersonId, Script>> = {
  nurse: {
    name: 'Ines',
    meet: () => ['Hey, I\'m Ines, I\'m a nurse. If you get hurt, come to me.'],
    remarks: [
      { id: 'ben', when: (g) => step(g) === 'gate', say: 'Ben kept his sleeves down the whole time, and he was sweating. I should have made him show me his arm.' },
      { id: 'okafor', when: (g) => from(g, 'leave') && !from(g, 'goodbye'), say: 'Mr. Okafor got bitten. I cleaned it and wrapped it, but I don\'t know what else to do. Nobody knows how to stop this.' },
      { id: 'gone', when: (g) => from(g, 'beacon'), say: 'Don\'t say anything nice to me. If I stop walking I won\'t start again.' },
    ],
    hello: ['Are you okay?', 'Hold still, let me look at you. Okay, you\'re good.', 'Stay where I can see you.'],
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
      place: { say: (g) => from(g, 'harbour') ? ['I don\'t like it, they could come at us from anywhere. Stay close to me, okay?']
        : from(g, 'gate') ? ['I keep looking over at that door. That\'s where Ben was standing.'] : ['At least we\'re out of the rain. But Ben\'s not well. I asked to see his arm and he just walked off.'] },
      bite: { say: ['I\'ve seen four people get bitten. One of them turned within an hour, and the slowest took about a day.', 'None of them got better.'] },
      after: { say: ['I\'m going to sleep for a week. Then I\'ll find out if I really did leave my stove on.'] },
    },
  },
  student: {
    name: 'Theo',
    meet: () => ['Hi, I\'m Theo. I look after the radio, and I guess I\'m the slingshot guy now too.'],
    remarks: [
      { id: 'ben', when: (g) => step(g) === 'gate', say: 'Carlo was showing me pictures of his dog like ten minutes ago. The dog\'s called Biscuit.' },
      { id: 'gone', when: (g) => from(g, 'beacon'), say: 'Mr. Okafor was going to teach me how to fish. He said that like an hour ago.' },
    ],
    hello: ['Hey!', 'I\'m almost out of rocks for my slingshot. I\'m kidding, there\'s rocks everywhere.', 'Are you good? Please say yes.'],
    startled: 'Ow, my ears! Okay, I\'m good.',
    asides: [],
    topics: [
      { text: 'Anything on the radio?', to: 'radio' },
      { text: 'What are those thin ones that scream?', to: 'scream' },
      { text: 'Where did you learn to shoot like that?', to: 'sling' },
    ],
    bye: 'Okay, let\'s go.',
    nodes: {
      radio: { say: (g) => from(g, 'harbour') ? ['Yeah! Somebody\'s reading out the names of everyone who made it over to the island on the ferry. It\'s a really long list.', 'I keep listening for names I know.'] : ['There\'s a guy who keeps saying something about a ferry, and then it cuts out. Nena thinks it\'s her cousin, he works on one.'] },
      scream: { say: ['I don\'t know, but when they do it, everything runs at you.', 'If you shoot them before they finish, it stops. I think.'] },
      sling: { say: ['My grandpa taught me. We used to shoot cans off his fence. I broke his window once and he was so proud he told the whole street.'] },
    },
  },
  groundskeeper: {
    name: 'Mr. Okafor',
    meet: () => ['Good evening, I\'m Okafor. I was the gardener back at the apartments.'],
    remarks: [{ id: 'bite', when: (g) => from(g, 'leave') && !from(g, 'goodbye'), say: 'You walk ahead of me tonight, I\'m a bit slow. It\'s just the cold.' }],
    hello: ['Yes, my friend?', 'I\'m right behind you.', 'You go first, I\'ll watch behind us.'],
    startled: 'Easy, my friend. It\'s only me.',
    asides: [{ text: 'Mr. Okafor, what\'s wrong?', to: 'goodbye', when: (g) => step(g) === 'goodbye' }],
    topics: [
      { text: 'How\'s your arm?', to: 'arm' },
      { text: 'Do you think your wife got to the island?', to: 'wife' },
      { text: 'Any tips with an axe?', to: 'axe' },
    ],
    bye: 'Stay close.',
    nodes: {
      goodbye: {
        say: ['It\'s the bite. I can\'t feel my hand anymore, and I\'m cold all over.', 'My wife\'s name is Grace. If she\'s on the island, tell her I was thinking of her. Can you do that?', 'Now take the others and go. I don\'t want Theo to see this. And please don\'t let me hurt anybody.'],
        replies: [{ text: 'I\'ll tell her. I promise.', to: 'promise' }, { text: 'I\'m so sorry.', to: 'sorry' }],
      },
      promise: { say: ['Thank you. Thank you, my friend.'], replies: [] },
      sorry: { say: ['No, no. It\'s not your fault. Go on.'], replies: [] },
      arm: { say: (g) => from(g, 'leave') ? ['It hurts a little. Ines put a bandage on it. Don\'t worry about me.'] : ['My arm is fine. It\'s my knees you should worry about, they\'re seventy years old.'] },
      wife: { say: ['She was at her sister\'s, right by the water, so they could have taken the ferry. I hope so.', 'I think about it every time it gets quiet.'] },
      axe: { say: ['Don\'t swing it when you\'re tired. One good hit is better than three bad ones.'] },
    },
  },
};
