import type { Game } from './game';
import type { Person, PersonId } from './people';
import { STEPS } from './story';
import { LATER, NEWCOMERS } from './talk-later';

/**
 * Conversations. Everything a survivor can say is data in TALKS; Conversation only walks through it.
 * What has been talked about is kept in `game.said` as flags like `nurse:met`, and goes into the save.
 */
export interface Reply {
  text: string;
  /** The node it leads to. Without one the talk ends. */
  to?: string;
  when?: (g: Game) => boolean;
  run?: (g: Game) => void;
}
export interface Node {
  say: string[] | ((g: Game) => string[]);
  /** Without replies and `next`, a node offers the person's topics. An empty list ends the talk. */
  replies?: Reply[];
  next?: string;
  /** Runs once, when the node is reached. */
  run?: (g: Game) => void;
}
/** Something noticed when the talk opens, said once. */
interface Remark { id: string; when: (g: Game) => boolean; say: string; /** The introduction already covers it. */ met?: true }
export interface Script {
  name: string;
  meet: (g: Game) => string[];
  remarks: Remark[];
  /** Plain greetings, for when there is nothing new. */
  hello: string[];
  /** Offered one at a time, before the topics. */
  asides: Reply[];
  /** The big thing, themselves, what to do next. Each can be asked once. */
  topics: Reply[];
  bye: string;
  /** Said instead of a greeting when the player has just fired close by. */
  startled?: string;
  nodes: Record<string, Node>;
}

const hurt = (g: Game, below: number) => g.player.health < below;
const shedCut = (g: Game) => g.level.doors.some((d) => d.name === 'shed' && !d.locked) && !g.waveMode;
const treatedNow = (g: Game) => `nurse:treated:${STEPS[g.step].id}`;
/** How far along the radio is. */
const radio = (g: Game): 'used' | 'battery' | 'key' | 'none' => g.radioUsed ? 'used' : g.items.has('battery') ? 'battery' : g.items.has('flatkey') ? 'key' : 'none';
const byRadio = (lines: Record<ReturnType<typeof radio>, string[]>) => (g: Game) => lines[radio(g)];
/** What has become of the Super, as far as anybody up here can tell. */
export function superState(g: Game): 'dead' | 'fled' | 'loose' | 'shut' {
  return g.bossDead ? 'dead' : [1, 3, 5].includes(g.superStage) ? 'fled' : g.superStage || g.boss?.loose ? 'loose' : 'shut';
}
const bySuper = (lines: Record<ReturnType<typeof superState>, string[]>) => (g: Game) => lines[superState(g)];

export const TALKS: Record<PersonId, Script> = {
  ...NEWCOMERS,
  nurse: {
    name: 'Ines',
    meet: (g) => [
      'Stop there. Hands. Both sides.',
      'Okay. In. Door, and the chain.',
      'I\'m Ines. The radio is Theo. The spade is Mr. Okafor. Don\'t make sudden moves near him.',
      ...(hurt(g, 60) ? ['You\'re bleeding. Sit. No, sit, I can see it from here.'] : []),
      ...(g.kills >= 15 ? ['That was you downstairs? All of that? We counted the shots. We stopped counting.'] : []),
    ],
    remarks: [
      { id: 'dead', when: (g) => g.bossDead, say: 'No keys tonight. That means he\'s dead, doesn\'t it.' },
      { id: 'fled', when: (g) => superState(g) === 'fled', say: 'Mr. Pruitt went past our door. There\'s blood all along the hall. Turn around. Okay, not yours.' },
      { id: 'cutters', when: (g) => shedCut(g), say: 'Mr. Okafor knows about his chain. Apologise. He folds in about two seconds.' },
      { id: 'many', met: true, when: (g) => g.kills >= 25, say: 'Is any of that blood yours? Arms up. Turn. Fine. Go wash your face.' },
    ],
    hello: ['Let me look at you. Fine.', 'Door. Door, please.', 'Anything new, or just checking we\'re alive?'],
    asides: [
      { text: 'Can you look at this?', to: 'treat', when: (g) => hurt(g, g.player.maxHealth) && !g.said.has(treatedNow(g)) },
      { text: 'I found your note, in the laundry.', to: 'laundry', when: (g) => g.read.has('laundry') },
      { text: 'Do you know Dom, from the kiosk?', to: 'dom', when: (g) => g.read.has('shopbook') },
    ],
    topics: [
      { text: 'So what do we do now?', to: 'plan' },
      { text: 'What is that big thing?', to: 'super' },
      { text: 'Are you okay?', to: 'self' },
    ],
    bye: 'I gotta go.',
    startled: 'That was you? Not near my door. Not ever near my door.',
    nodes: {
      treat: {
        say: (g) => [
          hurt(g, 35) ? 'Down. On the floor, now. How are you still standing up?' : 'Arm out. Look at the wall. This stings.',
          'Done. Keep it dry. If it goes hot and red, you come straight back here.',
        ],
        run: (g) => { g.said.add(treatedNow(g)); g.treat(); },
      },
      laundry: {
        say: (g) => [
          'Dom. Every single week, that key is in his shirt pocket.',
          g.items.has('key') ? 'Keep it. He\'s not coming back for it.' : 'Then it\'s still on the table. Nobody\'s been down there since.',
        ],
      },
      dom: { say: ['He talks through the whole wash cycle. Football, his knee, football.', 'He went out to check the pumps when the lights died. That was Monday.'] },
      plan: {
        say: (g) => [
          ...(g.powerOn ? [] : ['Power first. We can\'t do anything in the dark.']),
          ...(g.batteryAsked || radio(g) !== 'none' ? byRadio({
            used: ['Transit office. I\'m packing the medical bag. Five minutes.'],
            battery: ['That\'s the battery? Give it to Theo before he climbs the walls.'],
            key: ['Then it\'s just 2C. Battery\'s by the fish tank.'],
            none: ['Theo needs a battery from 2C. The 2B family had the spare key.', 'They had two little ones. Go in ready. I mean it.'],
          })(g) : ['Ask Theo. He has a plan. It\'s the radio. It\'s always the radio.']),
          g.said.has('groundskeeper:plan') ? 'And you\'re taking that shotgun. Don\'t argue with me.' : 'Ask Mr. Okafor about the gun. He won\'t bring it up himself.',
        ],
      },
      super: {
        say: (g) => [
          ...bySuper({
            dead: ['He fixed my sink in March. Left his number on my fridge in case it dripped again.', 'It\'s still there.'],
            fled: ['Mr. Pruitt. The caretaker. He lives on four.', 'You made him bleed. I didn\'t think he still could.'],
            loose: ['Mr. Pruitt. The caretaker. Bitten the first night, and every night since he\'s bigger.', 'He tries every door. Keys first. If you hear keys, be somewhere else.'],
            shut: ['Mr. Pruitt. The caretaker. Bitten the first night, and every night since he\'s bigger.', 'He shut himself in the stairwell when the power went. If you hear keys, run.'],
          })(g),
          ...(g.read.has('super') ? ['You read his note. So a few days ago he could still write. Still say please.'] : []),
        ],
      },
      self: { say: ['Fine. I haven\'t slept since Monday. Fine.', 'My flat\'s on the ground floor. I keep thinking I left the stove on. Stupid.'] },
    },
  },

  student: {
    name: 'Theo',
    meet: (g) => [
      'Don\'t shoot! Not one of them! Theo! I\'m Theo!',
      'Room 5. Ground floor. Well. Was. Is. Probably still is, I just don\'t live there now.',
      ...(g.read.has('student') ? ['Wait, you were in my room? You read the note. Cool. Great. Love that.'] : []),
      ...(hurt(g, 40) ? ['You\'re dripping. Ines! Ines, they\'re dripping on the carpet!'] : []),
    ],
    remarks: [
      { id: 'dead', when: (g) => g.bossDead, say: 'You killed him? I heard the whole thing through the floor. It went on forever. I had my hands over my ears.' },
      { id: 'radio', when: (g) => radio(g) === 'used', say: 'I heard you! On my set! They have a bus. An actual bus with wheels!' },
      { id: 'battery', when: (g) => radio(g) === 'battery', say: 'That\'s the aquarium battery? That\'s twelve volts. That\'s perfect. I could kiss you. I won\'t.' },
      { id: 'key', when: (g) => radio(g) === 'key', say: 'That\'s the 2C key? So you went in 2B. Don\'t tell me. Okay, was it bad? Don\'t tell me.' },
      { id: 'fled', when: (g) => superState(g) === 'fled', say: 'He went up the stairs fast. He\'s never fast. He\'s a slow, heavy step-drag. What did you do?' },
      { id: 'power', met: true, when: (g) => g.powerOn, say: 'The fridge is humming again. Best sound I have ever heard, and I\'ve heard a lot of sounds.' },
      { id: 'hurt', met: true, when: (g) => hurt(g, 35), say: 'Ines? Ines! Okay, nobody panic. I\'m panicking. Ines!' },
    ],
    hello: ['The radio\'s on the emergency loop. "Stay indoors. Do not travel." Same lady, every ten minutes.', 'The army channel stopped an hour ago. Mid-sentence. Just gone.', 'Shh. Listen. No. Nothing. I thought I heard keys.'],
    asides: [
      { text: 'I cut the shed open with your bolt cutters.', to: 'chain', when: (g) => shedCut(g) },
      { text: 'I have the bolt cutters you borrowed.', to: 'cutters', when: (g) => g.items.has('cutters') && !shedCut(g) },
      { text: 'It\'s quieter out there now.', to: 'quiet', when: (g) => g.kills >= 20 },
    ],
    topics: [
      { text: 'What\'s the plan with the radio?', to: 'plan' },
      { text: 'Have you seen that big thing?', to: 'super' },
      { text: 'What did you do before this?', to: 'self' },
    ],
    bye: 'Okay, see you.',
    startled: 'Was that you?! My ears are ringing. Those are my career, those ears.',
    nodes: {
      chain: { say: ['His shed? You cut Mr. Okafor\'s chain? With his own cutters?', 'The cutters I was supposed to give back on Sunday? Please never say my name near him.'] },
      cutters: { say: ['Those are Mr. Okafor\'s. For my bike lock. Long story. Short story, really.', 'Keep them. I\'ll explain to him. At some point. Possibly.'] },
      quiet: { say: ['Yeah. I can hear the rain on the window again. I slept an hour.', 'Thanks. Really. I mean it, I\'m not doing a bit.'] },
      plan: {
        say: byRadio({
          used: ['The transit office. Past the park, end of the path.', 'They didn\'t say how long they\'d wait. I\'m not thinking about it. I\'m thinking about it.'],
          battery: ['Up to 4A. There\'s a real transmitter up there. Mine only listens.', 'Clamp it on, red to red, black to black, and just talk. Somebody\'s always listening. Right?'],
          key: ['Mine only listens. There\'s a real set in 4A, but no power.', 'The fish guy in 2C runs his tank pump off a battery. You\'ve got his key, so. Go. Please.'],
          none: [
            'Mine only listens. There\'s a real transmitter in 4A, but no power.',
            'The fish guy in 2C runs his tank pump off a battery. That would do it. His door\'s locked.',
            'The family in 2B kept his spare key. I went down once. I heard them moving around inside. I came back up.',
          ],
        }),
        run: (g) => g.askForBattery(),
      },
      super: { say: bySuper({
        dead: ['I saw him once, through the peephole. He had to bend down to look in.', 'I\'m going to stop checking the peephole now. Forever, maybe.'],
        fled: ['Didn\'t see him. Heard him. Forty keys on one ring, I swear. You can tell which floor from the echo.', 'He stopped right above us. Then nothing.'],
        loose: ['Once, through the peephole. He had to bend down to look in.', 'He stood there an hour. I counted my breaths so I\'d stop doing them loud.'],
        shut: ['Mr. Pruitt? Once, through the peephole. He had to bend down to look in.', 'He stood there an hour. I counted my breaths so I\'d stop doing them loud.'],
      }) },
      self: { say: ['Sound engineering. Second year.', 'I can tell you how long every hallway in this building echoes. First time anyone\'s needed that.'] },
    },
  },

  groundskeeper: {
    name: 'Mr. Okafor',
    meet: (g) => shedCut(g) ? [
      'So. You\'re the one who cut my chain.',
      'Okafor. I keep the gardens here. Kept. The grass doesn\'t know the difference yet.',
    ] : [
      'Good evening. Okafor. I keep the gardens here.',
      'The shed in the park is locked. That was me. Nobody should be out in the park now.',
    ],
    remarks: [
      { id: 'dead', when: (g) => g.bossDead, say: 'So Pruitt is gone. We played cards on Sundays. He cheated, and badly. I let him.' },
      { id: 'fled', when: (g) => superState(g) === 'fled', say: 'I heard him take the stairs running. So he can be hurt. Good. That is good to know.' },
      { id: 'chain', met: true, when: (g) => shedCut(g), say: 'My chain. Yes. I heard it go from up here. It was a cheap chain.' },
      { id: 'many', when: (g) => g.kills >= 20, say: 'I watched you from the window. You don\'t look back at them after.' },
    ],
    hello: ['You came back. Good.', 'Sit for a minute. Your legs will thank you.', 'Quiet. I\'m keeping an eye on the door.'],
    asides: [
      { text: 'Sorry about the chain.', to: 'chain', when: (g) => shedCut(g) },
      { text: 'You saw Mr. Pruitt in the park.', to: 'park', when: (g) => g.read.has('groundskeeper') },
      { text: 'Theo\'s sorry about your bolt cutters.', to: 'theo', when: (g) => g.said.has('student:met') && (g.read.has('student') || g.items.has('cutters')) },
    ],
    topics: [
      { text: 'Is there anything here I can use?', to: 'plan' },
      { text: 'How do I stop Mr. Pruitt?', to: 'super' },
      { text: 'Do you have family out there?', to: 'self' },
    ],
    bye: 'I\'ll be back.',
    startled: 'Was that you shooting? Hm. Warn an old man next time.',
    nodes: {
      chain: { say: ['A chain is a chain. Did you get the fuel?', 'Then it was a fair trade.'] },
      park: { say: ['Three nights. Straight through my marigolds, every time.', 'I shouted at him like he was a dog in the beds. He turned and looked at me. I did not shout again.'] },
      theo: { say: ['Is he? He takes the long way round the kitchen so he doesn\'t pass me.', 'Tell him the cutters don\'t matter. Only the hiding. The hiding makes me feel old.'] },
      plan: {
        say: ['There\'s a shotgun in 3C, across the hall. By the broken cabinet.', 'I should have fetched it. I\'ve never fired one. The spade I understand.', 'Here. Six. They fit yours.'],
        run: (g) => g.giveRounds(6),
      },
      super: { say: bySuper({
        dead: ['You already did.'],
        fled: ['The same as last time. He ran, didn\'t he?', 'When his head goes down, he charges. Step to the side. He turns like a lorry.'],
        loose: ['When his head goes down, he charges. Step to the side. He turns like a lorry.', 'After, he stands and breathes. That is when.'],
        shut: ['When his head goes down, he charges. Step to the side. He turns like a lorry.', 'And don\'t trust a door to keep him out. He goes through them.'],
      }) },
      self: { say: ['My wife. Grace. She went to her sister\'s by the water last week.', 'Every night I try to call. There is no signal. I try anyway. It\'s the trying.'] },
    },
  },
};

/** After the bus the three have other things on their minds. */
const scriptOf = (who: PersonId, g: Game) => (g.step >= STEPS.findIndex((k) => k.id === 'depot') && LATER[who]) || TALKS[who];

/** The flag set by something with a memory: a topic, an aside or a remark. */
const flagOf = (who: PersonId, key: string) => `${who}:${key}`;
const seenRemark = (id: string) => `saw-${id}`;
/** Is this a flag the game could have stored? Saves with anything else are refused. */
export function knownFlag(f: unknown): f is string {
  if (typeof f !== 'string') return false;
  const [who, key, step, more] = f.split(':');
  if (!Object.hasOwn(TALKS, who) || more !== undefined) return false;
  if (step !== undefined) return who === 'nurse' && key === 'treated' && STEPS.some((k) => k.id === step);
  return key === 'met' || [TALKS[who as PersonId], LATER[who as PersonId]].some((t) => t && ([...t.asides, ...t.topics].some((r) => r.to === key) || t.remarks.some((r) => seenRemark(r.id) === key)));
}
export const nameOf = (id: PersonId) => TALKS[id].name;

/** One talk in progress. The world waits until `done`. */
export class Conversation {
  node = ''; lines: string[] = []; line = 0; done = false;
  /** Offered after the last line. */
  replies: Reply[] = [];
  /** The highlighted reply. */
  picked = 0;
  readonly who: PersonId;
  readonly name: string;
  private next?: string;
  private script: Script;

  constructor(private g: Game, readonly person: Person) {
    const who = this.who = person.id, t = this.script = scriptOf(who, g), said = g.said;
    this.name = t.name;
    if (!said.has(flagOf(who, 'met'))) {
      said.add(flagOf(who, 'met'));
      // The introduction takes in the biggest news. The rest keeps for next time.
      const now = t.remarks.filter((r) => r.when(g)), big = now.find((r) => !r.met);
      for (const r of now) if (r.met || r === big) said.add(flagOf(who, seenRemark(r.id)));
      this.show('meet', { say: [...t.meet(g), ...(big ? [big.say] : [])] });
      return;
    }
    const news = t.remarks.find((r) => !said.has(flagOf(who, seenRemark(r.id))) && r.when(g));
    if (news) said.add(flagOf(who, seenRemark(news.id)));
    const hello = person.startled ? t.startled ?? 'Was that you shooting? You scared me!' : news?.say ?? t.hello[person.talks++ % t.hello.length];
    this.show('hello', { say: [hello] });
  }

  private show(id: string, n: Node) {
    this.node = id;
    this.lines = typeof n.say === 'function' ? n.say(this.g) : n.say;
    this.line = 0; this.picked = 0; this.next = n.next;
    n.run?.(this.g);
    this.replies = n.next ? [] : (n.replies ?? this.menu()).filter((r) => !r.when || r.when(this.g)).slice(0, 4);
    this.person.speak();
  }

  /** One aside at most, then the topics, then a way out. Whatever has been asked is gone, and with nothing left to ask the talk just ends. */
  private menu(): Reply[] {
    const t = this.script, seen = (r: Reply) => this.g.said.has(flagOf(this.who, r.to!));
    const aside = t.asides.filter((r) => (r.to === 'treat' || !seen(r)) && r.when!(this.g)).slice(0, 1);
    const open = [...aside, ...t.topics.filter((r) => !seen(r)).slice(0, 3 - aside.length)];
    return open.length ? [...open, { text: t.bye }] : [];
  }

  /** Are the replies on screen, waiting for a choice? */
  get asking() { return !this.done && this.line >= this.lines.length - 1 && this.replies.length > 0; }

  /** E, a click or a tap: the next line, the highlighted reply, or the end. */
  press() {
    if (this.done) return;
    if (this.line < this.lines.length - 1) { this.line++; this.person.speak(); }
    else if (this.replies.length) this.choose(this.picked);
    else if (this.next) this.show(this.next, this.script.nodes[this.next]);
    else this.done = true;
  }
  move(by: number) { if (this.asking) this.picked = (this.picked + by + this.replies.length) % this.replies.length; }

  /** Give reply `i`. Only counts once the replies are on screen. */
  choose(i: number): boolean {
    const r = this.asking ? this.replies[i] : undefined;
    if (!r) return false;
    r.run?.(this.g);
    if (!r.to) { this.done = true; return true; }
    const flag = flagOf(this.who, r.to);
    if (knownFlag(flag)) this.g.said.add(flag);
    this.show(r.to, this.script.nodes[r.to]);
    return true;
  }
}
