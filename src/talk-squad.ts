import type { Script } from './talk';
import type { Game } from './game';

/** What was settled with Dizon in the clinic, and with Base at the depot. Kept in `game.said` with everything else. */
export const dizonGot = (g: Game): 'medkit' | 'ammo' | 'stay' | '' => (['medkit', 'ammo', 'stay'] as const).find((k) => g.said.has(`corporal:${k}`)) ?? '';
export const ordered = (g: Game): 'yes' | 'no' | '' => g.said.has('base:yes') ? 'yes' : g.said.has('base:no') ? 'no' : '';
const open = (g: Game) => !dizonGot(g);
const canTreat = (g: Game) => open(g) && (g.player.medkits > 0 || g.player.bandages > 1);

export const SOLDIERS: Record<'corporal' | 'base', Script> = {
  corporal: {
    name: 'Dizon',
    meet: (g) => [...(g.said.has('corporal:saved') ? ['Reyes? I knew that was you up there. Nobody else in the company takes that long between shots.', 'Thank you. I really thought I was going to die next to a bus stop.'] : ['Reyes? Is that really you? I didn\'t think anybody was coming for us.']), 'My leg\'s bad, though. I tied it off and it\'s still bleeding.'],
    remarks: [],
    hello: [(g) => dizonGot(g) === 'medkit' ? 'I\'m still here. It hurts less if I don\'t look at it.' : dizonGot(g) === 'ammo' ? 'Go on, Sergeant. I\'ll be all right.' : 'Sergeant? Don\'t go yet.'],
    startled: 'Careful! They\'ll hear that from three streets away.',
    asides: [],
    topics: [
      { text: 'What happened to the others?', to: 'others' },
      { text: 'Where\'s Bautista?', to: 'bautista' },
      { text: 'What do you need?', to: 'need', when: open },
    ],
    bye: 'I have to get that gate open.',
    nodes: {
      others: { say: ['Cruz went first, at the checkpoint. We thought the soldiers there were asleep.', 'Manalo got up on the balcony to watch over us, and then his radio just went quiet.', 'I don\'t think anything got to him up there. I think he was already bitten when he went up.'] },
      bautista: { say: ['He held the gate shut so I could crawl in here. He had all that armour on, and he kept telling me it was fine.', 'I could hear him through the tent all night. He was talking at first. Then he was only walking up and down.', 'If you see him, don\'t shoot at the front of him, it won\'t do anything. That armour is only held on with straps at the back.'] },
      need: {
        say: ['A doctor, mostly. I\'ve got no bandages left. I\'ve got plenty of bullets, though, and nobody to shoot at from in here.'],
        replies: [
          { text: 'Take my medical kit.', to: 'medkit', when: canTreat },
          { text: 'Then give me the bullets.', to: 'ammo', when: open },
          { text: 'I\'ll stay with you for a while.', to: 'stay', when: open },
          { text: 'Let me think.' },
        ],
      },
      medkit: {
        say: ['Are you sure? You\'ve still got the whole way to go.', 'Okay. Okay, that\'s better. I\'m going to find a radio and make myself useful. I owe you a big one.'],
        run: (g) => g.squad.treat(),
      },
      ammo: {
        say: ['Yeah. Yeah, that makes sense. You\'re the one who has to get there.', 'Take the grenade too. It\'s all right, Reyes. I\'d have asked you the same thing.'],
        run: (g) => g.squad.takeAmmo(),
      },
      stay: {
        say: ['You don\'t have to do that.', 'All right. Just until it stops hurting.'],
        run: (g) => g.squad.stay(),
      },
    },
    facts: ['saved', 'cruz', 'manalo', 'own', 'tags', 'seen', 'heard1', 'heard2', 'heard3', 'heard4', 'last'],
  },
  base: {
    name: 'Base',
    meet: () => ['Reyes? Is that you? We lost you two hours ago, we had you down as dead.', 'Listen to me. I have one helicopter left, and one seat in it. It can meet you at the harbour.', 'You leave those people at the depot and you come out by yourself. That\'s an order, Sergeant.'],
    remarks: [], hello: ['Base here.'], startled: 'What was that?', asides: [],
    topics: [
      { text: 'Understood. I\'ll come alone.', to: 'yes', when: (g) => !ordered(g) },
      { text: 'No. They\'re coming with me.', to: 'no', when: (g) => !ordered(g) },
      { text: 'You never told me about the first team.', to: 'team', when: (g) => !ordered(g) },
    ],
    bye: 'Reyes out.',
    nodes: {
      team: { say: ['No. I didn\'t, because I thought you wouldn\'t go.', 'I sent four people into that street and I listened to all of it. I\'m not going to do it twice. So what\'s your answer?'] },
      yes: { say: ['Good. The helicopter will wait at the harbour for less than a minute. Don\'t tell them, it only makes it harder.'] },
      no: { say: ['Then I can\'t help you. I\'m sorry, Reyes, I really am.', 'Base out.'] },
    },
  },
};
