import type { Team } from './contracts';
export const demoTeams: Team[] = [
  { id: 'demo-aurora', name: '极光竞技', shortName: 'AUR' },
  { id: 'demo-orbit', name: '轨道电子竞技', shortName: 'ORB' },
  { id: 'demo-tide', name: '潮汐竞技', shortName: 'TIDE' },
  { id: 'demo-nova', name: '新星竞技', shortName: 'NOVA' },
];
export function playerName(team: Team, index: number) {
  return ['Echo', 'Lumen', 'Aster', 'Flint', 'Reed'][index] + '·' + team.shortName;
}
