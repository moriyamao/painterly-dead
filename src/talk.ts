import type { Game } from './game';
import type { Person, PersonId } from './people';
import { STEPS } from './story';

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
  /** Can be asked again, and then leads here. */
  again?: string;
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
interface Script {
  name: string;
  meet: (g: Game) => string[];
  remarks: Remark[];
  /** Plain greetings, for when there is nothing new. */
  hello: string[];
  /** Offered one at a time, each only once (unless it has `again`), before the lasting topics. */
  asides: Reply[];
  /** Always there: the Super, themselves, what to do next. */
  topics: Reply[];
  bye: string;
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
  nurse: {
    name: 'Ines',
    meet: (g) => [
      'Whoa, whoa. Hands up. Let me see them.',
      'Okay. You\'re okay. Sorry, we\'ve had a rough couple of days.',
      'I\'m Ines, I\'m a nurse. That\'s Theo by the radio and Mr. Okafor with the spade.',
      ...(hurt(g, 60) ? ['Wait, you\'re bleeding. Come here, I\'ll take a look.'] : []),
      ...(g.kills >= 15 ? ['Was that you shooting down there? We thought it was the army or something.'] : []),
    ],
    remarks: [
      { id: 'dead', when: (g) => g.bossDead, say: 'It\'s gone quiet. Did you really kill it?' },
      { id: 'fled', when: (g) => superState(g) === 'fled', say: 'That big thing just ran past our door. It was bleeding everywhere. Was that you?' },
      { id: 'cutters', when: (g) => shedCut(g), say: 'Heads up, Mr. Okafor knows you cut his chain. He\'s not really mad. Just say sorry.' },
      { id: 'many', met: true, when: (g) => g.kills >= 25, say: 'You\'re covered in blood. Please tell me none of that\'s yours.' },
    ],
    hello: ['Hey. You alright?', 'You\'re back. Anything new?', 'Close the door, close the door.'],
    asides: [
      { text: 'Can you look at this?', to: 'treat', when: (g) => hurt(g, g.player.maxHealth) && !g.said.has(treatedNow(g)) },
      { text: 'I found your note, in the laundry.', to: 'laundry', when: (g) => g.read.has('laundry') },
      { text: 'Do you know Dom, from the kiosk?', to: 'dom', when: (g) => g.read.has('shopbook') },
    ],
    topics: [
      { text: 'So what do we do now?', to: 'plan', again: 'planAgain' },
      { text: 'What is that big thing?', to: 'super', again: 'superAgain' },
      { text: 'Are you okay?', to: 'self', again: 'selfAgain' },
    ],
    bye: 'I gotta go.',
    nodes: {
      treat: {
        say: (g) => [
          hurt(g, 35) ? 'Oh my god, sit down. How are you even walking?' : 'Yeah, let me see. This\'ll sting.',
          'Okay, done. Try not to get it wet.',
        ],
        run: (g) => { g.said.add(treatedNow(g)); g.treat(); },
      },
      laundry: {
        say: (g) => [
          'Oh, the key thing? Yeah, Dom leaves it in his shirt every single week.',
          g.items.has('key') ? 'You took it? That\'s fine, he won\'t mind. If he\'s still... yeah.' : 'It should still be on the table down there.',
        ],
      },
      dom: { say: ['Yeah, he does his washing here. Nice guy, never stops talking.', 'He went out when the lights died and I haven\'t seen him since.'] },
      plan: {
        say: (g) => [
          ...(g.powerOn ? [] : ['Can you get the power back first? We can\'t see anything out there.']),
          ...(g.batteryAsked || radio(g) !== 'none' ? byRadio({
            used: ['We go to the transit office. Let me grab the medical stuff.'],
            battery: ['Is that the battery? Go show Theo, he\'ll lose his mind.'],
            key: ['You\'ve got the key, so it\'s just 2C now. The battery\'s next to the fish tank.'],
            none: ['We need a battery from 2C. The people in 2B had the spare key. They had kids, so... just be ready for that.'],
          })(g) : ['Talk to Theo. He thinks he can call somebody on the radio.']),
          g.said.has('groundskeeper:plan') ? 'And grab that shotgun if you haven\'t.' : 'Ask Mr. Okafor about the gun, too. He knows where it is.',
        ],
      },
      planAgain: { say: ['Same as before. Get the shotgun, help Theo with the radio, don\'t get bitten.'] },
      super: {
        say: (g) => [
          ...bySuper({
            dead: ['I don\'t know what it was. I don\'t care anymore, honestly. It\'s dead.'],
            fled: ['No idea. It lives on the fourth floor, I think. We hear it walking around up there at night.', 'You hurt it, though. I didn\'t think anything could.'],
            loose: ['I don\'t know. It used to be a person, I guess, but it\'s huge.', 'It walks around at night and tries all the doors. If you hear keys, hide.'],
            shut: ['I don\'t know. Something big. It went into the stairwell when the power died and it hasn\'t come out.', 'If you hear keys jingling, that\'s it. Just run.'],
          })(g),
          ...(g.read.has('super') ? ['You saw the note downstairs? So it could still write a few days ago. That\'s horrible.'] : []),
        ],
      },
      superAgain: { say: bySuper({
        dead: ['It\'s dead. Can we not talk about it?'],
        fled: ['It\'s upstairs and it\'s hurt. That\'s all I know.'],
        loose: ['It\'s big and it\'s got keys on it. Really, that\'s all I know.'],
        shut: ['It\'s big and it\'s got keys on it. Really, that\'s all I know.'],
      }) },
      self: { say: ['Me? I\'m fine. I haven\'t slept since Monday, but I\'m fine.', 'My flat\'s downstairs. I keep thinking I left the stove on.'] },
      selfAgain: { say: ['I\'m okay. Thanks for asking, though.'] },
    },
  },

  student: {
    name: 'Theo',
    meet: (g) => [
      'Don\'t shoot! I\'m not one of them, I\'m Theo.',
      'I live in room 5, on the ground floor. Well. Lived.',
      ...(g.read.has('student') ? ['Wait, you were in my room? You read my note? Okay, that\'s embarrassing.'] : []),
      ...(hurt(g, 40) ? ['Dude, you\'re bleeding a lot. Go talk to Ines, she\'s a nurse.'] : []),
    ],
    remarks: [
      { id: 'dead', when: (g) => g.bossDead, say: 'You killed it? You actually killed it? No way.' },
      { id: 'radio', when: (g) => radio(g) === 'used', say: 'You got through! I heard the whole thing on my radio. They\'ve got a bus!' },
      { id: 'battery', when: (g) => radio(g) === 'battery', say: 'You got the battery? Yes! The aquarium one? Oh man, yes!' },
      { id: 'key', when: (g) => radio(g) === 'key', say: 'Is that the key for 2C? So you went in 2B. Was it bad?' },
      { id: 'fled', when: (g) => superState(g) === 'fled', say: 'That big thing ran up the stairs. It ran away. From you! What did you do to it?' },
      { id: 'power', met: true, when: (g) => g.powerOn, say: 'The lights are back! Was that you? That was you, right?' },
      { id: 'hurt', met: true, when: (g) => hurt(g, 35), say: 'Uh, Ines? Ines! They need help over here!' },
    ],
    hello: ['Hey! Still nothing on the radio.', 'Oh, it\'s you. You scared me.', 'Hey, what\'s up?'],
    asides: [
      { text: 'I cut the shed open with your bolt cutters.', to: 'chain', when: (g) => shedCut(g) },
      { text: 'I have the bolt cutters you borrowed.', to: 'cutters', when: (g) => g.items.has('cutters') && !shedCut(g) },
      { text: 'It\'s quieter out there now.', to: 'quiet', when: (g) => g.kills >= 20 },
    ],
    topics: [
      { text: 'What\'s the plan with the radio?', to: 'plan', again: 'planAgain' },
      { text: 'Have you seen that big thing?', to: 'super', again: 'superAgain' },
      { text: 'What did you do before this?', to: 'self', again: 'selfAgain' },
    ],
    bye: 'Okay, see you.',
    nodes: {
      chain: { say: ['The shed? Mr. Okafor\'s shed? Oh no.', 'Those were his cutters! I was supposed to give them back! Don\'t tell him I said that.'] },
      cutters: { say: ['Oh, those are Mr. Okafor\'s. I needed them for my bike lock.', 'You can use them. I\'ll tell him later.'] },
      quiet: { say: ['Yeah, I noticed. I could actually sleep for an hour.', 'Thanks, by the way. Seriously.'] },
      plan: {
        say: byRadio({
          used: ['We get to the transit office. It\'s past the park, at the end of the path.', 'I hope they wait for us.'],
          battery: ['Okay, so take it up to 4A. There\'s a real transmitter up there, mine can only listen.', 'Hook the battery up and just start talking. Somebody\'ll hear you.'],
          key: ['So mine can only listen. There\'s a proper one in 4A, upstairs, but it\'s got no power.', 'The guy in 2C has a battery for his fish tank. You\'ve got his key already, so go get it.'],
          none: [
            'So mine can only listen. There\'s a proper one in 4A, upstairs, but it\'s got no power.',
            'The guy in 2C has a battery for his fish tank. That would work. His door\'s locked, though.',
            'The family in 2B has his spare key. I went down there once, but I heard them moving around and I just... left.',
          ],
        }),
        run: (g) => g.askForBattery(),
      },
      planAgain: { say: byRadio({
        used: ['Transit office, past the park. They said they\'ve got a bus.'],
        battery: ['Take the battery up to 4A and hook it up to the big radio.'],
        key: ['Get the battery from 2C, it\'s by the fish tank. Then go up to 4A.'],
        none: ['Key\'s in 2B, battery\'s in 2C, radio\'s in 4A. You want me to write it down?'],
      }) },
      super: { say: bySuper({
        dead: ['I saw it once, through the peephole. It had to bend down to look in.', 'I\'m so glad it\'s dead.'],
        fled: ['Not this time, I just heard it. It went up past our floor.', 'So it\'s right above us now. Great.'],
        loose: ['Once, through the peephole. It had to bend down to look in.', 'It stood there for like an hour. I didn\'t breathe.'],
        shut: ['Once, through the peephole. It had to bend down to look in.', 'It stood there for like an hour. I didn\'t breathe.'],
      }) },
      superAgain: { say: ['I already told you. Can we not? I still have dreams about it.'] },
      self: { say: ['I\'m in college. Sound engineering, second year.', 'I had an exam on Tuesday. I didn\'t study, so, you know. Bright side.'] },
      selfAgain: { say: ['I\'m a student. I miss being bored in class, I can\'t believe I\'m saying that.'] },
    },
  },

  groundskeeper: {
    name: 'Mr. Okafor',
    meet: (g) => shedCut(g) ? [
      'So it was you who cut my chain, eh?',
      'I\'m joking. Mostly. I\'m Okafor, I look after the gardens here.',
    ] : [
      'Good evening. I\'m Okafor, I look after the gardens here.',
      'If you go out to the park, the shed is locked. That was me. I didn\'t want anybody going out there.',
    ],
    remarks: [
      { id: 'dead', when: (g) => g.bossDead, say: 'You killed that thing? Ah, well done. Well done.' },
      { id: 'fled', when: (g) => superState(g) === 'fled', say: 'I heard it run up the stairs. You hurt it. Good. It can be hurt.' },
      { id: 'chain', met: true, when: (g) => shedCut(g), say: 'You cut my chain, didn\'t you? It\'s alright, it\'s alright. You needed the fuel.' },
      { id: 'many', when: (g) => g.kills >= 20, say: 'I was watching you from the window. You\'re good at this. Were you a soldier?' },
    ],
    hello: ['Ah, you\'re back. Good.', 'Hello again. Did you eat something?', 'All quiet here. I\'m keeping watch.'],
    asides: [
      { text: 'Sorry about the chain.', to: 'chain', when: (g) => shedCut(g) },
      { text: 'You saw that big thing in the park.', to: 'park', when: (g) => g.read.has('groundskeeper') },
      { text: 'Theo\'s sorry about your bolt cutters.', to: 'theo', when: (g) => g.said.has('student:met') && (g.read.has('student') || g.items.has('cutters')) },
    ],
    topics: [
      { text: 'Is there anything here I can use?', to: 'plan', again: 'planAgain' },
      { text: 'How do I stop that big thing?', to: 'super', again: 'superAgain' },
      { text: 'Do you have family out there?', to: 'self', again: 'selfAgain' },
    ],
    bye: 'I\'ll be back.',
    nodes: {
      chain: { say: ['It\'s only a chain. I can buy another one.', 'Did you find the fuel? Then it was worth it.'] },
      park: { say: ['Yes, three nights in a row. It walked right through my flower beds.', 'I shouted at it, can you believe that? Then it looked at me, and I ran.'] },
      theo: { say: ['He told you that? He\'s been avoiding me for two days.', 'I don\'t care about the cutters. He\'s a good boy.'] },
      plan: {
        say: ['There\'s a shotgun in 3C, just across the hall. It\'s by the broken cabinet.', 'I should have taken it, but I\'ve never fired one. I\'m better with this spade.', 'Here, take these as well. Six bullets, they\'re for a pistol like yours.'],
        run: (g) => g.giveRounds(6),
      },
      planAgain: { say: (g) => [radio(g) === 'used'
        ? 'When we go to the bus, stay on the park path. It\'s all mud on the sides.'
        : 'The shotgun is in 3C, across the hall. I don\'t have any more bullets, sorry.'] },
      super: { say: bySuper({
        dead: ['You already did, my friend. You already did.'],
        fled: ['Do what you did last time. It ran, no?', 'When it puts its head down it\'s going to charge. Move to the side. It can\'t turn.'],
        loose: ['When it puts its head down it\'s going to charge. Move to the side. It can\'t turn.', 'After that it needs a moment to breathe. That\'s when you shoot.'],
        shut: ['When it puts its head down it\'s going to charge. Move to the side. It can\'t turn.', 'And don\'t hide behind a door. It goes straight through them.'],
      }) },
      superAgain: { say: (g) => [superState(g) === 'dead' ? 'It\'s finished. Forget about it now.' : 'When it charges, move to the side, then shoot. That\'s the only thing I know.'] },
      self: { say: ['My wife. She went to see her sister last week, so she wasn\'t here for this.', 'I try to call every night. There\'s no signal, but I still try.'] },
      selfAgain: { say: ['My wife, yes. She\'s with her sister. I\'m sure they\'re fine.'] },
    },
  },
  // Placeholders until the story writes them.
  driver: {
    name: 'Nena', meet: () => ['I\'m Nena. I drive the bus.'], remarks: [], hello: ['Hello again.'], asides: [], bye: 'Bye.',
    topics: [{ text: 'What now?', to: 'plan' }], nodes: { plan: { say: ['Stay close.'] } },
  },
  mechanic: {
    name: 'Ben', meet: () => ['Ben. I fix things.'], remarks: [], hello: ['What is it?'], asides: [], bye: 'Bye.',
    topics: [{ text: 'What now?', to: 'plan' }], nodes: { plan: { say: ['Stay close.'] } },
  },
  conductor: {
    name: 'Carlo', meet: () => ['Hi. I\'m Carlo.'], remarks: [], hello: ['Hey.'], asides: [], bye: 'Bye.',
    topics: [{ text: 'What now?', to: 'plan' }], nodes: { plan: { say: ['Stay close.'] } },
  },
  cleaner: {
    name: 'Joy', meet: () => ['I\'m Joy.'], remarks: [], hello: ['Hello.'], asides: [], bye: 'Bye.',
    topics: [{ text: 'What now?', to: 'plan' }], nodes: { plan: { say: ['Stay close.'] } },
  },
};

/** The flag set by something with a memory: a topic, an aside or a remark. */
const flagOf = (who: PersonId, key: string) => `${who}:${key}`;
const seenRemark = (id: string) => `saw-${id}`;
/** Is this a flag the game could have stored? Saves with anything else are refused. */
export function knownFlag(f: unknown): f is string {
  if (typeof f !== 'string') return false;
  const [who, key, step, more] = f.split(':');
  if (!Object.hasOwn(TALKS, who) || more !== undefined) return false;
  if (step !== undefined) return who === 'nurse' && key === 'treated' && STEPS.some((k) => k.id === step);
  const t = TALKS[who as PersonId];
  return key === 'met' || [...t.asides, ...t.topics].some((r) => r.to === key) || t.remarks.some((r) => seenRemark(r.id) === key);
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

  constructor(private g: Game, readonly person: Person) {
    const who = this.who = person.id, t = TALKS[who], said = g.said;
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
    const hello = person.startled ? 'Was that you, with the gun? Warn a person.' : news?.say ?? t.hello[person.talks++ % t.hello.length];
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

  /** At most one aside, then the lasting topics with the new ones first, then a way out. What to do next is never left out. */
  private menu(): Reply[] {
    const t = TALKS[this.who], seen = (r: Reply) => this.g.said.has(flagOf(this.who, r.to!));
    const aside = t.asides.filter((r) => (r.to === 'treat' || !seen(r)) && r.when!(this.g)).slice(0, 1);
    const [plan, ...rest] = t.topics, fresh = (a: Reply, b: Reply) => Number(seen(a)) - Number(seen(b));
    const topics = [plan, ...rest.sort(fresh).slice(0, 2 - aside.length)].sort(fresh);
    return [...aside, ...topics, { text: t.bye }];
  }

  /** Are the replies on screen, waiting for a choice? */
  get asking() { return !this.done && this.line >= this.lines.length - 1 && this.replies.length > 0; }

  /** E, a click or a tap: the next line, the highlighted reply, or the end. */
  press() {
    if (this.done) return;
    if (this.line < this.lines.length - 1) { this.line++; this.person.speak(); }
    else if (this.replies.length) this.choose(this.picked);
    else if (this.next) this.show(this.next, TALKS[this.who].nodes[this.next]);
    else this.done = true;
  }
  move(by: number) { if (this.asking) this.picked = (this.picked + by + this.replies.length) % this.replies.length; }

  /** Give reply `i`. Only counts once the replies are on screen. */
  choose(i: number): boolean {
    const r = this.asking ? this.replies[i] : undefined;
    if (!r) return false;
    r.run?.(this.g);
    if (!r.to) { this.done = true; return true; }
    const flag = flagOf(this.who, r.to), to = r.again && this.g.said.has(flag) ? r.again : r.to;
    if (knownFlag(flag)) this.g.said.add(flag);
    this.show(to, TALKS[this.who].nodes[to]);
    return true;
  }
}
