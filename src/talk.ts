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
  return g.bossDead ? 'dead' : g.superStage === 1 || g.superStage === 3 ? 'fled' : g.superStage || g.boss?.loose ? 'loose' : 'shut';
}
const bySuper = (lines: Record<ReturnType<typeof superState>, string[]>) => (g: Game) => lines[superState(g)];

export const TALKS: Record<PersonId, Script> = {
  nurse: {
    name: 'Ines',
    meet: (g) => [
      'Stop there. Hands where I can see them.',
      'All right. The dead ones never put their hands up.',
      'Ines. Night nurse. It has been one very long shift.',
      ...(hurt(g, 60) ? ['You are bleeding on the only clean floor in the building.'] : []),
      ...(g.kills >= 15 ? ['We heard you coming up. I stopped counting the shots.'] : []),
    ],
    remarks: [
      { id: 'dead', when: (g) => g.bossDead, say: 'The keys stopped. I kept listening for them, and they stopped.' },
      { id: 'fled', when: (g) => superState(g) === 'fled', say: 'He went past our door bleeding. I nearly got my bag. Habit.' },
      { id: 'cutters', when: (g) => shedCut(g), say: 'You cut the chain on the shed. Mr. Okafor has gone quiet about it. Go and say something.' },
      { id: 'many', met: true, when: (g) => g.kills >= 25, say: 'You have blood up to the elbow. None of it is yours. I checked while you walked in.' },
    ],
    hello: ['Still breathing? Good. Keep it up.', 'You again. All your fingers?', 'Shut the door behind you. Quietly.'],
    asides: [
      { text: 'Can you look at this?', to: 'treat', when: (g) => hurt(g, g.player.maxHealth) && !g.said.has(treatedNow(g)) },
      { text: 'I found your note, in the laundry.', to: 'laundry', when: (g) => g.read.has('laundry') },
      { text: 'Dom wrote that he would be back in ten.', to: 'dom', when: (g) => g.read.has('shopbook') },
    ],
    topics: [
      { text: 'What do we do now?', to: 'plan', again: 'planAgain' },
      { text: 'What happened to the Super?', to: 'super', again: 'superAgain' },
      { text: 'How are you holding up?', to: 'self', again: 'selfAgain' },
    ],
    bye: 'I should go.',
    nodes: {
      treat: {
        say: (g) => [
          hurt(g, 35) ? 'How are you standing? No, do not answer. Sit.' : 'Hold still. This will sting, and I am not going to apologise.',
          'There. That was the good gauze. Try to deserve it.',
        ],
        run: (g) => { g.said.add(treatedNow(g)); g.treat(); },
      },
      laundry: {
        say: (g) => [
          'Dom never checked his pockets. Nine years I have been finding that key.',
          g.items.has('key') ? 'You have it now? Then he does not need it. You can leave it at that.' : 'If you see him, tell him the shirt is dry.',
        ],
      },
      dom: { say: ['Ten. It was always twenty.', 'I would give a lot for twenty.'] },
      plan: {
        say: (g) => [
          ...(g.powerOn ? [] : ['Get the lights on. Nothing in this building gets better in the dark.']),
          ...(g.batteryAsked || radio(g) !== 'none' ? byRadio({
            used: ['The transit office, then. I will pack what gauze there is.'],
            battery: ['You have the battery, and you are standing here talking to me. Go and see Theo.'],
            key: ['You found the key. Then 2C, by the aquarium. Do not look in the buckets.'],
            none: ['The battery is in 2C, and the spare key is with the family in 2B. Go in quietly. It was a birthday.'],
          })(g) : ['Talk to Theo about the radio. It is the first plan I have heard with a second step.']),
          g.said.has('groundskeeper:plan') ? 'And take the shotgun. I would rather clean it than you.' : 'Then ask Mr. Okafor about the gun. He will not bring it up himself.',
        ],
      },
      planAgain: { say: ['The same. The gun, the radio, do not get bitten. In any order, but all three.'] },
      super: {
        say: (g) => [
          ...bySuper({
            dead: ['He mended my sink twice and never sent a bill.', 'Tell me it was quick. Even if it was not.'],
            fled: ['He is hurt, so he will go home. Home is 4B. That is right above our heads.', 'He came to me with that bite. I cleaned it and told him it would be fine.'],
            loose: ['He came to me with a bite on his arm. I cleaned it. I told him it would be fine.', 'I say that to everybody. It is most of the job.'],
            shut: ['He came to me with a bite on his arm. I cleaned it. I told him it would be fine.', 'He asked which stairwell had the strongest door. I should have asked why.'],
          })(g),
          ...(g.read.has('super') ? ['You read what he left on the wall. He was still looking after us. That is the part I cannot put down.'] : []),
        ],
      },
      superAgain: { say: bySuper({
        dead: ['It is finished. Let me have that.'],
        fled: ['He is hurt, and he is in this building. That is all I have.'],
        loose: ['I cleaned the bite. I would rather not clean it again.'],
        shut: ['I cleaned the bite. I would rather not clean it again.'],
      }) },
      self: { say: ['Twelve years of nights. People are honest at four in the morning. I liked that.', 'My flat is downstairs. My coffee is still on the table. I have not been in.'] },
      selfAgain: { say: ['Still Ines. Still tired. Thank you for asking twice.'] },
    },
  },

  student: {
    name: 'Theo',
    meet: (g) => [
      'Do not shoot. Or do, but not the radio.',
      'I am Theo. Room 5, ground floor. The one with the bicycle.',
      ...(g.read.has('student') ? ['You read the note on my wall? It said note to self. The self part was important.'] : []),
      ...(hurt(g, 40) ? ['You look terrible. Ines is right there. Please go and be near Ines.'] : []),
    ],
    remarks: [
      { id: 'dead', when: (g) => g.bossDead, say: 'You got him? He lent me a torch once. I still have it. That is a strange thing to still have.' },
      { id: 'radio', when: (g) => radio(g) === 'used', say: 'You got through. I could hear you in the pipes. I did not touch anything. I just stood here.' },
      { id: 'battery', when: (g) => radio(g) === 'battery', say: 'Is that what I think it is? It is. I have never been so happy to see an aquarium part.' },
      { id: 'key', when: (g) => radio(g) === 'key', say: 'That is the key to 2C, the blue tag. So you went in to the family. Was the cake still out?' },
      { id: 'fled', when: (g) => superState(g) === 'fled', say: 'I heard him go by on the stairs. Fast. He never took those stairs fast.' },
      { id: 'power', met: true, when: (g) => g.powerOn, say: 'The lights! I had forgotten the fridge makes a noise. I nearly hit it.' },
      { id: 'hurt', met: true, when: (g) => hurt(g, 35), say: 'That is a lot of blood. Ines? Ines, there is a lot of blood.' },
    ],
    hello: ['Hang on, I almost had something. No. That was the fridge.', 'Oh, good, it is you. I had a screwdriver ready.', 'Listen. Hear that? Nothing. That is an improvement.'],
    asides: [
      { text: 'I cut the shed open with your bolt cutters.', to: 'chain', when: (g) => shedCut(g) },
      { text: 'I have the bolt cutters you borrowed.', to: 'cutters', when: (g) => g.items.has('cutters') && !shedCut(g) },
      { text: 'It is quieter out there now.', to: 'quiet', when: (g) => g.kills >= 20 },
    ],
    topics: [
      { text: 'What is the plan with the radio?', to: 'plan', again: 'planAgain' },
      { text: 'Did you see the Super?', to: 'super', again: 'superAgain' },
      { text: 'What did you do before this?', to: 'self', again: 'selfAgain' },
    ],
    bye: 'I will let you work.',
    nodes: {
      chain: { say: ['His chain? Oh no. Does he know?', 'I promised to bring those back. This is technically the opposite.'] },
      cutters: { say: ['Oh. Those are Mr. Okafor\'s. I said I would bring them back the same night.', 'Keep them. If he asks, I was very sorry and also not here.'] },
      quiet: { say: ['I know. I took the headphones off to check.', 'I used to know some of those footsteps. So. Thank you. I think.'] },
      plan: {
        say: byRadio({
          used: ['The last call came from the transit office, at the end of the park walk. So that is where the people are.', 'Or were. I am trying to say are.'],
          battery: ['This one only listens. The real transmitter is in 4A, one floor up. The circuit up there is dead, so it runs off your battery.', 'Red to red, black to black. If it hums, talk. If it smells, run.'],
          key: ['This one only listens. The real transmitter is in 4A, one floor up, but the circuit up there is dead. It needs a battery.', 'There is one in 2C, for the aquarium pump. You have the key already. Sorry about the fish, in advance.'],
          none: [
            'This one only listens. The real transmitter is in 4A, one floor up, but the circuit up there is dead. It needs a battery.',
            'The fish keeper in 2C had a spare one, for the aquarium pump. Second floor. It is locked.',
            'The family in 2B kept the key for feeding days. They were having a birthday lunch. I could not go in.',
          ],
        }),
        run: (g) => g.askForBattery(),
      },
      planAgain: { say: byRadio({
        used: ['The transit office, at the end of the park walk. They called last. Somebody was awake there.'],
        battery: ['4A, one floor up. Red to red, black to black. You are carrying the hard part.'],
        key: ['2C, second floor. The battery is by the aquarium. Then up to 4A.'],
        none: ['The key is in 2B, the battery is in 2C, the radio is in 4A. I would draw a map, but it is one staircase.'],
      }) },
      super: { say: bySuper({
        dead: ['He used to knock before he fixed things. Even in the corridor. He would knock on the corridor.', 'I am glad it is over. I am going to be sad later, when there is time.'],
        fled: ['Only heard him. The keys went up past our floor, and then they stopped.', 'So he is somewhere he can listen too. I do not love that.'],
        loose: ['He knocked on my door the first night. He said my name. I did not open it.', 'He had been good to me about the rent. So.'],
        shut: ['He knocked on my door the first night. He said my name. I did not open it.', 'He had been good to me about the rent. So.'],
      }) },
      superAgain: { say: ['I told you about him. I do not want to do it twice.'] },
      self: { say: ['Sound engineering, second year. I was recording the building at night, for a project.', 'I have eleven hours of it. I know exactly when it changes. I am never going to listen to it.'] },
      selfAgain: { say: ['Second year. Probably still second year. I missed an exam.'] },
    },
  },

  groundskeeper: {
    name: 'Mr. Okafor',
    meet: (g) => shedCut(g) ? [
      'So you are the one who cut my chain.',
      'I heard it go from up here. Eleven years on that door. It was a good chain.',
      'Okafor. I keep the grounds. Mister, if you do not mind. I have lost most of the rest.',
    ] : [
      'Good evening. Okafor. I keep the grounds. Mister Okafor, if you do not mind.',
      'There is a shed in the park with my chain on it. I like to think it is still there.',
    ],
    remarks: [
      { id: 'dead', when: (g) => g.bossDead, say: 'You put him down. Then he can rest. I would like to know where he fell, some day.' },
      { id: 'fled', when: (g) => superState(g) === 'fled', say: 'He is wounded, and he hung half the doors in this building. Mind the doors.' },
      { id: 'chain', met: true, when: (g) => shedCut(g), say: 'I heard my chain drop. I know that sound. I also know who had my cutters.' },
      { id: 'many', when: (g) => g.kills >= 20, say: 'I watched you from the window. You clear ground like somebody who has done it before.' },
    ],
    hello: ['Mind the spade.', 'Back again. Good. That is the part most people miss.', 'It is all quiet on this side. I have been looking.'],
    asides: [
      { text: 'I am sorry about the chain.', to: 'chain', when: (g) => shedCut(g) },
      { text: 'You saw the Super cross the park.', to: 'park', when: (g) => g.read.has('groundskeeper') },
      { text: 'Theo is sorry about your bolt cutters.', to: 'theo', when: (g) => g.said.has('student:met') && (g.read.has('student') || g.items.has('cutters')) },
    ],
    topics: [
      { text: 'Is there anything here I can use?', to: 'plan', again: 'planAgain' },
      { text: 'How do I stop the Super?', to: 'super', again: 'superAgain' },
      { text: 'Do you have anybody out there?', to: 'self', again: 'selfAgain' },
    ],
    bye: 'I will be back.',
    nodes: {
      chain: { say: ['Did you get what you needed? Then it was a fair use of a chain.', 'I locked it so nobody would have a reason to go out there. You found one anyway.'] },
      park: { say: ['Straight over the flower beds. For eleven years he had walked round them.', 'That is how I knew. Not the eyes. The flower beds.'] },
      theo: { say: ['I lent them for one evening. That was a different sort of evening.', 'Tell Theo they are forgiven. No. I will do it. I want to see the face.'] },
      plan: {
        say: ['Flat 3C, on the other side of the corridor. The night watch. There is a gun cabinet, split down one side, and a shotgun by it.', 'It was my turn when we stopped having a watch. I came in here and shut the door.', 'Take these. Six rounds. They fit your pistol, and I am only good with a spade.'],
        run: (g) => g.giveRounds(6),
      },
      planAgain: { say: (g) => [radio(g) === 'used'
        ? 'The transit office is at the end of the park walk. I laid that path. Stay on it, the ground is soft on both sides.'
        : '3C, across the corridor. The split cabinet. I have no more rounds, I did look.'] },
      super: { say: bySuper({
        dead: ['You already did. It took me a moment to believe the quiet.', 'We argued about hedges for eleven years. I would take another eleven.'],
        fled: ['You made him run, so he can be hurt. That is more than we knew yesterday.', 'Next time he puts his head down, step to the side. He cannot turn once he is going.'],
        loose: ['He puts his head down and he comes straight. Step to the side. He cannot turn once he is going.', 'Then hit him while he is getting his breath. I am sorry. He was a friend.'],
        shut: ['He is a big man and he comes in a straight line. He always did. Step to the side.', 'Do not trust a door to hold him. He knows which screws are short.'],
      }) },
      superAgain: { say: (g) => [superState(g) === 'dead' ? 'It is done. Leave him be now.' : 'A straight line. Step to the side. That is all I know, and it is all you need.'] },
      self: { say: ['My wife is with her sister in the country. The phones are down there too, so of course she cannot call.', 'That is how I do the sum. I do it most nights.'] },
      selfAgain: { say: ['The phones are still down. The sum still works.'] },
    },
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
