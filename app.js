const defaultProducts = [
  {
    id: "white-elite",
    name: "CricPower White Elite Leather Ball",
    category: "Balls",
    categoryLabel: "Leather ball",
    note: "WHITE · ELITE SERIES",
    description: "A clean white finish for bright days and limited-overs play.",
    kind: "ball",
    color: "#f4f1e4",
    stitch: "#b54344",
    tag: "ELITE SERIES",
  },
  {
    id: "red-elite",
    name: "CricPower Red Elite Leather Ball",
    category: "Balls",
    categoryLabel: "Leather ball",
    note: "RED · ELITE SERIES",
    description: "Classic red leather. Made for the long game and the new ball.",
    kind: "ball",
    color: "#b52d31",
    stitch: "#f4d7ce",
    tag: "ELITE SERIES",
  },
  {
    id: "vk-edition",
    name: "VK Edition Gloves",
    category: "Gloves",
    categoryLabel: "Batting gloves",
    note: "VK · SIGNATURE EDITION",
    description: "A bold, confident look with the comfort to own the crease.",
    kind: "glove",
    color: "#e9e9dc",
    accent: "#76a535",
    tag: "SIGNATURE",
  },
  {
    id: "warrior-edition",
    name: "Warrior Edition Gloves",
    category: "Gloves",
    categoryLabel: "Batting gloves",
    note: "WARRIOR · SERIES",
    description: "Built for fearless strokes, fierce focus and long innings.",
    kind: "glove",
    color: "#d8dacf",
    accent: "#df5141",
    tag: "PLAYER FAVOURITE",
  },
  {
    id: "professional-gloves",
    name: "Professional Gloves",
    category: "Gloves",
    categoryLabel: "Batting gloves",
    note: "PRO · SERIES",
    description: "Match-ready protection, flexible feel and all-day comfort.",
    kind: "glove",
    color: "#eeede4",
    accent: "#303a42",
    tag: "MATCH READY",
  },
];

let products = [];
const productGrid = document.querySelector("#productGrid");
const noResults = document.querySelector("#noResults");
const resultsCount = document.querySelector("#resultsCount");
const searchInput = document.querySelector("#searchInput");
const searchPanel = document.querySelector("#searchPanel");
const cartDrawer = document.querySelector("#cartDrawer");
const drawerBackdrop = document.querySelector("#drawerBackdrop");
const cartItems = document.querySelector("#cartItems");
const emptyCart = document.querySelector("#emptyCart");
const drawerFooter = document.querySelector("#drawerFooter");
const toast = document.querySelector("#toast");
const cart = new Map();
const favorites = new Set();
const imageUrls = new Map();
const database = openDatabase();
const productManager = document.querySelector("#productManager");
const productForm = document.querySelector("#productForm");
const productFormError = document.querySelector("#productFormError");
const productImageInput = document.querySelector("#productImage");
let editingProductId = null;
let removeExistingImage = false;
let previewObjectUrl = null;
let activeFilter = "All";
let favoritesOnly = false;
let toastTimer;

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("This browser does not support local product storage."));
      return;
    }
    const request = indexedDB.open("cricpower-storefront", 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("products")) {
        request.result.createObjectStore("products", { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open product storage."));
  });
}

function readProducts() {
  return database.then((db) => new Promise((resolve, reject) => {
    const transaction = db.transaction("products", "readonly");
    const request = transaction.objectStore("products").getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not load saved products."));
  }));
}

function saveProductRecord(product) {
  return database.then((db) => new Promise((resolve, reject) => {
    const transaction = db.transaction("products", "readwrite");
    transaction.objectStore("products").put(product);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error("Could not save this product."));
    transaction.onabort = () => reject(transaction.error || new Error("Product saving was cancelled."));
  }));
}

function deleteProductRecord(id) {
  return database.then((db) => new Promise((resolve, reject) => {
    const transaction = db.transaction("products", "readwrite");
    transaction.objectStore("products").delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error("Could not remove this product."));
    transaction.onabort = () => reject(transaction.error || new Error("Product removal was cancelled."));
  }));
}

async function initializeProducts() {
  const savedProducts = await readProducts();
  if (savedProducts.length) {
    products = savedProducts;
  } else {
    products = defaultProducts.map((product) => ({ ...product, imageBlob: null, price: null }));
    await Promise.all(products.map(saveProductRecord));
  }
  renderProducts();
  updateCart();
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function productImageUrl(product) {
  if (!product.imageBlob) return null;
  if (!imageUrls.has(product.id)) imageUrls.set(product.id, URL.createObjectURL(product.imageBlob));
  return imageUrls.get(product.id);
}

function productImageMarkup(product, className = "product-photo") {
  const url = productImageUrl(product);
  if (url) return `<img class="${className} product-photo" src="${url}" alt="${escapeHTML(product.name)}" />`;
  if (product.kind === "ball" || product.category === "Balls") return ballArtwork(product);
  if (product.kind === "glove" || product.category === "Gloves") return gloveArtwork(product);
  return `<svg class="product-art" viewBox="0 0 400 420" role="img" aria-label="${escapeHTML(product.name)}" xmlns="http://www.w3.org/2000/svg"><circle cx="200" cy="197" r="94" fill="#e1e3d8"/><path d="M200 135v124m-62-62h124m-106-44 88 88m0-88-88 88" stroke="#a2ad55" stroke-width="8" stroke-linecap="round"/><text x="200" y="350" text-anchor="middle" fill="#81847a" font-family="Arial,sans-serif" font-size="9" letter-spacing="3">CRICPOWER</text></svg>`;
}

function formatPrice(price) {
  if (price === null || price === undefined || price === "") return "Price on request";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(price);
}

function ballArtwork(product) {
  const isWhite = product.id === "white-elite";
  const shadow = isWhite ? "#c9c4b8" : "#731f25";
  const highlight = isWhite ? "#fffdf3" : "#d24d4b";
  return `<svg class="product-art" viewBox="0 0 400 420" role="img" aria-label="${product.name}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="ball-${product.id}" cx="31%" cy="24%" r="79%"><stop offset="0" stop-color="${highlight}"/><stop offset=".34" stop-color="${product.color}"/><stop offset=".76" stop-color="${product.color}"/><stop offset="1" stop-color="${shadow}"/></radialGradient>
      <radialGradient id="light-${product.id}" cx="27%" cy="19%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".33"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <filter id="shadow-${product.id}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="13"/></filter>
      <clipPath id="clip-${product.id}"><circle cx="200" cy="198" r="111"/></clipPath>
    </defs>
    <ellipse cx="204" cy="326" rx="105" ry="19" fill="#6c7065" opacity=".23" filter="url(#shadow-${product.id})"/>
    <g transform="rotate(-25 200 198)">
      <circle cx="200" cy="198" r="111" fill="url(#ball-${product.id})"/>
      <circle cx="200" cy="198" r="111" fill="url(#light-${product.id})"/>
      <g clip-path="url(#clip-${product.id})">
        <path d="M99 100c76 45 126 151 202 197" fill="none" stroke="${product.stitch}" stroke-width="8" opacity=".86"/>
        <path d="M92 112c76 45 126 151 202 197" fill="none" stroke="${isWhite ? "#a49b88" : "#6f1c24"}" stroke-width="1.3" opacity=".6"/>
        ${Array.from({ length: 15 }, (_, i) => {
          const x = 97 + i * 14;
          const y = 112 + i * 13.2;
          return `<path d="M${x - 3} ${y - 4}l7 8M${x + 5} ${y - 1}l7 8" stroke="${isWhite ? "#a49b88" : "#f2b1a2"}" stroke-width="2.1" stroke-linecap="round" opacity=".92"/>`;
        }).join("")}
      </g>
      <circle cx="200" cy="198" r="111" fill="none" stroke="${isWhite ? "#d4d0c3" : "#8a242b"}" stroke-width="1.4"/>
      <ellipse cx="166" cy="143" rx="45" ry="24" fill="#fff" opacity=".1" transform="rotate(-32 166 143)"/>
    </g>
    <text x="200" y="350" text-anchor="middle" fill="#81847a" font-family="Arial,sans-serif" font-size="9" letter-spacing="3">CRICPOWER  ·  ELITE LEATHER</text>
  </svg>`;
}

function gloveArtwork(product) {
  const cuff = product.accent;
  const base = product.color;
  const shadow = product.id === "warrior-edition" ? "#a6a99d" : "#c5c7ba";
  return `<svg class="product-art" viewBox="0 0 400 420" role="img" aria-label="${product.name}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="glove-${product.id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".45" stop-color="${base}"/><stop offset="1" stop-color="${shadow}"/></linearGradient>
      <filter id="glove-shadow-${product.id}" x="-35%" y="-35%" width="170%" height="170%"><feGaussianBlur stdDeviation="12"/></filter>
      <linearGradient id="cuff-${product.id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${cuff}"/><stop offset="1" stop-color="${cuff}" stop-opacity=".75"/></linearGradient>
    </defs>
    <ellipse cx="204" cy="354" rx="113" ry="18" fill="#686c61" opacity=".21" filter="url(#glove-shadow-${product.id})"/>
    <g transform="rotate(-10 200 212)">
      <path d="M120 275l-15-85c-3-16 20-21 25-5l20 57V86c0-22 28-23 29-1l6 98 7-111c2-20 29-18 29 2l-1 109 10-93c2-20 29-17 28 4l-6 97 14-67c4-18 29-11 25 9l-19 120c-3 23-19 44-40 54l-14 7-6 38h-94l7-59Z" fill="url(#glove-${product.id})" stroke="#a9aca1" stroke-width="2"/>
      <path d="M151 220v-38m43 2v38m38-28v38m38-19v38" fill="none" stroke="${cuff}" stroke-width="9" stroke-linecap="round" opacity=".85"/>
      <path d="M122 280c25-9 58-10 89 0m-99-9 8 45c25 15 73 20 112 6l12-28" fill="none" stroke="#b5b8ac" stroke-width="2"/>
      <path d="M121 298c20 17 70 23 111 10l-8 38c-32 19-78 14-108-2Z" fill="url(#cuff-${product.id})"/>
      <path d="M129 309c27 11 67 15 96 4" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/>
      <path d="M166 245c13 10 30 13 45 10" fill="none" stroke="${cuff}" stroke-width="4" opacity=".72"/>
      <path d="M147 265c27 12 66 13 91 2" fill="none" stroke="#fff" stroke-width="1.7" opacity=".55"/>
      <path d="M121 124h27m51-13h25m45 21h23" stroke="#fff" stroke-width="3" opacity=".55"/>
      <path d="M152 323h68" stroke="#fff" stroke-width="1.5" opacity=".48"/>
      <text x="170" y="331" fill="#fff" font-family="Arial,sans-serif" font-size="8" font-weight="700" letter-spacing="1.8">CRICPOWER</text>
    </g>
    <text x="200" y="386" text-anchor="middle" fill="#81847a" font-family="Arial,sans-serif" font-size="9" letter-spacing="3">CRICPOWER  ·  ${product.note}</text>
  </svg>`;
}

function productCard(product) {
  const isFavorite = favorites.has(product.id);
  const image = productImageMarkup(product, "product-art");
  const price = formatPrice(product.price);
  return `<article class="product-card">
    <div class="product-image-wrap">
      <span class="product-tag">${escapeHTML(product.tag || "CRICPOWER")}</span>
      <button class="favorite-button${isFavorite ? " is-favorite" : ""}" type="button" data-favorite="${product.id}" aria-label="${isFavorite ? "Remove " + product.name + " from wishlist" : "Add " + product.name + " to wishlist"}" aria-pressed="${isFavorite}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 8.7c0 4.1-8.2 10.1-8.2 10.1S3.8 12.8 3.8 8.7a4.4 4.4 0 0 1 8.2-2.2 4.4 4.4 0 0 1 8.2 2.2Z"/></svg>
      </button>
      ${image}
    </div>
    <div class="product-info">
      <div class="product-meta"><span>${escapeHTML(product.categoryLabel || product.category)}</span><span class="product-rating"><span>★★★★★</span> &nbsp;NEW</span></div>
      <h3 class="product-title">${escapeHTML(product.name)}</h3>
      <p class="product-description">${escapeHTML(product.description || "")}</p>
      <div class="product-bottom"><span class="product-price">${escapeHTML(price)}</span><button class="add-button" type="button" data-add="${escapeHTML(product.id)}">Add to bag <span aria-hidden="true">+</span></button></div>
    </div>
  </article>`;
}

function visibleProducts() {
  const term = searchInput.value.trim().toLowerCase();
  return products.filter((product) => {
    const matchesFilter = activeFilter === "All" || product.category === activeFilter;
    const matchesSearch = !term || `${product.name} ${product.category} ${product.description} ${product.note}`.toLowerCase().includes(term);
    const matchesFavorites = !favoritesOnly || favorites.has(product.id);
    return matchesFilter && matchesSearch && matchesFavorites;
  });
}

function renderProducts() {
  const visible = visibleProducts();
  productGrid.innerHTML = visible.map(productCard).join("");
  noResults.hidden = visible.length > 0;
  resultsCount.textContent = `Showing ${visible.length} ${visible.length === 1 ? "essential" : "essentials"}`;
  document.querySelector("#allGearCount").textContent = String(products.length).padStart(2, "0");
  document.querySelectorAll(".filter-button").forEach((button) => {
    const selected = button.dataset.filter === activeFilter;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

function updateWishlistCount() {
  const count = document.querySelector("#wishlistCount");
  count.textContent = String(favorites.size);
  count.hidden = favorites.size === 0;
}

function updateCart() {
  const totalItems = [...cart.values()].reduce((sum, quantity) => sum + quantity, 0);
  document.querySelector("#cartCount").textContent = String(totalItems);
  document.querySelector("#drawerItemCount").textContent = `(${totalItems})`;
  emptyCart.hidden = totalItems > 0;
  drawerFooter.hidden = totalItems === 0;
  cartItems.innerHTML = [...cart.entries()].map(([id, quantity]) => {
    const product = products.find((item) => item.id === id);
    if (!product) return "";
    const image = productImageMarkup(product);
    return `<article class="cart-row">
      <div class="cart-thumb">${image}</div>
      <div class="cart-row-info"><h3>${escapeHTML(product.name)}</h3><p>${escapeHTML(formatPrice(product.price))}</p>
        <div class="quantity-control" aria-label="Quantity for ${product.name}">
          <button type="button" data-quantity="${escapeHTML(id)}" data-change="-1" aria-label="Remove one ${escapeHTML(product.name)}">−</button>
          <span>${quantity}</span>
          <button type="button" data-quantity="${escapeHTML(id)}" data-change="1" aria-label="Add one ${escapeHTML(product.name)}">+</button>
        </div>
      </div>
      <button type="button" class="cart-remove" data-remove="${escapeHTML(id)}" aria-label="Remove ${escapeHTML(product.name)} from bag">Remove</button>
    </article>`;
  }).join("");
}

function renderManageList() {
  const list = document.querySelector("#manageProductList");
  document.querySelector("#manageProductCount").textContent = `${products.length} ${products.length === 1 ? "item" : "items"}`;
  if (!products.length) {
    list.innerHTML = '<p class="manage-empty">Your collection is empty. Add a product to get started.</p>';
    return;
  }
  list.innerHTML = products.map((product) => `<article class="manage-product">
    <div class="manage-product-thumb">${productImageMarkup(product, "product-art")}</div>
    <div><h4 class="manage-product-name">${escapeHTML(product.name)}</h4><p class="manage-product-meta">${escapeHTML(product.categoryLabel || product.category)} · ${escapeHTML(formatPrice(product.price))}</p></div>
    <div class="manage-product-actions"><button type="button" data-edit-product="${escapeHTML(product.id)}">Edit</button><button type="button" class="delete-product" data-delete-product="${escapeHTML(product.id)}">Remove</button></div>
  </article>`).join("");
}

function setImagePreview(blob) {
  if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
  previewObjectUrl = blob ? URL.createObjectURL(blob) : null;
  document.querySelector("#imagePreview").hidden = !previewObjectUrl;
  if (previewObjectUrl) document.querySelector("#imagePreviewImg").src = previewObjectUrl;
  else document.querySelector("#imagePreviewImg").removeAttribute("src");
}

function resetProductForm() {
  productForm.reset();
  editingProductId = null;
  removeExistingImage = false;
  productFormError.textContent = "";
  document.querySelector("#productFormTitle").textContent = "Add a product";
  document.querySelector("#saveProduct").innerHTML = 'Add product <span aria-hidden="true">↗</span>';
  document.querySelector("#cancelEdit").hidden = true;
  setImagePreview(null);
}

function editProduct(product) {
  editingProductId = product.id;
  removeExistingImage = false;
  productFormError.textContent = "";
  document.querySelector("#productName").value = product.name;
  document.querySelector("#productCategory").value = product.category;
  document.querySelector("#productPrice").value = product.price ?? "";
  document.querySelector("#productDescription").value = product.description || "";
  document.querySelector("#productTag").value = product.tag || "";
  productImageInput.value = "";
  document.querySelector("#productFormTitle").textContent = "Edit product";
  document.querySelector("#saveProduct").innerHTML = 'Save changes <span aria-hidden="true">↗</span>';
  document.querySelector("#cancelEdit").hidden = false;
  setImagePreview(product.imageBlob || null);
  document.querySelector("#productName").focus();
}

async function prepareProductImage(file) {
  if (!("createImageBitmap" in window)) return file;
  const bitmap = await createImageBitmap(file);
  const maxDimension = 1400;
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("Could not prepare this image. Try a different file.");
  }
  context.fillStyle = "#f5f5f0";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not prepare this image. Try a different file."));
    }, "image/jpeg", 0.86);
  });
}

function openProductManager() {
  renderManageList();
  productManager.showModal();
  document.querySelector("#productName").focus();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

function openCart() {
  cartDrawer.classList.add("is-open");
  cartDrawer.setAttribute("aria-hidden", "false");
  drawerBackdrop.hidden = false;
  requestAnimationFrame(() => drawerBackdrop.classList.add("is-visible"));
  document.body.classList.add("drawer-open");
  document.querySelector("#closeCart").focus();
}

function closeCart() {
  cartDrawer.classList.remove("is-open");
  cartDrawer.setAttribute("aria-hidden", "true");
  drawerBackdrop.classList.remove("is-visible");
  document.body.classList.remove("drawer-open");
  window.setTimeout(() => {
    if (!cartDrawer.classList.contains("is-open")) drawerBackdrop.hidden = true;
  }, 250);
}

function setFilter(filter) {
  activeFilter = filter;
  favoritesOnly = false;
  document.querySelector("#wishlistToggle").classList.remove("is-active");
  renderProducts();
}

document.querySelector("#year").textContent = String(new Date().getFullYear());
initializeProducts().catch((error) => {
  products = defaultProducts.map((product) => ({ ...product, imageBlob: null, price: null }));
  renderProducts();
  updateCart();
  showToast(`Saved products could not be loaded: ${error.message}`);
});

document.querySelectorAll(".filter-button").forEach((button) => {
  button.addEventListener("click", () => setFilter(button.dataset.filter));
});

document.querySelectorAll("[data-filter-link]").forEach((link) => {
  link.addEventListener("click", () => {
    setFilter(link.dataset.filterLink);
    document.querySelector("#mainNav").classList.remove("is-open");
    document.querySelector("#menuToggle").setAttribute("aria-expanded", "false");
  });
});

productGrid.addEventListener("click", (event) => {
  const addButton = event.target.closest("[data-add]");
  const favoriteButton = event.target.closest("[data-favorite]");
  if (addButton) {
    const product = products.find((item) => item.id === addButton.dataset.add);
    cart.set(product.id, (cart.get(product.id) || 0) + 1);
    updateCart();
    showToast(`${product.name} added to your bag`);
  }
  if (favoriteButton) {
    const id = favoriteButton.dataset.favorite;
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    renderProducts();
    updateWishlistCount();
  }
});

cartItems.addEventListener("click", (event) => {
  const quantityButton = event.target.closest("[data-quantity]");
  const removeButton = event.target.closest("[data-remove]");
  if (removeButton) cart.delete(removeButton.dataset.remove);
  if (quantityButton) {
    const id = quantityButton.dataset.quantity;
    const next = (cart.get(id) || 0) + Number(quantityButton.dataset.change);
    if (next <= 0) cart.delete(id);
    else cart.set(id, next);
  }
  updateCart();
});

document.querySelector("#cartToggle").addEventListener("click", openCart);
document.querySelector("#closeCart").addEventListener("click", closeCart);
drawerBackdrop.addEventListener("click", closeCart);
document.querySelector("#startShopping").addEventListener("click", closeCart);
document.querySelector("#continueShopping").addEventListener("click", closeCart);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeCart();
    searchPanel.hidden = true;
    document.querySelector("#searchToggle").setAttribute("aria-expanded", "false");
    document.querySelector("#mainNav").classList.remove("is-open");
    document.querySelector("#menuToggle").setAttribute("aria-expanded", "false");
  }
});

document.querySelector("#searchToggle").addEventListener("click", () => {
  searchPanel.hidden = !searchPanel.hidden;
  document.querySelector("#searchToggle").setAttribute("aria-expanded", String(!searchPanel.hidden));
  if (searchPanel.hidden) {
    searchInput.value = "";
    renderProducts();
  } else {
    searchInput.focus();
  }
});
searchInput.addEventListener("input", renderProducts);
document.querySelector("#clearSearch").addEventListener("click", () => {
  searchInput.value = "";
  renderProducts();
  searchInput.focus();
});
document.querySelector("#resetFilters").addEventListener("click", () => {
  activeFilter = "All";
  favoritesOnly = false;
  searchInput.value = "";
  renderProducts();
});

document.querySelector("#wishlistToggle").addEventListener("click", (event) => {
  favoritesOnly = !favoritesOnly;
  event.currentTarget.classList.toggle("is-active", favoritesOnly);
  renderProducts();
  document.querySelector("#shop").scrollIntoView({ behavior: "smooth" });
});

document.querySelector("#menuToggle").addEventListener("click", (event) => {
  const menu = document.querySelector("#mainNav");
  const isOpen = menu.classList.toggle("is-open");
  event.currentTarget.setAttribute("aria-expanded", String(isOpen));
  event.currentTarget.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
});

document.querySelector("#manageProducts").addEventListener("click", openProductManager);
document.querySelector("#closeManager").addEventListener("click", () => productManager.close());
document.querySelector("#cancelEdit").addEventListener("click", resetProductForm);
document.querySelector("#removeImage").addEventListener("click", () => {
  removeExistingImage = true;
  productImageInput.value = "";
  setImagePreview(null);
});
productImageInput.addEventListener("change", () => {
  const file = productImageInput.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    productFormError.textContent = "Choose an image file to upload.";
    productImageInput.value = "";
    return;
  }
  productFormError.textContent = "";
  removeExistingImage = false;
  setImagePreview(file);
});
productForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  productFormError.textContent = "";
  if (!productForm.reportValidity()) return;
  const saveButton = document.querySelector("#saveProduct");
  saveButton.disabled = true;
  try {
    const category = document.querySelector("#productCategory").value;
    const id = editingProductId || (crypto.randomUUID ? crypto.randomUUID() : `product-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    const previous = products.find((product) => product.id === id);
    const selectedImage = productImageInput.files[0];
    const imageBlob = selectedImage
      ? await prepareProductImage(selectedImage)
      : editingProductId && !removeExistingImage
        ? previous.imageBlob || null
        : null;
    const rawPrice = document.querySelector("#productPrice").value.trim();
    const product = {
      id,
      name: document.querySelector("#productName").value.trim(),
      category,
      categoryLabel: category === "Balls" ? "Cricket ball" : category === "Gloves" ? "Batting gloves" : "Accessories",
      note: `${category.toUpperCase()} · CRICPOWER`,
      description: document.querySelector("#productDescription").value.trim() || "Made for your next innings.",
      tag: document.querySelector("#productTag").value.trim() || "CRICPOWER",
      price: rawPrice ? Number(rawPrice) : null,
      kind: category === "Balls" ? "ball" : category === "Gloves" ? "glove" : "custom",
      color: category === "Balls" ? "#b52d31" : "#e9e9dc",
      stitch: "#f4d7ce",
      accent: "#76a535",
      imageBlob,
    };
    await saveProductRecord(product);
    if (imageUrls.has(id)) {
      URL.revokeObjectURL(imageUrls.get(id));
      imageUrls.delete(id);
    }
    if (previous) products = products.map((item) => item.id === id ? product : item);
    else products.push(product);
    renderProducts();
    renderManageList();
    updateCart();
    resetProductForm();
    showToast(previous ? "Product details saved" : "New product added to your collection");
  } catch (error) {
    productFormError.textContent = error.message || "Could not save this product. Please try again.";
  } finally {
    saveButton.disabled = false;
  }
});
document.querySelector("#manageProductList").addEventListener("click", async (event) => {
  const editButton = event.target.closest("[data-edit-product]");
  const deleteButton = event.target.closest("[data-delete-product]");
  if (editButton) {
    const product = products.find((item) => item.id === editButton.dataset.editProduct);
    if (product) editProduct(product);
  }
  if (deleteButton) {
    const product = products.find((item) => item.id === deleteButton.dataset.deleteProduct);
    if (!product || !window.confirm(`Remove "${product.name}" from your collection?`)) return;
    try {
      await deleteProductRecord(product.id);
      if (imageUrls.has(product.id)) {
        URL.revokeObjectURL(imageUrls.get(product.id));
        imageUrls.delete(product.id);
      }
      products = products.filter((item) => item.id !== product.id);
      cart.delete(product.id);
      favorites.delete(product.id);
      if (editingProductId === product.id) resetProductForm();
      renderProducts();
      renderManageList();
      updateCart();
      updateWishlistCount();
      showToast("Product removed from your collection");
    } catch (error) {
      showToast(`Product could not be removed: ${error.message}`);
    }
  }
});
productManager.addEventListener("click", (event) => {
  if (event.target === productManager) productManager.close();
});

document.querySelector("#newsletterForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const email = document.querySelector("#newsletterEmail");
  if (!email.checkValidity()) {
    email.reportValidity();
    return;
  }
  document.querySelector("#newsletterMessage").textContent = "Thanks for stopping by. Newsletter signup will be available soon.";
  email.value = "";
});

document.querySelector("#backToTop").addEventListener("click", (event) => {
  event.preventDefault();
  window.scrollTo({ top: 0, behavior: "smooth" });
});
