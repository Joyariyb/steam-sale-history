# Steam Inventory Sale History

A userscript for the Steam Community inventory page. It puts an item's Community Market sale
history above the card grid, so you can price what you sell from what it has actually sold for.

Steam already draws this chart, but only on each item's market page, one item at a time. This
script fetches the same data for whichever item you click and prices it for you: each card opens
at the highest price it has held in the last 30 days, so selling is two clicks. Click the card,
click List.

## Install

1. Install [Violentmonkey](https://violentmonkey.github.io/) in your browser. On Opera, use the
   Chrome Web Store listing; Opera offers its Chrome-store helper first.
2. Open the script's raw file and Violentmonkey shows its install page:
   https://raw.githubusercontent.com/Joyariyb/steam-sale-history/main/steam-sale-history.user.js
3. Open your inventory on steamcommunity.com and click a card.

The script's header names that raw file as its update source, so Violentmonkey picks up new
versions on its own.

## What it shows

- **The ask**: the price the card opens on, with the reason beside it: how many units sold at or
  above it, on how many days, and when last. Type over it, or change it with a chip, a bar, or
  the chart. "reset" goes back to the default.
- **Gem value**: a small violet tag under the ask, read from the "This item is worth" line in
  Steam's own item panel, so you can weigh selling against turning the card into gems.
- **List**: posts the listing to Steam at the ask and names what you receive after fees. Steam
  still asks you to confirm in its mobile app. With more than one copy, **List all** lists every
  copy on the loaded pages, one request at a time.
- **The chart**: median sale price over time, with units sold as bars along the bottom. Ranges
  7d, 30d, 1y and All. Hover a point for its date, price and units sold. Outliers are hollow dots
  and do not stretch the scale. The amber line is the ask: drag it, or click a point to ask that
  price.
- **Sales by price**: a bar per price band over the last 30 days. Click a bar to ask that price.
  Bars above the held high are grey.
- **Price chips**: cheapest listing, 30-day median, 7-day high, held high, raw high.
- **Placement**: on a wide window the panel sits in the page margin to the left of the grid and
  stays in view as you scroll, so the cards and Steam's own item panel keep their place. With
  less than 400px of margin it goes above the grid instead. Rules has a switch for this.
- **Collapsed strip**: a sparkline, the reason for the price and its own List button, so you can
  sell without expanding. The choice is remembered.
- **Tiles**: a tile shows its price once its history has been fetched (clicked or hovered), and a
  tick once listed. Rest the mouse on a tile for its sparkline, held high, median and sales per
  day.
- **Session tally**: how many you have listed since the page loaded and what they pay you.

## How a card is priced

The **held high** is the highest price that at least 5% of the last 30 days' units sold at or
above (never fewer than three units), with real volume on two or more separate days. A single
spike, or a surge that lasted one day, falls outside that and is set aside as an outlier.

- If the cheapest current listing is above the held high, the market has moved up, and the ask
  is one cent under that listing.
- If nothing has held that high in the last 10 days, the panel warns you and names the 7-day
  high. The ask stays where it is.
- Steam's history is one median price per hour, not single sales, so "highest" means the highest
  hourly median.

**Rules**, in the panel's header, changes all of this: the price a card opens on (30-day held
high, 7-day held high, cheapest listing), how much is set aside as outliers (top 2%, 5% or 10%),
and switches for the two rules above, auto-advance, the keyboard, and remembering a price you set
by hand for a card.

## Keyboard

- **Enter** lists the selected card at the ask.
- **Left / Right** move to the previous or next marketable, unlisted card on the page.
- **1 to 5** pick a price chip.

After a listing, the next unlisted card is selected, so a run of cards is one click or one Enter
each. Keys are ignored while you type in a field or a Steam dialog is open.

## How it works

- Sale history comes from Steam's own `/market/pricehistory/` endpoint on your login, the same
  source the market page's chart uses. Each item's history is cached for fifteen minutes.
- The lowest current listing is read from the "Starting at" line Steam writes into its own item
  panel, so it costs no extra request.
- Listing posts to `/market/sellitem/` the way Steam's own sell dialog does. The price sent is
  what you receive; the buyer's price is worked out with Steam's fee rules.
- Rules and the open/closed choice are kept in the browser's local storage for steamcommunity.com.
- Steam rate-limits history lookups, which is why tiles are only priced once you have clicked or
  hovered them. Clicking through cards at a normal pace is fine; after a
  burst the panel says so and waits a moment.

## Steam Card Trader

`steam-card-trader.user.js` is a second script in this repo: the Sale History panel above, plus a
buy side for flipping cards and a ranking of the booster packs worth making. It is a separate
install, so the original keeps working untouched.
Run one of the two at a time. If both are on, Card Trader pauses itself in the inventory and says
so.

Install it the same way, from its own raw file:
https://raw.githubusercontent.com/Joyariyb/steam-sale-history/main/steam-card-trader.user.js

On first run it copies your Rules and saved prices over from Sale History.

### The scanner

Open https://steamcommunity.com/market/#card-trader, or press **Card Trader** at the bottom left
of any market page, then **Scan**. A scan takes the most-traded cards in your price range and
looks up each one's order book and sale history. It lists the cards where a buy order still pays
after Steam's fees:

- **Buy now**: a listing is already cheap enough to buy and resell.
- **Top bid**: one cent over the best buy order still pays, so you are next when someone sells
  into the orders.
- **Low bid**: only a lower price pays. Steam fills the oldest order first, so this one waits
  behind every order already at or above it and fills only on a dip.

Each row gives the price to bid, how many copies to try, the price to sell at, the profit after
fees, how many sell a day, the cheapest listing against the month's median, how long the whole
trip should take, and what the money in one card would earn in a month. Click a heading to sort.
**Open** opens the card in a new tab with Steam's buy box showing.

**Settings** holds the least profit worth an order, the sell target, the price range, how many
cards a scan covers and the gap between lookups. **What you paid** lists what each card cost you.

### On a card's page

A small panel at the bottom right works the order out again from that page's live numbers, in
your wallet's currency. Arriving from the scanner's **Open**, it puts the price and quantity into
Steam's buy box for you; on any other visit a button in the panel does it. You check it and place
the order yourself: the script never presses Steam's button. Your open buy orders are read from
Steam here, which is how the inventory later knows what a card cost.

### In the inventory

- **Paid**: under the ask. Filled in from your buy orders, or type it. A card with a paid price
  never opens below the lowest ask that still clears it by a cent after fees, and the panel warns
  if you go under it by hand.
- **Price all**: looks up every marketable item in the inventory, one request at a time, and
  lists each with its price and what it pays you. Tiles get their price badges. Click a row to
  select that card, then List as usual.

### On the Booster Pack Creator

Open https://steamcommunity.com/tradingcards/boostercreator/ and a panel under Steam's own
creator ranks every game you can make a pack of by what one pack is worth once its gems are paid
for. Press **Rank my packs**. It looks up what gems sell for, then every pack's cheapest listing at
once on the market's search, 50 games a search. It reads the order book only of packs whose cheapest
listing could cover their gems, and of packs with none listed, which the search leaves out. The rest
lose money however they are sold, since a buy order is always under the cheapest listing. They are
priced from the search alone, marked ≈, with no buy order shown. Lookups are spaced like the
scanner's, so a ranking takes longer the more packs could pay. A hundred games take two to six
minutes. Keep the tab in view while it runs: a browser slows a hidden tab to about one lookup a
minute. A tab alone in its own window, left open, keeps its pace.

- **Gems**: what a pack costs, and what those gems would fetch sold as a Sack of Gems (1000 gems)
  to its best buy order, after fees. Making a pack only pays if the pack is worth more than that.
- **Sell now**: the pack sold straight to its best buy order, less Steam's fees and the gems. The
  table is ranked by this.
- **List it**: the same if you list one cent under the cheapest listing and someone buys it.
  Packs of little-known games are often listed far above anything that sells, so the price is
  never put above what packs sold for: the median of the last week's sales, or of the last
  year's if none sold this week.
- **Sold, 7 days**: how many packs sold in the last week, and their median price. When none sold
  this week, how many sold in the last year. Point at it for the year's median and the date and
  price of the last sale. It is looked up for the top ten rows, and for every pack with none
  listed, no buy orders, or a listing that would pay. One lookup holds a pack's whole history.
- Only a pack that trades on the market is ranked: some sold in the last year, or some are listed
  and some wanted right now. A buy order alone does not count. On a pack nobody can sell, buy
  orders sit unfilled, and a high one would put that pack at the top of the table.
- A pack with none listed and none sold in the last year is hidden, and so is one the market has
  none of. The summary says how many. **Show them** puts them back in the table, greyed and tagged
  **Can't sell?** or **Not on the market**, in case one is an outlier worth trying. **Hide them**
  takes them out again, and they start hidden each time the page loads.
- A pack that is listed with nobody buying and none sold in the last year, or that would only pay
  on a listing with none sold in the year, is tagged **Not selling**. A pack that sold only a few
  times in the year still counts, so check **Sold** for how long a listing may wait.
- Each pack that trades says whether it **Pays**, pays **Only listed**, **Breaks even** or **Loses
  money**. A game you made a pack of in the last day is greyed, with the time Steam gives for the
  next one, and the panel notices as soon as you make one. Click a game for its pack's market
  page. Click a heading to sort.
- If some of your gems are untradable, the panel says so: a pack made from them cannot be sold,
  so choose tradable gems when you make one.

It is research only: it never makes, lists or buys a pack. Make the pack with Steam's own button,
then sell it from the inventory. A pack with buy orders but none listed is ranked once some sold
in the last year: it sells at once to a buy order, and its row says when the last one sold.
Prices are kept for an hour, so ranking again within the hour only looks up the price of gems. A pack's market name is usually `<appid>-<game> Booster Pack`.
When a game has been renamed since its cards came out, the panel finds its pack by searching the
market instead.

### Games you don't own

The panel opens on **Your games**. Its second tab, **Games you don't own**, looks for games worth
buying for their packs: packs that sell for more than their gems, and how soon making one a day would
pay for the game. Press **Find games to buy**. It works in four steps:

1. It reads what gems sell for, and what a Sack of Gems costs in US dollars on the market's search.
2. It looks through Steam's 2,000 most-traded booster packs, leaving out the games the creator
   offers you, since you own those.
3. It checks the packs that look best: those with 5 or more listings whose cheapest listing sits
   furthest above 400 gems, the fewest a pack can cost. A pack with only one or two listings is left
   out, since a lone listing is often far above anything that sells. That is 60 packs by default, or
   120 or 200 from the menu beside the tabs. It reads their sets of cards first, ten games a search.
   A set gives the pack's real cost in gems and what its card drops fetch. Then it reads the order
   book of each pack whose cheapest listing could cover those gems. The rest lose money however they
   are sold.
4. It reads past sales for the best, and then each game's price on Steam's store for your wallet's
   country.

The table has the same columns as your own games, plus two:

- **Store**: what the game costs on the store, its discount, and when the discount ends. Click it
  for the store page.
- **Pays back**: the number of days one pack a day takes to pay for the game, selling each pack to
  its best buy order. It counts the store price, less what about half the set fetches as card
  drops, since playing a game drops about half its set. The table is sorted by it.

Only packs that pay sold to a buy order are shown, and packs that pay only listed when past sales
back that. **Show them** puts the rest back. Pays back is a guess: a pack's price can fall as more
people make it, so check **Sold** before buying a game for its packs. The Booster Pack Creator only
offers games you own, one pack a game a day.

Checking 60 packs takes up to about 6 minutes, less when many of them can't cover their gems. The
list of packs is kept for an hour, so a second look within the hour only checks the packs.

The market may answer in another currency than your wallet's, as it does through a VPN. Then each
store price is turned into the market's currency at Steam's own rate, from what a Sack of Gems costs
in each.

### Cheap gems

Open https://steamcommunity.com/market/#cheap-gems, or the scanner's **Cheap gems** tab, then
**Find cheap gems**. It looks for foils that turn into gems for less than a Sack of Gems (1000
gems) costs at its cheapest listing:

1. It reads what a Sack of Gems costs.
2. It lists the cheapest foils on the market, up to 25 US cents each by default.
3. It asks Steam what each game's foils turn into, cheapest foils first. Most games take one
   lookup, because the first answer often shows that their foils cannot beat a Sack.
4. It reads the order books of the 60 foils that look best, and Steam's own value for each foil.

Each row gives the foil, its gems, its cheapest listing, what 1000 gems cost that way, how much
less that is than a Sack, and how many are listed at prices that still beat a Sack. Click a
heading to sort. On the foil's own page, the card panel repeats the sum in your wallet's
currency. Check that line before you buy: the smallest prices can round up a cent or two in
A$.

How Steam values items, checked on 20 games on 2026-11-28: all the cards in a game are worth the
same number of gems, all its backgrounds and emoticons a larger number, and a foil ten times a
card. A card is worth floor(2 × background ÷ cards in the set). So a foil from a 5-card game
whose backgrounds are worth 100 gems makes 400 gems, while backgrounds and emoticons never make
more than about 100. A game's gem values are kept for 30 days and its prices for an hour.

The gem scan and the card scan take turns, so Steam only ever sees one of them at a time. Gems
made from anything bought on the market carry its 7-day hold (going by a 2024 report on Steam's
forums), and so does a Sack of Gems bought there. Packs made from untradable gems are untradable,
so make packs for sale once the hold is over.

### How an order is worked out

- **Sell price**: the price the dearest quarter of the last 30 days' units sold at or above, on
  three or more days. If the last 10 days fell short of that, the lower figure is used.
- **Most worth paying**: what that sale leaves after fees, less the profit you asked for.
- **Waits**: a top bid is timed by how often cards sold at or under the best buy order. A low
  bid is timed by the orders ahead of it and how often cards sold that low. Selling is timed by
  the listings at or under the sell price and how often cards sold that high. Steam also holds a
  card bought on the market for 7 days. These are estimates from one month of history.

Steam adds 15% on top of what the seller receives, and each of its two fees is at least one cent,
so cards under about 10 cents cannot clear the fees. The scan range starts at 15 for that reason.

### Lookups, rate limits and VPNs

- Scanner lookups are sent without your Steam sign-in, three seconds apart by default. Gem values
  are much smaller answers and go twice as fast. If Steam refuses them, the scan waits 2, 5, then
  15 minutes, then stops.
- The scan runs in the tab. Keep it in view: browsers slow a hidden tab to about one lookup a
  minute. A stopped scan picks up where it left off if restarted within the hour.
- Lookups go wherever the browser sends them, so with a browser VPN on they come from the VPN's
  address, not yours. Steam then answers in that country's currency. The ranking still holds, and
  each card's page works the exact price out in your own currency.
- The table is in one currency: the one the last scan's lookups came back in. If Steam switches
  currency partway through a scan, because the VPN went off or changed country, the scan stops and
  says so. A card on file in another currency is left out of the table, and the next scan looks it
  up again.
- Steam's Subscriber Agreement forbids using a proxy to hide where you are, and forbids scripts
  that act for you. That is why nothing here places an order, and why the card panel warns when
  a VPN still looks to be on. Turn it off before buying.

### Not yet tried on a signed-in account

The scanner and the card panel were tested on the live market signed out, and the inventory
changes against a mock page. Three things need a signed-in look: Steam's buy box taking the price,
reading your buy orders, and loading a large inventory in full for **Price all**. If the price
does not go in, the panel says so and shows the number to type.

Steam's newer item panel in the inventory (drawn by React, seen from 28 November 2026) was tested
on a public inventory, signed out. Your own inventory's panel adds the gem value and the Sell
button, which still need a signed-in look.

The Booster Pack Creator panel was tested against a mock of the creator page, built the way
Steam's own page script sets it up, with some prices captured from the live market. Where it sits
on the real page, and that it reads your games and gems there, still need a signed-in look.
The Games you don't own tab was tested the same way. Steam's store does let steamcommunity.com
pages read its prices, but that was checked from outside a browser, not from the creator page.

The gem scan was tested against a mock of the market's search, order books and gem values, built
from answers the live market gave on 2026-11-28. It has not yet run on the live market.

## Development

Each file is a whole script. Its pure helpers sit between the `--- pure helpers ---` markers and
have tests:

```
node --check steam-sale-history.user.js
node test/helpers.test.js steam-sale-history.user.js

node --check steam-card-trader.user.js
node test/helpers.test.js steam-card-trader.user.js
node test/trader.test.js steam-card-trader.user.js
```

To ship a change, bump `@version` in the header and push. Violentmonkey only updates when the
version number rises.
