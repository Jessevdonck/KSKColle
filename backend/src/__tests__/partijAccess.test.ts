import { isOverTheBoardResult, isPlayerOfGame } from '../service/partijService';

describe('isPlayerOfGame', () => {
  const game = { speler1_id: 10, speler2_id: 20 };

  it('laat wit en zwart toe', () => {
    expect(isPlayerOfGame(game, 10)).toBe(true);
    expect(isPlayerOfGame(game, 20)).toBe(true);
  });

  it('weigert iedereen anders', () => {
    expect(isPlayerOfGame(game, 30)).toBe(false);
    expect(isPlayerOfGame(game, 0)).toBe(false);
    expect(isPlayerOfGame(game, NaN)).toBe(false);
  });

  it('laat bij een bye (geen speler2) niemand anders binnen via null', () => {
    const bye = { speler1_id: 10, speler2_id: null };
    expect(isPlayerOfGame(bye, 10)).toBe(true);
    expect(isPlayerOfGame(bye, null as unknown as number)).toBe(false);
  });
});

describe('isOverTheBoardResult', () => {
  it.each(['1-0', '0-1', '1/2-1/2', '½-½'])('%s is een gespeelde partij', (r) => {
    expect(isOverTheBoardResult(r)).toBe(true);
  });

  it.each([null, '', 'not_played', '...', 'uitgesteld', '1-0FF', '0-1FF', '1-0R', '0-1R', '0-0', 'ABS-1'])(
    '%s is geen gespeelde partij',
    (r) => {
      expect(isOverTheBoardResult(r)).toBe(false);
    },
  );
});
