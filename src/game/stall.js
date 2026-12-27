import { h } from '../ui/dom.js';
import { text } from '../ui/text.js';
import { say } from '../explore/words.js';
import { ends, GOODS, HAGGLE } from './goods.js';
import { gameWord } from './words.js';

const SWING = 1.5; // seconds from one end of the scale to the other

/** The page of the journal for trade: a price list on the road, a stall in front of a trader. */
export function createStall({ trade, save, trader, onChange, onDeal }) {
  let needle = null;

  function haggling() {
    if (trade.haggled !== null) {
      return h('p.haggle-said', {}, gameWord((HAGGLE.find(({ better }) => better === trade.haggled) ?? HAGGLE[1]).says));
    }
    const pointer = h('i.needle'),
      began = performance.now();
    const at = () => {
      const k = ((performance.now() - began) / 1000 / SWING) % 2;
      return k < 1 ? k * 2 - 1 : 3 - k * 2;
    };
    const stop = () => {
      onDeal(trade.haggle(Math.abs(at())));
      onChange();
    };
    cancelAnimationFrame(needle);
    const swing = () => {
      pointer.style.left = `${50 + at() * 50}%`;
      if (!pointer.closest('[hidden]')) needle = requestAnimationFrame(swing);
    };
    needle = requestAnimationFrame(swing);
    return h(
      'div.haggle',
      {},
      h('p', {}, gameWord('haggleNote')),
      h(
        'div.row',
        {},
        h('div.scale', { ariaHidden: 'true' }, h('b.fair'), h('b.good'), pointer),
        h('button.pick', { type: 'button', onclick: stop }, gameWord('haggle')),
      ),
    );
  }

  function row(good) {
    const n = trade.held(good.id),
      { cheap, dear } = ends(good),
      full = trade.total() >= trade.room,
      at = trader();
    const deal = (what, price, able) =>
      h(
        'button.pick',
        {
          type: 'button',
          disabled: !able,
          ariaLabel: `${gameWord(what)}: ${say(good.name)}, ${price}`,
          'data-deal': `${what}.${good.id}`,
          onclick: () => {
            if (trade[what](good)) onChange(`${what}.${good.id}`);
          },
        },
        `${gameWord(what)} ${price}`,
      );
    return h(
      'li',
      {},
      h('i.swatch', { style: `background:${good.colour}` }),
      h(
        'div',
        {},
        h('strong', {}, say(good.name), n ? h('em', {}, ` × ${n}`) : ''),
        h('span', {}, gameWord('ends')(text('stops')[cheap], text('stops')[dear])),
      ),
      ...(at ? [deal('buy', trade.asks(good), !full && save.state.money >= trade.asks(good)), deal('sell', trade.pays(good), n > 0)] : []),
    );
  }

  return () => [
    h('p.progress', {}, `${save.state.money} ${gameWord('tanga')} · ${gameWord('loads')(trade.total(), trade.room)}`),
    trader() ? haggling() : h('p.progress', {}, gameWord('findTrader')),
    h(`ul.goods${trader() ? '.is-open' : ''}`, {}, GOODS.map(row)),
  ];
}
