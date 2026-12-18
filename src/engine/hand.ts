import type { Hand, Meld, Tile, WinContext } from '../types/index.ts';

/**
 * 手牌（Hand）全体についての決まり。役（yaku.ts）・符（fu.ts）・点数（score.ts）が同じ定義を
 * 共有するための唯一の出所。ここがずれると役・符・翻がそろわず点数が壊れる。
 */

/** 門前か。副露（open=true）が1つも無いこと。暗槓（open=false）は門前を崩さない。 */
export function isMenzen(hand: Hand): boolean {
  return hand.calledMelds.every((m) => !m.open);
}

/** 手牌全体の牌。順は 伏せた牌 → 上がり牌 → 副露（暗槓含む）の牌。 */
export function allHandTiles(hand: Hand): Tile[] {
  return [...hand.concealed, hand.winningTile, ...hand.calledMelds.flatMap((m) => m.tiles)];
}

/**
 * ロンで完成した面子か（ロン和了で、上がり牌の物理 id をその面子が含む）。
 * 「ロンで完成した刻子は明刻」の決まりの唯一の出所。三暗刻・四暗刻の暗刻数（yaku.ts の
 * concealedTriplets）と刻子の符の明暗（fu.ts の isOpenTriplet）が同じ刻子を同じに扱うよう、
 * 両方がここを呼ぶ（片方だけ直すと役と符がずれる）。
 *
 * 待ち（WaitType）は見ない。parse.ts は上がり牌の物理 id を「その解釈で完成させた面子」へ必ず
 * 配置し、完成させた面子が刻子なら待ちを常にシャンポンにする。よって刻子については
 * 「上がり牌を含む」と「シャンポン待ち」は同値で、待ちの条件を重ねても結果は変わらない。
 * 副露・暗槓・ツモの扱いは呼ぶ側がそれぞれ決める（ここは刻子の種類を問わない）。
 */
export function isCompletedByRon(m: Meld, winningTileId: number, win: WinContext): boolean {
  return win.win === 'ron' && m.tiles.some((t) => t.id === winningTileId);
}
