import type { Game } from './game';
import type { PersonId } from './people';
import { STEPS } from './story';
import type { Script } from './talk';
import { benTold, night, NIGHT } from './fates';

/** What people say after the bus: the four from the depot, and the three from 3B once they are on the road. */
const step = (g: Game) => STEPS[g.step].id;
const from = (g: Game, id: string) => g.step >= STEPS.findIndex((k) => k.id === id);
const hurt = (g: Game) => g.player.health < g.player.maxHealth;
const said = (g: Game, ...flags: string[]) => flags.some((f) => g.said.has(f));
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
      gate: { say: (g) => step(g) === 'cartridge'
        ? ['We\'ve got the flare gun, but there\'s nothing in it. My cousin won\'t come in without a signal, so we need to find a flare.', 'The fish pier is on the other side of that boat that\'s up on blocks. There\'s an orange boat at the end of it, and I\'m pretty sure it still has a flare in it.']
        : step(g) === 'dockgate'
        ? ['The gate to the dock is locked, and the guy who drives the white forklift has the key. He always leaves it hanging on the forklift.', 'It\'s parked in the fish market, that\'s the big hall behind the boat. Bring the key back here and we can all get onto the dock.']
        : from(g, 'harbour')
        ? ['There\'s one ferry still running and my cousin works on it, but he won\'t come in unless he sees a signal. It goes to the island, where it\'s safe.', 'So we need a flare gun. There\'s one in the customs shed, that\'s the building where they check the cargo. Go straight up past the big containers.']
        : from(g, 'fuse')
        ? ['We came in the back because the front gate won\'t open. The fuse is gone, so there\'s no power to it.', 'There should be a spare one in the workshop, that\'s the last door, by the gate we came in. I\'d go myself, but I heard something moving in there.']
        : ['We need to get to the harbour, but the bus is almost out of fuel. The pump against the wall over there still works.', 'The can for it is across the yard, though. Go through the door beside the pump and look for the orange mat.', 'Can you fill it up and pour it in for me? After that we have to get the front gate open, because its fuse is gone.'] },
      who: { say: (g) => from(g, 'gate') && benTold(g) ? ['Ben fixed the buses. Nine years, and he never once let me pay for a coffee.', 'Carlo\'s taking it really hard. Keep an eye on him for me, will you?']
        : from(g, 'gate') ? ['Ben fixed the buses and Carlo sold the tickets.', 'I drank Carlo\'s terrible coffee for six years. Can you ask me something else?']
        : ['This is where we keep the buses. Ben fixes them, Carlo sells the tickets and Joy cleans the place. They\'ve been hiding here since Monday.', benTold(g) ? 'Ben told us about the bite. I\'ve known him for nine years and I didn\'t know what to say to him.' : 'Ben\'s acting weird, though. He says he\'s just tired.'] },
      self: { say: ['I\'ve been driving a bus for eleven years. I used to hate the traffic, and now I\'d kill for some.', 'I was on my route when it all started, so I stopped at the transit office and stayed on the radio. You\'re the first people who actually made it to me.'] },
    },
  },
  mechanic: {
    name: 'Ben',
    meet: () => ['Oh. Hey. I\'m Ben, I fix the buses.', 'Don\'t mind me, I\'m just tired.'],
    remarks: [{ id: 'told', when: (g) => benTold(g), say: 'I told them. Carlo cried, and I wasn\'t ready for that. You should go and get that fuse while I\'m still okay.' }],
    hello: ['Oh, hey.', 'Sorry, what did you say?', 'Is it hot in here, or is that just me?'],
    startled: 'Hey, easy with that thing.',
    // It takes his own story and somebody else's worry to see through it.
    asides: [{ text: 'Everybody\'s worried about you. Show me your arm.', to: 'show', when: (g) => said(g, 'mechanic:arm') && said(g, 'conductor:ben', 'cleaner:ok', 'driver:who', 'nurse:place') }],
    topics: [
      { text: 'What happened to your arm?', to: 'arm', when: (g) => !said(g, 'mechanic:show') },
      { text: 'Where can I find a fuse?', to: 'fuse' },
      { text: 'You don\'t look good.', to: 'sick', when: (g) => !said(g, 'mechanic:show') },
      { text: 'How long have you worked here?', to: 'work' },
    ],
    bye: 'Get some rest.',
    nodes: {
      arm: { say: ['Oh, this? I cut it on one of the engines, it\'s nothing.', 'Don\'t tell Joy, she\'ll make a big deal out of it.'] },
      show: {
        say: ['Okay, okay. Just don\'t shout.', 'It was this morning, when I was locking those things in the workshop. One of them got my arm before I could shut the door.', 'Carlo\'s been sitting with me all day, and I couldn\'t find a way to tell him.'],
        replies: [{ text: 'You have to tell the others, right now.', to: 'tell' }, { text: 'I won\'t tell anybody.', to: 'quiet' }],
      },
      tell: { say: ['Yeah. Yeah, you\'re right, I\'ll tell them. And I\'ll keep away from everybody.', 'When it happens, please don\'t let Carlo be the one who has to do it.'], replies: [] },
      quiet: { say: ['Thanks. I just need a bit more time. Maybe it won\'t even happen to me, you know?'], replies: [] },
      fuse: { say: ['There\'s one in the workshop, on the bench by the back wall.', 'Be careful, though. I locked a couple of those things in there. That\'s how I, uh... never mind.'] },
      sick: { say: ['I\'m fine. I just need to sit down for a minute.'] },
      work: { say: ['I\'ve been here nine years. I\'ve fixed every bus in this place at least twice.', 'Nena\'s is the best one, but don\'t tell her I said that.'] },
    },
  },
  conductor: {
    name: 'Carlo',
    meet: (g) => from(g, 'gate') ? ['Hey. I\'m Carlo. Sorry, Ben was my best friend, so I\'m not great company right now.'] : ['Hey, you\'re from the bus! I\'m Carlo.', 'Is it true you guys were stuck in that apartment building past the park? We heard shooting from there for two days.'],
    remarks: [
      { id: 'told', when: (g) => benTold(g) && !from(g, 'gate'), say: 'Ben told me. He got bitten this morning and he sat next to me all day without saying anything. I don\'t know if I should hug him or hit him.' },
      { id: 'after', when: (g) => from(g, 'gate') && !from(g, 'harbour'), say: 'He told me to stay on the other side of the room, and I got mad at him for it. If he hadn\'t said that, I\'d be dead too.' },
      { id: 'boat', when: (g) => from(g, 'harbour'), say: 'Ben always said he\'d never get on a boat. I was going to spend the whole trip making fun of him.' },
    ],
    hello: ['Hey!', 'Are we leaving soon? Please say we\'re leaving soon.', 'I already packed my bag. It\'s mostly phone chargers, I don\'t know what I was thinking.'],
    startled: 'Whoa! You nearly gave me a heart attack!',
    asides: [{ text: 'Have you got anything I can use?', to: 'gift', when: (g) => from(g, 'gate') }],
    topics: [
      { text: 'Is Ben okay?', to: 'ben', when: (g) => !benTold(g) },
      { text: 'Anything useful in here?', to: 'loot', when: (g) => !from(g, 'gate') },
      { text: 'How did you end up here?', to: 'self' },
    ],
    bye: 'See you in a bit.',
    nodes: {
      ben: { say: ['I don\'t know. He\'s sweating a lot and he won\'t let anyone look at his arm.', 'I\'ll keep an eye on him.'] },
      gift: { say: ['Yeah, take these. Ben kept them in his toolbox in case one of those things got in here.', 'He\'d want you to have them.'], run: (g) => g.handed('rounds', () => g.giveRounds(12), ['bottle', () => { g.giveItem('bottle'); g.got('Fire bottle'); }]) },
      loot: { say: ['There\'s an axe in the locker room, on the wall. And there are some bottles on the counter here. They burn really well.'] },
      self: { say: ['I wasn\'t even supposed to work on Monday. I was just covering a shift for somebody.', 'Want to see a picture of my dog? His name\'s Biscuit. He\'s with my mom, she texted me on Monday that he\'s fine.'] },
    },
  },
  cleaner: {
    name: 'Joy',
    meet: (g) => [...(from(g, 'gate') ? ['I\'m Joy. Sorry, I can\'t really talk right now, just give me a minute.'] : ['Hello, dear, I\'m Joy. You look awful. Do you want some tea?', 'It\'s gone cold, I\'m afraid. We can\'t heat anything in here.'])],
    remarks: [
      { id: 'told', when: (g) => benTold(g) && !from(g, 'gate'), say: 'Ben told us about his arm, dear. It\'s awful, but I\'d rather know. I\'m going to make him some tea anyway.' },
      { id: 'chair', when: (g) => from(g, 'gate') && !from(g, 'harbour') && !benTold(g), say: 'I tucked Carlo\'s chair in under the table, and then I pulled it out again for him. I don\'t know why I did that. He\'s not coming back, is he?' },
      { id: 'after', when: (g) => from(g, 'gate') && !from(g, 'harbour') && benTold(g), say: 'I gave Carlo a cup of tea. He\'s not drinking it, but he\'s holding on to it, so that\'s something.' },
    ],
    hello: ['Hello, dear.', 'Careful, the floor\'s wet. I know, I know, but I can\'t help mopping it.', 'Have you eaten anything today?'],
    startled: 'Oh! You gave me a fright, dear.',
    asides: [],
    topics: [
      { text: 'Are you alright?', to: 'ok' },
      { text: 'What\'s it like out there?', to: 'out' },
      { text: 'Do you have family?', to: 'self' },
    ],
    bye: 'Take care, Joy.',
    facts: ['bitten'],
    nodes: {
      ok: { say: (g) => from(g, 'harbour') ? ['Not really, dear. Just don\'t let me out of your sight, will you?'] : from(g, 'gate') ? ['No, I\'m not. But I\'ll get on that bus, so don\'t you worry about me.'] : benTold(g) ? ['I\'m alright, dear. Ben told us, and then he said sorry to us. Can you imagine? He\'s the one who got bitten.'] : ['I\'m fine, it\'s Ben I\'m worried about. He won\'t eat, and he keeps holding that arm.'] },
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
      { id: 'order', when: (g) => said(g, 'base:yes') && from(g, 'hold'), say: 'I heard you on the radio in there. You said "understood". What did they tell you to do?' },
      { id: 'refused', when: (g) => said(g, 'base:no') && from(g, 'hold'), say: 'I heard what you said to them on the radio. Nobody\'s ever said no to anybody for me before. Thank you.' },
      { id: 'knew', when: (g) => step(g) === 'gate' && said(g, 'mechanic:quiet'), say: 'Ben showed you that bite, didn\'t he? You should have told me. Carlo was standing right next to him.' },
      { id: 'told', when: (g) => step(g) === 'gate' && benTold(g), say: 'Ben asked me how long he had, and I told him the truth. I think he already knew. Thank you for making him talk to us.' },
      { id: 'ben', when: (g) => step(g) === 'gate' && !benTold(g) && !said(g, 'mechanic:quiet'), say: 'I should have made Ben show me his arm. And then Carlo turned so fast, I didn\'t even have my gloves on yet.' },
      { id: 'okafor', when: (g) => from(g, 'leave') && !from(g, 'goodbye'), say: 'Mr. Okafor got bitten. I cleaned it and wrapped it, but I don\'t know what else to do. Nobody knows how to stop this.' },
      { id: 'gone', when: (g) => from(g, 'cartridge'), say: 'Don\'t say anything nice to me. If I stop walking I won\'t start again.' },
    ],
    hello: ['Are you okay?', 'Hold still, let me look at you. Okay, you\'re good.', 'Stay where I can see you.'],
    startled: 'Warn me before you fire that thing!',
    asides: [{ text: 'Can you look at this?', to: 'treat', when: (g) => hurt(g) && !g.said.has(treated(g)) }],
    topics: [
      { text: 'What do you think of this place?', to: 'place' },
      { text: 'Can anybody get better from a bite?', to: 'bite' },
      { text: 'What happened to Tess?', to: 'tess', when: (g) => !!night() && g.said.has('nurse:hospital') },
      { text: 'What will you do after this?', to: 'after' },
    ],
    bye: 'Let\'s keep moving.',
    nodes: {
      treat: { say: ['Come here. Yeah, that needs a bandage.', 'There. Better?'], run: (g) => { g.said.add(treated(g)); g.tended(() => g.treat()); } },
      place: { say: (g) => from(g, 'harbour') ? ['I don\'t like it, they could come at us from anywhere. Stay close to me, okay?']
        : from(g, 'gate') ? ['I keep looking over at that door. That\'s where Ben was standing.'] : benTold(g) ? ['At least we\'re out of the rain. I cleaned Ben\'s arm and wrapped it, but there\'s nothing else I can do for him.'] : ['At least we\'re out of the rain. But Ben\'s not well. I asked to see his arm and he just walked off.'] },
      bite: { say: () => { const n = night(); return n ? [`I had enough medicine for two people at the hospital. I gave it to ${NIGHT[n.first]} and then to ${NIGHT[n.second]}, and it kept the fever down for most of a day.`, 'After that they got up like everybody else. So no, I don\'t think anybody gets better from it.'] : ['I\'ve seen four people get bitten. One of them turned within an hour, and the slowest took about a day.', 'None of them got better.']; } },
      tess: { say: () => night()?.tess ? ['Tess was one of my patients. She told me her sister was coming for her, and I left her in the yard with half a box of crackers.', 'I keep telling myself the sister had a car.'] : ['She\'s in the staff room at the hospital with the door shut. I told her I\'d come back for her, and I didn\'t.', 'If we ever get off this island with a boat and a radio, that\'s the first place I\'m sending somebody.'] },
      after: { say: ['I\'m going to sleep for a week. Then I\'ll find out if I really did leave my stove on.'] },
    },
  },
  student: {
    name: 'Theo',
    meet: () => ['Hi, I\'m Theo. I look after the radio, and I guess I\'m the slingshot guy now too.'],
    remarks: [
      { id: 'dog', when: (g) => step(g) === 'gate' && benTold(g), say: 'I asked Carlo about his dog and he showed me like forty pictures of him. I think it helped a bit.' },
      { id: 'ben', when: (g) => step(g) === 'gate' && !benTold(g), say: 'Carlo was showing me pictures of his dog like ten minutes ago. The dog\'s called Biscuit.' },
      { id: 'gone', when: (g) => from(g, 'cartridge'), say: 'Mr. Okafor was going to teach me how to fish. He said that like an hour ago.' },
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
      promise: { say: ['Thank you, my friend. She\'ll probably ask you twice, she never believes me the first time. Just tell her twice.'], replies: [] },
      sorry: { say: ['No, no, it\'s not your fault. Go on, before Theo comes looking for me.'], replies: [] },
      arm: { say: (g) => from(g, 'leave') ? ['It hurts a little. Ines tied the bandage so I can pull it tight with my teeth. She thinks of everything, that one.'] : ['My arm is fine. It\'s my knees you should worry about, they\'re seventy years old.'] },
      wife: { say: ['She was at her sister\'s, right by the water, so they could have taken the ferry. I hope so.', 'She always picks up on the fourth ring. There\'s no signal now, but I still hold the phone to my ear and count to four.'] },
      axe: { say: ['Don\'t swing it when you\'re tired. One good hit is better than three bad ones.'] },
    },
  },
};
