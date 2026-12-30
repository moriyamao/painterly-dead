import { SOLDIERS } from './talk-squad';
import { night, nightTold } from './fates';
import type { Game } from './game';
import type { Cue, Person, PersonId } from './people';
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
  /** The same, but only when this line comes up. */
  at?: [line: number, run: (g: Game) => void];
}
/** Something noticed when the talk opens, said once. */
interface Remark { id: string; when: (g: Game) => boolean; say: string; /** The introduction already covers it. */ met?: true }
export interface Script {
  name: string;
  meet: (g: Game) => string[];
  remarks: Remark[];
  /** Plain greetings, for when there is nothing new. */
  hello: (string | ((g: Game) => string))[];
  /** Offered one at a time, before the topics. */
  asides: Reply[];
  /** The big thing, themselves, what to do next. Each can be asked once. */
  topics: Reply[];
  bye: string;
  /** Said instead of a greeting when somebody has just fired close by. */
  startled: string;
  nodes: Record<string, Node>;
  /** Flags set by what happens to them and not by anything said. */
  facts?: string[];
}

/** Lines with a beat of their own, by the words, since what comes before them differs from run to run. */
const HALT = 'Whoa, whoa, hands up! Hands... oh my god, you\'re army. You\'re actually army.', PILLOWCASE = 'We were waving a pillowcase out the window when we heard the helicopter. Did they see us?', BLEEDING = 'Wait, you\'re bleeding. Come here, I\'ll take a look.';
const CUES: Record<string, Cue> = { [HALT]: 'halt', [PILLOWCASE]: 'window', [BLEEDING]: 'offer' };
/** The same for everybody else, by how the line begins. */
export const OPENINGS: Partial<Record<PersonId, [string, Cue][]>> = {
  student: [['Don\'t shoot! I\'m not one', 'surrender'], ['Hang on, there\'s this lady', 'listen'], ['Shh, wait.', 'listen'], ['You got the battery', 'yes'], ['Mr. Pruitt? Once, through', 'stoop'], ['Once, through the peephole', 'stoop'], ['Yeah! Somebody\'s reading', 'listen'], ['Hi, I\'m Theo.', 'yes']],
  groundskeeper: [['Here, take these', 'give'], ['I try to call every night', 'ring'], ['She always picks up', 'ring'], ['It\'s the bite.', 'numb'], ['My wife\'s name is Grace', 'heart'], ['My wife, Grace.', 'heart'], ['Thank you, my friend.', 'heart'], ['It hurts a little.', 'numb']],
  driver: [['Hey, you made it!', 'steer'], ['There should be a spare', 'point'], ['He didn\'t even pay', 'shrug'], ['I\'ve been driving', 'steer'], ['This is as far as the bus', 'shrug']],
  mechanic: [['Oh, this?', 'hide'], ['It was this morning', 'show'], ['Is it hot in here', 'sweat'], ['I\'m fine. I just need', 'sweat'], ['Thanks. I just need', 'hide']],
  conductor: [['Want to see a picture', 'photo'], ['Whoa! You nearly', 'chest'], ['I don\'t know. He\'s sweating', 'hair'], ['Ben told me.', 'hair'], ['Thanks. He made me', 'chest'], ['Yeah, take these', 'give']],
  cleaner: [['Hello, dear, I\'m Joy', 'give'], ['Oh! You gave me', 'mouth'], ['No, I\'m not.', 'mouth'], ['I tucked Carlo', 'mouth'], ['Not really, dear.', 'mouth']],
};
export const cueFor = (who: PersonId, line: string): Cue | undefined => CUES[line] ?? OPENINGS[who]?.find(([a]) => line.startsWith(a))?.[1];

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
  ...SOLDIERS,
  nurse: {
    name: 'Ines',
    meet: (g) => [
      ...(g.player.soldier ? [HALT, PILLOWCASE]
        : ['Whoa, whoa, hands up! Let me see them.', 'Okay, you\'re okay. Sorry, we\'ve had a rough couple of days.']),
      'I\'m Ines, I\'m a nurse. That\'s Theo by the radio and Mr. Okafor with the spade.',
      ...(hurt(g, 60) ? [BLEEDING] : []),
      ...(g.kills >= 15 && !g.player.soldier ? ['Was that you shooting down there? We thought it was the army or something.'] : []),
    ],
    remarks: [
      { id: 'dead', when: (g) => g.bossDead, say: 'It\'s gone quiet. Did you really kill him?' },
      { id: 'fled', when: (g) => superState(g) === 'fled', say: 'Mr. Pruitt just ran past our door. He was bleeding everywhere. Was that you?' },
      { id: 'cutters', when: (g) => shedCut(g), say: 'Heads up, Mr. Okafor knows you cut his chain. He\'s not really mad. Just say sorry.' },
      { id: 'many', met: true, when: (g) => g.kills >= 25, say: 'Is any of that blood yours? Turn around, let me see. Okay, good. Go wash your face.' },
    ],
    hello: ['Let me look at you. Okay, you\'re fine.', 'You\'re back. Anything new?', 'Close the door, close the door.'],
    startled: 'Was that you? Please don\'t ever shoot near my door again.',
    asides: [
      { text: 'Can you look at this?', to: 'treat', when: (g) => hurt(g, g.player.maxHealth) && !g.said.has(treatedNow(g)) },
      { text: 'I\'m here to get you all out.', to: 'out', when: (g) => g.player.soldier && !g.radioUsed },
      { text: 'I found your note, in the laundry.', to: 'laundry', when: (g) => g.read.has('laundry') },
      { text: 'I was in 3E, with the sewing machine.', to: 'petrie', when: (g) => g.read.has('coat') },
      { text: 'Do you know Dom, from the kiosk?', to: 'dom', when: (g) => g.read.has('shopbook') },
    ],
    topics: [
      { text: 'So what do we do now?', to: 'plan' },
      { text: 'Were you at the hospital when it started?', to: 'hospital', when: () => !!night() },
      { text: 'What is that big thing?', to: 'super' },
      { text: 'Are you okay?', to: 'self' },
    ],
    bye: 'I gotta go.',
    nodes: {
      treat: {
        say: (g) => [
          hurt(g, 35) ? 'Oh my god, sit down. How are you even walking?' : 'Give me your arm and look at the wall, this is going to sting.',
          'Okay, all done. Keep it dry, and if it gets hot and red, come straight back to me.',
        ],
        run: (g) => { g.said.add(treatedNow(g)); g.tended(() => g.treat()); },
      },
      out: { say: ['Oh, thank god. So where\'s the helicopter?', 'It can\'t land again? Of course it can\'t.', 'Fine, then we find another way. Theo got through to somebody this morning, then the battery died.'] },
      laundry: {
        say: (g) => [
          'Oh, the key thing? Yeah, Dom leaves it in his shirt every single week.',
          g.items.has('key') ? 'You took it? That\'s fine, he won\'t mind. If he\'s still... yeah.' : 'It should still be on the table down there.',
        ],
      },
      petrie: { say: ['Mrs. Petrie? She made all our bandages. We knocked on Wednesday and we could hear her sewing, so we thought she was okay.', 'She can\'t hear anybody knock. I knew that. I should\'ve got her key and gone in.'] },
      dom: { say: ['Yeah, he does his washing here. He never stops talking, it\'s always football or his bad knee.', 'He went back to the gas station when the lights died on Monday, and I haven\'t seen him since.'] },
      plan: {
        say: (g) => [
          ...(g.powerOn ? [] : ['Can you get the power back first? We can\'t see anything out there.']),
          ...(g.batteryAsked || radio(g) !== 'none' ? byRadio({
            used: ['We go and find Nena\'s bus. Just let me grab the medical stuff.'],
            battery: ['Is that the battery? Go show Theo, he\'ll lose his mind.'],
            key: ['You\'ve got the key, so now you just need to get into flat 2C. The battery\'s next to the fish tank.'],
            none: ['We need a battery from flat 2C, downstairs. The family in 2B had the spare key. They had kids, so... just be ready for that.'],
          })(g) : ['Talk to Theo. He got through to somebody this morning, then the battery died.']),
          g.said.has('groundskeeper:plan') ? 'And grab that shotgun from across the hall if you haven\'t yet.' : 'Ask Mr. Okafor about the gun, too. He knows where it is.',
        ],
      },
      super: {
        say: (g) => [
          ...bySuper({
            dead: ['He fixed my sink in March. He left his number on my fridge in case it dripped again.', 'It\'s still there.'],
            fled: ['That\'s Mr. Pruitt, he looks after the building. He lives on the fourth floor, and on Monday night we heard him walking around up there for hours.', 'You hurt him, though. I didn\'t think anything could.'],
            loose: ['That\'s Mr. Pruitt, he looks after the building. He got bitten on the first night and he just... kept getting bigger.', 'On Monday night he went round and tried all the doors. If you hear keys, hide.'],
            shut: ['That\'s Mr. Pruitt, he looks after the building. He got bitten on the first night and he just... kept getting bigger.', 'He locked himself in the stairwell on Monday night. If you hear keys, that\'s him, so just run.'],
          })(g),
          ...(g.read.has('super') ? ['You saw the note downstairs? So he could still write a few days ago. That\'s horrible.'] : []),
        ],
      },
      hospital: { say: () => nightTold() },
      self: { say: ['Me? I\'m fine. I haven\'t slept since Monday, but I\'m fine.', 'My flat\'s downstairs. I keep thinking I left the stove on.'] },
    },
  },

  student: {
    name: 'Theo',
    meet: (g) => [
      'Don\'t shoot! I\'m not one of them, I\'m Theo.',
      'I live in room 5, on the ground floor. Well, I used to.',
      ...(g.read.has('student') ? ['Wait, you were in my room? You read my note? Okay, that\'s embarrassing.'] : []),
      ...(hurt(g, 40) ? ['Dude, you\'re bleeding a lot. Go talk to Ines, she\'s a nurse.'] : []),
    ],
    remarks: [
      { id: 'dead', when: (g) => g.bossDead, say: 'You killed him? I heard the whole thing through the floor. I had my hands over my ears.' },
      { id: 'radio', when: (g) => radio(g) === 'used', say: 'I heard you two talking on my radio! She said four, so she\'s counting you too.' },
      { id: 'battery', when: (g) => radio(g) === 'battery', say: 'You got the battery from the fish tank? Oh man, yes!' },
      { id: 'key', when: (g) => radio(g) === 'key', say: 'Is that the key for 2C? So you went in 2B. Was it bad?' },
      { id: 'fled', when: (g) => superState(g) === 'fled', say: 'Mr. Pruitt ran up the stairs! He was running away from you! What did you do to him?' },
      { id: 'power', met: true, when: (g) => g.powerOn, say: 'The fridge is humming again! That\'s the best sound I\'ve ever heard. Was that you?' },
      { id: 'hurt', met: true, when: (g) => hurt(g, 35), say: 'Uh, Ines? Ines! They need help over here!' },
    ],
    hello: [(g) => g.radioUsed ? 'I\'m leaving the radio on in case she calls back.' : 'Hang on, there\'s this lady on the radio. She comes on every few minutes and I don\'t want to miss her.', (g) => g.bossDead ? 'Oh, it\'s you. You scared me.' : 'Shh, wait. No, it\'s nothing, I thought I heard keys.', 'Oh, it\'s you. You scared me.'],
    startled: 'Was that you?! My ears are ringing.',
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
    nodes: {
      chain: { say: ['The shed? You cut Mr. Okafor\'s chain? With his own cutters?', 'I was supposed to give those back on Sunday. Please never say my name near him.'] },
      cutters: { say: ['Oh, those are Mr. Okafor\'s. I needed them for my bike lock.', 'You can use them. I\'ll tell him later.'] },
      quiet: { say: ['Yeah. I can hear the rain on the window again. I actually slept for an hour.', 'Thanks, by the way. Seriously.'] },
      plan: {
        say: byRadio({
          used: ['We go to Nena\'s bus. She\'s at the transit office, that\'s past the park, at the end of the path.', 'I really hope she waits for us.'],
          battery: ['Take it up to 4A and hook it up to the big radio. I already left it on the right channel, so you just have to talk.', 'I went up there at six this morning with my shoes off so nobody would hear me. The whole way up I could hear keys, and it was just mine in my pocket.'],
          key: ['So mine can only listen. There\'s a proper one in 4A, upstairs, but it\'s got no power.', 'The guy in 2C has a battery for his fish tank. You\'ve got his key already, so go get it.'],
          none: [
            'So mine can only listen. There\'s a proper one in 4A, upstairs, but it\'s got no power.',
            'The guy in 2C has a battery for his fish tank. That would work. His door\'s locked, though.',
            'The family in 2B has his spare key. I went down there once, but I heard them moving around and I just... left.',
          ],
        }),
        run: (g) => g.askForBattery(),
      },
      super: { say: bySuper({
        dead: ['I saw him once, through the peephole. He had to bend down to look in.', 'I\'m so glad he\'s dead.'],
        fled: ['Not this time, I just heard his keys. You can tell which floor he\'s on from the echo.', 'He stopped right above us, and then it went quiet.'],
        loose: ['Once, through the peephole. Monday night. He had to bend down to look in.', 'He stood there for like an hour. I didn\'t breathe.'],
        shut: ['Mr. Pruitt? Once, through the peephole. Monday night. He had to bend down to look in.', 'He stood there for like an hour. I didn\'t breathe.'],
      }) },
      self: { say: ['I\'m in college. I\'m studying sound engineering, so I\'m kind of good with radios.', 'I had an exam on Tuesday and I didn\'t study for it at all. So I guess there\'s a bright side.'] },
    },
  },

  groundskeeper: {
    name: 'Mr. Okafor',
    meet: (g) => shedCut(g) ? [
      'So it was you who cut my chain, eh?',
      'I\'m joking, mostly. I\'m Okafor, I look after the gardens here.',
    ] : [
      'Good evening. I\'m Okafor, I look after the gardens here.',
      'If you go out to the park, the shed is locked. That was me. I didn\'t want anybody going out there.',
    ],
    remarks: [
      { id: 'dead', when: (g) => g.bossDead, say: 'So Pruitt is gone. We used to play cards on Sundays. He cheated, and he was so bad at it that I just let him.' },
      { id: 'fled', when: (g) => superState(g) === 'fled', say: 'I heard him run up the stairs. So you can hurt him, that\'s good to know.' },
      { id: 'chain', met: true, when: (g) => shedCut(g), say: 'You cut my chain, didn\'t you? It\'s alright, it\'s alright. You needed the fuel.' },
      { id: 'many', when: (g) => g.kills >= 20, say: 'I was watching you from the window. You don\'t look back at them after.' },
    ],
    hello: ['Ah, good, you\'re back.', 'Sit down for a minute, your legs will thank you.', 'It\'s all quiet here, I\'m keeping watch.'],
    startled: 'Was that you shooting? Warn an old man next time.',
    asides: [
      { text: 'I found a little bell in Mr. Pruitt\'s store.', to: 'bell', when: (g) => g.items.has('bell') && !g.bossDead },
      { text: 'Sorry about the chain.', to: 'chain', when: (g) => shedCut(g) },
      { text: 'You heard keys in the park?', to: 'park', when: (g) => g.read.has('groundskeeper') },
      { text: 'Theo\'s sorry about your bolt cutters.', to: 'theo', when: (g) => g.said.has('student:met') && (g.read.has('student') || g.items.has('cutters')) },
    ],
    topics: [
      { text: 'Is there anything here I can use?', to: 'plan' },
      { text: 'How do I stop Mr. Pruitt?', to: 'super' },
      { text: 'Do you have family out there?', to: 'self' },
    ],
    bye: 'I\'ll be back.',
    nodes: {
      bell: { say: ['That was his wife\'s. She rang it on the stairs when dinner was ready, and he put everything down and came.', 'He still does his rounds every night. I wonder if he\'d still come for his dinner.'] },
      chain: { say: ['It\'s only a chain. I can buy another one.', 'Did you find the fuel? Then it was worth it.'] },
      park: { say: ['I thought it was Mr. Pruitt, because his keys make that same sound.', 'I shouted at it, can you believe that? Then it turned around and looked at me, and I ran.'] },
      theo: { say: ['He told you that? He takes the long way round the kitchen so he doesn\'t have to pass me.', 'Tell him I don\'t care about the cutters. He\'s a good boy.'] },
      plan: {
        say: ['There\'s a shotgun in flat 3C, just across the hall. It\'s by the broken cabinet.', 'I should have taken it, but I\'ve never fired one. I\'m better with this spade.', 'Here, take these as well. Six bullets, they\'re for a pistol like yours.'],
        at: [2, (g) => g.handed('rounds', () => g.giveRounds(6))],
      },
      super: { say: bySuper({
        dead: ['You already did, my friend.'],
        fled: ['Just do what you did last time. He ran away from you, no?', 'When he puts his head down he\'s going to charge. Move to the side. He can\'t turn.'],
        loose: ['When he puts his head down he\'s going to charge. Move to the side. He can\'t turn.', 'After that he needs a moment to breathe. That\'s when you shoot.'],
        shut: ['When he puts his head down he\'s going to charge. Move to the side. He can\'t turn.', 'And don\'t hide behind a door. He goes straight through them.'],
      }) },
      self: { say: ['My wife, Grace. She went to see her sister by the water last week, so she wasn\'t here for this.', 'I try to call every night. There\'s no signal, but I still try.'] },
    },
  },
};

/** After the bus the three have other things on their minds. */
const scriptOf = (who: PersonId, g: Game) => (g.step >= STEPS.findIndex((k) => k.id === 'depot') && LATER[who]) || TALKS[who];

/** The flag set by something with a memory: a topic, an aside, an answer or a remark. */
const flagOf = (who: PersonId, key: string) => `${who}:${key}`;
const seenRemark = (id: string) => `saw-${id}`;
/** Whose lines come over the radio, with a hiss before them. */
export const OVER_RADIO = /^(Base|Pilot|Dizon):/;
/** Is this a flag the game could have stored? Saves with anything else are refused. */
export function knownFlag(f: unknown): f is string {
  if (typeof f !== 'string') return false;
  const [who, key, step, more] = f.split(':');
  if (!Object.hasOwn(TALKS, who) || more !== undefined) return false;
  if (step !== undefined) return who === 'nurse' && key === 'treated' && STEPS.some((k) => k.id === step);
  return key === 'met' || [TALKS[who as PersonId], LATER[who as PersonId]].some((t) => t && ([...t.asides, ...t.topics, ...Object.values(t.nodes).flatMap((n) => n.replies ?? [])].some((r) => r.to === key) || t.facts?.includes(key) || t.remarks.some((r) => seenRemark(r.id) === key)));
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
    // Somebody who has just been shot past says so, and keeps the rest for next time.
    const news = person.startled ? undefined : t.remarks.find((r) => !said.has(flagOf(who, seenRemark(r.id))) && r.when(g));
    if (news) said.add(flagOf(who, seenRemark(news.id)));
    const hello = person.startled ? t.startled : news?.say ?? t.hello[person.talks++ % t.hello.length];
    this.show('hello', { say: [typeof hello === 'string' ? hello : hello(g)] });
  }

  private show(id: string, n: Node) {
    this.node = id;
    this.lines = typeof n.say === 'function' ? n.say(this.g) : n.say;
    this.line = 0; this.picked = 0; this.next = n.next;
    n.run?.(this.g); this.now = n.at ?? null;
    this.replies = n.next ? [] : (n.replies ?? this.menu()).filter((r) => !r.when || r.when(this.g)).slice(0, 4);
    this.say();
  }

  /** What happens with one particular line, once. */
  private now: [line: number, run: (g: Game) => void] | null = null;
  private say() { const l = this.lines[this.line]; if (this.now && this.line >= Math.min(this.now[0], this.lines.length - 1)) { const run = this.now[1]; this.now = null; run(this.g); } this.person.speak(l, cueFor(this.who, l)); }

  /** One aside at most, then the topics, then a way out. Whatever has been asked is gone, and with nothing left to ask the talk just ends. What somebody needs can be asked until it is settled. */
  private menu(): Reply[] {
    const t = this.script, seen = (r: Reply) => this.g.said.has(flagOf(this.who, r.to!));
    const aside = t.asides.filter((r) => (r.to === 'treat' || !seen(r)) && r.when!(this.g)).slice(0, 1);
    const open = [...aside, ...t.topics.filter((r) => (r.to === 'need' || !seen(r)) && (!r.when || r.when(this.g))).slice(0, 3 - aside.length)];
    return open.length ? [...open, { text: t.bye }] : [];
  }

  /** Are the replies on screen, waiting for a choice? */
  get asking() { return !this.done && this.line >= this.lines.length - 1 && this.replies.length > 0; }

  /** E, a click or a tap: the next line, the highlighted reply, or the end. */
  press() {
    if (this.done) return;
    if (this.line < this.lines.length - 1) { this.line++; this.say(); }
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
