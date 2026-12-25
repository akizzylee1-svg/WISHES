import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./supabase-config.js";

const giftsContainer = document.querySelector("#shop");
const personSearch = document.querySelector("#personSearch");
const sendGiftButton = document.querySelector("#sendGift");
const toast = document.querySelector("#toast");
const authDialog = document.querySelector("#authDialog");
const usernamePattern = /^[A-Za-z0-9_]{3,20}$/;
const isConfigured = SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("YOUR_PROJECT") &&
  SUPABASE_PUBLISHABLE_KEY.length > 30 &&
  !SUPABASE_PUBLISHABLE_KEY.includes("YOUR_SUPABASE");
let supabase = null;

const state = {
  session: null,
  profile: null,
  wallet: null,
  catalog: [],
  gifts: [],
  people: new Map(),
  leaderboard: [],
  giftActivity: [],
  wheelActivity: [],
  collection: [],
  pranks: [],
  wishlist: [],
  challenges: [],
  drops: [],
  owambe: null,
  contributions: [],
  jollofPots: [],
  jollofVotes: [],
  family: [],
  lodgeInvites: [],
  lodgeStays: [],
  coalContributions: [],
  coalSettlement: null,
  searchResults: [],
  onlineCount: 0,
};

let selectedGift = null;
let sendMode = "gift";
let realtimeChannel = null;
let searchTimer = null;
let sessionVersion = 0;
let spinning = false;
let dropSettlementTimer = null;
let settlingDrops = false;

function money(amount) {
  return `₦${Number(amount).toLocaleString("en-NG")}`;
}

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });
}

function authEmailForUsername(username) {
  return `${username.trim().toLocaleLowerCase("en")}@wishes.invalid`;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 3500);
}

function reportError(context, error) {
  console.error(context, error);
  showToast(error?.message || "Something went wrong. Please try again.");
}

function addText(parent, tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  element.textContent = text;
  parent.appendChild(element);
  return element;
}

function setAuthStatus(message, isError = false) {
  const status = document.querySelector("#authStatus");
  status.textContent = message;
  status.classList.toggle("error", isError);
}

function setAuthAvailability() {
  const forms = [document.querySelector("#signInForm"), document.querySelector("#signUpForm")];
  const enabled = isConfigured && Boolean(supabase);
  forms.forEach((form) => {
    form.querySelectorAll("input, select, button").forEach((field) => {
      field.disabled = !enabled;
    });
  });
  if (!isConfigured) {
    document.querySelector("#authSetupMessage").textContent =
      "Connect a Supabase project to enable shared accounts. Follow the setup steps in the README.";
    setAuthStatus("Add your project URL and publishable key to supabase-config.js after creating the database.", true);
  }
}

function renderShop() {
  giftsContainer.replaceChildren();
  state.catalog.forEach((gift) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "shop-item";
    addText(item, "span", "gift-icon", gift.icon);
    addText(item, "strong", "", gift.name);
    addText(item, "span", "", money(gift.price));
    item.addEventListener("click", () => {
      document.querySelectorAll(".shop-item").forEach((entry) => entry.classList.remove("selected"));
      item.classList.add("selected");
      selectedGift = gift;
      renderSendForm();
    });
    giftsContainer.appendChild(item);
  });
}

function renderSendForm() {
  const recipientName = personSearch.value.trim().toLocaleLowerCase("en");
  const target = state.searchResults.find((person) => person.username.toLocaleLowerCase("en") === recipientName);
  const isSelf = target?.id === state.profile?.id;
  const cashAmount = Number(document.querySelector("#cashAmount").value);
  const validCashAmount = Number.isSafeInteger(cashAmount) && cashAmount > 0 && cashAmount <= 10_000_000;
  const canSendItem = sendMode === "gift" && selectedGift;
  const canSendCash = sendMode === "cash" && validCashAmount;
  sendGiftButton.disabled = !state.session || !target || isSelf || !(canSendItem || canSendCash);
  sendGiftButton.textContent = canSendCash
    ? `Send ${money(cashAmount)}`
    : canSendItem
      ? `Send ${money(selectedGift.price)} gift`
      : sendMode === "cash" ? "Enter an amount" : "Choose a gift";
  document.querySelector("#cashAmountField").hidden = sendMode !== "cash";
  document.querySelector("#modeGift").classList.toggle("active", sendMode === "gift");
  document.querySelector("#modeGift").setAttribute("aria-pressed", String(sendMode === "gift"));
  document.querySelector("#modeCash").classList.toggle("active", sendMode === "cash");
  document.querySelector("#modeCash").setAttribute("aria-pressed", String(sendMode === "cash"));

  const status = document.querySelector("#recipientStatus");
  if (!recipientName) {
    status.textContent = "Find a player by username.";
  } else if (isSelf) {
    status.textContent = "You can't send a gift to yourself.";
  } else if (target) {
    status.textContent = `Sending to ${target.avatar} ${target.username}.`;
  } else if (state.searchResults.length) {
    status.textContent = "Choose a matching player from the suggestions.";
  } else {
    status.textContent = "Search for a player by username.";
  }
}

function renderProfile() {
  if (!state.profile || !state.wallet) return;
  document.querySelector(".profile-heading .avatar").textContent = state.profile.avatar;
  document.querySelector(".profile-heading h2").textContent = state.profile.username;
  document.querySelector("#balance").textContent = money(state.wallet.balance);
  document.querySelector("#totalSent").textContent = money(state.wallet.total_sent);
  document.querySelector("#totalReceived").textContent = money(state.wallet.total_received);
  document.querySelector("#niceStreak").textContent = `${state.wallet.streak || 0} 🔥`;
  document.querySelector("#naughtyPoints").textContent = `${state.wallet.naughty || 0} 🪨`;
  document.querySelector("#prankBadges").textContent = state.pranks.length
    ? state.pranks.map((prank) => prank.badge).join(" · ")
    : "No prank badges yet.";
  document.querySelector("#accountLabel").textContent = state.profile.username;
}

function renderInbox() {
  const inbox = document.querySelector("#inboxList");
  const collection = document.querySelector("#collectionList");
  inbox.replaceChildren();
  collection.replaceChildren();

  if (!state.gifts.length) {
    const empty = document.createElement("li");
    empty.className = "empty-state compact";
    addText(empty, "span", "", "🎁");
    addText(empty, "p", "", "No gifts in your inbox yet.");
    inbox.appendChild(empty);
  }

  state.gifts.filter((gift) => gift.recipient_id === state.profile.id).forEach((gift) => {
    const sender = gift.anonymous ? "Secret Santa" :
      gift.sender_name ||
      state.people.get(gift.sender_id)?.username || "Vault player";
    const row = document.createElement("li");
    row.className = "inbox-item";
    addText(row, "span", "activity-icon", gift.gift_icon);
    const details = document.createElement("div");
    addText(details, "strong", "", `${gift.kind === "cash" ? "Money sent to you" : gift.gift_name} from ${sender}`);
    addText(details, "small", "", `${money(gift.amount)} · ${formatDate(gift.created_at)}`);
    if (gift.note) addText(details, "p", "gift-note", gift.note);
    if (!gift.opened_at) {
      const openButton = addText(details, "button", "text-button open-gift", gift.kind === "cash" ? "Claim money" : "Open gift");
      openButton.type = "button";
      openButton.addEventListener("click", () => openGift(gift.id));
    } else {
      addText(details, "small", "opened-label", gift.kind === "cash"
        ? `Claimed${gift.reveal_cash ? ` · ${money(gift.reveal_cash)}` : ""}`
        : `Opened${gift.reveal_name ? ` · ${gift.reveal_icon || ""} ${gift.reveal_name}` : ""}`);
    }
    row.appendChild(details);
    inbox.appendChild(row);

  });

  if (!inbox.childElementCount) {
    const empty = document.createElement("li");
    empty.className = "empty-state compact";
    addText(empty, "span", "", "🎁");
    addText(empty, "p", "", "No gifts in your inbox yet.");
    inbox.appendChild(empty);
  }
  state.collection.forEach((entry) => {
    const item = document.createElement("li");
    item.className = "collection-item";
    addText(item, "span", "", entry.item_icon);
    addText(item, "span", "", entry.item_name);
    collection.appendChild(item);
  });
  if (!collection.childElementCount) {
    const empty = document.createElement("li");
    empty.className = "empty-state compact";
    addText(empty, "span", "", "🧦");
    addText(empty, "p", "", "Open a gift to add it to your collection.");
    collection.appendChild(empty);
  }
}

function renderActivity() {
  const list = document.querySelector("#activityList");
  list.replaceChildren();
  const activeGifts = state.gifts
    .filter((gift) => gift.sender_id === state.profile.id || gift.recipient_id === state.profile.id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  if (!activeGifts.length) {
    const empty = document.createElement("li");
    empty.className = "empty-state compact";
    addText(empty, "span", "", "🧾");
    addText(empty, "p", "", "No gift activity yet.");
    list.appendChild(empty);
    return;
  }

  activeGifts.slice(0, 8).forEach((gift) => {
    const sent = gift.sender_id === state.profile.id;
    const otherId = sent ? gift.recipient_id : gift.sender_id;
    const otherName = sent
      ? state.people.get(otherId)?.username || "Vault player"
      : gift.anonymous
        ? "Secret Santa"
        : gift.sender_name || state.people.get(otherId)?.username || "Santa";
    const row = document.createElement("li");
    row.className = "activity-item";
    addText(row, "span", "activity-icon", gift.gift_icon);
    const details = document.createElement("div");
    addText(details, "strong", "", sent
      ? `You sent ${gift.kind === "cash" ? money(gift.amount) : gift.gift_name} to ${otherName}`
      : `${otherName} sent you ${gift.kind === "cash" ? money(gift.amount) : gift.gift_name}`);
    addText(details, "small", "", `${money(gift.amount)} · ${formatDate(gift.created_at)}`);
    row.appendChild(details);
    list.appendChild(row);
  });
}

function renderLeaderboard() {
  const board = document.querySelector("#leaderboard");
  board.replaceChildren();
  state.leaderboard.forEach((player, index) => {
    const row = document.createElement("tr");
    [String(index + 1), `${player.avatar} ${player.username}`, money(player.total_sent), money(player.balance)]
      .forEach((text) => addText(row, "td", "", text));
    board.appendChild(row);
  });
}

function renderFeatures() {
  const wishlistIds = new Set(state.wishlist.map((item) => item.catalog_id));
  const wishlistList = document.querySelector("#wishlistList");
  const wishlistPicker = document.querySelector("#wishlistPicker");
  wishlistList.replaceChildren();
  wishlistPicker.replaceChildren();
  state.catalog.filter((gift) => gift.category === "nice").forEach((gift) => {
    const option = document.createElement("option");
    option.value = gift.id;
    option.textContent = `${gift.icon} ${gift.name} · ${money(gift.price)}`;
    option.selected = wishlistIds.has(gift.id);
    wishlistPicker.appendChild(option);
  });
  state.wishlist.forEach((item) => {
    const gift = state.catalog.find((entry) => entry.id === item.catalog_id);
    if (gift) addText(wishlistList, "li", "", `${gift.icon} ${gift.name}`);
  });
  if (!wishlistList.childElementCount) addText(wishlistList, "li", "muted", "Nothing pinned yet.");

  const challengeList = document.querySelector("#challengeList");
  challengeList.replaceChildren();
  const challengeLabels = {
    spin: "Spin the bonus wheel",
    mystery: "Open a Mystery box",
    "open-gifts": "Open 2 gifts in your inbox",
  };
  state.challenges.forEach((challenge) => {
    const complete = challenge.progress >= challenge.target;
    const row = document.createElement("li");
    if (complete) row.classList.add("complete");
    addText(row, "span", "", complete ? "✅" : "⬜");
    const detail = document.createElement("div");
    addText(detail, "strong", "", challengeLabels[challenge.challenge_key]);
    addText(detail, "small", "", `${challenge.progress} of ${challenge.target} · +${money(challenge.reward)}`);
    row.appendChild(detail);
    if (complete && !challenge.claimed_at) {
      const claim = addText(row, "button", "text-button", "Claim");
      claim.type = "button";
      claim.addEventListener("click", () => void claimChallenge(challenge.challenge_key));
    } else if (challenge.claimed_at) {
      addText(row, "small", "opened-label", "Claimed");
    }
    challengeList.appendChild(row);
  });

  const dropList = document.querySelector("#dropList");
  dropList.replaceChildren();
  const activeDrops = state.drops.filter((drop) => !drop.settled_at);
  if (!activeDrops.length) addText(dropList, "p", "muted", "No active drops. Start one to kick off an auction.");
  activeDrops.forEach((drop) => {
    const row = document.createElement("div");
    row.className = "feature-row auction";
    const details = document.createElement("div");
    addText(details, "strong", "", `${drop.icon} ${drop.name}`);
    const remaining = Math.max(0, new Date(drop.ends_at).getTime() - Date.now());
    const seconds = Math.ceil(remaining / 1000);
    addText(details, "small", "muted", `Top bid ${money(drop.current_bid)} · ${drop.top_bidder_id ? state.people.get(drop.top_bidder_id)?.username || "Player" : "No bids"} · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} left`);
    row.appendChild(details);
    const bid = addText(row, "button", "secondary-button", "Bid +₦250k");
    bid.type = "button";
    bid.disabled = !state.session || drop.top_bidder_id === state.session.user.id || remaining <= 0;
    bid.addEventListener("click", () => void runFeatureAction("bid_flash_drop", { p_drop_id: drop.id }, "Bid placed."));
    const buy = addText(row, "button", "secondary-button", `Buy ${money(drop.buy_now)}`);
    buy.type = "button";
    buy.disabled = !state.session || remaining <= 0;
    buy.addEventListener("click", () => void runFeatureAction("buy_flash_drop_now", { p_drop_id: drop.id }, "Drop purchased."));
    dropList.appendChild(row);
  });

  const goal = Number(state.owambe?.goal || 20000000);
  const total = Number(state.owambe?.total || 0);
  const contributed = state.contributions.reduce((sum, contribution) => sum + Number(contribution.amount), 0);
  document.querySelector("#owambeTotal").textContent = `${money(total)} of ${money(goal)}`;
  document.querySelector("#owambeProgress").style.width = `${Math.min(100, goal ? total / goal * 100 : 0)}%`;
  document.querySelector("#owambeContributed").textContent = `You've chipped in ${money(contributed)} · 10% thank-you after the goal`;
  document.querySelector("#claimOwambe").hidden = !state.owambe || total < goal || contributed <= 0;

  const jollofList = document.querySelector("#jollofList");
  jollofList.replaceChildren();
  if (!state.jollofPots.length) addText(jollofList, "p", "muted", "No pots cooked yet.");
  state.jollofPots.forEach((pot) => {
    const player = state.people.get(pot.user_id);
    const votes = state.jollofVotes.filter((vote) => vote.pot_owner_id === pot.user_id).length;
    const row = document.createElement("div");
    row.className = "feature-row";
    addText(row, "span", "", `🍚 ${player?.username || "Player"} · ${votes} votes`);
    if (pot.user_id !== state.profile?.id) {
      const vote = addText(row, "button", "text-button", state.jollofVotes.some((entry) => entry.voter_id === state.profile?.id) ? "Change vote" : "Vote");
      vote.type = "button";
      vote.addEventListener("click", () => void runFeatureAction("vote_jollof", { p_pot_owner_id: pot.user_id }, "Your vote is in."));
    }
    jollofList.appendChild(row);
  });

  const familyList = document.querySelector("#familyList");
  familyList.replaceChildren();
  if (!state.family.length) addText(familyList, "li", "muted", "No family added yet.");
  state.family.forEach((member) => {
    if (member.owner_id !== state.profile?.id) return;
    const player = state.people.get(member.member_id);
    const row = document.createElement("li");
    row.className = "feature-row";
    addText(row, "span", "", `${player?.avatar || "🎅"} ${player?.username || "Player"}`);
    const remove = addText(row, "button", "text-button", "Remove");
    remove.type = "button";
    remove.addEventListener("click", () => void toggleFamily(member.member_id, false));
    familyList.appendChild(row);
  });

  const inviteList = document.querySelector("#lodgeInvites");
  inviteList.replaceChildren();
  state.lodgeInvites.forEach((invite) => {
    const row = document.createElement("li");
    row.className = "feature-row";
    if (invite.guest_id === state.profile?.id) {
      const host = state.people.get(invite.host_id);
      addText(row, "span", "", `Invite from ${host?.username || "player"}`);
      const accept = addText(row, "button", "text-button", "Accept · Parlour");
      accept.type = "button";
      accept.addEventListener("click", () => void runFeatureAction(
        "accept_lodge_invite", { p_invite_id: invite.id, p_room: "🛋️ Parlour" }, "You joined the lodge."
      ));
    } else {
      const guest = state.people.get(invite.guest_id);
      addText(row, "span", "", `Invite sent to ${guest?.username || "player"}`);
    }
    inviteList.appendChild(row);
  });

  const stayList = document.querySelector("#lodgeStays");
  stayList.replaceChildren();
  state.lodgeStays.forEach((stay) => {
    const host = state.people.get(stay.host_id);
    const guest = state.people.get(stay.guest_id);
    const row = document.createElement("li");
    row.className = "feature-row";
    addText(row, "span", "", `${stay.room}: ${host?.username || "host"} + ${guest?.username || "guest"} · 😊${stay.satisfaction} 🍽️${100 - stay.hunger}`);
    const otherId = stay.host_id === state.profile?.id ? stay.guest_id : stay.host_id;
    if (stay.host_id === state.profile?.id) {
      const feed = addText(row, "button", "text-button", "Feed jollof");
      feed.type = "button";
      feed.addEventListener("click", () => void runFeatureAction(
        "feed_lodge_guest", { p_stay_id: stay.id, p_food: "jollof" }, "Guest fed."
      ));
    }
    const visit = addText(row, "button", "text-button", "Visit");
    visit.type = "button";
    visit.addEventListener("click", () => void runFeatureAction("visit_lodge_stay", { p_stay_id: stay.id }, "You visited the lodge."));
    const leave = addText(row, "button", "text-button", "Leave");
    leave.type = "button";
    leave.addEventListener("click", () => void runFeatureAction("end_lodge_stay", { p_stay_id: stay.id }, "Lodge stay ended."));
    row.dataset.partner = otherId;
    stayList.appendChild(row);
  });

  const coalTotal = state.coalContributions.reduce((sum, contribution) => sum + Number(contribution.amount), 0);
  document.querySelector("#coalPotTotal").textContent = money(state.coalSettlement?.amount || coalTotal);
  document.querySelector("#coalPotStatus").textContent = state.coalSettlement?.settled_at
    ? `Settled${state.coalSettlement.winner_id ? ` · ${state.people.get(state.coalSettlement.winner_id)?.username || "Winner"} won` : " · no winner"}.`
    : "The coal pot settles after Christmas.";
  document.querySelector("#settleCoal").disabled = Boolean(state.coalSettlement?.settled_at);

  const chatPartners = new Set(state.family.map((member) =>
    member.owner_id === state.profile?.id ? member.member_id : member.owner_id
  ));
  state.lodgeStays.forEach((stay) => {
    if (stay.host_id === state.profile?.id) chatPartners.add(stay.guest_id);
    if (stay.guest_id === state.profile?.id) chatPartners.add(stay.host_id);
  });
  const partnerSelect = document.querySelector("#chatPartner");
  const selectedPartner = partnerSelect.value;
  partnerSelect.replaceChildren();
  if (!chatPartners.size) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Add family or join a lodge first";
    partnerSelect.appendChild(option);
  } else {
    chatPartners.forEach((id) => {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = state.people.get(id)?.username || "Player";
      partnerSelect.appendChild(option);
    });
    if (chatPartners.has(selectedPartner)) partnerSelect.value = selectedPartner;
  }
}

function renderVaultActivity() {
  const list = document.querySelector("#gist");
  list.replaceChildren();
  const events = [
    ...state.giftActivity.map((gift) => ({
      at: new Date(gift.created_at).getTime(),
      text: gift.kind === "cash"
        ? `💸 ${gift.sender_name} sent ${money(gift.amount)} to ${gift.recipient_name}`
        : `🎁 ${gift.sender_name} sent ${gift.gift_icon} ${gift.gift_name} to ${gift.recipient_name}`,
    })),
    ...state.wheelActivity.map((spin) => ({
      at: new Date(spin.created_at).getTime(),
      text: `🎡 ${spin.avatar} ${spin.username} won ${money(spin.prize)} on the wheel`,
    })),
  ].sort((a, b) => b.at - a.at).slice(0, 10);

  if (!events.length) addText(list, "li", "", "🎅 Welcome to the vault");
  events.forEach((event) => addText(list, "li", "", event.text));
}

function render() {
  renderProfile();
  renderShop();
  renderSendForm();
  renderInbox();
  renderActivity();
  renderLeaderboard();
  renderFeatures();
  renderVaultActivity();
  updateSpinStatus();
  scheduleDropSettlement();
}

async function loadDashboard(expectedVersion = sessionVersion) {
  const userId = state.session?.user.id;
  if (!userId) return;

  const results = await Promise.all([
    supabase.from("profiles").select("id,username,avatar").eq("id", userId).single(),
    supabase.from("wallets").select("balance,total_sent,total_received,last_spin_at,streak,naughty,biggest_gift").eq("user_id", userId).single(),
    supabase.from("gift_catalog").select("id,name,icon,price,category,prank_badge").eq("active", true).order("price"),
    supabase.rpc("get_my_gifts"),
    supabase.rpc("get_vault_leaderboard"),
    supabase.rpc("get_recent_gift_activity"),
    supabase.rpc("get_recent_wheel_spins"),
    supabase.from("player_collection").select("id,item_name,item_icon,created_at").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("player_pranks").select("id,badge,created_at").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("wishlists").select("catalog_id").eq("user_id", userId),
    supabase.rpc("get_daily_challenges"),
    supabase.from("flash_drops").select("*").order("created_at", { ascending: false }).limit(10),
    supabase.from("owambe_fund").select("goal,total").eq("id", true).single(),
    supabase.from("owambe_contributions").select("amount").eq("user_id", userId),
    supabase.from("jollof_pots").select("user_id,cooked_at").order("cooked_at", { ascending: false }),
    supabase.from("jollof_votes").select("voter_id,pot_owner_id"),
    supabase.from("family_members").select("owner_id,member_id").or(`owner_id.eq.${userId},member_id.eq.${userId}`),
    supabase.from("lodge_invites").select("id,host_id,guest_id,created_at").or(`host_id.eq.${userId},guest_id.eq.${userId}`),
    supabase.from("lodge_stays").select("id,host_id,guest_id,room,hunger,satisfaction,updated_at,last_visit_at").or(`host_id.eq.${userId},guest_id.eq.${userId}`),
    supabase.from("coal_contributions").select("amount"),
    supabase.from("coal_settlement").select("settled_at,winner_id,amount").eq("id", true).single(),
  ]);

  results.forEach((result) => {
    if (result.error) throw result.error;
  });
  if (expectedVersion !== sessionVersion || state.session?.user.id !== userId) return;

  const [
    profileResult, walletResult, catalogResult, giftsResult, leaderboardResult, giftActivityResult,
    wheelActivityResult, collectionResult, pranksResult, wishlistResult, challengesResult, dropsResult, owambeResult,
    contributionsResult, jollofPotsResult, jollofVotesResult, familyResult, invitesResult, staysResult,
    coalContributionsResult, coalSettlementResult,
  ] = results;
  state.profile = profileResult.data;
  state.wallet = walletResult.data;
  state.catalog = catalogResult.data;
  state.gifts = giftsResult.data;
  state.leaderboard = leaderboardResult.data;
  state.giftActivity = giftActivityResult.data;
  state.wheelActivity = wheelActivityResult.data;
  state.collection = collectionResult.data;
  state.pranks = pranksResult.data;
  state.wishlist = wishlistResult.data;
  state.challenges = challengesResult.data;
  state.drops = dropsResult.data;
  state.owambe = owambeResult.data;
  state.contributions = contributionsResult.data;
  state.jollofPots = jollofPotsResult.data;
  state.jollofVotes = jollofVotesResult.data;
  state.family = familyResult.data;
  state.lodgeInvites = invitesResult.data;
  state.lodgeStays = staysResult.data;
  state.coalContributions = coalContributionsResult.data;
  state.coalSettlement = coalSettlementResult.data;

  const peopleIds = new Set([userId]);
  state.gifts.forEach((gift) => {
    if (gift.sender_id) peopleIds.add(gift.sender_id);
    peopleIds.add(gift.recipient_id);
  });
  state.leaderboard.forEach((player) => {
    if (player.id) peopleIds.add(player.id);
  });
  state.family.forEach((member) => {
    peopleIds.add(member.owner_id);
    peopleIds.add(member.member_id);
  });
  state.lodgeInvites.forEach((invite) => {
    peopleIds.add(invite.host_id);
    peopleIds.add(invite.guest_id);
  });
  state.lodgeStays.forEach((stay) => {
    peopleIds.add(stay.host_id);
    peopleIds.add(stay.guest_id);
  });
  state.drops.forEach((drop) => {
    if (drop.top_bidder_id) peopleIds.add(drop.top_bidder_id);
    if (drop.winner_id) peopleIds.add(drop.winner_id);
  });
  state.jollofPots.forEach((pot) => peopleIds.add(pot.user_id));
  if (state.coalSettlement?.winner_id) peopleIds.add(state.coalSettlement.winner_id);
  const peopleResult = await supabase.from("profiles").select("id,username,avatar").in("id", [...peopleIds]);
  if (peopleResult.error) throw peopleResult.error;
  if (expectedVersion !== sessionVersion) return;
  state.people = new Map(peopleResult.data.map((player) => [player.id, player]));
  render();
}

function setOnlineCount(count) {
  state.onlineCount = count;
  document.querySelector("#onlineCount").textContent = String(count);
}

function setupRealtime() {
  if (realtimeChannel) {
    void supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }
  if (!state.session || !state.profile) return;

  const userId = state.session.user.id;
  const channel = supabase.channel("santas-vault-live", { config: { presence: { key: userId } } });
  const refresh = () => {
    void loadDashboard()
      .then(loadChat)
      .catch((error) => reportError("Refreshing live vault data failed", error));
  };

  [
    "flash_drops", "owambe_fund", "jollof_pots", "jollof_votes",
    "family_members", "lodge_invites", "lodge_stays", "chat_messages", "coal_settlement",
  ].forEach((table) => {
    channel.on("postgres_changes", { event: "*", schema: "public", table }, refresh);
  });

  channel
    .on("postgres_changes", {
      event: "INSERT", schema: "public", table: "vault_events", filter: `user_id=eq.${userId}`,
    }, refresh)
    .on("postgres_changes", {
      event: "INSERT", schema: "public", table: "wheel_spins",
    }, refresh)
    .on("presence", { event: "sync" }, () => {
      setOnlineCount(Object.keys(channel.presenceState()).length);
    })
    .subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        const result = await channel.track({ username: state.profile.username });
        if (result !== "ok") {
          reportError("Joining online presence failed", new Error(`Presence status: ${result}`));
        } else {
          refresh();
        }
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        reportError("Live updates disconnected", new Error(`Realtime status: ${status}`));
      }
    });
  realtimeChannel = channel;
}

async function activateSession(session) {
  const version = ++sessionVersion;
  state.session = session;
  state.profile = null;
  state.wallet = null;
  state.gifts = [];
  state.people.clear();
  state.searchResults = [];

  if (!session) {
    setOnlineCount(0);
    document.querySelector("#accountLabel").textContent = "Guest";
    document.querySelector("#signOut").hidden = true;
    sendGiftButton.disabled = true;
    if (realtimeChannel) {
      void supabase.removeChannel(realtimeChannel);
      realtimeChannel = null;
    }
    if (!authDialog.open) authDialog.showModal();
    return;
  }

  document.querySelector("#signOut").hidden = false;
  if (authDialog.open) authDialog.close();
  try {
    await loadDashboard(version);
    if (version === sessionVersion) {
      setupRealtime();
      await loadChat();
    }
  } catch (error) {
    reportError("Loading your vault failed", error);
  }
}

async function openGift(giftId) {
  const { data, error } = await supabase.rpc("open_received_gift", { p_gift_id: giftId });
  if (error) {
    reportError("Opening gift failed", error);
    return;
  }
  await loadDashboard().catch((loadError) => reportError("Refreshing your inbox failed", loadError));
  showToast(data.kind === "cash"
    ? `${money(data.reveal_cash || data.amount)} claimed and added to your balance.`
    : `${data.reveal_icon || data.gift_icon} ${data.reveal_name || data.gift_name} added to your collection.`);
}

async function runFeatureAction(functionName, parameters, successMessage) {
  const { error } = await supabase.rpc(functionName, parameters);
  if (error) {
    reportError(`${functionName.replaceAll("_", " ")} failed`, error);
    return false;
  }
  try {
    await loadDashboard();
  } catch (loadError) {
    reportError("Refreshing your vault failed", loadError);
  }
  showToast(successMessage);
  return true;
}

function scheduleDropSettlement() {
  window.clearTimeout(dropSettlementTimer);
  if (!state.session || settlingDrops) return;
  const nextEnd = state.drops
    .filter((drop) => !drop.settled_at)
    .map((drop) => new Date(drop.ends_at).getTime())
    .sort((a, b) => a - b)[0];
  if (!nextEnd) return;
  dropSettlementTimer = window.setTimeout(() => {
    void settleExpiredDrops();
  }, Math.max(0, nextEnd - Date.now() + 1000));
}

async function settleExpiredDrops() {
  if (!state.session || settlingDrops) return;
  const expiredDrops = state.drops.filter((drop) =>
    !drop.settled_at && new Date(drop.ends_at).getTime() <= Date.now()
  );
  if (!expiredDrops.length) {
    scheduleDropSettlement();
    return;
  }

  settlingDrops = true;
  let settled = false;
  for (const drop of expiredDrops) {
    const { error } = await supabase.rpc("settle_flash_drop", { p_drop_id: drop.id });
    if (error) {
      reportError("Settling a flash drop failed", error);
    } else {
      settled = true;
    }
  }
  settlingDrops = false;
  if (settled) {
    await loadDashboard().catch((error) => reportError("Refreshing settled drops failed", error));
  }
}

async function claimChallenge(challengeKey) {
  const { data, error } = await supabase.rpc("claim_daily_challenge", { p_key: challengeKey });
  if (error) {
    reportError("Claiming challenge failed", error);
    return;
  }
  await loadDashboard().catch((loadError) => reportError("Refreshing your wallet failed", loadError));
  showToast(`${money(data)} challenge reward added.`);
}

async function toggleFamily(memberId, add) {
  await runFeatureAction(
    "toggle_family_member", { p_member_id: memberId, p_add: add },
    add ? "Added to your family circle." : "Removed from your family circle."
  );
}

async function findPlayerByUsername(input) {
  const username = input.trim();
  if (!usernamePattern.test(username)) return null;
  const { data, error } = await supabase.from("profiles")
    .select("id,username,avatar").ilike("username", username).neq("id", state.profile.id).maybeSingle();
  if (error) throw error;
  return data;
}

async function loadChat() {
  const partnerId = document.querySelector("#chatPartner").value;
  const list = document.querySelector("#chatMessages");
  list.replaceChildren();
  if (!partnerId) return;
  const { data, error } = await supabase.rpc("get_chat_messages", { p_partner_id: partnerId });
  if (error) {
    reportError("Loading chat failed", error);
    return;
  }
  data.reverse().forEach((message) => {
    const row = document.createElement("li");
    row.className = "feature-row";
    const author = message.sender_id === state.profile.id ? "You" : state.people.get(message.sender_id)?.username || "Player";
    addText(row, "span", "", `${author}: ${message.message}`);
    list.appendChild(row);
  });
  if (!list.childElementCount) addText(list, "li", "muted", "No messages yet.");
}

async function searchPlayers() {
  const term = personSearch.value.trim();
  state.searchResults = [];
  if (term.length < 2 || !state.session) {
    renderSendForm();
    return;
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id,username,avatar")
    .ilike("username", `${term}%`)
    .neq("id", state.session.user.id)
    .order("username")
    .limit(10);
  if (error) {
    reportError("Searching players failed", error);
    renderSendForm();
    return;
  }

  state.searchResults = data;
  const names = document.querySelector("#playerNames");
  names.replaceChildren();
  data.forEach((player) => {
    state.people.set(player.id, player);
    const option = document.createElement("option");
    option.value = player.username;
    names.appendChild(option);
  });
  renderSendForm();
}

function updateSpinStatus() {
  const button = document.querySelector("#spinWheel");
  const status = document.querySelector("#spinStatus");
  const lastSpin = state.wallet?.last_spin_at ? new Date(state.wallet.last_spin_at).getTime() : 0;
  const remaining = Math.max(0, lastSpin + 10 * 60 * 1000 - Date.now());
  button.disabled = !state.session || spinning || remaining > 0;

  if (!state.session) {
    button.textContent = "Sign in to spin";
    status.textContent = "Create an account to join the vault.";
  } else if (remaining > 0) {
    const seconds = Math.ceil(remaining / 1000);
    button.textContent = "Spin · cooling down";
    status.textContent = `Next spin in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  } else {
    button.textContent = "Spin · 1x";
    status.textContent = "One spin every 10 minutes.";
  }
}

document.querySelector("#personSearch").addEventListener("input", () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    void searchPlayers();
  }, 250);
});

document.querySelector("#openSend").addEventListener("click", () => {
  if (!state.session) {
    authDialog.showModal();
    return;
  }
  document.querySelector("#send").scrollIntoView({ behavior: "smooth", block: "start" });
  personSearch.focus();
});

sendGiftButton.addEventListener("click", async () => {
  const username = personSearch.value.trim();
  const target = state.searchResults.find((player) => player.username.toLocaleLowerCase("en") === username.toLocaleLowerCase("en"));
  const cashAmount = Number(document.querySelector("#cashAmount").value);
  const validCashAmount = Number.isSafeInteger(cashAmount) && cashAmount > 0 && cashAmount <= 10_000_000;
  if (!target || target.id === state.session?.user.id || (sendMode === "gift" && !selectedGift) ||
      (sendMode === "cash" && !validCashAmount)) {
    renderSendForm();
    return;
  }

  sendGiftButton.disabled = true;
  sendGiftButton.textContent = "Sending…";
  const common = {
    p_recipient_username: target.username,
    p_note: document.querySelector("#giftNote").value.trim(),
    p_wrapping_paper: document.querySelector("#paperSelect").value,
    p_anonymous: document.querySelector("#anonymous").checked,
  };
  const { error } = sendMode === "cash"
    ? await supabase.rpc("send_money", { ...common, p_amount: cashAmount })
    : await supabase.rpc("send_gift", { ...common, p_gift_id: selectedGift.id });
  if (error) {
    reportError("Sending gift failed", error);
    renderSendForm();
    return;
  }

  personSearch.value = "";
  document.querySelector("#cashAmount").value = "";
  document.querySelector("#giftNote").value = "";
  document.querySelector("#anonymous").checked = false;
  selectedGift = null;
  document.querySelectorAll(".shop-item").forEach((gift) => gift.classList.remove("selected"));
  state.searchResults = [];
  await loadDashboard().catch((loadError) => reportError("Refreshing your vault failed", loadError));
  showToast("Gift sent!");
});

document.querySelector("#modeGift").addEventListener("click", () => {
  sendMode = "gift";
  renderSendForm();
});

document.querySelector("#modeCash").addEventListener("click", () => {
  sendMode = "cash";
  renderSendForm();
});

document.querySelector("#cashAmount").addEventListener("input", renderSendForm);

document.querySelector("#saveWishlist").addEventListener("click", async () => {
  const ids = [...document.querySelector("#wishlistPicker").selectedOptions].map((option) => option.value);
  if (ids.length > 3) {
    showToast("Choose no more than 3 gifts.");
    return;
  }
  await runFeatureAction("set_wishlist", { p_catalog_ids: ids }, "Wishlist saved.");
});

document.querySelector("#editWishlist").addEventListener("click", () => {
  document.querySelector("#wishlistPicker").focus();
});

document.querySelector("#createDrop").addEventListener("click", async () => {
  const { error } = await supabase.rpc("create_flash_drop");
  if (error) {
    reportError("Starting a flash drop failed", error);
    return;
  }
  await loadDashboard().catch((loadError) => reportError("Refreshing drops failed", loadError));
  showToast("Flash drop started. Bidding is open for 3 minutes.");
});

document.querySelector("#chipOwambe").addEventListener("click", async () => {
  const amount = Number(document.querySelector("#owambeAmount").value);
  if (!Number.isSafeInteger(amount) || amount < 1) {
    showToast("Enter a positive contribution amount.");
    return;
  }
  const succeeded = await runFeatureAction("chip_in_owambe", { p_amount: amount }, "Thanks for chipping in!");
  if (succeeded) document.querySelector("#owambeAmount").value = "";
});

document.querySelector("#claimOwambe").addEventListener("click", () => {
  void runFeatureAction("claim_owambe_thankyou", {}, "Owambe thank-you claimed.");
});

document.querySelector("#cookJollof").addEventListener("click", () => {
  void runFeatureAction("cook_jollof_pot", {}, "Your jollof pot is ready for votes.");
});

document.querySelector("#addFamily").addEventListener("click", async () => {
  try {
    const player = await findPlayerByUsername(document.querySelector("#familySearch").value);
    if (!player) {
      showToast("No player found with that username.");
      return;
    }
    await toggleFamily(player.id, true);
    document.querySelector("#familySearch").value = "";
  } catch (error) {
    reportError("Finding a family member failed", error);
  }
});

document.querySelector("#inviteLodge").addEventListener("click", async () => {
  try {
    const player = await findPlayerByUsername(document.querySelector("#lodgeSearch").value);
    if (!player) {
      showToast("No player found with that username.");
      return;
    }
    await runFeatureAction("invite_lodge_guest", { p_guest_id: player.id }, `Invite sent to ${player.username}.`);
    document.querySelector("#lodgeSearch").value = "";
  } catch (error) {
    reportError("Inviting lodge guest failed", error);
  }
});

document.querySelector("#chatPartner").addEventListener("change", () => void loadChat());

document.querySelector("#sendChat").addEventListener("click", async () => {
  const recipientId = document.querySelector("#chatPartner").value;
  const message = document.querySelector("#chatMessage").value.trim();
  if (!recipientId || !message) {
    showToast("Choose a chat partner and enter a message.");
    return;
  }
  const { error } = await supabase.rpc("send_chat_message", {
    p_recipient_id: recipientId,
    p_message: message,
  });
  if (error) {
    reportError("Sending chat message failed", error);
    return;
  }
  document.querySelector("#chatMessage").value = "";
  await loadChat();
});

document.querySelector("#settleCoal").addEventListener("click", () => {
  void runFeatureAction("settle_coal_pot", {}, "Coal pot settlement checked.");
});

document.querySelector("#spinWheel").addEventListener("click", async () => {
  if (spinning || !state.session) return;
  spinning = true;
  updateSpinStatus();
  const wheel = document.querySelector("#wheel");
  wheel.style.transform = `rotate(${720 + Math.floor(Math.random() * 360)}deg)`;
  const { data, error } = await supabase.rpc("spin_bonus_wheel");
  spinning = false;
  if (error) {
    reportError("Bonus wheel spin failed", error);
    updateSpinStatus();
    return;
  }
  await loadDashboard().catch((loadError) => reportError("Refreshing your wallet failed", loadError));
  showToast(`The bonus wheel landed on ${money(data.prize)}.`);
});

document.querySelector("#signInForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) return;
  const identifier = document.querySelector("#signInUsername").value.trim();
  if (!identifier.includes("@") && !usernamePattern.test(identifier)) {
    setAuthStatus("Enter a valid username.", true);
    return;
  }
  const email = identifier.includes("@") ? identifier : authEmailForUsername(identifier);
  setAuthStatus("Signing in…");
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: document.querySelector("#signInPassword").value,
  });
  if (error) {
    setAuthStatus(error.message, true);
    return;
  }
  setAuthStatus("Signed in.");
});

document.querySelector("#signUpForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) return;
  const username = document.querySelector("#signUpUsername").value.trim();
  if (!usernamePattern.test(username)) {
    setAuthStatus("Username must be 3–20 letters, numbers, or underscores.", true);
    return;
  }

  setAuthStatus("Creating your account…");
  const { data, error } = await supabase.auth.signUp({
    email: authEmailForUsername(username),
    password: document.querySelector("#signUpPassword").value,
    options: {
      data: {
        username,
        avatar: document.querySelector("#signUpAvatar").value,
      },
    },
  });
  if (error) {
    setAuthStatus(error.message, true);
    return;
  }
  if (!data.session) {
    setAuthStatus(
      "Email confirmation is enabled in Supabase, but username accounts cannot receive email. Turn off Confirm email in Supabase Auth, then try again.",
      true
    );
  } else {
    setAuthStatus("Account created.");
  }
});

document.querySelector("#signOut").addEventListener("click", async () => {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) reportError("Signing out failed", error);
});

document.querySelector("#authDialog").addEventListener("cancel", (event) => {
  if (!state.session) event.preventDefault();
});

async function initialize() {
  if (!isConfigured) {
    setAuthAvailability();
    authDialog.showModal();
    return;
  }

  try {
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.121.0");
    supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  } catch (error) {
    console.error("Loading the Supabase client failed", error);
    document.querySelector("#authSetupMessage").textContent =
      "The Supabase client could not be loaded. Check your network connection and reload this page.";
    setAuthStatus("Unable to load the authentication client.", true);
    setAuthAvailability();
    authDialog.showModal();
    return;
  }

  setAuthAvailability();
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "INITIAL_SESSION") return;
    window.setTimeout(() => {
      void activateSession(session);
    }, 0);
  });

  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    await activateSession(data.session);
  } catch (error) {
    reportError("Connecting to Supabase failed", error);
    authDialog.showModal();
  }
}

window.setInterval(updateSpinStatus, 1000);
void initialize();
