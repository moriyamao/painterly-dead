/** What fits in Ines's pockets. */
export type ItemId = 'pistol' | 'rounds' | 'gauze' | 'spirit' | 'dressing' | 'bottle' | 'scissors' | 'greenkey' | 'seckey' | 'fuse' | 'dose' | 'backkey' | 'note';
export interface Stack { id: ItemId; n: number }
export const ITEMS: Record<ItemId, { name: string; text: string; most: number; icon: string; key?: true; use?: string }> = {
  pistol: { name: "Ruel's pistol", text: 'Hold the right mouse button to aim. A shot can be heard all over the building.', most: 1, icon: '<path d="M8 20h44v10H30l-4 6h-6l-4 18H6l6-24z"/><path d="M30 30v8h-6"/>' },
  rounds: { name: 'Rounds', text: 'For the pistol. There are not many of these in a hospital.', most: 12, icon: '<path d="M14 52V26l5-10 5 10v26zM36 52V26l5-10 5 10v26zM14 44h10M36 44h10"/>' },
  gauze: { name: 'Gauze', text: 'Stops the bleeding. It helps a little on its own, and a lot with spirit on it.', most: 3, icon: '<ellipse cx="24" cy="32" rx="10" ry="20"/><path d="M24 12h22v40H24M24 26c5 0 5 12 0 12"/>', use: 'Use' },
  spirit: { name: 'Surgical spirit', text: 'It stings. Put some on a piece of gauze and it cleans the wound as well.', most: 3, icon: '<path d="M22 24V10h16v14l6 8v24H16V32zM16 38h28M16 48h28"/>' },
  dressing: { name: 'Clean dressing', text: 'Gauze soaked in spirit. This is how it ought to be done.', most: 2, icon: '<rect x="8" y="16" width="44" height="28" rx="4"/><path d="M30 22v16M22 30h16"/>', use: 'Use' },
  bottle: { name: 'Empty bottle', text: 'Throw it, and everything nearby goes to look at the noise.', most: 3, icon: '<path d="M25 8h10v14c8 5 9 9 9 14v20H16V36c0-5 1-9 9-14zM16 40h28"/>', use: 'Throw' },
  scissors: { name: 'Scissors', text: 'If somebody gets hold of you, these will make them let go. You lose the scissors.', most: 1, icon: '<circle cx="16" cy="46" r="8"/><circle cx="44" cy="46" r="8"/><path d="M21 40L42 8M39 40L18 8"/>' },
  greenkey: { name: 'Key with a green tag', text: 'It says RECEIVING on the tag.', most: 1, key: true, icon: '<circle cx="18" cy="20" r="10"/><path d="M26 27l24 24M42 43l6-6M36 37l5-5"/>' },
  seckey: { name: "Key to Ruel's office", text: 'It opens Security, by the front of the building.', most: 1, key: true, icon: '<circle cx="18" cy="20" r="10"/><path d="M26 27l24 24M42 43l6-6M36 37l5-5"/>' },
  fuse: { name: 'Fuse', text: 'It belongs in the box in the back hall. The box needs two.', most: 2, key: true, icon: '<rect x="18" y="16" width="24" height="28" rx="3"/><path d="M24 16V6M36 16V6M24 44v10M36 44v10M24 36l6-12 6 12"/>' },
  dose: { name: 'Medicine', text: 'This medicine may slow the fever down. There is enough here for one person.', most: 1, key: true, icon: '<rect x="10" y="18" width="40" height="28" rx="3"/><path d="M10 28h40M30 18v28M20 34v6M40 34v6"/>' },
  backkey: { name: 'Key to the back door', text: 'It opens the big door in the back hall.', most: 1, key: true, icon: '<circle cx="18" cy="20" r="10"/><path d="M26 27l24 24M42 43l6-6M36 37l5-5"/>' },
  note: { name: "Lito's note", text: "The new code for the treatment room is the numbers of the three beds with a red ribbon on them. Start in the west ward, then go to the east ward and take the smaller number first.", most: 1, key: true, icon: '<path d="M14 8h32v44H14zM20 18h20M20 26h20M20 34h12"/>' },
};
