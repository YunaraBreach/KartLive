export const events = {
  apocalypse: {
    icon: '🌋',
    name: 'Apocalypse',
    effect: 'Évite les impacts de météorites',
    color: '#ff9250',
  },
  ice: { icon: '🧊', name: 'Verglas', effect: 'Adhérence réduite', color: '#84eaff' },
  hyper: { icon: '⚡', name: 'HyperSpeed', effect: 'Vitesse ×2', color: '#fcff61' },
  chaos: { icon: '💣', name: 'Chaos', effect: 'Bombes et missiles ×3', color: '#ff78ae' },
  blackout: { icon: '🌙', name: 'Blackout', effect: 'Course aux phares', color: '#b3a5ff' },
  grandPrix: { icon: '🏆', name: 'Grand Prix', effect: 'Victoire double', color: '#ffd057' },
}
export type EventKind = keyof typeof events
export const eventKinds = Object.keys(events) as EventKind[]
export const eventInterval = 5
export const idleLimit = 3
export type Meteor = { at: number; offset: number; impact: number }
export const blastRadius = 34
export type Stats = {
  races: number
  victories: number
  podiums: number
  best: number
  points: number
}
