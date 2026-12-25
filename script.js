const gifts = [
  ["🍪", "Chin-chin tin", "₦10,000"],
  ["👗", "Ankara outfit", "₦50,000"],
  ["🍚", "Jollof rice hamper", "₦100,000"],
  ["🦃", "Christmas turkey", "₦150,000"],
  ["📱", "Tecno phone", "₦250,000"],
  ["🎮", "Gaming console", "₦500,000"],
  ["⌚", "Luxury watch", "₦1,500,000"],
  ["💍", "Diamond ring", "₦5,000,000"],
  ["🚗", "Toyota Camry", "₦8,500,000"],
];

const shop = document.querySelector("#shop");
const personSearch = document.querySelector("#personSearch");
const sendGift = document.querySelector("#sendGift");
const toast = document.querySelector("#toast");
let selectedGift = null;

gifts.forEach(([icon, name, price]) => {
  const item = document.createElement("button");
  item.type = "button";
  item.className = "shop-item";
  item.innerHTML = `<span class="gift-icon">${icon}</span><strong>${name}</strong><span>${price}</span>`;
  item.addEventListener("click", () => {
    document.querySelectorAll(".shop-item").forEach((gift) => gift.classList.remove("selected"));
    item.classList.add("selected");
    selectedGift = { name, price };
  });
  shop.appendChild(item);
});

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2600);
}

personSearch.addEventListener("input", () => {
  sendGift.disabled = personSearch.value.trim().length < 3;
});

document.querySelector("#openSend").addEventListener("click", () => {
  document.querySelector("#send").scrollIntoView({ behavior: "smooth", block: "start" });
  personSearch.focus();
});

sendGift.addEventListener("click", () => {
  if (!selectedGift) {
    document.querySelector(".shop-card").scrollIntoView({ behavior: "smooth", block: "center" });
    showToast("Choose a gift from the shop");
    return;
  }

  const sender = document.querySelector("#anonymous").checked ? "Secret Santa" : "Akizzy";
  const note = document.querySelector("#giftNote").value.trim();
  showToast(`${sender} sent ${selectedGift.name} to ${personSearch.value.trim()}${note ? `: ${note}` : ""}`);
});

const spinButton = document.querySelector("#spinWheel");
const wheel = document.querySelector("#wheel");
let spinning = false;

spinButton.addEventListener("click", () => {
  if (spinning) return;
  spinning = true;
  spinButton.disabled = true;
  const prizes = [50000, 250000, 100000, 1000000, 75000, 500000, 150000, 2500000];
  const prize = prizes[Math.floor(Math.random() * prizes.length)];
  wheel.style.transform = `rotate(${720 + Math.floor(Math.random() * 360)}deg)`;
  window.setTimeout(() => {
    spinning = false;
    spinButton.disabled = false;
    const formatted = `₦${prize.toLocaleString("en-NG")}`;
    document.querySelector("#spinStatus").textContent = `You won ${formatted}`;
    document.querySelector("#gist").insertAdjacentHTML("afterbegin", `<li>🎡 Akizzy won ${formatted} on the wheel</li>`);
    showToast(`The bonus wheel landed on ${formatted}`);
  }, 1250);
});
