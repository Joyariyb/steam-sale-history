// Runs the buy-side helpers of Steam Card Trader against known inputs.
const fs = require('fs');
const assert = require('assert');

const src = fs.readFileSync(process.argv[2], 'utf8');
const start = src.indexOf('// --- pure helpers ---');
const end = src.indexOf('// --- end helpers ---');
assert(start > 0 && end > start, 'helper markers present');
const names = ['DAY', 'MIN_ASK', 'RECENT_DAYS', 'HOLD_DAYS', 'CARD_FEES', 'amountToSend', 'receivedForBuyerPays', 'currencyOf',
  'centsText', 'apiPoints', 'popcount', 'priceLevels', 'packLevels', 'unpackLevels', 'unitsOf', 'flow', 'heldPrice',
  'medianLevel', 'bookLevels', 'askToClear', 'planFlip', 'fmtDays', 'daysText', 'fmtSpan', 'moneyLike', 'parseMoney',
  'SACK_GEMS', 'SACK_HASH', 'unescapeHtml', 'creatorGames', 'jsonEnd', 'parseCreatorInit', 'boosterHash', 'bookTops', 'gemCents',
  'packNet', 'packVerdict', 'MARKET_DAYS', 'packMarket', 'packHidden', 'packCap', 'packTag', 'signedCents', 'recentSales', 'lastSale',
  'sortPacks', 'rankPacks', 'listingOf', 'ownListing', 'cardRecord', 'cardCurrencies',
  'SET_GEMS', 'MIN_PACK_GEMS', 'packGems', 'setSize', 'cardDrops', 'shopCandidates', 'CURRENCIES', 'STORE_COUNTRY', 'storeOffer',
  'dropsValue', 'paybackDays', 'rankShop', 'shopHidden', 'packRows', 'SCREEN_SLACK', 'packCouldPay', 'screenedPack', 'SET_BATCH', 'setsFrom',
  'GOO_TYPES', 'FOIL_TIMES', 'gooClasses', 'perThousand', 'foilCouldPay', 'underSack', 'rankGems'];
const h = new Function(src.slice(start, end) + '\nreturn { ' + names.join(', ') + ' };')();
const w = h.CARD_FEES;

// No two of the script's functions share a name: every caller would get the later one, as the
// inventory's drawGems once got the Cheap gems tab's and broke its panel.
const declared = [...src.matchAll(/^ {2}(?:async )?function (\w+)/gm)].map(m => m[1]);
assert.deepStrictEqual(declared.filter((n, i) => declared.indexOf(n) !== i), [], 'no function name declared twice');

// Money in a named currency, and a fallback for one that is not in the table.
assert.strictEqual(h.centsText(21, 17), 'A$0.17');
assert.strictEqual(h.centsText(3, 5), '0.05€');
assert.strictEqual(h.centsText(1, 116), '$1.16');
assert.strictEqual(h.currencyOf(999)[2], 'currency 999');

// The new market's history rows, bad rows dropped, seconds turned into milliseconds.
const pts = h.apiPoints([
  { time: 1795752000, price_median: 0.1368, purchases: 8 },
  { time: 0, price_median: 0.2, purchases: 1 },
  { time: 1795755600, price_median: 'x', purchases: 1 },
  { time: 1795755600, price_median: 0.1593, purchases: '24' },
]);
assert.deepStrictEqual(pts, [{ t: 1795752000000, p: 0.1368, v: 8 }, { t: 1795755600000, p: 0.1593, v: 24 }]);
assert.deepStrictEqual(h.apiPoints(null), []);

assert.strictEqual(h.popcount(0), 0);
assert.strictEqual(h.popcount(0b1011), 3);
assert.strictEqual(h.popcount(1 << 29), 1);

// Levels: prices rounded to the cent, units summed, the last ten days counted apart, one bit a day.
const now = Date.UTC(2026, 10, 27, 12);
const at = (daysAgo, p, v) => ({ t: now - daysAgo * h.DAY - 3600000, p, v });
const levels = h.priceLevels([
  at(0, 0.141, 5), at(0, 0.139, 3), at(1, 0.17, 10), at(12, 0.17, 20), at(12, 0.16, 7),
  at(29, 0.13, 4), at(30, 0.5, 99), at(3, 0.2, 0),
], now);
assert.deepStrictEqual(levels, [
  { c: 13, v: 4, r: 0, m: 1 << 29 },
  { c: 14, v: 8, r: 8, m: 1 },
  { c: 16, v: 7, r: 0, m: 1 << 12 },
  { c: 17, v: 30, r: 10, m: (1 << 1) | (1 << 12) },
]);
assert.deepStrictEqual(h.unpackLevels(h.packLevels(levels)), levels);
assert.strictEqual(h.unitsOf(levels, 'v'), 49);
assert.strictEqual(h.unitsOf(levels, 'r'), 18);

// Flow either side of a price.
assert.deepStrictEqual(h.flow(levels, 16, 1), { units: 37, days: 2 });
assert.deepStrictEqual(h.flow(levels, 14, -1), { units: 12, days: 2 });
assert.deepStrictEqual(h.flow(levels, 99, 1), { units: 0, days: 0 });
assert.strictEqual(h.medianLevel(levels), 17);
assert.strictEqual(h.medianLevel([]), null);

// Held price: enough units, on enough separate days.
const spread = [
  { c: 10, v: 60, r: 30, m: 0b1111111111 },
  { c: 12, v: 30, r: 10, m: 0b0000001110 },
  { c: 15, v: 9, r: 0, m: 1 << 20 },
  { c: 30, v: 1, r: 0, m: 1 << 25 },
];
assert.strictEqual(h.heldPrice(spread, 0.05, 2, 'v'), 15);   // 5 of 100 needed: the spike at 30 is one unit, 15 adds a second day
assert.strictEqual(h.heldPrice(spread, 0.25, 3, 'v'), 12);
assert.strictEqual(h.heldPrice(spread, 0.25, 2, 'r'), 12);   // 10 of 40 recent units, on three recent days
assert.strictEqual(h.heldPrice(spread, 0.5, 2, 'r'), 10);
assert.strictEqual(h.heldPrice([{ c: 10, v: 2, r: 2, m: 1 }], 0.25, 1, 'v'), null);   // fewer than three units
assert.strictEqual(h.heldPrice([{ c: 10, v: 50, r: 50, m: 1 }], 0.25, 2, 'v'), null); // all on one day
assert.strictEqual(h.heldPrice([], 0.25, 2, 'v'), null);

// The compact book, cut to a number of levels.
assert.deepStrictEqual(h.bookLevels([13, 1021, 12, 5132, 11, 0, 'x', 4]), [{ c: 13, q: 1021 }, { c: 12, q: 5132 }]);
assert.deepStrictEqual(h.bookLevels([17, 5, 18, 72, 19, 490], 2), [{ c: 17, q: 5 }, { c: 18, q: 72 }]);
assert.deepStrictEqual(h.bookLevels(null), []);

// The cheapest ask that clears a cost, against Steam's fee steps.
assert.strictEqual(h.askToClear(3, 1, w), 6);
assert.strictEqual(h.askToClear(10, 1, w), 13);
assert.strictEqual(h.askToClear(20, 1, w), 24);
assert.strictEqual(h.askToClear(100, 1, w), 116);
assert.strictEqual(h.askToClear(13, 0, w), 15);
for (let cost = 3; cost <= 400; cost++) {
  const ask = h.askToClear(cost, 2, w);
  assert(h.receivedForBuyerPays(ask, w) >= cost + 2, `ask clears cost ${cost}`);
  assert(h.receivedForBuyerPays(ask - 1, w) < cost + 2, `ask is the cheapest that does, cost ${cost}`);
}

// Plans. A month of steady sales at 17 to 18 with a few at 13; fees leave 16 of an 18 ask.
const steady = [
  { c: 13, v: 150, r: 50, m: 0x3fffffff },
  { c: 16, v: 1500, r: 500, m: 0x3fffffff },
  { c: 17, v: 2400, r: 800, m: 0x3fffffff },
  { c: 18, v: 1800, r: 600, m: 0x3fffffff },
];
const opt = { minProfit: 2, share: 0.25, maxQty: 5 };
const asks = [{ c: 17, q: 5 }, { c: 18, q: 72 }, { c: 19, q: 490 }];

// One cent over the best order still pays: top.
let plan = h.planFlip({ bids: [{ c: 13, q: 1021 }, { c: 12, q: 5132 }], asks, levels: steady }, opt, w);
assert.strictEqual(plan.sell, 18);
assert.strictEqual(plan.net, 16);
assert.strictEqual(plan.maxPay, 14);
assert.strictEqual(plan.kind, 'top');
assert.strictEqual(plan.buy, 14);
assert.strictEqual(plan.profit, 2);
assert.strictEqual(plan.ahead, 0);
assert.strictEqual(plan.fillDays, 1 / (150 / 30));
assert.strictEqual(plan.sellDays, (5 + 72 + 1) / (1800 / 30));
assert.strictEqual(plan.cycle, plan.fillDays + h.HOLD_DAYS + plan.sellDays);
assert.strictEqual(plan.qty, 5);
assert.strictEqual(plan.median, 17);

// The best order is already at the most worth paying: wait behind everything at or above it.
plan = h.planFlip({ bids: [{ c: 15, q: 300 }, { c: 14, q: 900 }, { c: 13, q: 2000 }], asks, levels: steady }, opt, w);
assert.strictEqual(plan.kind, 'wait');
assert.strictEqual(plan.buy, 14);
assert.strictEqual(plan.ahead, 1200);
assert.strictEqual(plan.fillDays, 1201 / (150 / 30));

// A listing has dipped under what is worth paying: buy it now, no more than are listed there.
plan = h.planFlip({ bids: [{ c: 12, q: 40 }], asks: [{ c: 14, q: 3 }, { c: 17, q: 60 }], levels: steady }, opt, w);
assert.strictEqual(plan.kind, 'now');
assert.strictEqual(plan.buy, 14);
assert.strictEqual(plan.avail, 3);
assert.strictEqual(plan.qty, 3);
assert.strictEqual(plan.fillDays, 0);
assert.strictEqual(plan.profit, 2);

// No buy orders at all: bid the floor.
plan = h.planFlip({ bids: [], asks, levels: steady }, opt, w);
assert.strictEqual(plan.kind, 'top');
assert.strictEqual(plan.buy, h.MIN_ASK);

// The last ten days no longer reach the month's price: sell at what they did reach.
const faded = [
  { c: 13, v: 900, r: 900, m: 0x3ff },
  { c: 14, v: 400, r: 400, m: 0x3ff },
  { c: 18, v: 3000, r: 0, m: 0x3ffffc00 },
];
plan = h.planFlip({ bids: [{ c: 8, q: 10 }], asks: [{ c: 13, q: 50 }], levels: faded }, { minProfit: 1, share: 0.25, maxQty: 5 }, w);
assert.strictEqual(plan.sell, 14);
assert.strictEqual(plan.kind, 'top');
assert.strictEqual(plan.buy, 9);

// Nothing clears the fees on a penny card, and nothing can be said with no sales or no listings.
const penny = [{ c: 4, v: 5000, r: 1500, m: 0x3fffffff }, { c: 5, v: 4000, r: 1500, m: 0x3fffffff }];
assert.strictEqual(h.planFlip({ bids: [{ c: 3, q: 9 }], asks: [{ c: 5, q: 9 }], levels: penny }, opt, w), null);
assert.strictEqual(h.planFlip({ bids: [], asks, levels: [] }, opt, w), null);
assert.strictEqual(h.planFlip({ bids: [{ c: 13, q: 1 }], asks: [], levels: steady }, opt, w), null);

// A price nothing sold at in the month is never filled.
plan = h.planFlip({ bids: [{ c: 15, q: 5 }], asks, levels: steady.slice(1) }, opt, w);
assert.strictEqual(plan.kind, 'wait');
assert.strictEqual(plan.fillDays, Infinity);
assert.strictEqual(plan.perMonth, 0);

assert.strictEqual(h.fmtDays(0), 'now');
assert.strictEqual(h.fmtDays(2.54), '2.5 d');
assert.strictEqual(h.fmtDays(14.4), '14 d');
assert.strictEqual(h.fmtDays(200), '90+ d');
assert.strictEqual(h.fmtDays(Infinity), 'never');

assert.strictEqual(h.daysText(0.2), 'under a day');
assert.strictEqual(h.daysText(1.2), 'about 1 day');
assert.strictEqual(h.daysText(11.6), 'about 12 days');
assert.strictEqual(h.daysText(400), 'over 90 days');

assert.strictEqual(h.fmtSpan(4), '4 s');
assert.strictEqual(h.fmtSpan(76), '1 min');
assert.strictEqual(h.fmtSpan(1200), '20 min');
assert.strictEqual(h.fmtSpan(4800), '1 h 20 min');
assert.strictEqual(h.fmtSpan(7200), '2 h');

// A new amount in the text a price box already holds, read back the way the script reads it.
assert.strictEqual(h.moneyLike('A$ 0.17', 13), 'A$ 0.13');
assert.strictEqual(h.moneyLike('0,17€', 13), '0,13€');
assert.strictEqual(h.moneyLike('$1,234.50 USD', 105), '$1.05 USD');
assert.strictEqual(h.moneyLike('', 42), '0.42');
assert.strictEqual(h.moneyLike('5', 42), '0.42');
for (const old of ['A$ 0.17', '0,17€', 'CDN$ 12.00', '']) {
  assert.strictEqual(Math.round(h.parseMoney(h.moneyLike(old, 256)) * 100), 256, `reads back from "${old}"`);
}

// ---- booster packs ----

// Names as Steam writes them into the Booster Pack Creator's catalog.
assert.strictEqual(h.unescapeHtml('Tom &amp; Jerry'), 'Tom & Jerry');
assert.strictEqual(h.unescapeHtml('&quot;Q&quot; &lt;3 &#39;s&#039; &#x2122;&#8482;'), '"Q" <3 \'s\' ™™');
assert.strictEqual(h.unescapeHtml('AT&T &nope; &#0;'), 'AT&T &nope; &#0;');
assert.strictEqual(h.unescapeHtml(null), '');

// Where a JSON value closes, brackets and escaped quotes inside strings ignored.
assert.strictEqual(h.jsonEnd('[1,[2],"]"]x', 0), 11);
assert.strictEqual(h.jsonEnd('{"a":"\\"}"}', 0), 11);
assert.strictEqual(h.jsonEnd('[1, 2', 0), -1);

// The creator page's own call, the way Steam writes it: the catalog as JSON on one line, with
// PHP's escaped slashes, then the gem counts, a template full of brackets and commas, and the
// suggested apps. A game made in the last day carries unavailable and available_at_time.
const initText = `
	$J( function() {
		CBoosterCreatorPage.Init(
			[{"appid":1042550,"name":"Digimon Story Cyber Sleuth: Complete Edition","series":1,"price":"400"},{"appid":2965680,"name":"Malleus Cocconum: The Heiress","series":1,"price":"667","unavailable":true,"available_at_time":"Nov 29 @ 9:41am"},{"appid":500002,"name":"Tom &amp; Jerry: [Chase], \\"Go\\" A\\/B","series":1,"price":"1,200"},{"appid":"500003","name":"No price","series":1,"price":"x"},{"appid":1042550,"name":"Listed twice","series":1,"price":"400"}],
			parseFloat( "1345.5" ),
			1000,
			345,
			"<div class=\\"booster_option\\" data-appid=\\"{appid}\\">[{name}], {price}<\\/div>",
			[1042550, 2965680]
		);
	} );`;
const init = h.parseCreatorInit(initText);
assert.deepStrictEqual(init.goo, { total: 1345.5, tradable: 1000, untradable: 345 });
assert.deepStrictEqual(init.games, [
  { appid: 1042550, gems: 400, series: 1, name: 'Digimon Story Cyber Sleuth: Complete Edition', cool: false, at: '' },
  { appid: 2965680, gems: 667, series: 1, name: 'Malleus Cocconum: The Heiress', cool: true, at: 'Nov 29 @ 9:41am' },
  { appid: 500002, gems: 1200, series: 1, name: 'Tom & Jerry: [Chase], "Go" A/B', cool: false, at: '' },
]);
assert.strictEqual(h.parseCreatorInit('var g_sessionID = "x";'), null);
assert.strictEqual(h.parseCreatorInit('CBoosterCreatorPage.Init( rgCatalog, 1, 2, 3 );'), null);
assert.strictEqual(h.parseCreatorInit('CBoosterCreatorPage.Init( rgCatalog, [1] );'), null);
assert.strictEqual(h.parseCreatorInit('CBoosterCreatorPage.Init( [{"appid": 1,}], 1, 2, 3 );'), null);
assert.strictEqual(h.parseCreatorInit('CBoosterCreatorPage.Init( [{"appid":1'), null);
// Without the gem counts, the games still read.
assert.deepStrictEqual(h.parseCreatorInit('CBoosterCreatorPage.Init([{"appid":5,"name":"A","price":"400"}]);'),
  { games: [{ appid: 5, gems: 400, series: 1, name: 'A', cool: false, at: '' }], goo: null });

// Steam's own script keeps the catalog keyed by appid, with its own things added to each entry.
assert.deepStrictEqual(h.creatorGames({
  730: { appid: 730, name: 'Counter-Strike 2', series: 1, price: '1200', $Option: { length: 1 } },
  10: { appid: 10, series: 1, price: 400 },
}), [
  { appid: 10, gems: 400, series: 1, name: 'App 10', cool: false, at: '' },
  { appid: 730, gems: 1200, series: 1, name: 'Counter-Strike 2', cool: false, at: '' },
]);
assert.deepStrictEqual(h.creatorGames(null), []);
assert.deepStrictEqual(h.creatorGames('junk'), []);

assert.strictEqual(h.boosterHash(1042550, 'Digimon Story Cyber Sleuth: Complete Edition'),
  '1042550-Digimon Story Cyber Sleuth: Complete Edition Booster Pack');

// The top of a book, from Steam's own fields or else its compact levels.
assert.deepStrictEqual(h.bookTops({ amtMaxBuyOrder: 96, amtMinSellOrder: 98, rgCompactBuyOrders: [96, 360], rgCompactSellOrders: [98, 684] }),
  { bid: 96, ask: 98 });
assert.deepStrictEqual(h.bookTops({ amtMaxBuyOrder: 0, rgCompactBuyOrders: [], rgCompactSellOrders: [250, 2, 260, 1] }), { bid: null, ask: 250 });
assert.deepStrictEqual(h.bookTops(null), { bid: null, ask: null });

// A Sack of Gems with its best buy order at 96 leaves 84 after fees: 0.084 a gem.
assert.strictEqual(h.SACK_HASH, '753-Sack of Gems');
const perGem = h.gemCents(96, w);
assert.strictEqual(perGem, 84 / h.SACK_GEMS);
assert.strictEqual(h.gemCents(0, w), null);

// Digimon's pack on 2026-11-28: 400 gems, best buy order 124, cheapest listing 176. Sold to the
// order it keeps 109, less 33.6 of gems; listed at 175 it keeps 153.
assert.deepStrictEqual(h.packNet(400, 124, 176, perGem, w), { cost: 400 * perGem, keepNow: 109, now: 75, listAt: 175, keepListed: 153, listed: 119 });
// No buy orders, or no listings.
let net = h.packNet(400, 0, 250, perGem, w);
assert.strictEqual(net.now, null);
assert.strictEqual(net.keepNow, null);
assert.strictEqual(net.listAt, 249);
assert.strictEqual(net.listed, 184);
net = h.packNet(400, 124, 0, perGem, w);
assert.strictEqual(net.listAt, null);
assert.strictEqual(net.listed, null);
assert.strictEqual(net.now, 75);
// A listing is never put under the best buy order, which would pay more at once.
assert.strictEqual(h.packNet(500, 48, 49, perGem, w).listAt, 48);
assert.strictEqual(h.packNet(500, 48, 40, perGem, w).listAt, 48);
// A loss of under half a cent comes out as zero, not minus zero.
assert(Object.is(h.packNet(100, 48, 0, 0.424, w).now, 0));
// 1200 gems for a pack that sells at 30: a loss either way.
net = h.packNet(1200, 30, 45, perGem, w);
assert.strictEqual(net.now, -74);
assert.strictEqual(net.listed, -62);

assert.strictEqual(h.packVerdict({ now: 75, listed: 119 }), 'pays');
assert.strictEqual(h.packVerdict({ now: -14, listed: 54 }), 'listed');
assert.strictEqual(h.packVerdict({ now: null, listed: 184 }), 'listed');
assert.strictEqual(h.packVerdict({ now: 0, listed: 0 }), 'even');
assert.strictEqual(h.packVerdict({ now: -3, listed: 0 }), 'even');
assert.strictEqual(h.packVerdict({ now: -74, listed: -62 }), 'loses');
assert.strictEqual(h.packVerdict({ now: -5, listed: null }), 'loses');
assert.strictEqual(h.packVerdict({ now: null, listed: null }), null);
assert.strictEqual(h.packVerdict(null), null);

// Whether a pack trades on the market. A sale in the last year is enough, and so are listings with
// buy orders against them. A buy order alone is not: on a pack nobody can sell, orders sit
// unfilled. Until the year's sales are looked up, a pack with none listed or nobody buying is
// neither. A week without a sale is no sign of anything.
assert.strictEqual(h.MARKET_DAYS, 365);
assert.strictEqual(h.packMarket(null), null);
assert.strictEqual(h.packMarket({ err: 'Steam answered 500.' }), null);
assert.strictEqual(h.packMarket({ none: true }), 'gone');
assert.strictEqual(h.packMarket({ b: 124, a: 176 }), 'live');
assert.strictEqual(h.packMarket({ b: 124, a: 176, s7: 0, sy: 0 }), 'live');   // listed and wanted, though none sold
assert.strictEqual(h.packMarket({ b: 110, a: 0 }), 'unsure');                  // a buy order alone is not enough
assert.strictEqual(h.packMarket({ b: 110, a: 0, s7: 0 }), 'unsure');           // a record from before the year was kept
assert.strictEqual(h.packMarket({ b: 110, a: 0, s7: 0, sy: 3 }), 'live');      // none listed: they sell straight to the buy orders
assert.strictEqual(h.packMarket({ b: 110, a: 0, s7: 0, sy: 0 }), 'none');
assert.strictEqual(h.packMarket({ b: 0, a: 250 }), 'unsure');
assert.strictEqual(h.packMarket({ b: 0, a: 250, s7: 0, sy: 2 }), 'live');
assert.strictEqual(h.packMarket({ b: 0, a: 250, s7: 0, sy: 0 }), 'unsold');
assert.strictEqual(h.packMarket({ b: 0, a: 0, s7: 0, sy: 0 }), 'none');
assert.strictEqual(h.packMarket({ b: 0, a: 0, s7: 0, sy: 5 }), 'live');
// Hidden unless asked for: none listed and none sold in the last year, or no pack on the market at all.
assert.deepStrictEqual(['live', 'unsold', 'unsure', 'none', 'gone', null].map(market => h.packHidden({ market })),
  [false, false, false, true, true, false]);
assert.strictEqual(h.packHidden(null), false);

// What packs have been selling for: last week's median, else the year's, and only in the order
// book's currency.
assert.strictEqual(h.packCap(null), null);
assert.strictEqual(h.packCap({ b: 40, a: 120, cur: 21 }), null);   // sales not looked up
assert.strictEqual(h.packCap({ cur: 21, hc: 21, s7: 3, m7: 145, sy: 40, my: 150 }), 145);
assert.strictEqual(h.packCap({ cur: 21, hc: 21, s7: 0, m7: null, sy: 2, my: 646 }), 646);
assert.strictEqual(h.packCap({ cur: 21, hc: 21, s7: 0, m7: null, sy: 0, my: null }), null);
assert.strictEqual(h.packCap({ cur: 21, hc: 3, s7: 3, m7: 145, sy: 40, my: 150 }), null);
// A listing goes one cent under the cheapest, but never above that, nor under the buy order.
// Digimon capped at 150: 150 keeps 131 after fees, against 33.6 of gems.
net = h.packNet(400, 124, 176, perGem, w, 150);
assert.deepStrictEqual([net.listAt, net.keepListed, net.listed, net.now], [150, 131, 97, 75]);
assert.strictEqual(h.packNet(400, 124, 176, perGem, w, 500).listAt, 175);
assert.strictEqual(h.packNet(400, 124, 176, perGem, w, 100).listAt, 124);
assert.strictEqual(h.packNet(400, 124, 176, perGem, w, null).listAt, 175);

assert.strictEqual(h.signedCents(21, 75), '+A$0.75');
assert.strictEqual(h.signedCents(21, -12), '−A$0.12');
assert.strictEqual(h.signedCents(21, 0), 'A$0.00');
assert.strictEqual(h.signedCents(3, -105), '−1.05€');

// Last week's sales: units, and the price half of them went at or under.
assert.deepStrictEqual(h.recentSales([
  at(1, 1.45, 3), at(2, 1.27, 1), { t: now - 6.9 * h.DAY, p: 1.6, v: 2 }, at(8, 9.99, 50), at(3, 1.1, 0),
], 7, now), { units: 6, median: 145 });
assert.deepStrictEqual(h.recentSales([], 7, now), { units: 0, median: null });
// The year: older history comes one point a day.
const year = [at(1, 1.45, 3), at(40, 6.58, 1), at(46, 6.46, 1), at(200, 0.3, 4), at(400, 9, 7)];
assert.deepStrictEqual(h.recentSales(year, h.MARKET_DAYS, now), { units: 9, median: 145 });
assert.deepStrictEqual(h.recentSales(year.slice(1), h.MARKET_DAYS, now), { units: 6, median: 30 });
// The last sale, whichever order the points come in; none when nothing sold.
assert.deepStrictEqual(h.lastSale([at(46, 6.46, 1), at(3, 1.1, 0), at(40, 6.58, 1)]), { t: at(40).t, price: 658 });
assert.strictEqual(h.lastSale([at(3, 1.1, 0)]), null);
assert.strictEqual(h.lastSale([]), null);

// Ranking: what selling to a buy order nets, best first; a tie goes to what listing nets; then
// packs with only listings; then whatever has nothing to go on, by name.
const games = [
  { appid: 1, name: 'Penny', gems: 1200 }, { appid: 2, name: 'Digimon', gems: 400, cool: true }, { appid: 3, name: 'Quiet', gems: 400 },
  { appid: 4, name: 'Lantern', gems: 600 }, { appid: 5, name: 'Gone', gems: 857 }, { appid: 6, name: 'Unseen', gems: 500 },
  { appid: 7, name: 'Bracket', gems: 600 }, { appid: 8, name: 'Filler', gems: 545 }, { appid: 9, name: 'Broken', gems: 500 },
];
const recs = {
  1: { b: 30, a: 45 }, 2: { b: 124, a: 176, s7: 23 }, 3: { b: 0, a: 250, s7: 3, sy: 40 }, 4: { b: 40, a: 120 }, 5: { none: true },
  7: { b: 66, a: 75 }, 8: { b: 62, a: 70 }, 9: { err: 'Steam answered 500.' },
};
const ranked = h.rankPacks(games, recs, perGem, w);
const order = rows => rows.map(x => x.g.name);
assert.deepStrictEqual(order(ranked), ['Digimon', 'Bracket', 'Filler', 'Lantern', 'Penny', 'Quiet', 'Broken', 'Gone', 'Unseen']);
assert.deepStrictEqual(ranked.slice(0, 5).map(x => [x.net.now, x.net.listed]), [[75, 119], [9, 15], [9, 14], [-14, 54], [-74, -62]]);
assert.strictEqual(ranked[0].r, recs[2]);   // the same record, so sales found later stay with it
assert.deepStrictEqual(ranked.slice(6).map(x => x.net), [null, null, null]);
assert.deepStrictEqual(order(h.sortPacks(ranked, 'name', 1)), ['Bracket', 'Broken', 'Digimon', 'Filler', 'Gone', 'Lantern', 'Penny', 'Quiet', 'Unseen']);
assert.deepStrictEqual(order(h.sortPacks(ranked, 'listed', 1)), ['Penny', 'Filler', 'Bracket', 'Lantern', 'Digimon', 'Quiet', 'Broken', 'Gone', 'Unseen']);
assert.deepStrictEqual(order(h.sortPacks(ranked, 'bid', 1)), ['Penny', 'Lantern', 'Filler', 'Bracket', 'Digimon', 'Quiet', 'Broken', 'Gone', 'Unseen']);
assert.deepStrictEqual(order(h.sortPacks(ranked, 'sold', -1)), ['Digimon', 'Quiet', 'Bracket', 'Filler', 'Lantern', 'Penny', 'Broken', 'Gone', 'Unseen']);
assert.deepStrictEqual(order(h.sortPacks(ranked, 'gems', -1)), ['Penny', 'Gone', 'Bracket', 'Lantern', 'Filler', 'Broken', 'Unseen', 'Digimon', 'Quiet']);
// Without a price for gems nothing nets, so the games come by name.
assert.deepStrictEqual(order(h.rankPacks(games, recs, null, w)), order(h.sortPacks(ranked, 'name', 1)));

// A pack is set against its gems once it trades: some sold in the last year, or some are listed
// and some wanted now. One with none listed and none sold in the last year is hidden, whatever
// its buy orders: Phantom's order at 300 would top the table, but nobody has sold into it. It is
// still priced, for when the hidden rows are asked for. One that is listed with nobody buying and
// none sold, or that waits for its sales to be looked up, gets no figures and a tag saying why. A
// listing counts only at what packs sold for, and not at all when none sold in the last year.
// Mermaid is a real pack seen on 2026-11-28: buy orders at 47, one listing at 670, two sold in May
// at 646 and 658. Supaplex is the kind of pack the first scan found: a buy order at 20, a listing
// at 182 dollars, and sales far lower.
const shelf = [
  { appid: 1, name: 'Wanted', gems: 400 }, { appid: 2, name: 'Unsold', gems: 400 }, { appid: 3, name: 'Empty', gems: 400 },
  { appid: 4, name: 'Pending', gems: 400 }, { appid: 5, name: 'Seller', gems: 400 }, { appid: 6, name: 'Gone', gems: 400 },
  { appid: 7, name: 'Mermaid', gems: 600 }, { appid: 8, name: 'Ancient', gems: 600 }, { appid: 9, name: 'Supaplex', gems: 600 },
  { appid: 10, name: 'Phantom', gems: 400 }, { appid: 11, name: 'Waiting', gems: 400 },
];
const sold = (s7, sy, m7, my) => ({ s7, sy, m7: m7 || null, my: my || null, hc: 21, cur: 21 });
const onShelf = h.rankPacks(shelf, {
  1: Object.assign({ b: 110, a: 0 }, sold(0, 3, null, 115)), 2: Object.assign({ b: 0, a: 9900 }, sold(0, 0)),
  3: Object.assign({ b: 0, a: 0 }, sold(0, 0)), 4: { b: 0, a: 300, cur: 21 }, 5: Object.assign({ b: 0, a: 180 }, sold(4, 30, 175, 170)),
  6: { none: true }, 7: Object.assign({ b: 47, a: 670 }, sold(0, 2, null, 646)), 8: Object.assign({ b: 47, a: 670 }, sold(0, 0)),
  9: Object.assign({ b: 20, a: 18200 }, sold(0, 1, null, 30)), 10: Object.assign({ b: 300, a: 0 }, sold(0, 0)), 11: { b: 110, a: 0, cur: 21 },
}, perGem, w);
assert.deepStrictEqual(onShelf.map(x => [x.g.name, x.market, h.packTag(x)]), [
  ['Phantom', 'none', 'none'], ['Wanted', 'live', 'pays'], ['Ancient', 'live', 'stale'], ['Mermaid', 'live', 'listed'],
  ['Supaplex', 'live', 'loses'], ['Seller', 'live', 'listed'], ['Empty', 'none', 'none'], ['Gone', 'gone', 'gone'],
  ['Pending', 'unsure', null], ['Unsold', 'unsold', 'unsold'], ['Waiting', 'unsure', null],
]);
// What the table shows until the hidden rows are asked for.
assert.deepStrictEqual(order(onShelf.filter(x => !h.packHidden(x))), ['Wanted', 'Ancient', 'Mermaid', 'Supaplex', 'Seller', 'Pending', 'Unsold', 'Waiting']);
// A buy order of 300 keeps 261 after fees; 110 keeps 97; the gems cost 33.6, or 50.4 for 600. 47
// keeps 41. Ancient lists at 669 and would keep 582, but none sold. Mermaid lists at 646, what
// packs sold for, and keeps 562. Supaplex lists at 30, not 181.99, and keeps 27. Seller lists at
// its week's median of 175 and keeps 153.
const nets = onShelf.slice(0, 6).map(x => [x.net.now, x.net.listAt, x.net.listed]);
assert.deepStrictEqual(nets, [[227, null, null], [63, null, null], [-9, 669, 532], [-9, 646, 512], [-32, 30, -23], [null, 175, 119]]);
assert.deepStrictEqual(onShelf[6].net, { cost: 400 * perGem, keepNow: null, now: null, listAt: null, keepListed: null, listed: null });
assert.deepStrictEqual(onShelf.slice(7).map(x => x.net), [null, null, null, null]);
// Sorting by sales goes by the week, then by the year.
assert.deepStrictEqual(order(h.sortPacks(onShelf, 'sold', -1)),
  ['Seller', 'Wanted', 'Mermaid', 'Supaplex', 'Phantom', 'Ancient', 'Empty', 'Unsold', 'Gone', 'Pending', 'Waiting']);
// Only listing needs sales to back it: a buy order that pays does not.
const listedOnly = { market: 'live', net: { now: -9, listed: 532 } };
assert.strictEqual(h.packTag(Object.assign({ r: { b: 47, a: 670, s7: 0, sy: 2 } }, listedOnly)), 'listed');
assert.strictEqual(h.packTag(Object.assign({ r: { b: 47, a: 670 } }, listedOnly)), 'listed');   // sales not looked up
assert.strictEqual(h.packTag(Object.assign({ r: { b: 47, a: 670, s7: 0, sy: 0 } }, listedOnly)), 'stale');
assert.strictEqual(h.packTag({ market: 'live', r: { b: 124, a: 176, s7: 0, sy: 0 }, net: { now: 75, listed: 119 } }), 'pays');
assert.strictEqual(h.packTag({ market: 'live', r: { b: 30, a: 45, s7: 0, sy: 0 }, net: { now: -74, listed: -62 } }), 'loses');

// Market links in Steam's item panel. Its newer panel writes the hash with parentheses left bare,
// and adds ?sellorderassetid= to an item that is already listed.
assert.deepStrictEqual(h.listingOf('https://steamcommunity.com/market/listings/753/570-Riki%20(Foil%20Trading%20Card)'),
  { appid: '753', hash: '570-Riki (Foil Trading Card)' });
assert.deepStrictEqual(h.listingOf('https://steamcommunity.com/market/listings/753/1088710-Daigo%20Dojima%20%28Foil%29?sellorderassetid=123'),
  { appid: '753', hash: '1088710-Daigo Dojima (Foil)' });
assert.deepStrictEqual(h.listingOf('//steamcommunity.com/market/listings/730/AK-47%20%7C%20Redline%20(Field-Tested)'),
  { appid: '730', hash: 'AK-47 | Redline (Field-Tested)' });
assert.strictEqual(h.listingOf('https://steamcommunity.com/market/search?appid=753'), null);
assert.strictEqual(h.listingOf('https://steamcommunity.com/market/listings/753/%E0%A4%A'), null);   // bad escape
assert.strictEqual(h.listingOf(null), null);

// The item's own link among a panel's. A pack's panel, as seen on 2026-11-28, links each card in
// the pack before the pack itself.
const link = hash => ({ appid: '753', hash });
const pack = ['440-DEMOMAN (Trading Card)', '440-ENGINEER (Trading Card)', '440-Team Fortress 2 Booster Pack'].map(link);
assert.strictEqual(h.ownListing(pack, 'Team Fortress 2 Booster Pack').hash, '440-Team Fortress 2 Booster Pack');
assert.strictEqual(h.ownListing([link('1088710-Daigo Dojima (Foil)')], 'Daigo Dojima (Foil)').hash, '1088710-Daigo Dojima (Foil)');
assert.strictEqual(h.ownListing([{ appid: '730', hash: 'AK-47 | Redline (Field-Tested)' }], 'AK-47 | Redline (Field-Tested)').hash,
  'AK-47 | Redline (Field-Tested)');
// No name to go on, or none that matches (a StatTrak name leaves out the wear): Steam's own link, the last one.
assert.strictEqual(h.ownListing(pack, '').hash, '440-Team Fortress 2 Booster Pack');
assert.strictEqual(h.ownListing([link('x-Other'), { appid: '730', hash: 'StatTrak™ AK-47 | Redline (Field-Tested)' }], 'StatTrak™ AK-47 | Redline').hash,
  'StatTrak™ AK-47 | Redline (Field-Tested)');
assert.strictEqual(h.ownListing([], 'Anything'), null);
assert.strictEqual(h.ownListing(null, 'Anything'), null);

// A scanned card's record. Its orders and its sales come from two lookups, and Steam prices a
// signed-out lookup in the currency of the country it comes from, so a VPN that goes off between
// them gets two currencies: no record then. Figures from 1867240-Driver on 2026-11-29, in A$.
const driverBook = { eCurrency: 21, cBuyOrders: 900, cSellOrders: 1140, rgCompactBuyOrders: [22, 17, 21, 555], rgCompactSellOrders: [28, 1, 29, 2] };
const driverSales = { ecurrency: 21, prices: [{ time: (now - 3600000) / 1000, price_median: 0.2646, purchases: 16 }] };
const driver = h.cardRecord(driverBook, driverSales, now);
assert.strictEqual(driver.cur, 21);
assert.deepStrictEqual([driver.cb, driver.cs, driver.bb, driver.aa], [900, 1140, [22, 17, 21, 555], [28, 1, 29, 2]]);
assert.deepStrictEqual(h.unpackLevels(driver.lv), [{ c: 26, v: 16, r: 16, m: 1 }]);
assert.throws(() => h.cardRecord(driverBook, Object.assign({}, driverSales, { ecurrency: 9 }), now),
  /orders in AUD and its sales in NOK/);
assert.strictEqual(h.cardRecord(driverBook, { prices: driverSales.prices }, now).cur, 21);   // history silent on its currency
assert.deepStrictEqual(h.cardRecord(driverBook, null, now).lv, []);

// Cards on file by the currency they are priced in. Failed lookups count in none.
assert.deepStrictEqual(h.cardCurrencies({ a: { cur: 9 }, b: { cur: 9 }, c: { cur: 21 }, d: { err: 'x' }, e: { cur: 21, err: 'x' } }),
  { 9: 2, 21: 1 });
assert.deepStrictEqual(h.cardCurrencies(null), {});

// ---- games to buy for their packs ----
// 6000 gems over the set: 400 for 15 cards, 667 for 9, 1200 for 5.
assert.strictEqual(h.MIN_PACK_GEMS, 400);
assert.deepStrictEqual([15, 11, 9, 7, 5].map(h.packGems), [400, 545, 667, 857, 1200]);
assert.strictEqual(h.packGems(0), null);
// Search leaves out a card nobody sells, so too few cards counts as the smallest set.
assert.deepStrictEqual([15, '12', 3, 20, 0, null].map(h.setSize), [15, 12, 5, 15, null, null]);
// About half the set drops: Half-Life 2's 8 cards drop 4. Odd sets round up.
assert.deepStrictEqual([8, 15, 5, 0].map(h.cardDrops), [4, 8, 3, 0]);

// Search's packs, US prices. A Sack at 65 cents leaves 58 after fees, so 400 gems are worth 23.2
// cents. Digimon's cheapest pack at $1.17 keeps 102: 79 over the fewest gems. Team Fortress 2's at
// 15 cents keeps 13, under them. An owned game, a second pack of a game already seen, a row with no
// price, and packs with under 5 listings drop out: a lone listing at $4.45 is the kind that never
// sells. A row without its description is named from its market name.
const searchPacks = [
  { strHash: '440-Team Fortress 2 Booster Pack', strMinSellSubtotal: '$0.15', cSellOrders: 5000, asset_description: { name: 'Team Fortress 2 Booster Pack' } },
  { strHash: '1042550-Digimon Story Cyber Sleuth: Complete Edition Booster Pack', strMinSellSubtotal: '$1.17', cSellOrders: 699,
    asset_description: { name: 'Digimon Story Cyber Sleuth: Complete Edition Booster Pack' } },
  { strHash: '730-Counter-Strike 2 Booster Pack', strMinSellSubtotal: '$0.50', cSellOrders: 900 },
  { strHash: '1042550-Digimon Story Cyber Sleuth: Complete Edition Booster Pack', strMinSellSubtotal: '$9.00', cSellOrders: 10 },
  { strHash: '500002-Tom & Jerry Booster Pack', strMinSellSubtotal: '$0.60', cSellOrders: 5, asset_description: { name: 'Tom &amp; Jerry Booster Pack' } },
  { strHash: '600-Some Game Booster Pack', strMinSellSubtotal: '$2.00', cSellOrders: 6 },
  { strHash: '4115180-Help! I\'m Turning Into A Mermaid! Booster Pack', strMinSellSubtotal: '$4.45', cSellOrders: 1 },
  { strHash: '800-Few Sellers Booster Pack', strMinSellSubtotal: '$1.40', cSellOrders: 4 },
  { strHash: '700-No Price Booster Pack', strMinSellSubtotal: '', cSellOrders: 20 },
  { strHash: 'junk', strMinSellSubtotal: '$5.00', cSellOrders: 20 },
];
assert.deepStrictEqual(h.shopCandidates(searchPacks, new Set([730]), 65, w), [
  { a: 600, h: '600-Some Game Booster Pack', n: 'Some Game', u: 200, l: 6, m: 152 },
  { a: 1042550, h: '1042550-Digimon Story Cyber Sleuth: Complete Edition Booster Pack', n: 'Digimon Story Cyber Sleuth: Complete Edition', u: 117, l: 699, m: 79 },
  { a: 500002, h: '500002-Tom & Jerry Booster Pack', n: 'Tom & Jerry', u: 60, l: 5, m: 30 },
]);
// Not owned, Counter-Strike 2's pack at 50 cents keeps 44: 21 over the gems.
assert.deepStrictEqual(h.shopCandidates(searchPacks, null, 65, w).map(c => [c.a, c.m]), [[600, 152], [1042550, 79], [500002, 30], [730, 21]]);
assert.deepStrictEqual(h.shopCandidates(searchPacks, null, 0, w), []);
assert.deepStrictEqual(h.shopCandidates(null, null, 65, w), []);
// Every pack Search gave, one a game, whatever its listings or price.
assert.deepStrictEqual(h.packRows(searchPacks).map(p => [p.a, p.n, p.u, p.l]), [
  [440, 'Team Fortress 2', 15, 5000], [1042550, 'Digimon Story Cyber Sleuth: Complete Edition', 117, 699], [730, 'Counter-Strike 2', 50, 900],
  [500002, 'Tom & Jerry', 60, 5], [600, 'Some Game', 200, 6], [4115180, 'Help! I\'m Turning Into A Mermaid!', 445, 1], [800, 'Few Sellers', 140, 4],
]);
assert.deepStrictEqual(h.packRows(null), []);

// Whether a pack could be worth its gems, judged by its cheapest listing alone. 400 gems at a Sack's
// 58 cents after fees are 23.2; a tenth of slack lets through anything keeping 20.88 or more. A
// listing at 24 cents keeps 21 and passes; at 23 it keeps 20 and fails. Counter-Strike 2's pack at
// 50 cents keeps 44, far under the 69.6 of its 1200 gems. With nothing to judge by, the order book
// decides.
assert.strictEqual(h.SCREEN_SLACK, 0.9);
assert.strictEqual(h.packCouldPay(117, 400, 65, w), true);
assert.strictEqual(h.packCouldPay(24, 400, 65, w), true);
assert.strictEqual(h.packCouldPay(23, 400, 65, w), false);
assert.strictEqual(h.packCouldPay(50, 1200, 65, w), false);
assert.deepStrictEqual([h.packCouldPay(0, 400, 65, w), h.packCouldPay(117, 0, 65, w), h.packCouldPay(117, 400, 0, w)], [true, true, true]);

// A pack that fails is priced from Search alone: its 50 cents at a Sack's 98 to 65 come to 75 in A$.
// It is listed, so it trades, and it loses money: no buy order is read, and listed at 74 it keeps 65
// against 100.8 of gems.
const screened = h.screenedPack({ a: 730, h: '730-Counter-Strike 2 Booster Pack', u: 50, l: 9000 }, 65, { ask: 98, bid: 97, cur: 21 }, 1000);
assert.deepStrictEqual(screened, { t: 1000, h: '730-Counter-Strike 2 Booster Pack', est: true, a: 75, b: 0, cb: 0, cs: 9000, cur: 21 });
assert.strictEqual(h.packMarket(screened), 'live');
const screenedRow = h.rankPacks([{ appid: 730, name: 'Counter-Strike 2', gems: 1200 }], { 730: screened }, perGem, w)[0];
assert.deepStrictEqual([screenedRow.net.now, screenedRow.net.listAt, screenedRow.net.listed, h.packTag(screenedRow)], [null, 74, -36, 'loses']);
assert.strictEqual(h.packHidden(screenedRow), false);

// One search's cards for several games, by game: the count gives the set (a short count is taken as
// 5), the prices each card's cheapest listing. Games not asked for, and cards with no price, drop out.
assert.strictEqual(h.SET_BATCH, 10);
const digimonCards = Array.from({ length: 15 }, (_, i) => ({ strHash: `1042550-Card ${i + 1}`, strMinSellSubtotal: '$0.07' }));
assert.deepStrictEqual(h.setsFrom([
  ...digimonCards, { strHash: '2965680-Ashe', strMinSellSubtotal: '$0.10' }, { strHash: '2965680-Bram', strMinSellSubtotal: '' },
  { strHash: '999-Other', strMinSellSubtotal: '$0.50' }, { strHash: 'junk', strMinSellSubtotal: '$0.50' },
], [1042550, 2965680, 4115180]), {
  1042550: { n: 15, cu: Array(15).fill(7) },
  2965680: { n: 5, cu: [10] },
});
assert.deepStrictEqual(h.setsFrom(null, [1]), {});

// Every currency Steam prices in has a store country to look prices up for.
assert.deepStrictEqual(Object.keys(h.CURRENCIES).filter(c => !h.STORE_COUNTRY[c]), []);
assert.deepStrictEqual([21, 9, 3].map(c => h.STORE_COUNTRY[c]), ['AU', 'NO', 'DE']);

// The store's own answers on 2026-11-29, from Australia, cut down.
const storeDigimon = {
  item_type: 0, id: 1042550, success: 1, visible: true, name: 'Digimon Story Cyber Sleuth: Complete Edition', appid: 1042550, type: 0,
  best_purchase_option: {
    packageid: 347330, final_price_in_cents: '649', original_price_in_cents: '6495', formatted_final_price: 'A$ 6.49', discount_pct: 90,
    active_discounts: [{ discount_amount: '5846', discount_description: '#discount_desc_preset_special', discount_end_date: 1796317200 }],
  },
};
assert.deepStrictEqual(h.storeOffer(storeDigimon), { p: 649, o: 6495, pct: 90, end: 1796317200000 });
assert.deepStrictEqual(h.storeOffer({ id: 2965680, success: 1, visible: true, best_purchase_option: { final_price_in_cents: '3212', formatted_final_price: 'A$ 32.12' } }),
  { p: 3212, o: 3212, pct: 0, end: 0 });
assert.deepStrictEqual(h.storeOffer({ id: 440, success: 1, visible: true, name: 'Team Fortress 2', is_free: true }), { free: true, p: 0 });
assert.deepStrictEqual(h.storeOffer({ id: 99999999, success: 15, visible: false, name: '', appid: 0 }), { none: true });
assert.deepStrictEqual(h.storeOffer({ id: 5, success: 1, visible: true, name: 'Coming soon' }), { off: true });
assert.deepStrictEqual(h.storeOffer(null), { none: true });
// Two discounts at once: the price goes up when the first one ends.
assert.strictEqual(h.storeOffer({ success: 1, visible: true, best_purchase_option: { final_price_in_cents: '500', discount_pct: 50,
  active_discounts: [{ discount_end_date: 2000 }, { discount_end_date: 1000 }] } }).end, 1000000);

// Card drops: 8 of a 15-card set, each at the average of what the cards keep after fees (7, 7, 9, 9, 11).
assert.deepStrictEqual(h.dropsValue(15, [9, 9, 11, 11, 13], w), { n: 8, each: 9, total: 69 });
assert.strictEqual(h.dropsValue(15, [], w), null);
assert.strictEqual(h.dropsValue(0, [9], w), null);

// A$6.49 less 69 of drops, at 69 a pack: 9 days. Drops that cover the price, or a free game: at once.
assert.strictEqual(h.paybackDays(649, 69, 69), 9);
assert.strictEqual(h.paybackDays(649, 700, 69), 0);
assert.strictEqual(h.paybackDays(0, 0, 14), 0);
assert.strictEqual(h.paybackDays(649, 0, 0), null);
assert.strictEqual(h.paybackDays(649, 0, -5), null);
assert.strictEqual(h.paybackDays(null, 0, 69), null);

// Games not owned, ranked by how soon a pack a day pays them back. Digimon: 400 gems at 0.084
// cost 33.6; sold to the buy order at 118 it keeps 103, so +69 a pack. Its cards at 6 to 8 US
// cents come to 9 to 12 in A$ at 1.5, and 8 drops fetch 67. A$6.49 less 67, at 69 a pack: 9 days.
// Malleus: 9 cards, 667 gems; +49 a pack, 5 drops at 73; A$32.12 takes 65 days. A free game pays
// back at once, and its drops count for nothing: free games drop cards only for money spent. A
// pack that loses, a game the store doesn't sell, and one priced in another currency than the rate
// is for show no payback. A game without its set looked up is left out.
const shopList = [
  { a: 1042550, n: 'Digimon' }, { a: 2965680, n: 'Malleus' }, { a: 440, n: 'Freebie' }, { a: 7, n: 'Loser' },
  { a: 8, n: 'Off the store' }, { a: 9, n: 'No set' }, { a: 10, n: 'Kroner' },
];
const shopSets = {
  1042550: { n: 15, cu: [6, 6, 7, 7, 8] }, 2965680: { n: 9, cu: [10, 12] }, 440: { n: 9, cu: [3, 4] }, 7: { n: 5, cu: [3] },
  8: { n: 15, cu: [] }, 10: { n: 15, cu: [] },
};
const shopRecs = {
  1042550: { b: 118, a: 176, cb: 2207, cs: 699, cur: 21 }, 2965680: { b: 120, a: 150, cur: 21 }, 440: { b: 80, a: 100, cur: 21 },
  7: { b: 50, a: 60, cur: 21 }, 8: { b: 100, a: 130, cur: 21 }, 9: { b: 200, a: 250, cur: 21 }, 10: { b: 100, a: 130, cur: 21 },
};
const shopStore = {
  1042550: { p: 649, o: 6495, pct: 90, end: 1796317200000, c: 21 }, 2965680: { p: 3212, o: 3212, pct: 0, end: 0, c: 21 },
  440: { free: true, p: 0, c: 21 }, 7: { p: 199, o: 199, pct: 0, end: 0, c: 21 }, 8: { off: true, c: 21 }, 10: { p: 500, o: 500, pct: 0, end: 0, c: 9 },
};
const fx = { usd: 1.5, from: 21, rate: 1 };
const shopRows = h.rankShop(shopList, shopSets, shopRecs, shopStore, perGem, w, fx);
assert.deepStrictEqual(order(shopRows), ['Freebie', 'Digimon', 'Malleus', 'Kroner', 'Off the store', 'Loser']);
assert.deepStrictEqual(shopRows.map(x => [x.g.gems, x.net.now, x.price, x.back]), [
  [667, 14, 0, 0], [400, 69, 649, 9], [667, 49, 3212, 65], [400, 54, null, null], [400, 54, null, null], [1200, -57, 199, null],
]);
// Loser's one card at 3 US cents comes to 5, which keeps 3 after fees.
assert.deepStrictEqual(shopRows.map(x => x.drops), [null, { n: 8, each: 8, total: 67 }, { n: 5, each: 15, total: 73 }, null, null, { n: 3, each: 3, total: 9 }]);
assert.strictEqual(shopRows[1].cards, 15);
assert.strictEqual(shopRows[1].s, shopStore[1042550]);
assert.strictEqual(shopRows[1].r, shopRecs[1042550]);
// By the store's price, cheapest first; games with none come last.
assert.deepStrictEqual(order(h.sortPacks(shopRows, 'store', 1)), ['Freebie', 'Loser', 'Digimon', 'Malleus', 'Kroner', 'Off the store']);
// Without Steam's rate between the store and the packs, nothing shows a payback; without the US rate, no drops.
assert.deepStrictEqual(h.rankShop(shopList, shopSets, shopRecs, shopStore, perGem, w, { usd: 1.5, from: 21, rate: null }).map(x => x.back),
  [null, null, null, null, null, null]);
assert.deepStrictEqual(h.rankShop(shopList, shopSets, shopRecs, shopStore, perGem, w, { usd: null, from: 21, rate: 1 }).filter(x => x.drops), []);
// The Kroner game, priced in kroner, gets its payback once the rate is for kroner: 500 × 0.15 = 75, under 2 days of 54.
const kroner = h.rankShop(shopList, shopSets, shopRecs, shopStore, perGem, w, { usd: 1.5, from: 9, rate: 0.15 }).find(x => x.g.name === 'Kroner');
assert.deepStrictEqual([kroner.price, kroner.back], [75, 2]);

// Shown at first: packs that pay sold to a buy order, and those that pay only listed once their
// sales back it. Hidden: packs that lose, may not sell, or wait on their sales.
assert.deepStrictEqual(shopRows.map(h.shopHidden), [false, false, false, false, false, true]);
const listedRow = sales => ({ market: 'live', r: Object.assign({ b: 47, a: 670 }, sales), net: { now: -9, listed: 532 } });
assert.strictEqual(h.shopHidden(listedRow({ s7: 0, sy: 2 })), false);
assert.strictEqual(h.shopHidden(listedRow({})), true);
assert.strictEqual(h.shopHidden(listedRow({ s7: 0, sy: 0 })), true);   // stale: none sold in a year
assert.strictEqual(h.shopHidden({ market: 'none', r: { b: 300, a: 0, s7: 0, sy: 0 }, net: { now: 227, listed: null } }), true);
assert.strictEqual(h.shopHidden({ market: 'unsure', r: { b: 0, a: 300 }, net: null }), true);

// ---- cheap gems ----
// Gem values Steam gave on 2026-11-28, item type -> value: a game's cards share the smaller value,
// its backgrounds and emoticons the larger, in no fixed order, with some types worth nothing.
const digimon = { 2: 13, 9: 13, 14: 13, 3: 13, 6: 13, 19: 100 };          // 15 cards, then the rest
const payday = { 2: 20, 9: 20, 14: 4 };                                    // backgrounds first
const meatBoy = { 2: 0, 9: 40, 14: 16 };                                   // types 2 to 6 empty
assert.deepStrictEqual(h.gooClasses(Object.values(digimon)), { card: 13, bg: 100 });
assert.deepStrictEqual(h.gooClasses(Object.values(payday)), { card: 4, bg: 20 });
assert.deepStrictEqual(h.gooClasses(Object.values(meatBoy)), { card: 16, bg: 40 });
assert.strictEqual(h.gooClasses([13, 13, 13]), null);                     // only cards so far
assert.strictEqual(h.gooClasses([0, 0]), null);
assert.strictEqual(h.gooClasses([60, 80]), null);                         // too close to be a card and a background
// Each of those tables is what trying GOO_TYPES in order meets before both values show.
for (const p of [digimon, payday, meatBoy]) {
  const tried = h.GOO_TYPES.slice(0, Object.keys(p).length);
  assert.deepStrictEqual(tried.slice().sort((a, b) => a - b), Object.keys(p).map(Number).sort((a, b) => a - b));
}

assert.strictEqual(h.perThousand(98, 1000), 98);
assert.strictEqual(h.perThousand(11, 100), 110);                          // a 100-gem background at A$0.11
assert.strictEqual(h.perThousand(0, 100), Infinity);
assert.strictEqual(h.perThousand(5, 0), Infinity);

// One answer bounds a game's foils: ten times it at most. A foil at 3¢ in a game whose first
// answer was 4 can make 40 gems at best, 75¢ per 1000: no use against a Sack at 63¢.
assert.strictEqual(h.foilCouldPay(3, 4, 63), false);
assert.strictEqual(h.foilCouldPay(3, 8, 63), true);                       // 80 gems: 37.5¢ per 1000
assert.strictEqual(h.foilCouldPay(25, 40, 63), true);                     // 400 gems: 62.5¢ per 1000
assert.strictEqual(h.foilCouldPay(26, 40, 63), false);

// Listings cheaper per gem than a Sack at 98: an 80-gem foil pays up to 7 (87.5 per 1000), not 8 (100).
assert.deepStrictEqual(h.underSack([6, 2, 7, 3, 8, 10, 9, 4], 80, 98), { units: 5, cost: 33, gems: 400 });
assert.deepStrictEqual(h.underSack([8, 10], 80, 98), { units: 0, cost: 0, gems: 0 });
assert.deepStrictEqual(h.underSack(null, 80, 98), { units: 0, cost: 0, gems: 0 });

// Ranking: an order book in the Sack's currency wins over Search's US price; foils of a game
// with no card value yet are left out; a confirmed foil value beats ten times the card.
const items = {
  '10-A (Foil)': { a: 10, u: 3, l: 40, n: 'A', g: 'Ten', b: { a: 6, q: [6, 2, 7, 3, 9, 50], cur: 21 } },
  '10-B (Foil)': { a: 10, u: 5, l: 9, n: 'B', g: 'Ten' },
  '20-C (Foil)': { a: 20, u: 4, l: 12, n: 'C', g: 'Twenty', b: { a: 5, q: [5, 1], cur: 9 } },
  '30-D (Foil)': { a: 30, u: 3, l: 70, n: 'D', g: 'Thirty' },
  '40-E (Foil)': { a: 40, u: 12, l: 3, n: 'E', g: 'Forty' },
};
const apps = { 10: { card: 8 }, 20: { card: 4, foil: 45 }, 40: { card: 16 } };
const sack = { ask: 98, usd: 63, cur: 21 };
const gemRows = h.rankGems(items, apps, sack);
assert.deepStrictEqual(gemRows.map(r => [r.h, r.gems, r.ask, r.booked, Math.round(r.vs * 1000)]), [
  ['10-A (Foil)', 80, 6, true, 765],     // A$0.75 per 1000 against A$0.98
  ['10-B (Foil)', 80, 5, false, 992],    // 62.5¢ per 1000 against 63¢, from Search
  ['40-E (Foil)', 160, 12, false, 1190], // 75¢ against 63¢
  ['20-C (Foil)', 45, 4, false, 1411],   // its book is in another currency, so Search's price; 45 gems as Steam confirmed
]);
assert.deepStrictEqual(gemRows[0].under, { units: 5, cost: 33, gems: 400 });
assert.strictEqual(gemRows[1].under, null);
// With only a US price for the Sack, as while the scan is still choosing order books, every row uses Search's price.
assert.deepStrictEqual(h.rankGems(items, apps, { usd: 63 }).map(r => [r.h, r.booked]),
  [['10-A (Foil)', false], ['10-B (Foil)', false], ['40-E (Foil)', false], ['20-C (Foil)', false]]);
assert.deepStrictEqual(h.rankGems(items, apps, null), []);

console.log('trader helpers: all passed');
