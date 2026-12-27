// New Year Vault betting bot — runs on Vercel Cron, no admin needed.
// Imports fixtures + settles results from TheSportsDB.
// Requires env vars in Vercel: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
// (Supabase dashboard -> Settings -> API). Never expose the service key client-side.

const LEAGUES = [4328, 4335, 4480, 4332, 4331]; // EPL, La Liga, UCL, Serie A, Bundesliga
const BIG = ['arsenal','manchester city','liverpool','chelsea','real madrid','barcelona','bayern','inter','psg','atletico'];

function odds(home, away) {
  const str = t => BIG.some(b => t.toLowerCase().includes(b)) ? 2 : 1;
  const hs = str(home) + 0.35, as = str(away);
  const ph = hs / (hs + as + 0.9), pd = 0.9 / (hs + as + 0.9), pa = as / (hs + as + 0.9);
  const o = p => Math.max(1.15, Math.round((0.92 / p) * 100) / 100);
  return [o(ph), o(pd), o(pa)];
}

module.exports = async (req, res) => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return res.status(500).json({ ok: false, error: 'Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY env vars' });
  }
  const H = { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
  const rest = async (path, opts = {}) => {
    const r = await fetch(url + '/rest/v1/' + path, { ...opts, headers: { ...H, ...(opts.headers || {}) } });
    const text = await r.text();
    let data = null;
    try { data = JSON.parse(text); } catch (e) { /* empty */ }
    if (!r.ok) throw new Error(path + ' -> ' + r.status + ' ' + text.slice(0, 200));
    return data;
  };

  let imported = 0, settled = 0, paid = 0;
  try {
    // Existing open matches (for dedupe + settlement matching)
    const open = await rest('bet_matches?result=is.null&select=id,home,away,kickoff');
    const openKey = new Set(open.map(m => (m.home + '|' + m.away + '|' + (m.kickoff || '')).toLowerCase()));

    for (const lg of LEAGUES) {
      // Import upcoming fixtures
      const next = await fetch(`https://www.thesportsdb.com/api/v1/json/123/eventsnextleague.php?id=${lg}`)
        .then(r => r.json()).catch(() => null);
      for (const e of (next && next.events || []).slice(0, 8)) {
        const ko = e.strTimestamp ? new Date(e.strTimestamp + 'Z').toISOString() : null;
        if (ko && Date.parse(ko) < Date.now()) continue;
        const k = (e.strHomeTeam + '|' + e.strAwayTeam + '|' + (ko || '')).toLowerCase();
        if (openKey.has(k)) continue;
        const [oh, od, oa] = odds(e.strHomeTeam, e.strAwayTeam);
        await rest('bet_matches', {
          method: 'POST',
          body: JSON.stringify({ home: e.strHomeTeam, away: e.strAwayTeam, kickoff: ko, odds_home: oh, odds_draw: od, odds_away: oa })
        });
        openKey.add(k);
        imported++;
      }

      // Settle finished matches
      const past = await fetch(`https://www.thesportsdb.com/api/v1/json/123/eventspastleague.php?id=${lg}`)
        .then(r => r.json()).catch(() => null);
      for (const e of (past && past.events || [])) {
        if (e.intHomeScore === null || e.intAwayScore === null) continue;
        const m = open.find(x => !x._done &&
          x.home.toLowerCase() === e.strHomeTeam.toLowerCase() &&
          x.away.toLowerCase() === e.strAwayTeam.toLowerCase());
        if (!m) continue;
        m._done = true;
        const result = +e.intHomeScore > +e.intAwayScore ? 'home'
          : +e.intHomeScore < +e.intAwayScore ? 'away' : 'draw';
        await rest('bet_matches?id=eq.' + m.id, { method: 'PATCH', body: JSON.stringify({ result }) });
        const bets = await rest('bets?match_id=eq.' + m.id + '&select=id,player_id,pick,amount,odds');
        for (const b of bets) {
          const payout = b.pick === result ? Math.floor(b.amount * b.odds) : 0;
          await rest('bets?id=eq.' + b.id, { method: 'PATCH', body: JSON.stringify({ payout }) });
          if (payout > 0) {
            const prof = await rest('profiles?id=eq.' + b.player_id + '&select=balance');
            if (prof && prof[0]) {
              await rest('profiles?id=eq.' + b.player_id, {
                method: 'PATCH',
                body: JSON.stringify({ balance: Number(prof[0].balance) + payout })
              });
              paid += payout;
            }
          }
        }
        settled++;
      }
    }
    return res.status(200).json({ ok: true, imported, settled, paid, at: new Date().toISOString() });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err.message || err), imported, settled });
  }
};
