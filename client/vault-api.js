// Santa's Vault: client wrapper for the Supabase backend.
// Load the Supabase browser library before this file (pinned version):
//   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"></script>
//   <script src="client/vault-api.js"></script>
// The publishable key is safe to ship in the browser. Never put the secret key here.

const SUPABASE_URL = 'https://dbltbwubdttensvkslix.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_Dqep_6bffgpMDu7ju0eCBw_fDs_yiJT';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

// Players log in with a username and password. Supabase Auth wants an email address,
// so each username gets a placeholder address on this domain. Players never see it.
const PLAYER_EMAIL_DOMAIN = 'players.santasvault.app';
const USERNAME_RULE = /^[A-Za-z0-9_]{3,20}$/;
const MIN_PASSWORD = 8;
const playerEmail = (username) => `${username.toLowerCase()}@${PLAYER_EMAIL_DOMAIN}`;

// Every game action is a database function. Errors come back with the friendly message from the database.
async function call(fn, args = {}) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
}

// The day in Lagos, so everyone's daily challenges reset at the same time.
const todayKey = () => new Date(Date.now() + 3600000).toISOString().slice(0, 10);

const vault = {
  // ---- Sign-up and sign-in ----
  async signUp(username, password, avatar = '🎅') {
    if (!USERNAME_RULE.test(username)) throw new Error('Use 3–20 letters, numbers or underscores.');
    if (password.length < MIN_PASSWORD) throw new Error(`Password needs at least ${MIN_PASSWORD} characters.`);
    const { error } = await sb.auth.signUp({ email: playerEmail(username), password });
    if (error) throw new Error(/already/i.test(error.message) ? 'That username is taken.' : error.message);
    return call('create_profile', { p_username: username, p_avatar: avatar });
  },
  // Step 1 of sign-up: the login only. If that login already exists from an earlier half-finished try, sign into it instead.
  async signUpLogin(username, password) {
    if (!USERNAME_RULE.test(username)) throw new Error('Use 3–20 letters, numbers or underscores.');
    if (password.length < MIN_PASSWORD) throw new Error(`Password needs at least ${MIN_PASSWORD} characters.`);
    const { error } = await sb.auth.signUp({ email: playerEmail(username), password });
    if (!error) return true;
    if (!/already/i.test(error.message)) throw new Error(error.message);
    const again = await sb.auth.signInWithPassword({ email: playerEmail(username), password });
    if (again.error) throw new Error('That username is taken, or the password does not match it.');
    return true;
  },
  async signIn(username, password) {
    const { error } = await sb.auth.signInWithPassword({ email: playerEmail(username), password });
    if (error) throw new Error('Wrong username or password.');
    return true;
  },
  createProfile: (username, avatar) => call('create_profile', { p_username: username, p_avatar: avatar }),
  signOut: () => sb.auth.signOut(),
  setRecoveryCode: (c) => call('set_recovery_code', { p_code:c }),
  resetPassword: (u,c,p) => call('reset_password_with_code', { p_username:u, p_code:c, p_new_password:p }),
  adminResetPassword: (u,p) => call('admin_reset_password', { p_username:u, p_new_password:p }),

  // ---- Profile ----
  updateProfile: (fields) => call('update_profile', {
    p_avatar: fields.avatar ?? null,
    p_birthday: fields.birthday ?? null,
    p_wishlist: fields.wishlist ?? null,
    p_family: fields.family ?? null,
  }),

  // ---- Money, gifts and hampers ----
  sendCash: (toId, amount, note, anon = false) =>
    call('send_cash', { p_to: toId, p_amount: amount, p_note: note ?? null, p_anon: anon }),
  sendGift: (toId, giftId, { wrap = 'wrap-red', ribbon = 'ribbon-gold', note = null, anon = false } = {}) =>
    call('send_gift', { p_to: toId, p_gift: giftId, p_wrap: wrap, p_ribbon: ribbon, p_note: note, p_anon: anon }),
  sendHamper: (toId, giftIds, fillers, { wrap = 'wrap-red', ribbon = 'ribbon-gold', note = null, anon = false } = {}) =>
    call('send_hamper', { p_to: toId, p_gifts: giftIds, p_fillers: fillers, p_wrap: wrap, p_ribbon: ribbon, p_note: note, p_anon: anon }),
  openGift: (giftId) => call('open_gift', { p_gift: giftId }),

  // ---- Flash drops, wheel ----
  openDrop: () => call('open_drop'),
  bid: (dropId) => call('place_bid', { p_drop: dropId }),
  buyNow: (dropId) => call('buy_drop', { p_drop: dropId }),
  spinWheel: () => call('spin_wheel'),
  claimWelcome: () => call('claim_welcome'),
  welcomeStatus: () => call('welcome_status'),
  claimNewYear: () => call('claim_new_year'),
  saveTree: (t) => call('save_tree', { p_style:t.style, p_lights:t.lights, p_topper:t.topper, p_ornaments:t.ornaments, p_message:t.message, p_bg:t.bg||'night', p_snow:t.snow!==false, p_garland:t.garland!==false, p_banner:t.banner||'' }),
  getTree: (u) => call('get_tree', { p_username:u }),
  sendTreeNote: (u,name,kind,body,amount=0,anon=false) => call('send_tree_note', { p_username:u, p_sender_name:name, p_kind:kind, p_body:body, p_amount:amount, p_anon:anon }),
  openTreeNote: (id) => call('open_tree_note', { p_id:id }),
  replyTreeNote: (id,reply) => call('reply_tree_note', { p_id:id, p_reply:reply }),
  treeLeaderboard: () => call('tree_leaderboard', {}),
  claimReferral: (ref) => call('claim_referral', { p_ref: ref }),
  referralStats: () => call('referral_stats'),
  crossoverStats: () => call('crossover_stats'),
  rsvpCrossover: () => call('rsvp_crossover'),
  postShout: (msg) => call('post_shout', { p_msg: msg }),
  crossoverBoard: () => call('crossover_board'),
  crossoverShouts: () => call('crossover_shouts'),
  postResolution: (t) => call('post_resolution', { p_text: t }),
  wagerResolution: (id, side, amt) => call('wager_resolution', { p_id: id, p_side: side, p_amount: amt }),
  resolveResolution: (id, kept) => call('resolve_resolution', { p_id: id, p_kept: kept }),
  listResolutions: () => call('list_resolutions'),
  enterLucky: (n) => call('enter_lucky', { p_number: n }),
  luckyStatus: () => call('lucky_status'),
  claimStreak: () => call('claim_streak'),
  streakStatus: () => call('streak_status'),
  tournamentBoard: () => call('tournament_board'),
  claimAdmin: () => call('claim_admin'),
  adminStats: () => call('admin_stats'),
  adminPlayers: () => call('admin_players'),
  adminAdjust: (u, amt) => call('admin_adjust', { p_username: u, p_amount: amt }),
  adminAnnounce: (m) => call('admin_announce', { p_msg: m }),
  latestAnnouncement: () => call('latest_announcement'),
  playVirtual: (k,pick,amt) => call('play_virtual', { p_kind: k, p_pick: pick, p_amount: amt }),
  playSolo: (g,c,amt) => call('play_solo', { p_game: g, p_choice: c, p_amount: amt }),
  createPvp: (opp,g,amt,ch) => call('create_pvp', { p_opponent: opp, p_game: g, p_stake: amt, p_choice: ch }),
  listPvp: () => call('list_pvp'),
  respondPvp: (id,acc,ch) => call('respond_pvp', { p_id: id, p_accept: acc, p_choice: ch }),
  cancelPvp: (id) => call('cancel_pvp', { p_id: id }),
  listMatches: () => call('list_matches'),
  simStatus: () => call('sim_status'),
  simAction: (x) => call('sim_action', { p_action: x }),
  simBuy: (x) => call('sim_buy', { p_item: x }),
  placeBet: (m,pick,amt) => call('place_bet', { p_match: m, p_pick: pick, p_amount: amt }),
  placeSlip: (amt,legs) => call('place_slip', { p_amount: amt, p_legs: legs }),
  mySlips: () => call('my_slips'),
  createBookingCode: async (legs) => { const { data: u } = await sb.auth.getUser(); for (let i=0;i<5;i++){ const c = Math.random().toString(36).slice(2,8).toUpperCase(); const { error } = await sb.from('booking_codes').insert({ code: c, legs, created_by: u.user.id }); if (!error) return c; if (error.code !== '23505') throw error; } throw new Error('Try again.'); },
  getBookingCode: async (code) => { const { data, error } = await sb.from('booking_codes').select('legs').eq('code', code.toUpperCase()).single(); if (error) throw new Error('Booking code not found.'); return data.legs; },
  cashoutBet: (m,f) => call('cashout_bet', { p_match: m, p_fraction: f }),
  cashoutSlip: (id,f) => call('cashout_slip', { p_slip: id, p_fraction: f }),
  createMatch: (h,aw,ko,oh,od,oa) => call('create_match', { p_home:h, p_away:aw, p_kickoff:ko, p_odds_home:oh, p_odds_draw:od, p_odds_away:oa }),
  settleMatch: (m,r) => call('settle_match', { p_match: m, p_result: r }),

  // ---- Timed events ----
  claimFuel: () => call('claim_fuel'),
  voteFaction: (side) => call('vote_faction', { p_side: side }),
  events: () => sb.from('game_events').select('*').eq('status', 'active'),
  factionVotes: () => sb.from('faction_votes').select('*'),

  // ---- Secret Santa circles ----
  createCircle: (name, budget, lockAt, drawAt) => call('create_circle', { p_name: name, p_budget: budget, p_lock_at: lockAt, p_draw_at: drawAt }),
  joinCircle: (code) => call('join_circle', { p_code: code }),
  pledge: (circleId, amount, hint = '') => call('pledge_circle', { p_circle: circleId, p_amount: amount, p_hint: hint }),
  drawNow: (circleId) => call('draw_now', { p_circle: circleId }),
  cancelCircle: (circleId) => call('cancel_circle', { p_circle: circleId }),
  myMatch: (circleId) => call('my_match', { p_circle: circleId }),

  // ---- Leaderboards ----
  sweetestBoard: () => call('sweetest_board'),

  // ---- Owambe fund, jollof, lodges, money requests, private chat ----
  chipIn: (amount) => call('chip_in', { p_amount: amount }),
  claimOwambe: () => call('claim_owambe'),
  cookJollof: () => call('cook_jollof'),
  voteJollof: (targetId) => call('vote_jollof', { p_target: targetId }),
  invite: (toId) => call('invite_guest', { p_to: toId }),
  acceptInvite: (inviteId, room) => call('accept_invite', { p_invite: inviteId, p_room: room }),
  declineInvite: (inviteId) => call('decline_invite', { p_invite: inviteId }),
  feedGuest: (guestId, foodId) => call('feed_guest', { p_guest: guestId, p_food: foodId }),
  visitStay: (guestId) => call('visit_stay', { p_guest: guestId }),
  endStay: (guestId) => call('end_stay', { p_guest: guestId }),
  askMoney: (toId, amount) => amount ? call('ask_money_amount', { p_to: toId, p_amount: amount }) : call('ask_money', { p_to: toId }),
  answerRequest: (requestId, pay) => call('answer_request', { p_id: requestId, p_pay: pay }),
  gamePing: () => call('game_ping', {}),
  savePushSubscription: (sub) => call('save_push_subscription', { p_sub: sub }),
  sendChat: (toId, body) => call('send_chat', { p_to: toId, p_body: body }),

  // ---- Mini-game wins (capped by the database: 3 wins a day per game) ----
  claimGameWin: (game) => call('claim_game_win', { p_game: game }),
  investPortfolio: () => call('invest_portfolio'),
  investBuy: (a,amt) => call('invest_buy', { p_asset:a, p_amount:amt }),
  investSell: (a,q) => call('invest_sell', { p_asset:a, p_qty:q }),
  ownBuy: (a) => call('own_buy', { p_asset:a }),
  ownSell: (a) => call('own_sell', { p_asset:a }),
  createPvpGame: (opp,game,stake,score) => call('create_pvp_game',{p_opponent:opp,p_game:game,p_stake:stake,p_score:score}),
  listPvpGames: () => call('list_pvp_games'),
  respondPvpGame: (id,accept,score) => call('respond_pvp_game',{p_id:id,p_accept:accept,p_score:score}),
  sendFriendRequest: (u) => call('send_friend_request',{p_username:u}),
  respondFriendRequest: (u,a) => call('respond_friend_request',{p_username:u,p_accept:a}),
  listFriends: () => call('list_friends'),
  claimDaily: () => call('claim_daily'),
  dailyStatus: () => call('daily_status'),
  pvpLeaderboard: () => call('pvp_leaderboard'),
  activityFeed: () => call('activity_feed'),
  claimFreeSpin: () => call('claim_free_spin'),
  inviteLeaderboard: () => call('invite_leaderboard'),
  pvpTournament: () => call('pvp_tournament'),
  myPvpProfile: () => call('my_pvp_profile'),
  claimMission: (m) => call('claim_mission',{p_mission:m}),
  openMysteryBox: () => call('open_mystery_box'),
  postLounge: (b,k) => call('post_lounge',{p_body:b,p_kind:k||'text'}),
  listLounge: () => call('list_lounge'),
  seasonStatus: () => call('season_status'),
  claimSeason: (l) => call('claim_season',{p_level:l}),

  // ---- Daily challenges and haggling ----
  todaysChallenges: () => call('todays_challenges'),
  haggle: (giftId) => call('haggle_gift', { p_gift: giftId }),
  myProgress: (uid) => sb.from('daily_progress').select('*').eq('player_id', uid).eq('day', todayKey()),
  myHaggles: (uid) => sb.from('haggles').select('*').eq('player_id', uid).eq('day', todayKey()),

  // ---- Reads. Row-level security decides what each person gets back. ----
  players: () => sb.from('profiles').select('*'),
  circles: () => sb.from('circles').select('*').order('created_at', { ascending: false }),
  circleMembers: () => sb.from('circle_members').select('*'),
  feed: () => sb.from('feed').select('*').order('id', { ascending: false }).limit(25),
  drops: () => sb.from('drops').select('*').order('ends_at'),
  myGifts: (uid) => sb.from('gifts').select('*').eq('to_id', uid).order('created_at'),
  myActivity: (uid) => sb.from('activity').select('*').eq('player_id', uid).order('id', { ascending: false }).limit(10),
  catalog: () => sb.from('gift_catalog').select('*').order('price'),
  settings: () => sb.from('settings').select('*'),
  owambeContribs: () => sb.from('owambe_contribs').select('*'),
  owambeClaims: (uid) => sb.from('owambe_claims').select('*').eq('player_id', uid),
  jollofCooks: () => sb.from('jollof_cooks').select('*'),
  jollofVotes: () => sb.from('jollof_votes').select('*'),
  stays: () => sb.from('stays').select('*'),
  invites: () => sb.from('invites').select('*'),
  requests: () => sb.from('requests').select('*'),
  coal: () => sb.from('coal_contribs').select('amount'),
  watch: (table, onChange) => watch(table, onChange),
  chatMessages: (otherId, me) => {
    const [a, b] = [me, otherId].sort();
    return sb.from('chat_messages').select('*').eq('a', a).eq('b', b).order('id', { ascending: true }).limit(50);
  },
};

// Live updates. Each subscription only receives rows the signed-in person is allowed to see.
function watch(table, onChange) {
  return sb.channel(`watch-${table}-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table }, onChange)
    .subscribe();
}
